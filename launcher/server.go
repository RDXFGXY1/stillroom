package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

const applicationID = "stillroom-local-launcher"

type health struct {
	WebUpdates      bool     `json:"webUpdates,omitempty"`
	Automatic       bool     `json:"automatic"`
	Required        string   `json:"required,omitempty"`
	Changes         []string `json:"changes,omitempty"`
	App             string   `json:"app"`
	Version         string   `json:"version"`
	LauncherVersion string   `json:"launcher_version"`
}

type localServer struct {
	web     *webUpdates
	URL     string
	server  *http.Server
	legacy  *http.Server
	move    *addressMove
	root    *os.Root
	done    chan error
	discord *discordService
	music   *musicService
}

func findAssets(explicit, executable string) (string, error) {
	candidates := []string{explicit}
	if explicit == "" {
		folder := filepath.Dir(executable)
		candidates = []string{filepath.Join(folder, "site"), folder}
	}
	for _, candidate := range candidates {
		if candidate == "" {
			continue
		}
		valid := true
		for _, name := range []string{"index.html", "manifest.json", "js/main.js", "css/tokens.css"} {
			info, err := os.Stat(filepath.Join(candidate, filepath.FromSlash(name)))
			if err != nil || !info.Mode().IsRegular() {
				valid = false
				break
			}
		}
		if valid {
			return filepath.Abs(candidate)
		}
	}
	return "", errors.New("Stillroom's website files are missing. Extract the entire Windows ZIP, then open Stillroom.exe next to its site folder")
}

// Only application assets are served. Source checkouts may contain private files,
// Git metadata, or tools that must never be exposed by the local HTTP server.
func allowedAsset(name string) bool {
	if name == "" || strings.ContainsAny(name, "\\:\x00") || !fs.ValidPath(name) {
		return false
	}
	for _, part := range strings.Split(name, "/") {
		if strings.HasPrefix(part, ".") {
			return false
		}
	}
	switch name {
	case "index.html", "manifest.json", "update-config.json", "icon-16.png", "icon-48.png", "icon-128.png", "favicon.ico":
		return true
	}
	folder, _, found := strings.Cut(name, "/")
	if !found {
		return false
	}
	ext := strings.ToLower(path.Ext(name))
	switch folder {
	case "js":
		return ext == ".js"
	case "css":
		return ext == ".css"
	case "assets":
		return ext == ".svg" || ext == ".png" || ext == ".jpg" || ext == ".webp" || ext == ".ico"
	case "fonts":
		return ext == ".ttf" || ext == ".woff2" || ext == ".txt"
	case "vendor":
		return name == "vendor/js-yaml.min.js" || name == "vendor/js-yaml-LICENSE"
	case "wallpapers":
		return ext == ".mp4" || ext == ".webm"
	}
	return false
}

func newHandler(root *os.Root, host, version string, discord ...*discordService) http.Handler {
	var presence *discordService
	if len(discord) > 0 {
		presence = discord[0]
	}
	return newApplicationHandler(root, host, version, presence, nil)
}
func newApplicationHandler(root *os.Root, host, version string, discord *discordService, workspace *workspaceService, music ...*musicService) http.Handler {
	return applicationWithUpdates(root, host, version, discord, workspace, nil, music...)
}
func applicationWithUpdates(root *os.Root, host, version string, discord *discordService, workspace *workspaceService, web *webUpdates, music ...*musicService) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// An exact Host check prevents a public hostname from being rebound to this
		// loopback server. The launcher never listens on a LAN interface.
		if r.Host != host {
			http.Error(w, "This server is available only on its local address.", http.StatusForbidden)
			return
		}
		if origin := r.Header.Get("Origin"); origin != "" && origin != "http://"+host {
			http.Error(w, "Cross-origin requests are not supported.", http.StatusForbidden)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		w.Header().Set("Cache-Control", "no-cache")
		if r.URL.Path == "/_stillroom/chat" || r.URL.Path == "/_stillroom/plan" {
			servePip(w, r)
			return
		}
		if len(music) > 0 && music[0] != nil && (r.URL.Path == "/_stillroom/music" || strings.HasPrefix(r.URL.Path, "/_stillroom/music/")) {
			music[0].serve(w, r)
			return
		}
		if workspace != nil && (r.URL.Path == "/_stillroom/workspace" || r.URL.Path == "/_stillroom/workspace/snapshot") {
			workspace.serve(w, r)
			return
		}
		if r.URL.Path == "/_stillroom/discord" && discord != nil {
			discord.serve(w, r)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "This server is read-only.", http.StatusMethodNotAllowed)
			return
		}
		if r.URL.Path == "/_stillroom/health" {
			w.Header().Set("Content-Type", "application/json")
			if r.Method != http.MethodHead {
				state := health{App: applicationID, Version: version, LauncherVersion: launcherVersion}
				if web != nil {
					b, required, automatic := web.snapshot()
					state.WebUpdates = true
					state.Required = required
					state.Automatic = automatic
					if b != nil {
						state.Version = b.release.Version
						state.Changes = b.release.Changes
					}
				}
				_ = json.NewEncoder(w).Encode(state)
			}
			return
		}
		name := strings.TrimPrefix(r.URL.Path, "/")
		if name == "" {
			name = "index.html"
		}
		if !allowedAsset(name) {
			http.NotFound(w, r)
			return
		}
		if web != nil && !strings.HasPrefix(name, "wallpapers/") {
			if bundle, _, _ := web.snapshot(); bundle != nil {
				body, ok := bundle.files[name]
				if !ok {
					http.NotFound(w, r)
					return
				}
				switch path.Ext(name) {
				case ".js":
					w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
				case ".css":
					w.Header().Set("Content-Type", "text/css; charset=utf-8")
				}
				w.Header().Set("Cache-Control", "no-store")
				http.ServeContent(w, r, name, time.Time{}, bytes.NewReader(body))
				return
			}
		}
		// os.Root also prevents escapes through symlinks and Windows junctions.
		file, err := root.Open(filepath.FromSlash(name))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer file.Close()
		info, err := file.Stat()
		if err != nil || !info.Mode().IsRegular() {
			http.NotFound(w, r)
			return
		}
		// Explicit types keep ES modules and videos working on Windows regardless
		// of the machine's file-association registry entries.
		types := map[string]string{".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".ttf": "font/ttf", ".mp4": "video/mp4", ".webm": "video/webm"}
		if contentType := types[strings.ToLower(path.Ext(name))]; contentType != "" {
			w.Header().Set("Content-Type", contentType)
		}
		// ServeContent streams large videos and supports Range/HEAD requests.
		http.ServeContent(w, r, info.Name(), info.ModTime(), file)
	})
}

func startServer(folder string, port int, installed ...bool) (*localServer, error) {
	root, err := os.OpenRoot(folder)
	if err != nil {
		return nil, err
	}
	manifest, err := root.ReadFile("manifest.json")
	var meta struct {
		Version string `json:"version"`
	}
	if err == nil {
		err = json.Unmarshal(manifest, &meta)
	}
	if err != nil || meta.Version == "" {
		root.Close()
		return nil, errors.New("Stillroom's manifest.json is missing or invalid. Extract the complete Windows ZIP again")
	}
	listener, err := net.Listen("tcp4", net.JoinHostPort("127.0.0.1", strconv.Itoa(port)))
	if err != nil {
		root.Close()
		return nil, err
	}
	host := listener.Addr().String()
	discord := newDiscordService(discordConfigPath())
	go discord.run()
	music := newMusicService()
	workspace := newWorkspaceService(workspaceFolder())
	var web *webUpdates
	if len(installed) > 0 && installed[0] {
		if cache, err := updateCacheRoot(); err == nil {
			web = startWebUpdates(filepath.Join(cache, "web-"+installationKey(folder)), meta.Version)
		}
	}
	makeServer := func(host string) *http.Server {
		return &http.Server{Handler: applicationWithUpdates(root, host, meta.Version, discord, workspace, web, music), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 60 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16 << 10}
	}
	if port == defaultPort {
		host = deskHost
	}
	server := makeServer(host)
	local := &localServer{web: web, URL: "http://" + host, server: server, root: root, done: make(chan error, 1), discord: discord, music: music}
	if port == defaultPort {
		if old, err := net.Listen("tcp4", previousHost); err == nil {
			local.move = &addressMove{}
			local.legacy = makeServer(previousHost)
			local.legacy.Handler = local.move.handler(local.legacy.Handler, previousHost, workspace)
			server.Handler = local.move.handler(server.Handler, deskHost, workspace)
			go local.legacy.Serve(old)
		}
	}
	go func() {
		err := server.Serve(listener)
		if errors.Is(err, http.ErrServerClosed) {
			err = nil
		}
		local.done <- err
	}()
	return local, nil
}

func (s *localServer) close() {
	if s.web != nil {
		s.web.cancel()
	}
	if s.legacy != nil {
		s.legacy.Close()
		s.move.close()
	}
	if s.music != nil {
		s.music.close()
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if s.server.Shutdown(ctx) != nil {
		_ = s.server.Close()
	}
	s.discord.close()
	_ = s.root.Close()
}

func runningAt(address string) bool {
	client := &http.Client{Timeout: time.Second, Transport: &http.Transport{Proxy: nil}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	defer client.CloseIdleConnections()
	state, ok := launcherHealth(client, address)
	return ok && state.App == applicationID
}

// Browsers recognize .localhost even when Windows DNS does not. Dial the
// loopback IP directly and preserve the exact Host expected by the server.
func launcherHealth(client *http.Client, address string) (health, bool) {
	var state health
	target := address
	if address == "http://"+deskHost {
		target = "http://127.0.0.1:4175"
	}
	req, err := http.NewRequest("GET", target+"/_stillroom/health", nil)
	if err != nil {
		return state, false
	}
	if target != address {
		req.Host = deskHost
	}
	response, err := client.Do(req)
	if err != nil {
		return state, false
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return state, false
	}
	err = json.NewDecoder(http.MaxBytesReader(nil, response.Body, 4096)).Decode(&state)
	return state, err == nil
}

func addressFor(port int) string {
	if port == defaultPort {
		return "http://" + deskHost
	}
	return fmt.Sprintf("http://127.0.0.1:%d", port)
}
