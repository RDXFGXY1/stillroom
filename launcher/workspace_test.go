package main

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func workspaceFixture() []byte {
	stores := map[string]any{}
	for _, name := range []string{"modules", "nodes", "tasks", "subtasks", "deadlines", "blocks", "inbox", "sessions", "blobs", "settings"} {
		stores[name] = []any{}
	}
	stores["tasks"] = []any{map[string]string{"id": "task", "title": "Saved task", "status": "todo"}}
	data, _ := json.Marshal(map[string]any{"format": "stillroom-backup", "version": 2, "createdAt": "2026-12-09T12:00:00Z", "stores": stores})
	return data
}
func TestWorkspaceProtectedPersistenceAndConflicts(t *testing.T) {
	folder := filepath.Join(t.TempDir(), "user-data")
	service := newWorkspaceService(folder)
	send := func(path, method, token, revision string, data []byte) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "http://127.0.0.1:4174"+path, bytes.NewReader(data))
		r.Header.Set("Origin", "http://127.0.0.1:4174")
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-Stillroom-Token", token)
		r.Header.Set("If-Match", revision)
		w := httptest.NewRecorder()
		service.serve(w, r)
		return w
	}
	snapshot := workspaceFixture()
	if send("/_stillroom/workspace", "POST", "wrong", "empty", snapshot).Code != 403 {
		t.Fatal("unauthorized write")
	}
	if send("/_stillroom/workspace/snapshot", "GET", "wrong", "", nil).Code != 403 {
		t.Fatal("unauthorized read")
	}
	if send("/_stillroom/workspace", "POST", service.token, "empty", snapshot).Code != 200 {
		t.Fatal("first save failed")
	}
	if send("/_stillroom/workspace", "POST", service.token, "empty", snapshot).Code != 409 {
		t.Fatal("stale profile overwrote backup")
	}
	loaded := send("/_stillroom/workspace/snapshot", "GET", service.token, "", nil)
	if loaded.Code != 200 || !bytes.Equal(loaded.Body.Bytes(), snapshot) {
		t.Fatal("saved workspace changed")
	}
	if send("/_stillroom/workspace", "POST", service.token, workspaceRevision(snapshot), []byte(`{"format":"invalid"}`)).Code != 400 {
		t.Fatal("invalid backup accepted")
	}
	if send("/_stillroom/workspace", "POST", service.token, workspaceRevision(snapshot), snapshot).Code != 200 {
		t.Fatal("replacement failed")
	}
	previous, err := os.ReadFile(filepath.Join(folder, "previous.json"))
	if err != nil || !bytes.Equal(previous, snapshot) {
		t.Fatal("previous recovery copy missing")
	}
	fresh := newWorkspaceService(folder)
	data, err := fresh.load()
	if err != nil || !bytes.Equal(data, snapshot) {
		t.Fatal("app restart lost data")
	}
}
func TestWorkspaceCorruptionIsPreserved(t *testing.T) {
	folder := t.TempDir()
	file := filepath.Join(folder, "latest.json")
	if os.WriteFile(file, []byte("corrupt-but-preserve"), 0600) != nil {
		t.Fatal("fixture")
	}
	service := newWorkspaceService(folder)
	request := httptest.NewRequest("GET", "http://127.0.0.1:4174/_stillroom/workspace", nil)
	response := httptest.NewRecorder()
	service.serve(response, request)
	if response.Code != 500 {
		t.Fatal("corruption was hidden")
	}
	data, _ := os.ReadFile(file)
	if string(data) != "corrupt-but-preserve" {
		t.Fatal("corruption was overwritten")
	}
}
