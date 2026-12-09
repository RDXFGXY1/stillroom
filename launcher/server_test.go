package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func fixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	files := map[string]string{
		"index.html":          "<!doctype html><title>Stillroom</title>",
		"manifest.json":       `{"version":"2.1.0"}`,
		"update-config.json":  `{"repository":"RDXFGXY1/stillroom"}`,
		"js/main.js":          "export const ready = true;",
		"css/tokens.css":      ":root { color: white; }",
		"wallpapers/test.mp4": "0123456789abcdefghij",
		".git/config":         "not public", "node_modules/secret.js": "not public",
		"js/.private.js": "not public", "private.txt": "not public",
	}
	for name, content := range files {
		filename := filepath.Join(root, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(filename), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filename, []byte(content), 0600); err != nil {
			t.Fatal(err)
		}
	}
	return root
}

func handlerFor(t *testing.T) http.Handler {
	t.Helper()
	root, err := os.OpenRoot(fixture(t))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { root.Close() })
	return newHandler(root, "127.0.0.1:4174", "2.1.0")
}

func request(handler http.Handler, method, url string, headers map[string]string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, "http://127.0.0.1:4174"+url, nil)
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, req)
	return response
}

func TestApplicationAssetsAndStreaming(t *testing.T) {
	handler := handlerFor(t)
	for _, test := range []struct{ path, contentType string }{{"/", "text/html"}, {"/index.html", "text/html"}, {"/js/main.js", "text/javascript"}, {"/css/tokens.css", "text/css"}, {"/manifest.json", "application/json"}} {
		response := request(handler, "GET", test.path, nil)
		if response.Code != 200 || !strings.HasPrefix(response.Header().Get("Content-Type"), test.contentType) {
			t.Fatalf("%s: %d %s", test.path, response.Code, response.Header().Get("Content-Type"))
		}
	}
	rangeResponse := request(handler, "GET", "/wallpapers/test.mp4", map[string]string{"Range": "bytes=5-9"})
	if rangeResponse.Code != 206 || rangeResponse.Body.String() != "56789" || rangeResponse.Header().Get("Content-Range") != "bytes 5-9/20" {
		t.Fatalf("video range: %+v %q", rangeResponse.Result(), rangeResponse.Body.String())
	}
	head := request(handler, "HEAD", "/wallpapers/test.mp4", nil)
	if head.Code != 200 || head.Body.Len() != 0 || head.Header().Get("Content-Length") != "20" {
		t.Fatal("HEAD must describe a video without transferring it")
	}
	get := request(handler, "GET", "/js/main.js", nil)
	unchanged := request(handler, "GET", "/js/main.js", map[string]string{"If-Modified-Since": get.Header().Get("Last-Modified")})
	if unchanged.Code != 304 {
		t.Fatalf("expected revalidation, got %d", unchanged.Code)
	}
}

func TestPrivateFilesAndEscapesAreDenied(t *testing.T) {
	handler := handlerFor(t)
	for _, name := range []string{"/.git/config", "/node_modules/secret.js", "/private.txt", "/js/.private.js", "/js", "/wallpapers/", "/js/../manifest.json", "/js/%2e%2e/manifest.json", "/js/%5c..%5cprivate.js", "/js/main.js:secret", "/js//main.js", "/missing.html"} {
		if response := request(handler, "GET", name, nil); response.Code != 404 {
			t.Errorf("%s: got %d, want 404", name, response.Code)
		}
	}
}

func TestLoopbackOriginAndReadOnlyRequests(t *testing.T) {
	handler := handlerFor(t)
	req := httptest.NewRequest("GET", "http://rebound.example:4174/", nil)
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, req)
	if response.Code != 403 {
		t.Fatal("nonlocal Host accepted")
	}
	if response := request(handler, "GET", "/_stillroom/health", map[string]string{"Origin": "https://other.example"}); response.Code != 403 {
		t.Fatal("cross-origin request accepted")
	}
	if response := request(handler, "POST", "/index.html", nil); response.Code != 405 || response.Header().Get("Allow") != "GET, HEAD" {
		t.Fatal("write method accepted")
	}
	response = request(handler, "GET", "/_stillroom/health", nil)
	var state health
	if err := json.Unmarshal(response.Body.Bytes(), &state); err != nil || state.App != applicationID || state.Version != "2.1.0" {
		t.Fatal("health response invalid")
	}
}

func TestSymlinkCannotEscapeAssets(t *testing.T) {
	folder := fixture(t)
	out := filepath.Join(t.TempDir(), "outside.js")
	if err := os.WriteFile(out, []byte("secret"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(out, filepath.Join(folder, "js", "outside.js")); err != nil {
		t.Skip("Windows symlink creation is unavailable: " + err.Error())
	}
	root, err := os.OpenRoot(folder)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	if response := request(newHandler(root, "127.0.0.1:4174", "2.1.0"), "GET", "/js/outside.js", nil); response.Code != 404 {
		t.Fatal("symlink exposed a file outside the application folder")
	}
}

func TestServerStartupDetectionAndShutdown(t *testing.T) {
	local, err := startServer(fixture(t), 0)
	if err != nil {
		t.Fatal(err)
	}
	if !runningAt(local.URL) {
		t.Fatal("running launcher was not detected")
	}
	response, err := http.Get(local.URL + "/")
	if err != nil {
		t.Fatal(err)
	}
	_, err = io.Copy(io.Discard, response.Body)
	response.Body.Close()
	if err != nil || response.StatusCode != 200 {
		t.Fatal("site not available")
	}
	local.close()
	if runningAt(local.URL) {
		t.Fatal("server still running after shutdown")
	}
	other := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { io.WriteString(w, `{"app":"unrelated-service"}`) }))
	defer other.Close()
	if runningAt(other.URL) {
		t.Fatal("an unrelated server was identified as Stillroom")
	}
}

func TestAssetDiscoveryAndInvalidManifest(t *testing.T) {
	folder := fixture(t)
	found, err := findAssets(folder, "")
	if err != nil || found != folder {
		t.Fatal("explicit assets not found", err)
	}
	found, err = findAssets("", filepath.Join(folder, "Stillroom.exe"))
	if err != nil || found != folder {
		t.Fatal("sibling assets not found", err)
	}
	if _, err := findAssets(t.TempDir(), filepath.Join(folder, "Stillroom.exe")); err == nil {
		t.Fatal("an explicit missing folder must not silently fall back")
	}
	if err := os.WriteFile(filepath.Join(folder, "manifest.json"), []byte("invalid"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := startServer(folder, 0); err == nil {
		t.Fatal("invalid app manifest accepted")
	}
}
