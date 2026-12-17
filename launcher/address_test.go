package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBrowserAddressTransfer(t *testing.T) {
	if addressFor(defaultPort) != "http://stillroom.localhost:4175" || addressFor(4174) != "http://127.0.0.1:4174" {
		t.Fatal("unexpected browser address")
	}
	dir := t.TempDir()
	fixture := workspaceFixture()
	if err := os.WriteFile(filepath.Join(dir, "latest.json"), fixture, 0600); err != nil {
		t.Fatal(err)
	}
	service := newWorkspaceService(dir)
	move := &addressMove{}
	defer move.close()
	post := func(host, origin, op, key, body string, want int) string {
		r := httptest.NewRequest("POST", "http://"+host+"/_stillroom/address?op="+op, strings.NewReader(body))
		r.Header.Set("Origin", "http://"+origin)
		r.Header.Set("X-Stillroom-Token", key)
		w := httptest.NewRecorder()
		move.handler(http.NotFoundHandler(), host, service).ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%s: got %d, want %d", op, w.Code, want)
		}
		return w.Body.String()
	}
	post(deskHost, "other.example", "start", "", "", 403)
	keys := strings.Fields(post(deskHost, deskHost, "start", "", "", 200))
	if len(keys) != 2 || keys[0] == keys[1] {
		t.Fatal("expected separate capabilities")
	}
	saved, err := os.ReadFile(filepath.Join(dir, "before-address-"+workspaceRevision(fixture)+".json"))
	if err != nil || string(saved) != string(fixture) {
		t.Fatal("missing recovery copy")
	}
	post(previousHost, previousHost, "send", keys[0], "invalid", 403)
	post(previousHost, previousHost, "send", keys[1], "workspace", 200)
	post(deskHost, deskHost, "read", keys[0], "", 409)
	post(previousHost, previousHost, "finish", keys[1], "", 200)
	post(deskHost, deskHost, "read", keys[1], "", 403)
	for i := 0; i < 2; i++ {
		if post(deskHost, deskHost, "read&first", keys[0], "", 200) != "workspace" {
			t.Fatal("transfer could not be replayed after interruption")
		}
	}
	path := move.file.Name()
	post(deskHost, deskHost, "end", keys[0], "", 200)
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("temporary file left behind")
	}
	post(deskHost, deskHost, "read", keys[0], "", 410)
}
