package main

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// Trust the release record in our repository, never a URL supplied by a page.
const webFeedURL = "https://raw.githubusercontent.com/RDXFGXY1/stillroom/main/web-update.json"

type webRelease struct {
	Version string   `json:"version"`
	Minimum string   `json:"minimumLauncher"`
	Changes []string `json:"changes"`
	SHA256  string   `json:"sha256"`
	Size    int64    `json:"size"`
}
type webBundle struct {
	release webRelease
	files   map[string][]byte
}
type webUpdates struct {
	mu           sync.RWMutex
	folder, base string
	active       *webBundle
	required     string
	automatic    bool
	cancel       context.CancelFunc
	wake         chan struct{}
}

func (r webRelease) validate() error {
	if _, err := versionNumbers(r.Version); err != nil {
		return err
	}
	if _, err := versionNumbers(r.Minimum); err != nil {
		return err
	}
	if r.Size <= 0 || r.Size > maxUpdateBytes || len(r.SHA256) != 64 || len(r.Changes) > 30 {
		return errors.New("invalid web release")
	}
	return nil
}

// Read into an immutable snapshot. Never unpack paths or replace the executable,
// user files, or the original copy bundled with the launcher.
func readWebBundle(r webRelease, data []byte) (*webBundle, error) {
	if r.validate() != nil || int64(len(data)) != r.Size || fmt.Sprintf("%x", sha256.Sum256(data)) != r.SHA256 {
		return nil, errors.New("invalid web package")
	}
	z, err := zip.NewReader(bytes.NewReader(data), r.Size)
	if err != nil || len(z.File) > 512 {
		return nil, errors.New("invalid web archive")
	}
	b := &webBundle{release: r, files: map[string][]byte{}}
	remaining := int64(maxUnpackedBytes)
	for _, f := range z.File {
		if !validUpdatePath("site/"+f.Name) || !f.Mode().IsRegular() || b.files[f.Name] != nil || f.UncompressedSize64 > uint64(remaining) {
			return nil, errors.New("invalid web file")
		}
		input, err := f.Open()
		if err != nil {
			return nil, err
		}
		payload, err := io.ReadAll(io.LimitReader(input, int64(f.UncompressedSize64)+1))
		input.Close()
		if err != nil || uint64(len(payload)) != f.UncompressedSize64 {
			return nil, errors.New("damaged web file")
		}
		remaining -= int64(len(payload))
		b.files[f.Name] = payload
	}
	for _, name := range []string{"index.html", "js/main.js", "js/updates.js", "css/tokens.css", "manifest.json", "update-config.json"} {
		if len(b.files[name]) == 0 {
			return nil, fmt.Errorf("missing %s", name)
		}
	}
	var manifest struct{ Version string }
	if json.Unmarshal(b.files["manifest.json"], &manifest) != nil || manifest.Version != r.Version {
		return nil, errors.New("wrong web version")
	}
	return b, nil
}
func (u *webUpdates) snapshot() (*webBundle, string, bool) {
	u.mu.RLock()
	defer u.mu.RUnlock()
	return u.active, u.required, u.automatic
}
func (u *webUpdates) version() string {
	b, _, _ := u.snapshot()
	if b != nil {
		return b.release.Version
	}
	return u.base
}
func (u *webUpdates) setAuto(on bool) error {
	u.mu.Lock()
	defer u.mu.Unlock()
	if err := writeJSON(filepath.Join(u.folder, "automatic.json"), on); err != nil {
		return err
	}
	u.automatic = on
	if on {
		select {
		case u.wake <- struct{}{}:
		default:
		}
	}
	return nil
}
func startWebUpdates(folder, base string) *webUpdates {
	if os.MkdirAll(folder, 0700) != nil {
		return nil
	}
	ctx, cancel := context.WithCancel(context.Background())
	u := &webUpdates{base: base, folder: folder, automatic: true, cancel: cancel, wake: make(chan struct{}, 1)}
	if raw, err := os.ReadFile(filepath.Join(folder, "automatic.json")); err == nil {
		_ = json.Unmarshal(raw, &u.automatic)
	}
	var r webRelease
	raw, err := os.ReadFile(filepath.Join(folder, "active.json"))
	if err == nil && json.Unmarshal(raw, &r) == nil && r.validate() == nil && newerVersion(r.Version, base) && !newerVersion(r.Minimum, launcherVersion) {
		if data, err := os.ReadFile(filepath.Join(folder, r.Version+".zip")); err == nil {
			u.active, _ = readWebBundle(r, data)
		}
	}
	go func() {
		client := updateHTTPClient(90 * time.Second)
		defer client.CloseIdleConnections()
		tick := time.NewTicker(2 * time.Minute)
		defer tick.Stop()
		for {
			_, _, enabled := u.snapshot()
			if enabled {
				u.check(ctx, client)
			}
			select {
			case <-ctx.Done():
				return
			case <-u.wake:
			case <-tick.C:
			}
		}
	}()
	return u
}
func (u *webUpdates) check(ctx context.Context, client *http.Client) {
	req, err := updateRequest(ctx, webFeedURL)
	if err != nil {
		return
	}
	resp, err := client.Do(req)
	if err != nil {
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 65537))
	var r webRelease
	if err != nil || len(raw) > 65536 || json.Unmarshal(raw, &r) != nil || r.validate() != nil {
		return
	}
	needs := newerVersion(r.Version, u.version()) && newerVersion(r.Minimum, launcherVersion)
	u.mu.Lock()
	u.required = ""
	if needs {
		u.required = r.Minimum
	}
	u.mu.Unlock()
	if needs || !newerVersion(r.Version, u.version()) {
		return
	}
	work, err := os.MkdirTemp(u.folder, "incoming-")
	if err != nil {
		return
	}
	defer os.RemoveAll(work)
	file := filepath.Join(work, "web.zip")
	download := windowsRelease{URL: "https://stillroom.nullstudio.org/updates/web-" + r.Version + ".zip", SHA256: r.SHA256, Size: r.Size}
	if downloadUpdate(ctx, client, download, file, nil) != nil {
		return
	}
	data, err := os.ReadFile(file)
	if err != nil {
		return
	}
	b, err := readWebBundle(r, data)
	if err != nil {
		return
	}
	u.mu.Lock()
	defer u.mu.Unlock()
	if !u.automatic || ctx.Err() != nil {
		return
	}
	if os.Rename(file, filepath.Join(u.folder, r.Version+".zip")) != nil {
		return
	}
	record := filepath.Join(work, "active.json")
	if writeJSON(record, r) != nil || os.Rename(record, filepath.Join(u.folder, "active.json")) != nil {
		return
	}
	old := u.active
	u.active = b
	if old != nil {
		_ = os.Remove(filepath.Join(u.folder, old.release.Version+".zip"))
	}
}
