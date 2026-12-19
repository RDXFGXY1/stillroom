package main

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestDiscordActivityPrivacyAndTiming(t *testing.T) {
	now := time.Now()
	for _, mode := range []string{"focus", "short", "long", "stopwatch"} {
		timer := discordTimer{Mode: mode, Running: true}
		if mode == "stopwatch" {
			timer.StartedAt = now.Add(-time.Minute).UnixMilli()
		} else {
			timer.EndAt = now.Add(time.Minute).UnixMilli()
		}
		if !validDiscordTimer(timer, now) {
			t.Fatal(mode)
		}
		a := presenceFor(timer, now)
		if len(a.Buttons) != 1 || a.Buttons[0].Label != "Get started" || a.Buttons[0].URL != "https://stillroom.nullstudio.org/" {
			t.Fatal("missing download button", a.Buttons)
		}
		if a.Assets.LargeImage != "https://stillroom.nullstudio.org/assets/icon.png" || a.Assets.LargeText == "" {
			t.Fatal("missing public Stillroom artwork", a.Assets)
		}
		key := "end"
		if mode == "stopwatch" {
			key = "start"
		}
		if a.Timestamps[key] == 0 || len(a.Timestamps) != 1 {
			t.Fatal(a)
		}
		timer.Running = false
		timer.StartedAt = 0
		timer.EndAt = 0
		a = presenceFor(timer, now)
		if a.State != "Paused" || len(a.Timestamps) != 0 {
			t.Fatal(a)
		}
		b, _ := json.Marshal(a)
		for _, private := range []string{"task", "note", "module", "file"} {
			if strings.Contains(string(b), private) {
				t.Fatal(string(b))
			}
		}
	}
	for _, timer := range []discordTimer{{Mode: "custom"}, {Mode: "focus", Running: true, EndAt: now.Add(48 * time.Hour).UnixMilli()}, {Mode: "stopwatch", Running: true, StartedAt: now.Add(time.Minute).UnixMilli()}, {Mode: "focus", EndAt: 123}} {
		if validDiscordTimer(timer, now) {
			t.Fatal("accepted invalid timer", timer)
		}
	}
	if a := presenceFor(discordTimer{Mode: "focus", Running: true, EndAt: now.Add(-time.Second).UnixMilli()}, now); a.State != "Session complete" || len(a.Timestamps) > 0 {
		t.Fatal(a)
	}
}

func TestDiscordSharedIdentityAndPreferencePersistence(t *testing.T) {
	file := filepath.Join(t.TempDir(), "settings", "discord.json")
	const app = "123456789012345678"
	d := newDiscordServiceForApp(file, app)
	if !d.config.Enabled {
		t.Fatal("fresh preferences should share the timer")
	}
	if d.configure(discordConfig{true}) != nil {
		t.Fatal("save failed")
	}
	next := newDiscordServiceForApp(file, app)
	if next.config != d.config || next.token == d.token {
		t.Fatal("config must persist but auth token must rotate")
	}
	if err := next.configure(discordConfig{}); err != nil {
		t.Fatal(err)
	}
	if newDiscordServiceForApp(file, app).config.Enabled {
		t.Fatal("disable must persist")
	}
	// Old local preferences cannot replace the shared identity.
	if err := os.WriteFile(file, []byte(`{"enabled":true,"application_id":"999999999999999999"}`), 0600); err != nil {
		t.Fatal(err)
	}
	if loaded := newDiscordServiceForApp(file, app); loaded.applicationID != app || !loaded.config.Enabled {
		t.Fatal("a local preference changed the app identity")
	}
	for _, id := range []string{"", "token.secret", "1234"} {
		unconfigured := newDiscordServiceForApp(file, id)
		if unconfigured.applicationID != "" || unconfigured.configure(discordConfig{true}) == nil {
			t.Fatal("invalid shared identity accepted")
		}
	}
}

func TestDiscordEndpointAuthenticationAndValidation(t *testing.T) {
	root, err := os.OpenRoot(fixture(t))
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	d := newDiscordServiceForApp(filepath.Join(t.TempDir(), "discord.json"), "123456789012345678")
	handler := newHandler(root, "127.0.0.1:4174", "2.3.0", d)
	send := func(body, origin, token string) int {
		r := httptest.NewRequest("POST", "http://127.0.0.1:4174/_stillroom/discord", strings.NewReader(body))
		r.Header.Set("Origin", origin)
		r.Header.Set("X-Stillroom-Token", token)
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w.Code
	}
	body := `{"action":"configure","config":{"enabled":true}}`
	for _, pair := range [][2]string{{"https://evil.test", d.token}, {"", d.token}, {"http://127.0.0.1:4174", "wrong"}} {
		if send(body, pair[0], pair[1]) != 403 {
			t.Fatal("unauthorized settings change")
		}
	}
	if send(body, "http://127.0.0.1:4174", d.token) != 200 {
		t.Fatal("could not enable")
	}
	for _, bad := range []string{`{"action":"configure","config":{"enabled":true,"application_id":"999999999999999999"}}`, `{"action":"timer","client":"one","timer":{"mode":"focus","running":false,"task":"secret"}}`, `{"action":"timer","client":"one","timer":{"mode":"arbitrary private text"}}`, body + `{}`, strings.Repeat("x", 2049)} {
		if send(bad, "http://127.0.0.1:4174", d.token) != 400 {
			t.Fatal("accepted unsafe request")
		}
	}
	if send(`{"action":"timer","client":"one","timer":{"mode":"focus","running":false}}`, "http://127.0.0.1:4174", d.token) != 200 {
		t.Fatal("timer failed")
	}
	if _, a := d.snapshot(time.Now()); a == nil {
		t.Fatal("missing presence")
	}
	if send(`{"action":"leave","client":"one"}`, "http://127.0.0.1:4174", d.token) != 200 {
		t.Fatal("leave failed")
	}
	if _, a := d.snapshot(time.Now()); a != nil {
		t.Fatal("stale presence")
	}
	if request(handler, http.MethodGet, "/_stillroom/discord", map[string]string{"Origin": "https://evil.test"}).Code != 403 {
		t.Fatal("cross-origin token leak")
	}
	if request(handler, "OPTIONS", "/_stillroom/discord", nil).Code != 405 {
		t.Fatal("preflight allowed")
	}
}

func TestDiscordTabsExpireAndClosingOnePreservesAnother(t *testing.T) {
	d := newDiscordService("")
	now := time.Now()
	d.tabs["old"] = discordTab{discordTimer{Mode: "focus"}, now.Add(-4 * time.Minute)}
	d.tabs["a"] = discordTab{discordTimer{Mode: "short"}, now.Add(-time.Second)}
	d.tabs["b"] = discordTab{discordTimer{Mode: "long"}, now}
	if _, a := d.snapshot(now); a.Details != "Long break" {
		t.Fatal(a)
	}
	delete(d.tabs, "b")
	if _, a := d.snapshot(now); a.Details != "Short break" {
		t.Fatal(a)
	}
	if _, a := d.snapshot(now.Add(4 * time.Minute)); a != nil || len(d.tabs) != 0 {
		t.Fatal("abandoned tabs did not expire")
	}
}

func fakeDiscord(t *testing.T, server net.Conn, activities chan<- json.RawMessage) {
	t.Helper()
	defer server.Close()
	_ = server.SetDeadline(time.Now().Add(15 * time.Second))
	op, b, err := readDiscordFrame(server)
	if err != nil || op != 0 || !bytes.Contains(b, []byte(`"client_id":"123456789012345678"`)) {
		return
	}
	// Exercise ping/pong during the initial handshake too.
	_ = writeDiscordFrame(server, 3, []byte(`{}`))
	op, _, err = readDiscordFrame(server)
	if err != nil || op != 4 {
		return
	}
	_ = writeDiscordFrame(server, 1, []byte(`{"cmd":"DISPATCH","evt":"READY"}`))
	for {
		op, b, err = readDiscordFrame(server)
		if err != nil {
			return
		}
		var cmd struct {
			Command string `json:"cmd"`
			Nonce   string `json:"nonce"`
			Args    struct {
				PID      int             `json:"pid"`
				Activity json.RawMessage `json:"activity"`
			} `json:"args"`
		}
		if json.Unmarshal(b, &cmd) != nil || op != 1 || cmd.Command != "SET_ACTIVITY" || cmd.Args.PID != os.Getpid() {
			return
		}
		ack, _ := json.Marshal(map[string]string{"cmd": "SET_ACTIVITY", "nonce": cmd.Nonce})
		if writeDiscordFrame(server, 1, ack) != nil {
			return
		}
		activities <- cmd.Args.Activity
	}
}
func TestDiscordIPCHandshakePresenceAndClear(t *testing.T) {
	client, server := net.Pipe()
	activities := make(chan json.RawMessage, 4)
	go fakeDiscord(t, server, activities)
	c, err := connectDiscord("123456789012345678", func() (discordPipe, error) { return client, nil })
	if err != nil {
		t.Fatal(err)
	}
	if err = c.activity(presenceFor(discordTimer{Mode: "focus"}, time.Now())); err != nil {
		t.Fatal(err)
	}
	if b := <-activities; !bytes.Contains(b, []byte(`"details":"Focus session"`)) {
		t.Fatal(string(b))
	} else if !bytes.Contains(b, []byte(`"buttons":[{"label":"Get started","url":"https://stillroom.nullstudio.org/"}]`)) {
		t.Fatal("download button missing from Discord IPC", string(b))
	}
	c.close()
	if b := <-activities; string(b) != "null" {
		t.Fatal("presence was not cleared", string(b))
	}
}

func TestDiscordIPCMalformedOversizedAndTimeout(t *testing.T) {
	var header [8]byte
	binary.LittleEndian.PutUint32(header[4:], 65537)
	if _, _, err := readDiscordFrame(bytes.NewReader(header[:])); err == nil {
		t.Fatal("oversized frame accepted")
	}
	if _, _, err := readDiscordFrame(bytes.NewReader([]byte{1, 2})); err != io.ErrUnexpectedEOF {
		t.Fatal(err)
	}
	client, server := net.Pipe()
	defer client.Close()
	defer server.Close()
	_ = client.SetDeadline(time.Now().Add(20 * time.Millisecond))
	if _, _, err := readDiscordFrame(client); err == nil {
		t.Fatal("hung pipe did not time out")
	}
	client2, server2 := net.Pipe()
	defer server2.Close()
	go func() {
		defer server2.Close()
		_, _, _ = readDiscordFrame(server2)
		_ = writeDiscordFrame(server2, 1, []byte(`{"evt":"ERROR"}`))
	}()
	if _, err := connectDiscord("123456789012345678", func() (discordPipe, error) { return client2, nil }); err == nil {
		t.Fatal("rejected app accepted")
	}
}

func TestDiscordWorkerDisableClearsPresence(t *testing.T) {
	d := newDiscordServiceForApp(filepath.Join(t.TempDir(), "discord.json"), "123456789012345678")
	if err := d.configure(discordConfig{true}); err != nil {
		t.Fatal(err)
	}
	d.tabs["tab"] = discordTab{discordTimer{Mode: "focus"}, time.Now()}
	activities := make(chan json.RawMessage, 4)
	d.dial = func() (discordPipe, error) {
		client, server := net.Pipe()
		go fakeDiscord(t, server, activities)
		return client, nil
	}
	go d.run()
	defer d.close()
	select {
	case b := <-activities:
		if string(b) == "null" {
			t.Fatal("missing presence")
		}
	case <-time.After(4 * time.Second):
		t.Fatal("not connected")
	}
	if err := d.configure(discordConfig{}); err != nil {
		t.Fatal(err)
	}
	select {
	case b := <-activities:
		if string(b) != "null" {
			t.Fatal("not cleared")
		}
	case <-time.After(4 * time.Second):
		t.Fatal("disable did not clear")
	}
}
