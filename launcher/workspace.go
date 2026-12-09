package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

const maxWorkspaceBytes = 128 << 20

type workspaceSnapshot struct {
	Format         string                       `json:"format"`
	Version        int                          `json:"version"`
	CreatedAt      string                       `json:"createdAt"`
	ExcludedVideos int                          `json:"excludedVideos"`
	Stores         map[string][]json.RawMessage `json:"stores"`
}
type workspaceService struct {
	mu            sync.Mutex
	folder, token string
}

func newWorkspaceService(folder string) *workspaceService {
	var key [32]byte
	if _, err := rand.Read(key[:]); err != nil {
		panic(err)
	}
	return &workspaceService{folder: folder, token: hex.EncodeToString(key[:])}
}
func workspaceFolder() string {
	base, err := os.UserCacheDir()
	if err != nil {
		return ""
	}
	return filepath.Join(base, "Stillroom", "workspace")
}
func validateWorkspace(data []byte) (workspaceSnapshot, error) {
	var snapshot workspaceSnapshot
	if len(data) > maxWorkspaceBytes || json.Unmarshal(data, &snapshot) != nil || snapshot.Format != "stillroom-backup" || snapshot.Version != 2 {
		return snapshot, errors.New("Invalid workspace backup")
	}
	if _, err := time.Parse(time.RFC3339, snapshot.CreatedAt); err != nil || snapshot.ExcludedVideos < 0 {
		return snapshot, errors.New("Invalid workspace timestamp")
	}
	for _, store := range []string{"modules", "nodes", "tasks", "subtasks", "deadlines", "blocks", "inbox", "sessions", "blobs", "settings"} {
		records, exists := snapshot.Stores[store]
		if !exists || len(records) > 100000 {
			return snapshot, errors.New("Invalid workspace stores")
		}
		keys := make(map[string]bool, len(records))
		field := "id"
		if store == "settings" {
			field = "key"
		}
		for _, record := range records {
			var values map[string]json.RawMessage
			var key string
			if json.Unmarshal(record, &values) != nil || json.Unmarshal(values[field], &key) != nil || key == "" || keys[key] {
				return snapshot, errors.New("Invalid or duplicate workspace record")
			}
			keys[key] = true
		}
	}
	return snapshot, nil
}
func workspaceRevision(data []byte) string {
	if len(data) == 0 {
		return "empty"
	}
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}
func (w *workspaceService) load() ([]byte, error) {
	if w.folder == "" {
		return nil, errors.New("Windows workspace folder is unavailable")
	}
	file, err := os.Open(filepath.Join(w.folder, "latest.json"))
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maxWorkspaceBytes+1))
	if err != nil {
		return nil, err
	}
	if _, err = validateWorkspace(data); err != nil {
		return nil, err
	}
	return data, nil
}
func atomicWorkspaceFile(folder, name string, data []byte) error {
	file, err := os.CreateTemp(folder, "workspace-*.tmp")
	if err != nil {
		return err
	}
	temporary := file.Name()
	defer os.Remove(temporary)
	if _, err = file.Write(data); err != nil {
		file.Close()
		return err
	}
	if err = file.Sync(); err != nil {
		file.Close()
		return err
	}
	if err = file.Close(); err != nil {
		return err
	}
	return os.Rename(temporary, filepath.Join(folder, name))
}
func (w *workspaceService) serve(response http.ResponseWriter, request *http.Request) {
	response.Header().Set("Content-Type", "application/json")
	response.Header().Set("Cache-Control", "no-store")
	if request.Method != "GET" && request.Method != "POST" {
		response.Header().Set("Allow", "GET, POST")
		http.Error(response, "Method not allowed", 405)
		return
	}
	if request.Method == "POST" || request.URL.Path == "/_stillroom/workspace/snapshot" {
		if request.Header.Get("X-Stillroom-Token") != w.token {
			http.Error(response, "Open the workspace in Stillroom", 403)
			return
		}
	}
	if request.Method == "POST" && (request.Header.Get("Origin") != "http://"+request.Host || request.Header.Get("Content-Type") != "application/json") {
		http.Error(response, "Same-origin JSON required", 403)
		return
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	previous, err := w.load()
	if err != nil {
		http.Error(response, "The saved Windows workspace could not be read; it has been kept intact", 500)
		return
	}
	if request.Method == "POST" {
		if request.URL.Path != "/_stillroom/workspace" {
			http.NotFound(response, request)
			return
		}
		if request.Header.Get("If-Match") != workspaceRevision(previous) {
			http.Error(response, "Another browser saved a newer workspace. Reload before saving again", 409)
			return
		}
		data, err := io.ReadAll(http.MaxBytesReader(response, request.Body, maxWorkspaceBytes))
		if err != nil {
			http.Error(response, "Workspace backup exceeds 128 MB", 413)
			return
		}
		if _, err = validateWorkspace(data); err != nil {
			http.Error(response, err.Error(), 400)
			return
		}
		if err = os.MkdirAll(w.folder, 0700); err == nil && len(previous) > 0 {
			err = atomicWorkspaceFile(w.folder, "previous.json", previous)
		}
		if err == nil {
			err = atomicWorkspaceFile(w.folder, "latest.json", data)
		}
		if err != nil {
			http.Error(response, "Could not save the recovery copy on this computer", 500)
			return
		}
		previous = data
	}
	if request.URL.Path == "/_stillroom/workspace/snapshot" {
		if len(previous) == 0 {
			http.NotFound(response, request)
			return
		}
		_, _ = response.Write(previous)
		return
	}
	var snapshot workspaceSnapshot
	if len(previous) > 0 {
		snapshot, _ = validateWorkspace(previous)
	}
	_ = json.NewEncoder(response).Encode(map[string]any{"token": w.token, "available": len(previous) > 0, "revision": workspaceRevision(previous), "savedAt": snapshot.CreatedAt, "tasks": len(snapshot.Stores["tasks"]), "notes": len(snapshot.Stores["nodes"]), "modules": len(snapshot.Stores["modules"])})
}
