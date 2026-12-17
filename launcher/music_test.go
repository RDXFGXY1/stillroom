package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type musicRoundTrip func(*http.Request) (*http.Response, error)

func (f musicRoundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func musicFixture(t *testing.T) (*musicService, http.Handler) {
	t.Helper()
	m := newMusicService()
	t.Cleanup(m.close)
	dir := t.TempDir()
	_ = os.WriteFile(filepath.Join(dir, "index.html"), []byte("ok"), 0600)
	root, err := os.OpenRoot(dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { root.Close() })
	return m, newApplicationHandler(root, "127.0.0.1:4175", "2.7.0", nil, nil, m)
}
func musicRequest(h http.Handler, method, path, body, token, origin string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "http://127.0.0.1:4175"+path, strings.NewReader(body))
	if token != "" {
		r.Header.Set("X-Stillroom-Token", token)
	}
	if origin != "" {
		r.Header.Set("Origin", origin)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}
func TestMusicAPIRequiresLocalOriginAndTokenAndNeverExposesSourceURLs(t *testing.T) {
	m, h := musicFixture(t)
	calls := 0
	m.run = func(_ context.Context, args []string) ([]byte, error) {
		calls++
		return []byte(`{"id":"lTRiuFIWV54","title":"Quiet track","channel":"Artist","url":"https://rr1.googlevideo.com/audio?secret=signed","protocol":"https","ext":"m4a","duration":60}`), nil
	}
	for _, pair := range [][2]string{{"", m.token}, {"http://127.0.0.1:4175", "wrong"}, {"https://evil.test", m.token}} {
		if got := musicRequest(h, "POST", "/_stillroom/music", `{"action":"resolve","id":"lTRiuFIWV54"}`, pair[1], pair[0]).Code; got != 403 {
			t.Fatal(got)
		}
	}
	if calls != 0 {
		t.Fatal("unauthorized extraction")
	}
	w := musicRequest(h, "POST", "/_stillroom/music", `{"action":"resolve","id":"lTRiuFIWV54"}`, m.token, "http://127.0.0.1:4175")
	if w.Code != 200 || strings.Contains(w.Body.String(), "googlevideo") || strings.Contains(w.Body.String(), "signed") {
		t.Fatal(w.Code, w.Body.String())
	}
	var data struct {
		URL      string `json:"url"`
		Seekable bool   `json:"seekable"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &data)
	if !strings.HasPrefix(data.URL, "/_stillroom/music/stream/") || !data.Seekable {
		t.Fatal(data)
	}
	if musicRequest(h, "GET", data.URL, "", "", "https://evil.test").Code != 403 {
		t.Fatal("foreign origin may read a stream")
	}
}
func TestMusicSearchBoundsResultsAndTreatsInputAsAnArgument(t *testing.T) {
	m, _ := musicFixture(t)
	m.quickSearch = nil
	m.run = func(_ context.Context, args []string) ([]byte, error) {
		if args[len(args)-1] != "ytsearch8:--exec calc.exe" {
			t.Fatal(args)
		}
		return []byte(`{"entries":[{"id":"lTRiuFIWV54","title":"<b>text only</b>"},{"id":"invalid","title":"bad"},{"id":"lTRiuFIWV54","title":"duplicate"}]}`), nil
	}
	tracks, err := m.search(context.Background(), "--exec calc.exe")
	if err != nil || len(tracks) != 1 || tracks[0].Title != "<b>text only</b>" {
		t.Fatal(tracks, err)
	}
	for _, value := range []string{"x", strings.Repeat("x", 161), "http://127.0.0.1:8080/private"} {
		if _, err = m.search(context.Background(), value); err == nil {
			t.Fatal("accepted", value)
		}
	}
}
func TestMusicStreamForwardsRangesAndRefreshesAnExpiredSourceOnce(t *testing.T) {
	m, h := musicFixture(t)
	extracts := 0
	m.run = func(_ context.Context, _ []string) ([]byte, error) {
		extracts++
		return []byte(`{"id":"lTRiuFIWV54","title":"Track","url":"https://rr1.googlevideo.com/audio","protocol":"https","ext":"m4a"}`), nil
	}
	calls := 0
	m.client = &http.Client{Transport: musicRoundTrip(func(r *http.Request) (*http.Response, error) {
		calls++
		if calls == 1 {
			return &http.Response{StatusCode: 403, Body: io.NopCloser(strings.NewReader("expired")), Header: http.Header{}}, nil
		}
		if r.Header.Get("Range") != "bytes=2-5" {
			t.Fatal("Range was lost")
		}
		return &http.Response{StatusCode: 206, Body: io.NopCloser(strings.NewReader("2345")), Header: http.Header{"Content-Type": {"audio/mp4"}, "Content-Range": {"bytes 2-5/10"}, "Content-Length": {"4"}, "Accept-Ranges": {"bytes"}}}, nil
	})}
	m.tickets["test"] = musicTicket{id: "lTRiuFIWV54", expires: time.Now().Add(time.Minute)}
	r := httptest.NewRequest("GET", "http://127.0.0.1:4175/_stillroom/music/stream/test", nil)
	r.Header.Set("Range", "bytes=2-5")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 206 || w.Body.String() != "2345" || w.Header().Get("Content-Range") != "bytes 2-5/10" || extracts != 2 || calls != 2 {
		t.Fatal(w.Code, w.Body.String(), extracts, calls)
	}
	m.tickets["old"] = musicTicket{id: "lTRiuFIWV54", expires: time.Now().Add(-time.Second)}
	if musicRequest(h, "GET", "/_stillroom/music/stream/old", "", "", "").Code != 404 {
		t.Fatal("expired ticket accepted")
	}
}
func TestMusicOnlyAcceptsYouTubeIDsAndTrustedHTTPSAudioHosts(t *testing.T) {
	for _, raw := range []string{"lTRiuFIWV54", "https://youtu.be/lTRiuFIWV54", "https://www.youtube.com/watch?v=lTRiuFIWV54&list=x", "https://music.youtube.com/watch?v=lTRiuFIWV54", "https://www.youtube.com/live/lTRiuFIWV54"} {
		if id, err := musicID(raw); err != nil || id != "lTRiuFIWV54" {
			t.Fatal(raw, id, err)
		}
	}
	for _, raw := range []string{"file:///private", "https://youtube.com.evil.test/watch?v=lTRiuFIWV54", "https://user@youtube.com/watch?v=lTRiuFIWV54", "--exec calc", "https://localhost/private"} {
		if _, err := musicID(raw); err == nil {
			t.Fatal(raw)
		}
	}
	for _, raw := range []string{"http://rr1.googlevideo.com/audio", "https://localhost/audio", "https://rr1.googlevideo.com.evil.test/audio", "https://user@rr1.googlevideo.com/audio", "https://rr1.googlevideo.com:8080/audio"} {
		if musicStreamURL(raw) {
			t.Fatal(raw)
		}
	}
	if !musicStreamURL("https://rr1.googlevideo.com/audio") {
		t.Fatal("valid host rejected")
	}
}
func TestMusicCancellationReleasesExtractorCapacity(t *testing.T) {
	m, _ := musicFixture(t)
	m.run = func(ctx context.Context, _ []string) ([]byte, error) { <-ctx.Done(); return nil, ctx.Err() }
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := m.extract(ctx, nil); err == nil {
		t.Fatal("cancellation ignored")
	}
	if len(m.slots) != 0 {
		t.Fatal("extractor capacity leaked")
	}
}
func TestMusicRangeBoundsOpenEndedBrowserRequests(t *testing.T) {
	for _, sample := range []struct{ input, want string }{{"", "bytes=0-65535"}, {"bytes=0-", "bytes=0-65535"}, {"bytes=65536-", "bytes=65536-327679"}, {"bytes=1048576-", "bytes=1048576-1310719"}, {"bytes=2-5", "bytes=2-5"}, {"bytes=0-9999999", "bytes=0-65535"}, {"bytes=-500", "bytes=-500"}} {
		got, err := musicRange(sample.input)
		if err != nil || got != sample.want {
			t.Fatal(sample.input, got, err)
		}
	}
	for _, value := range []string{"units=0-5", "bytes=5-1", "bytes=0-2,3-5", "bytes=-9999999", "bytes=9223372036854775807-", "bytes=bad"} {
		if _, err := musicRange(value); err == nil {
			t.Fatal(value)
		}
	}
}
func TestPublicMusicResults(t *testing.T) {
	tracks := searchVideos([]byte(`{"videoRenderer":{"videoId":"lTRiuFIWV54","title":{"runs":[{"text":"Test"}]},"ownerText":{"runs":[{"text":"Artist"}]},"lengthText":{"simpleText":"1:02:03"}}}`))
	if len(tracks) != 1 || tracks[0].Duration != 3723 || tracks[0].Artist != "Artist" {
		t.Fatal(tracks)
	}
	if len(searchVideos([]byte("consent"))) > 0 {
		t.Fatal("expected fallback")
	}
}

func TestFirstReadDelay(t *testing.T) {
	for age, want := range map[time.Duration]time.Duration{0: 800, 900: 1500, 4900: 100, 5100: 0} {
		if got := firstReadDelay(age * time.Millisecond); got != want*time.Millisecond {
			t.Errorf("age %dms: %v", age, got)
		}
	}
}

func TestInitialReadRetriesFreshURLWithoutAnotherExtraction(t *testing.T) {
	m, h := musicFixture(t)
	id := "lTRiuFIWV54"
	m.tickets["fresh"] = musicTicket{id: id, expires: time.Now().Add(time.Minute)}
	m.sources[id] = musicSource{url: "https://rr1.googlevideo.com/test", resolvedAt: time.Now().Add(-4900 * time.Millisecond), expires: time.Now().Add(time.Minute)}
	m.run = func(context.Context, []string) ([]byte, error) { t.Fatal("re-extracted a fresh link"); return nil, nil }
	calls := 0
	m.client = &http.Client{Transport: musicRoundTrip(func(r *http.Request) (*http.Response, error) {
		calls++
		code := http.StatusPartialContent
		if calls == 1 {
			code = http.StatusForbidden
		}
		return &http.Response{StatusCode: code, Header: http.Header{}, Body: io.NopCloser(strings.NewReader("audio"))}, nil
	})}
	w := musicRequest(h, "GET", "/_stillroom/music/stream/fresh", "", "", "")
	if w.Code != 206 || calls != 2 {
		t.Fatal(w.Code, calls)
	}
}
