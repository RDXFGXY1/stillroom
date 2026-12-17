package main

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

var musicVideoID = regexp.MustCompile(`^[A-Za-z0-9_-]{11}$`)

type musicTrack struct {
	ID        string  `json:"id"`
	Title     string  `json:"title"`
	Artist    string  `json:"artist"`
	Thumbnail string  `json:"thumbnail"`
	Duration  float64 `json:"duration"`
	Live      bool    `json:"live"`
}
type musicInfo struct {
	ID         string            `json:"id"`
	Title      string            `json:"title"`
	Channel    string            `json:"channel"`
	Uploader   string            `json:"uploader"`
	Duration   float64           `json:"duration"`
	Live       bool              `json:"is_live"`
	LiveStatus string            `json:"live_status"`
	URL        string            `json:"url"`
	Protocol   string            `json:"protocol"`
	Ext        string            `json:"ext"`
	Headers    map[string]string `json:"http_headers"`
	Entries    []musicInfo       `json:"entries"`
}
type musicSource struct {
	resolvedAt         time.Time
	track              musicTrack
	url, protocol, ext string
	headers            map[string]string
	expires            time.Time
}
type musicTicket struct {
	id      string
	expires time.Time
}
type musicSearch struct {
	tracks  []musicTrack
	expires time.Time
}
type musicService struct {
	workers     [2]extractorWorker
	token       string
	mu          sync.Mutex
	sources     map[string]musicSource
	tickets     map[string]musicTicket
	searches    map[string]musicSearch
	quickSearch func(context.Context, string) []musicTrack
	slots       chan struct{}
	client      *http.Client
	run         func(context.Context, []string) ([]byte, error)
	ctx         context.Context
	cancel      context.CancelFunc
}

func musicKey() string {
	var value [24]byte
	if _, err := rand.Read(value[:]); err != nil {
		panic(err)
	}
	return hex.EncodeToString(value[:])
}
func newMusicService() *musicService {
	ctx, cancel := context.WithCancel(context.Background())
	transport := http.DefaultTransport.(*http.Transport).Clone()
	transport.DisableCompression = true
	transport.ResponseHeaderTimeout = 20 * time.Second
	m := &musicService{token: musicKey(), sources: map[string]musicSource{}, tickets: map[string]musicTicket{}, searches: map[string]musicSearch{}, slots: make(chan struct{}, 2), ctx: ctx, cancel: cancel, client: &http.Client{Transport: transport, CheckRedirect: func(r *http.Request, via []*http.Request) error {
		if len(via) > 4 || !musicStreamURL(r.URL.String()) {
			return errors.New("invalid media redirect")
		}
		return nil
	}}}
	m.run = m.runExtractor
	m.quickSearch = quickMusicSearch
	return m
}
func (m *musicService) close() { m.cancel(); m.client.CloseIdleConnections() }
func musicTool(name string) string {
	if exe, err := os.Executable(); err == nil {
		p := filepath.Join(filepath.Dir(exe), "tools", name+".exe")
		if info, err := os.Stat(p); err == nil && info.Mode().IsRegular() {
			return p
		}
	}
	if p, err := exec.LookPath(name); err == nil {
		return p
	}
	p := filepath.Join(os.Getenv("LOCALAPPDATA"), "Microsoft", "WinGet", "Links", name+".exe")
	if info, err := os.Stat(p); err == nil && info.Mode().IsRegular() {
		return p
	}
	return ""
}
func musicTools() map[string]string {
	return map[string]string{"yt-dlp": musicTool("yt-dlp"), "ffmpeg": musicTool("ffmpeg"), "deno": musicTool("deno"), "node": musicTool("node")}
}
func musicTrim(value string, n int) string {
	r := []rune(strings.TrimSpace(value))
	if len(r) > n {
		r = r[:n]
	}
	return string(r)
}
func (i musicInfo) track() musicTrack {
	artist := i.Channel
	if artist == "" {
		artist = i.Uploader
	}
	duration := i.Duration
	if duration < 0 || duration > 604800 {
		duration = 0
	}
	title := musicTrim(i.Title, 240)
	if title == "" {
		title = i.ID
	}
	return musicTrack{ID: i.ID, Title: title, Artist: musicTrim(artist, 120), Thumbnail: "https://i.ytimg.com/vi/" + i.ID + "/hqdefault.jpg", Duration: duration, Live: i.Live || i.LiveStatus == "is_live"}
}
func musicID(value string) (string, error) {
	if musicVideoID.MatchString(value) {
		return value, nil
	}
	u, err := url.Parse(value)
	if err != nil || u.User != nil || (u.Scheme != "https" && u.Scheme != "http") {
		return "", errors.New("Paste a YouTube video link.")
	}
	host := strings.ToLower(u.Hostname())
	id := ""
	if host == "youtu.be" {
		id = strings.Trim(u.Path, "/")
	} else if host == "youtube.com" || host == "www.youtube.com" || host == "m.youtube.com" || host == "music.youtube.com" {
		id = u.Query().Get("v")
		if id == "" {
			parts := strings.Split(strings.Trim(u.Path, "/"), "/")
			if len(parts) == 2 && (parts[0] == "shorts" || parts[0] == "live" || parts[0] == "embed") {
				id = parts[1]
			}
		}
	}
	if !musicVideoID.MatchString(id) {
		return "", errors.New("Paste a YouTube video or live link.")
	}
	return id, nil
}
func musicStreamURL(raw string) bool {
	u, err := url.Parse(raw)
	return err == nil && u.Scheme == "https" && u.User == nil && (u.Port() == "" || u.Port() == "443") && strings.HasSuffix(strings.ToLower(u.Hostname()), ".googlevideo.com")
}

type musicBuffer struct {
	data     []byte
	limit    int
	overflow bool
}

func (b *musicBuffer) Write(p []byte) (int, error) {
	n := len(p)
	room := b.limit - len(b.data)
	if len(p) > room {
		b.overflow = true
		p = p[:room]
	}
	b.data = append(b.data, p...)
	return n, nil
}
func musicFailure(err error, detail string) error {
	if errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled) {
		return errors.New("YouTube took too long. Please try again.")
	}
	detail = strings.ToLower(detail)
	if strings.Contains(detail, "not a bot") || strings.Contains(detail, "sign in") {
		return errors.New("YouTube is asking for verification. Try another track or open it on YouTube.")
	}
	if strings.Contains(detail, "unavailable") || strings.Contains(detail, "private video") || strings.Contains(detail, "not available") {
		return errors.New("This video is unavailable. Try another track.")
	}
	return errors.New("This track could not be loaded from YouTube. Please try again.")
}
func (m *musicService) runExtractor(ctx context.Context, args []string) ([]byte, error) {
	tools := musicTools()
	if tools["yt-dlp"] == "" {
		return nil, errors.New("yt-dlp is missing. Install the music tools and restart Stillroom.")
	}
	if len(args) == 5 && args[0] == "--no-playlist" && args[2] == "-f" {
		id := strings.TrimPrefix(args[4], "https://www.youtube.com/watch?v=")
		if data := m.resolveWithWorker(ctx, tools, id); data != nil {
			return data, nil
		}
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
	}
	base := []string{"--ignore-config", "--no-warnings", "--no-progress", "--no-colors", "--skip-download", "--socket-timeout", "15", "--retries", "1", "--extractor-retries", "1"}
	if tools["deno"] != "" {
		base = append(base, "--js-runtimes", "deno:"+tools["deno"])
	} else if tools["node"] != "" {
		base = append(base, "--js-runtimes", "node:"+tools["node"])
	}
	cmd := exec.CommandContext(ctx, tools["yt-dlp"], append(base, args...)...)
	configureMusicCommand(cmd)
	cmd.WaitDelay = 2 * time.Second
	output, detail := &musicBuffer{limit: 4 << 20}, &musicBuffer{limit: 8 << 10}
	cmd.Stdout = output
	cmd.Stderr = detail
	if err := cmd.Run(); err != nil {
		return nil, musicFailure(ctx.Err(), string(detail.data))
	}
	if output.overflow {
		return nil, errors.New("YouTube returned too much track information.")
	}
	return output.data, nil
}
func (m *musicService) extract(ctx context.Context, args []string) (musicInfo, error) {
	ctx, cancel := context.WithTimeout(ctx, 55*time.Second)
	defer cancel()
	stop := context.AfterFunc(m.ctx, cancel)
	defer stop()
	select {
	case m.slots <- struct{}{}:
		defer func() { <-m.slots }()
	case <-ctx.Done():
		return musicInfo{}, ctx.Err()
	}
	data, err := m.run(ctx, args)
	if err != nil {
		return musicInfo{}, err
	}
	var info musicInfo
	if json.Unmarshal(data, &info) != nil {
		return info, errors.New("YouTube returned unreadable track information.")
	}
	return info, nil
}
func (m *musicService) search(ctx context.Context, query string) ([]musicTrack, error) {
	query = strings.TrimSpace(query)
	if len([]rune(query)) < 2 || len([]rune(query)) > 160 {
		return nil, errors.New("Search using 2–160 characters, or paste a YouTube link.")
	}
	if strings.Contains(query, "://") {
		id, err := musicID(query)
		if err != nil {
			return nil, err
		}
		source, err := m.resolve(ctx, id)
		if err != nil {
			return nil, err
		}
		return []musicTrack{source.track}, nil
	}
	go m.warmExtractors()
	m.mu.Lock()
	key := strings.ToLower(query)
	cached := m.searches[key]
	m.mu.Unlock()
	if time.Now().Before(cached.expires) {
		return cached.tracks, nil
	}
	var tracks []musicTrack
	if m.quickSearch != nil {
		tracks = m.quickSearch(ctx, query)
	}
	if len(tracks) == 0 {
		info, err := m.extract(ctx, []string{"--flat-playlist", "--dump-single-json", "--playlist-end", "8", "ytsearch8:" + query})
		if err != nil {
			return nil, err
		}
		tracks = []musicTrack{}
		seen := map[string]bool{}
		for _, entry := range info.Entries {
			if musicVideoID.MatchString(entry.ID) && !seen[entry.ID] {
				tracks = append(tracks, entry.track())
				seen[entry.ID] = true
			}
			if len(tracks) == 8 {
				break
			}
		}
	}
	m.mu.Lock()
	if len(m.searches) >= 20 {
		for key := range m.searches {
			delete(m.searches, key)
			break
		}
	}
	m.searches[key] = musicSearch{tracks: tracks, expires: time.Now().Add(5 * time.Minute)}
	m.mu.Unlock()
	return tracks, nil
}
func (m *musicService) resolve(ctx context.Context, id string) (musicSource, error) {
	if !musicVideoID.MatchString(id) {
		return musicSource{}, errors.New("Invalid YouTube track.")
	}
	m.mu.Lock()
	source, ok := m.sources[id]
	m.mu.Unlock()
	if ok && time.Now().Before(source.expires) {
		return source, nil
	}
	info, err := m.extract(ctx, []string{"--no-playlist", "--dump-single-json", "-f", "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio", "https://www.youtube.com/watch?v=" + id})
	if err != nil {
		return source, err
	}
	if info.ID != id || !musicStreamURL(info.URL) {
		return source, errors.New("YouTube did not return a supported audio stream.")
	}
	source = musicSource{resolvedAt: time.Now(), track: info.track(), url: info.URL, protocol: info.Protocol, ext: info.Ext, headers: info.Headers, expires: time.Now().Add(20 * time.Minute)}
	m.mu.Lock()
	if len(m.sources) >= 50 {
		for key := range m.sources {
			delete(m.sources, key)
			break
		}
	}
	m.sources[id] = source
	m.mu.Unlock()
	return source, nil
}
func (m *musicService) serve(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if strings.HasPrefix(r.URL.Path, "/_stillroom/music/stream/") {
		m.stream(w, r)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	if r.URL.Path != "/_stillroom/music" {
		http.NotFound(w, r)
		return
	}
	if r.Method == http.MethodGet {
		tools := musicTools()
		missing := []string{}
		if tools["yt-dlp"] == "" {
			missing = append(missing, "yt-dlp")
		}
		if tools["deno"] == "" && tools["node"] == "" {
			missing = append(missing, "Deno or Node.js")
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"available": true, "canRefresh": true, "ready": len(missing) == 0, "live": tools["ffmpeg"] != "", "missing": missing, "token": m.token})
		return
	}
	if r.Method != http.MethodPost {
		w.WriteHeader(405)
		return
	}
	if r.Header.Get("Origin") != "http://"+r.Host || subtle.ConstantTimeCompare([]byte(r.Header.Get("X-Stillroom-Token")), []byte(m.token)) != 1 {
		http.Error(w, "Open Stillroom locally to use the music player.", 403)
		return
	}
	var input struct {
		Action  string `json:"action"`
		Query   string `json:"query"`
		ID      string `json:"id"`
		Refresh bool   `json:"refresh"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&input) != nil {
		http.Error(w, "Invalid music request.", 400)
		return
	}
	switch input.Action {
	case "search":
		tracks, err := m.search(r.Context(), input.Query)
		if err != nil {
			musicJSONError(w, err, 422)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"tracks": tracks})
	case "mix":
		if !musicVideoID.MatchString(input.ID) {
			http.Error(w, "Invalid track", 400)
			return
		}
		info, err := m.extract(r.Context(), []string{"--flat-playlist", "--yes-playlist", "--playlist-end", "14", "--dump-single-json", "https://www.youtube.com/watch?v=" + input.ID + "&list=RD" + input.ID})
		if err != nil {
			musicJSONError(w, err, 422)
			return
		}
		var tracks []musicTrack
		for _, entry := range info.Entries {
			if musicVideoID.MatchString(entry.ID) && entry.ID != input.ID {
				tracks = append(tracks, entry.track())
			}
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"tracks": tracks})
	case "resolve":
		if input.Refresh {
			m.mu.Lock()
			delete(m.sources, input.ID)
			m.mu.Unlock()
		}
		source, err := m.resolve(r.Context(), input.ID)
		if err != nil {
			musicJSONError(w, err, 422)
			return
		}
		ticket := musicKey()
		m.mu.Lock()
		for key, value := range m.tickets {
			if time.Now().After(value.expires) {
				delete(m.tickets, key)
			}
		}
		if len(m.tickets) >= 80 {
			for key := range m.tickets {
				delete(m.tickets, key)
				break
			}
		}
		m.tickets[ticket] = musicTicket{id: input.ID, expires: time.Now().Add(12 * time.Hour)}
		m.mu.Unlock()
		_ = json.NewEncoder(w).Encode(map[string]any{"track": source.track, "url": "/_stillroom/music/stream/" + ticket, "seekable": !source.track.Live && !strings.Contains(source.protocol, "m3u8")})
	default:
		musicJSONError(w, errors.New("Unknown music action."), 400)
	}
}
func musicJSONError(w http.ResponseWriter, err error, status int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
}
func musicHeaders(headers map[string]string) http.Header {
	result := http.Header{}
	for _, name := range []string{"User-Agent", "Accept", "Accept-Language", "Referer"} {
		for key, value := range headers {
			if strings.EqualFold(name, key) && !strings.ContainsAny(value, "\r\n") {
				result.Set(name, value)
			}
		}
	}
	result.Set("Accept-Encoding", "identity")
	return result
}

// YouTube may reject an open-ended request. Keep each browser read bounded;
// Content-Range tells the audio element where to request the next chunk.
func musicRange(value string) (string, error) {
	const chunk = int64(256 << 10)
	if value == "" {
		value = "bytes=0-"
	}
	if !strings.HasPrefix(value, "bytes=") || strings.Contains(value, ",") {
		return "", errors.New("Unsupported audio range.")
	}
	startText, endText, found := strings.Cut(strings.TrimPrefix(value, "bytes="), "-")
	if !found {
		return "", errors.New("Invalid audio range.")
	}
	if startText == "" {
		length, err := strconv.ParseInt(endText, 10, 64)
		if err != nil || length <= 0 || length > chunk {
			return "", errors.New("Invalid audio range.")
		}
		return value, nil
	}
	start, err := strconv.ParseInt(startText, 10, 64)
	if err != nil || start < 0 || start > (1<<63-1)-chunk {
		return "", errors.New("Invalid audio range.")
	}
	end := start + chunk - 1
	// Start with a small read for the container header and first audio frames.
	if start == 0 {
		end = (64 << 10) - 1
	}
	if endText != "" {
		requested, err := strconv.ParseInt(endText, 10, 64)
		if err != nil || requested < start {
			return "", errors.New("Invalid audio range.")
		}
		if requested < end {
			end = requested
		}
	}
	return fmt.Sprintf("bytes=%d-%d", start, end), nil
}
func firstReadDelay(age time.Duration) time.Duration {
	for _, at := range []time.Duration{800 * time.Millisecond, 2400 * time.Millisecond, 5 * time.Second} {
		if age < at {
			return at - age
		}
	}
	return 0
}

func (m *musicService) stream(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.WriteHeader(405)
		return
	}
	ticket := strings.TrimPrefix(r.URL.Path, "/_stillroom/music/stream/")
	m.mu.Lock()
	entry, ok := m.tickets[ticket]
	m.mu.Unlock()
	if !ok || time.Now().After(entry.expires) {
		http.Error(w, "This playback session expired. Press play again.", 404)
		return
	}
	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()
	stop := context.AfterFunc(m.ctx, cancel)
	defer stop()
	source, err := m.resolve(ctx, entry.id)
	if err != nil {
		musicJSONError(w, err, 502)
		return
	}
	if source.track.Live || strings.Contains(source.protocol, "m3u8") {
		m.live(w, r.WithContext(ctx), source)
		return
	}
	byteRange, err := musicRange(r.Header.Get("Range"))
	if err != nil {
		musicJSONError(w, err, 416)
		return
	}
	var response *http.Response
	for attempt := 0; ; attempt++ {
		request, _ := http.NewRequestWithContext(ctx, r.Method, source.url, nil)
		request.Header = musicHeaders(source.headers)
		request.Header.Set("Range", byteRange)
		for _, name := range []string{"If-Range"} {
			if value := r.Header.Get(name); value != "" {
				request.Header.Set(name, value)
			}
		}
		response, err = m.client.Do(request)
		if err != nil {
			if attempt == 0 && ctx.Err() == nil {
				continue
			}
			musicJSONError(w, errors.New("The audio stream could not connect. Press play to retry."), 502)
			return
		}
		status := response.StatusCode
		if status != 403 && status != 410 && status < 500 || response.Header.Get("Retry-After") != "" {
			break
		}
		// Fresh URLs sometimes become available shortly after extraction.
		// Keep the same link and give early recovery a chance before 5s.
		if status == http.StatusForbidden && strings.HasPrefix(byteRange, "bytes=0-") {
			delay := firstReadDelay(time.Since(source.resolvedAt))
			if delay > 0 && attempt < 3 {
				response.Body.Close()
				select {
				case <-time.After(delay):
					continue
				case <-ctx.Done():
					return
				}
			}
		}
		if attempt > 0 {
			break
		}
		response.Body.Close()
		m.mu.Lock()
		delete(m.sources, entry.id)
		m.mu.Unlock()
		source, err = m.resolve(ctx, entry.id)
		if err != nil {
			musicJSONError(w, err, 502)
			return
		}
	}
	defer response.Body.Close()
	if response.StatusCode != 200 && response.StatusCode != 206 && response.StatusCode != 416 {
		musicJSONError(w, errors.New("YouTube could not play this track. Try another song, or update yt-dlp using the Windows music guide."), 502)
		return
	}
	for _, name := range []string{"Content-Type", "Content-Length", "Content-Range", "Accept-Ranges", "ETag", "Last-Modified"} {
		if value := response.Header.Get(name); value != "" {
			w.Header().Set(name, value)
		}
	}
	if content := w.Header().Get("Content-Type"); content == "" || strings.Contains(content, "octet-stream") {
		if source.ext == "webm" {
			w.Header().Set("Content-Type", "audio/webm")
		} else {
			w.Header().Set("Content-Type", "audio/mp4")
		}
	}
	w.WriteHeader(response.StatusCode)
	if r.Method != http.MethodHead {
		var output io.Writer = w
		if strings.HasPrefix(byteRange, "bytes=0-") {
			output = musicFlushWriter{w}
		}
		_, _ = io.Copy(output, response.Body)
	}
}

type musicFlushWriter struct{ w http.ResponseWriter }

func (f musicFlushWriter) Write(p []byte) (int, error) {
	n, err := f.w.Write(p)
	if flush, ok := f.w.(http.Flusher); ok {
		flush.Flush()
	}
	return n, err
}
func (m *musicService) live(w http.ResponseWriter, r *http.Request, source musicSource) {
	ffmpeg := musicTool("ffmpeg")
	if ffmpeg == "" {
		musicJSONError(w, errors.New("Live radio needs FFmpeg. Try a regular track or install FFmpeg."), 422)
		return
	}
	w.Header().Set("Content-Type", "audio/mpeg")
	if r.Method == http.MethodHead {
		w.WriteHeader(200)
		return
	}
	headers := ""
	for name, values := range musicHeaders(source.headers) {
		for _, value := range values {
			headers += name + ": " + value + "\r\n"
		}
	}
	args := []string{"-nostdin", "-hide_banner", "-loglevel", "error", "-protocol_whitelist", "https,http,tcp,tls,crypto", "-rw_timeout", "15000000", "-reconnect", "1", "-reconnect_streamed", "1", "-reconnect_delay_max", "3", "-headers", headers, "-i", source.url, "-vn", "-c:a", "libmp3lame", "-b:a", "128k", "-f", "mp3", "pipe:1"}
	cmd := exec.CommandContext(r.Context(), ffmpeg, args...)
	configureMusicCommand(cmd)
	cmd.WaitDelay = 2 * time.Second
	detail := &musicBuffer{limit: 4096}
	cmd.Stderr = detail
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		musicJSONError(w, fmt.Errorf("The live player could not start."), 502)
		return
	}
	if cmd.Start() != nil {
		musicJSONError(w, errors.New("The live player could not start."), 502)
		return
	}
	defer func() { _ = cmd.Process.Kill(); _ = cmd.Wait() }()
	first := make([]byte, 4096)
	n, err := stdout.Read(first)
	if n == 0 && err != nil {
		musicJSONError(w, errors.New("This live stream could not connect. Try another station or update yt-dlp."), 502)
		return
	}
	w.WriteHeader(200)
	_, _ = (musicFlushWriter{w}).Write(first[:n])
	_, _ = io.Copy(musicFlushWriter{w}, stdout)
}
