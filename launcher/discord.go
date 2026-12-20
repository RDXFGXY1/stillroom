package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sync"
	"time"
)

type discordConfig struct {
	Enabled bool `json:"enabled"`
}
type discordTimer struct {
	Mode      string `json:"mode"`
	Running   bool   `json:"running"`
	EndAt     int64  `json:"end_at"`
	StartedAt int64  `json:"started_at"`
}
type discordActivity struct {
	Type       int              `json:"type"`
	Details    string           `json:"details"`
	State      string           `json:"state"`
	Timestamps map[string]int64 `json:"timestamps,omitempty"`
	Buttons    []discordButton  `json:"buttons"`
	Assets     discordAssets    `json:"assets"`
}
type discordAssets struct {
	LargeImage string `json:"large_image"`
	LargeText  string `json:"large_text"`
}
type discordButton struct {
	Label string `json:"label"`
	URL   string `json:"url"`
}
type discordTab struct {
	Timer discordTimer
	Seen  time.Time
}
type discordService struct {
	mu                          sync.Mutex
	config                      discordConfig
	file, token, phase, message string
	applicationID               string
	tabs                        map[string]discordTab
	stop                        chan struct{}
	done                        chan struct{}
	dial                        func() (discordPipe, error)
}

var discordID = regexp.MustCompile(`^[0-9]{17,22}$`)
var discordTabID = regexp.MustCompile(`^[a-zA-Z0-9-]{1,64}$`)

// Public application ID for the desktop app.
// It is an identifier, never a Discord bot token or client secret.
var discordApplicationID = "1584285450447622186"

const discordWebsiteURL = "https://stillroom.nullstudio.org/"

func validDiscordTimer(t discordTimer, now time.Time) bool {
	if t.Mode != "focus" && t.Mode != "short" && t.Mode != "long" && t.Mode != "stopwatch" {
		return false
	}
	if !t.Running {
		return t.EndAt == 0 && t.StartedAt == 0
	}
	ms := now.UnixMilli()
	if t.Mode == "stopwatch" {
		return t.EndAt == 0 && t.StartedAt > 0 && t.StartedAt <= ms+5000 && t.StartedAt >= ms-int64(365*24*time.Hour/time.Millisecond)
	}
	return t.StartedAt == 0 && t.EndAt > ms-5000 && t.EndAt <= ms+int64(24*time.Hour/time.Millisecond)
}
func presenceFor(t discordTimer, now time.Time) *discordActivity {
	details := map[string]string{"focus": "Focus session", "short": "Short break", "long": "Long break", "stopwatch": "Stopwatch"}[t.Mode]
	a := &discordActivity{
		Details: details, State: "Paused",
		Buttons: []discordButton{{Label: "Get started", URL: discordWebsiteURL}},
		Assets:  discordAssets{LargeImage: discordWebsiteURL + "assets/icon.png", LargeText: "Stillroom — a little space to focus"},
	}
	if !t.Running {
		return a
	}
	if t.Mode == "stopwatch" {
		a.State = "Finding my flow"
		a.Timestamps = map[string]int64{"start": t.StartedAt / 1000}
	} else if t.EndAt > now.UnixMilli() {
		a.State = "Taking a breather"
		if t.Mode == "focus" {
			a.State = "Time to focus"
		}
		a.Timestamps = map[string]int64{"end": t.EndAt / 1000}
	} else {
		a.State = "Session complete"
	}
	return a
}

func newDiscordService(file string) *discordService {
	return newDiscordServiceForApp(file, discordApplicationID)
}
func newDiscordServiceForApp(file, applicationID string) *discordService {
	var token [32]byte
	if _, err := rand.Read(token[:]); err != nil {
		panic(err)
	}
	d := &discordService{file: file, token: hex.EncodeToString(token[:]), tabs: make(map[string]discordTab), stop: make(chan struct{}), done: make(chan struct{}), dial: dialDiscord}
	if discordID.MatchString(applicationID) {
		d.applicationID = applicationID
	}
	if file != "" {
		if b, err := os.ReadFile(file); errors.Is(err, os.ErrNotExist) {
			d.config.Enabled = d.applicationID != ""
		} else if err == nil && len(b) < 4096 {
			var c discordConfig
			if json.Unmarshal(b, &c) == nil {
				d.config = c
			}
		}
	}
	return d
}
func discordConfigPath() string {
	folder, err := os.UserCacheDir()
	if err != nil {
		return ""
	}
	return filepath.Join(folder, "Stillroom", "discord.json")
}
func (d *discordService) configure(c discordConfig) error {
	if c.Enabled && d.applicationID == "" {
		return errors.New("Discord sharing is not available in this build yet")
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	if c == d.config {
		return nil
	}
	if d.file == "" {
		return errors.New("The local settings folder is unavailable")
	}
	if err := os.MkdirAll(filepath.Dir(d.file), 0700); err != nil {
		return err
	}
	b, _ := json.Marshal(c)
	f, err := os.CreateTemp(filepath.Dir(d.file), "discord-*.tmp")
	if err != nil {
		return err
	}
	name := f.Name()
	defer os.Remove(name)
	_, err = f.Write(b)
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	if err = os.Rename(name, d.file); err != nil {
		return err
	}
	d.config = c
	d.phase = "connecting"
	d.message = "Connecting to Discord…"
	return nil
}
func (d *discordService) snapshot(now time.Time) (discordConfig, *discordActivity) {
	d.mu.Lock()
	defer d.mu.Unlock()
	var latest discordTab
	for id, tab := range d.tabs {
		if now.Sub(tab.Seen) > 3*time.Minute {
			delete(d.tabs, id)
		} else if tab.Seen.After(latest.Seen) {
			latest = tab
		}
	}
	if latest.Seen.IsZero() {
		return d.config, nil
	}
	return d.config, presenceFor(latest.Timer, now)
}
func (d *discordService) status() any {
	d.mu.Lock()
	defer d.mu.Unlock()
	phase, message := d.phase, d.message
	if !d.config.Enabled {
		phase = "disabled"
		message = "Your focus stays private"
	}
	if d.applicationID == "" {
		phase = "unconfigured"
		message = "Discord sharing is coming soon"
	}
	return struct {
		discordConfig
		Configured bool   `json:"configured"`
		Token      string `json:"token"`
		Phase      string `json:"phase"`
		Message    string `json:"message"`
	}{d.config, d.applicationID != "", d.token, phase, message}
}
func (d *discordService) report(phase, message string) {
	d.mu.Lock()
	d.phase = phase
	d.message = message
	d.mu.Unlock()
}

// One worker owns the pipe. Browser ticks only update a snapshot; Discord writes
// are coalesced and never happen on the HTTP handler or native UI thread.
func (d *discordService) run() {
	defer close(d.done)
	tick := time.NewTicker(time.Second)
	defer tick.Stop()
	var connection *discordConnection
	var last string
	var nextTry, lastWrite time.Time
	defer func() {
		if connection != nil {
			connection.close()
		}
	}()
	for {
		select {
		case <-d.stop:
			return
		case now := <-tick.C:
			config, activity := d.snapshot(now)
			if !config.Enabled || d.applicationID == "" || activity == nil {
				if connection != nil {
					connection.close()
					connection = nil
				}
				last = ""
				lastWrite = time.Time{}
			}
			if !config.Enabled || d.applicationID == "" {
				continue
			}
			if activity == nil {
				d.report("idle", "Open Stillroom in your browser to share your timer")
				continue
			}
			if connection == nil {
				if now.Before(nextTry) {
					continue
				}
				d.report("connecting", "Connecting to Discord…")
				var err error
				connection, err = connectDiscord(d.applicationID, d.dial)
				if err != nil {
					nextTry = now.Add(15 * time.Second)
					d.report("waiting", err.Error())
					continue
				}
			}
			encoded, _ := json.Marshal(activity)
			signature := string(encoded)
			if signature == last && now.Sub(lastWrite) < 30*time.Second {
				continue
			}
			if now.Sub(lastWrite) < 5*time.Second {
				continue
			}
			if err := connection.activity(activity); err != nil {
				connection.pipe.Close()
				connection = nil
				nextTry = now.Add(15 * time.Second)
				d.report("waiting", err.Error())
				continue
			}
			last = signature
			lastWrite = now
			d.report("connected", "Connected · sharing your timer")
		}
	}
}
func (d *discordService) close() { close(d.stop); <-d.done }

func (d *discordService) serve(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	if r.Method == http.MethodGet {
		_ = json.NewEncoder(w).Encode(d.status())
		return
	}
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", "GET, POST")
		http.Error(w, "Method not allowed", 405)
		return
	}
	if r.Header.Get("X-Stillroom-Token") != d.token || r.Header.Get("Origin") != "http://"+r.Host {
		http.Error(w, "Open Discord settings from Stillroom", 403)
		return
	}
	if r.Header.Get("Content-Type") != "application/json" {
		http.Error(w, "JSON required", 415)
		return
	}
	var body struct {
		Action string         `json:"action"`
		Config *discordConfig `json:"config"`
		Timer  *discordTimer  `json:"timer"`
		Client string         `json:"client"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2048))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&body) != nil || decoder.Decode(new(any)) != io.EOF {
		http.Error(w, "Invalid request", 400)
		return
	}
	switch body.Action {
	case "configure":
		if body.Config == nil {
			http.Error(w, "Missing settings", 400)
			return
		}
		if err := d.configure(*body.Config); err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
	case "timer":
		if !discordTabID.MatchString(body.Client) || body.Timer == nil || !validDiscordTimer(*body.Timer, time.Now()) {
			http.Error(w, "Invalid timer", 400)
			return
		}
		d.mu.Lock()
		if len(d.tabs) >= 32 {
			if _, exists := d.tabs[body.Client]; !exists {
				d.mu.Unlock()
				http.Error(w, "Too many tabs", 429)
				return
			}
		}
		d.tabs[body.Client] = discordTab{*body.Timer, time.Now()}
		d.mu.Unlock()
	case "leave":
		d.mu.Lock()
		delete(d.tabs, body.Client)
		d.mu.Unlock()
	default:
		http.Error(w, "Unknown action", 400)
		return
	}
	_ = json.NewEncoder(w).Encode(d.status())
}
