package main

import (
	"archive/zip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func digest(data []byte) string { hash := sha256.Sum256(data); return hex.EncodeToString(hash[:]) }
func releaseFixture() appRelease {
	return appRelease{Schema: 1, Version: "2.2.1", Title: "A calmer workspace", Changes: []string{"An improvement"}, ReleaseURL: repositoryURL + "/releases/tag/v2.2.1", Windows: windowsRelease{Format: 1, Version: "2.2.1", URL: repositoryURL + "/releases/download/v2.2.1/Stillroom-Update-x64.zip", SHA256: strings.Repeat("a", 64), Size: 100}}
}
func TestNativeUpdateVersionAndRepositoryValidation(t *testing.T) {
	for _, pair := range [][2]string{{"2.10.0", "2.9.9"}, {"2.2.0.1", "2.2"}, {"v2.3", "2.2.9"}} {
		if !newerVersion(pair[0], pair[1]) {
			t.Fatal("numeric version comparison failed", pair)
		}
	}
	for _, bad := range []string{"2.2-beta", "2..1", "2.70000", "", "2.2.0.0.1"} {
		if _, err := versionNumbers(bad); err == nil {
			t.Fatal("invalid version accepted", bad)
		}
	}
	if _, err := validateAppRelease(releaseFixture()); err != nil {
		t.Fatal(err)
	}
	mutations := []func(*appRelease){func(r *appRelease) { r.Windows.URL = "https://evil.example/Stillroom.exe" }, func(r *appRelease) {
		r.Windows.URL = strings.Replace(r.Windows.URL, "stillroom/", "stillroom-other/", 1)
	}, func(r *appRelease) { r.Windows.SHA256 = "not a checksum" }, func(r *appRelease) { r.Windows.Size = maxUpdateBytes + 1 }, func(r *appRelease) { r.Windows.Version = "9.0" }, func(r *appRelease) { r.Windows.Format = 2 }, func(r *appRelease) { r.ReleaseURL = "javascript:alert(1)" }, func(r *appRelease) { r.Changes = nil }}
	for i, mutate := range mutations {
		release := releaseFixture()
		mutate(&release)
		if _, err := validateAppRelease(release); err == nil {
			t.Fatalf("unsafe release %d accepted", i)
		}
	}
}
func TestFeedErrorsAndRedirectBoundaries(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/valid":
			_ = json.NewEncoder(w).Encode(releaseFixture())
		case "/large":
			io.WriteString(w, strings.Repeat("x", 65537))
		case "/bad":
			io.WriteString(w, "not JSON")
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()
	if _, err := fetchAppRelease(context.Background(), server.Client(), server.URL+"/valid"); err != nil {
		t.Fatal(err)
	}
	for _, path := range []string{"/large", "/bad", "/missing"} {
		if _, err := fetchAppRelease(context.Background(), server.Client(), server.URL+path); err == nil {
			t.Fatal("bad feed accepted", path)
		}
	}
	client := updateHTTPClient(0)
	for _, address := range []string{"http://github.com/RDXFGXY1/stillroom/releases/download/v2.2.1/anything", "https://github.com/other/repo/file", "https://release-assets.githubusercontent.com.evil.example/file", "https://user:secret@release-assets.githubusercontent.com/file"} {
		u, _ := url.Parse(address)
		if client.CheckRedirect(&http.Request{URL: u}, nil) == nil {
			t.Fatal("unsafe redirect accepted", address)
		}
	}
	u, _ := url.Parse("https://release-assets.githubusercontent.com/github-production-release-asset/file?token=example")
	if err := client.CheckRedirect(&http.Request{URL: u}, nil); err != nil {
		t.Fatal("GitHub's release CDN was rejected", err)
	}
}
func TestDownloadVerifiesHashAndNeverKeepsCorruptPackage(t *testing.T) {
	data := []byte("a verified update package")
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { _, _ = w.Write(data) }))
	defer server.Close()
	for _, valid := range []bool{true, false} {
		release := windowsRelease{URL: server.URL, SHA256: digest(data), Size: int64(len(data))}
		if !valid {
			release.SHA256 = strings.Repeat("0", 64)
		}
		destination := filepath.Join(t.TempDir(), "package.zip")
		progress := 0
		err := downloadUpdate(context.Background(), server.Client(), release, destination, func(n int) { progress = n })
		if valid {
			if err != nil || progress != 100 {
				t.Fatal("valid update download failed", err)
			}
		} else {
			if err == nil {
				t.Fatal("checksum mismatch accepted")
			}
			if _, err = os.Stat(destination); !errors.Is(err, os.ErrNotExist) {
				t.Fatal("corrupt download was left on disk")
			}
		}
	}
}
func makeUpdateZIP(t *testing.T, extra map[string][]byte) string {
	t.Helper()
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	binary, err := os.ReadFile(exe)
	if err != nil {
		t.Fatal(err)
	}
	files := map[string][]byte{"Stillroom.exe": binary, "GO-LICENSE.txt": []byte("license"), "update-manifest.json": []byte(`{"format":1,"version":"2.2.1"}`), "site/manifest.json": []byte(`{"version":"2.2.1"}`), "site/index.html": []byte("<!doctype html>"), "site/js/main.js": []byte("export const ready=true;"), "site/css/tokens.css": []byte(":root{}"), "site/update-config.json": []byte(`{}`)}
	for name, data := range extra {
		files[name] = data
	}
	path := filepath.Join(t.TempDir(), "package.zip")
	file, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	writer := zip.NewWriter(file)
	for name, data := range files {
		entry, err := writer.CreateHeader(&zip.FileHeader{Name: name, Method: zip.Store})
		if err != nil {
			t.Fatal(err)
		}
		if _, err = entry.Write(data); err != nil {
			t.Fatal(err)
		}
	}
	if err = writer.Close(); err != nil {
		t.Fatal(err)
	}
	if err = file.Close(); err != nil {
		t.Fatal(err)
	}
	return path
}
func TestArchivePathBoundariesAndPackageVersion(t *testing.T) {
	for _, name := range []string{"../Stillroom.exe", "/Stillroom.exe", `site\js\main.js`, "site/js/../main.js", "site/js/CON.js", "site/fonts/font.ttf:stream", "site/js/main.js.", "site/wallpapers/video.mp4", "run.cmd", "site/.git/config"} {
		if validUpdatePath(name) {
			t.Fatal("unsafe archive name accepted", name)
		}
	}
	for _, extra := range []map[string][]byte{{"../escape.js": []byte("bad")}, {"site/js/Main.js": []byte("collision")}, {"update-manifest.json": []byte(`{"format":1,"version":"9.0"}`)}, {"site/manifest.json": []byte(`{"version":"1.0"}`)}} {
		if _, err := stageUpdate(makeUpdateZIP(t, extra), filepath.Join(t.TempDir(), "stage"), "2.2.1"); err == nil {
			t.Fatal("unsafe or incompatible archive accepted")
		}
	}
}
func TestStageChecksExecutableAndEveryExtractedFile(t *testing.T) {
	archive := makeUpdateZIP(t, nil)
	work := t.TempDir()
	stage := filepath.Join(work, "staged")
	staged, err := stageUpdate(archive, stage, "2.2.1")
	if err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(archive)
	if err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(filepath.Join(work, "package.zip"), data, 0600); err != nil {
		t.Fatal(err)
	}
	plan := updatePlan{Work: work, ArchiveSHA256: digest(data), Update: staged}
	if err = verifyStagedFiles(plan); err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(filepath.Join(stage, "site", "js", "main.js"), []byte("changed"), 0600); err != nil {
		t.Fatal(err)
	}
	if verifyStagedFiles(plan) == nil {
		t.Fatal("a changed staged executable or web file was accepted")
	}
	if _, err = stageUpdate(makeUpdateZIP(t, map[string][]byte{"Stillroom.exe": []byte("not a PE file")}), filepath.Join(t.TempDir(), "stage"), "2.2.1"); err == nil {
		t.Fatal("invalid Windows executable accepted")
	}
}
func transactionFixture(t *testing.T, flat bool) updatePlan {
	t.Helper()
	folder := t.TempDir()
	assets := filepath.Join(folder, "site")
	if flat {
		assets = folder
	}
	if err := os.MkdirAll(assets, 0700); err != nil {
		t.Fatal(err)
	}
	work := t.TempDir()
	stage := filepath.Join(work, "staged")
	contents := map[string]string{"Stillroom.exe": "new exe", "site/index.html": "new page", "site/js/main.js": "new module", "site/new-file.js": "not allowed"}
	delete(contents, "site/new-file.js")
	contents["site/css/new.css"] = "new CSS"
	var files []stagedFile
	for name, content := range contents {
		path := filepath.Join(stage, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(content), 0600); err != nil {
			t.Fatal(err)
		}
		files = append(files, stagedFile{Path: name, SHA256: digest([]byte(content)), Size: int64(len(content))})
	}
	plan := updatePlan{Executable: filepath.Join(folder, "Custom Stillroom.exe"), Assets: assets, Work: work, Update: stagedUpdate{Version: "2.2.1", Files: files}}
	for name, content := range map[string]string{plan.Executable: "old exe", filepath.Join(assets, "index.html"): "old page", filepath.Join(assets, "wallpapers", "saved.mp4"): "keep video", filepath.Join(assets, "user-notes.txt"): "keep notes"} {
		if err := os.MkdirAll(filepath.Dir(name), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(name, []byte(content), 0600); err != nil {
			t.Fatal(err)
		}
	}
	return plan
}
func TestFileTransactionUpdatesBothLayoutsAndPreservesUnrelatedData(t *testing.T) {
	for _, flat := range []bool{false, true} {
		plan := transactionFixture(t, flat)
		transaction, err := prepareTransaction(plan)
		if err != nil {
			t.Fatal(err)
		}
		if err = transaction.commit(nil); err != nil {
			t.Fatal(err)
		}
		transaction.cleanup()
		for path, want := range map[string]string{plan.Executable: "new exe", filepath.Join(plan.Assets, "index.html"): "new page", filepath.Join(plan.Assets, "wallpapers", "saved.mp4"): "keep video", filepath.Join(plan.Assets, "user-notes.txt"): "keep notes"} {
			got, err := os.ReadFile(path)
			if err != nil || string(got) != want {
				t.Fatalf("%s: got %q, want %q (%v)", path, got, want, err)
			}
		}
	}
}
func TestInstallFailureRollsBackOldFilesAndRemovesNewFiles(t *testing.T) {
	plan := transactionFixture(t, false)
	transaction, err := prepareTransaction(plan)
	if err != nil {
		t.Fatal(err)
	}
	defer transaction.cleanup()
	failed := errors.New("simulated replacement failure")
	err = transaction.commit(func(_ int, name string) error {
		if name == filepath.Base(plan.Executable) {
			return failed
		}
		return nil
	})
	if !errors.Is(err, failed) {
		t.Fatal("failure injection did not interrupt installation", err)
	}
	if err = transaction.rollback(); err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]string{plan.Executable: "old exe", filepath.Join(plan.Assets, "index.html"): "old page", filepath.Join(plan.Assets, "wallpapers", "saved.mp4"): "keep video"} {
		got, err := os.ReadFile(path)
		if err != nil || string(got) != want {
			t.Fatal("rollback lost original content", path, err)
		}
	}
	for _, path := range []string{filepath.Join(plan.Assets, "js", "main.js"), filepath.Join(plan.Assets, "css", "new.css")} {
		if _, err = os.Stat(path); !errors.Is(err, os.ErrNotExist) {
			t.Fatal("new update file survived rollback", path)
		}
	}
}

func TestInstallerRejectsRedirectedInstallationDirectories(t *testing.T) {
	plan := transactionFixture(t, false)
	outside := t.TempDir()
	if err := os.WriteFile(filepath.Join(outside, "main.js"), []byte("private file"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(plan.Assets, "js")); err != nil {
		t.Skip("Windows symlink creation unavailable: " + err.Error())
	}
	if transaction, err := prepareTransaction(plan); err == nil {
		transaction.cleanup()
		t.Fatal("redirected installation directory accepted")
	}
	if data, err := os.ReadFile(filepath.Join(outside, "main.js")); err != nil || string(data) != "private file" {
		t.Fatal("installer modified a file outside its asset root")
	}
}

func TestUpdatePlanRejectsCacheTargetsAndUnsafeFileRecords(t *testing.T) {
	cache := t.TempDir()
	work := filepath.Join(cache, "update-fixture")
	install := t.TempDir()
	plan := updatePlan{Format: 1, ParentPID: 1, Work: work, Executable: filepath.Join(install, "Stillroom.exe"), Assets: filepath.Join(install, "site"), Options: windowOptions{Port: defaultPort}, ArchiveSHA256: strings.Repeat("a", 64), Update: stagedUpdate{Version: "2.2.1"}}
	for _, name := range []string{"Stillroom.exe", "GO-LICENSE.txt", "site/index.html", "site/js/main.js", "site/css/tokens.css", "site/manifest.json", "site/update-config.json"} {
		plan.Update.Files = append(plan.Update.Files, stagedFile{Path: name, SHA256: strings.Repeat("b", 64), Size: 1})
	}
	helper := filepath.Join(work, "installer.exe")
	if err := validateUpdatePlan(plan, cache, helper); err != nil {
		t.Fatal(err)
	}
	bad := plan
	bad.Executable = filepath.Join(work, "Stillroom.exe")
	if validateUpdatePlan(bad, cache, helper) == nil {
		t.Fatal("installer was allowed to overwrite its own work directory")
	}
	bad = plan
	bad.Update.Files = append(append([]stagedFile(nil), plan.Update.Files...), stagedFile{Path: "../escape", SHA256: strings.Repeat("b", 64), Size: 1})
	if validateUpdatePlan(bad, cache, helper) == nil {
		t.Fatal("unsafe update plan accepted")
	}
}
func TestRestartRetainsQuietModeAndCustomAssetsWithoutChangingDefaultStartupCommand(t *testing.T) {
	plan := updatePlan{Options: windowOptions{Port: defaultPort}}
	if got := restartArguments(plan); !reflect.DeepEqual(got, []string{"--no-browser"}) {
		t.Fatal(got)
	}
	plan.Options = windowOptions{Port: 4190, StartHidden: true, ExplicitAssets: `C:\Study room\site`}
	want := []string{"--no-browser", "--start-hidden", "--assets", `C:\Study room\site`, "--port", "4190"}
	if got := restartArguments(plan); !reflect.DeepEqual(got, want) {
		t.Fatal(got)
	}
}
func TestNativeUpdateIncludesIncompleteBootstrapAndErrorCanBeRetried(t *testing.T) {
	u := nativeUpdater{siteVersion: "2.1.0"}
	release := releaseFixture()
	release.Version = launcherVersion
	release.Windows.Version = launcherVersion
	if !u.available(nativeUpdateStatus{Release: &release}) {
		t.Fatal("launcher-only bootstrap must offer to update old website files")
	}
	u.siteVersion = launcherVersion
	if u.available(nativeUpdateStatus{Release: &release}) {
		t.Fatal("equal versions must not repeatedly offer the same update")
	}
}
