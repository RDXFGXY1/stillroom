package main

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

type pageTransport func(*http.Request) (*http.Response, error)

func (p pageTransport) RoundTrip(req *http.Request) (*http.Response, error) { return p(req) }

func TestIndependentPageUpdate(t *testing.T) {
	folder := t.TempDir()
	u := &webUpdates{base: "1.0", automatic: true, folder: folder}
	var archive bytes.Buffer
	z := zip.NewWriter(&archive)
	for _, name := range []string{"index.html", "js/main.js", "js/updates.js", "css/tokens.css", "manifest.json", "update-config.json"} {
		w, err := z.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		io.WriteString(w, `{"version":"7.1"}`)
	}
	if err := z.Close(); err != nil {
		t.Fatal(err)
	}
	r := webRelease{Version: "7.1", Minimum: "9999", SHA256: digest(archive.Bytes()), Size: int64(archive.Len())}
	downloads := 0
	client := &http.Client{Transport: pageTransport(func(req *http.Request) (*http.Response, error) {
		var data []byte
		switch req.URL.String() {
		case webFeedURL:
			data, _ = json.Marshal(r)
		case "https://stillroom.nullstudio.org/updates/web-7.1.zip":
			downloads++
			data = archive.Bytes()
		default:
			t.Fatalf("unexpected request %s", req.URL)
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(bytes.NewReader(data)), ContentLength: int64(len(data))}, nil
	})}
	u.check(context.Background(), client)
	if u.required != "9999" || downloads != 0 || u.version() != "1.0" {
		t.Fatal("minimum launcher requirement ignored")
	}
	r.Minimum = "1"
	checksum := r.SHA256
	r.SHA256 = digest(nil)
	u.check(context.Background(), client)
	if u.version() != "1.0" {
		t.Fatal("corrupt package activated")
	}
	r.SHA256 = checksum
	u.check(context.Background(), client)
	if u.version() != "7.1" || u.required != "" {
		t.Fatal("compatible update not served")
	}
	root, err := os.OpenRoot(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	handler := applicationWithUpdates(root, "localhost", "1.0", nil, nil, u)
	for _, path := range []string{"/", "/js/main.js", "/_stillroom/health"} {
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, httptest.NewRequest("GET", "http://localhost"+path, nil))
		if rec.Code != 200 || !bytes.Contains(rec.Body.Bytes(), []byte("7.1")) {
			t.Fatalf("%s: %s", path, rec.Body.String())
		}
	}
	if err := u.setAuto(false); err != nil {
		t.Fatal(err)
	}
	next := startWebUpdates(folder, "1.0")
	defer next.cancel()
	if next.automatic || next.version() != "7.1" {
		t.Fatal("offline restart lost settings or update")
	}
	if err := os.WriteFile(filepath.Join(folder, "7.1.zip"), []byte("broken"), 0600); err != nil {
		t.Fatal(err)
	}
	fallback := startWebUpdates(folder, "1.0")
	defer fallback.cancel()
	if fallback.version() != "1.0" {
		t.Fatal("failed to restore built-in page")
	}
}
func TestManualLauncherLeavesPageAlone(t *testing.T) {
	plan := transactionFixture(t, false)
	plan.LauncherOnly = true
	tx, err := prepareTransaction(plan)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.cleanup()
	if err = tx.commit(nil); err != nil {
		t.Fatal(err)
	}
	for name, want := range map[string]string{plan.Executable: "new exe", filepath.Join(plan.Assets, "index.html"): "old page"} {
		data, err := os.ReadFile(name)
		if err != nil || string(data) != want {
			t.Fatal(name, err)
		}
	}
}
func TestBuiltWebPackage(t *testing.T) {
	raw, err := os.ReadFile("../web-update.json")
	if err != nil {
		t.Fatal(err)
	}
	var r webRelease
	if err = json.Unmarshal(raw, &r); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile("../docs/updates/web-" + r.Version + ".zip")
	if os.IsNotExist(err) {
		t.Skip("run scripts/build-page-update.py to check a local package")
	}
	if err != nil {
		t.Fatal(err)
	}
	if _, err = readWebBundle(r, data); err != nil {
		t.Fatal(err)
	}
}
