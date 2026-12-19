package main

import (
	"archive/zip"
	"context"
	"crypto/sha256"
	"debug/pe"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

var launcherVersion = "2.9.4" // Release builds use launcher/VERSION.
var updateFeedURL = "https://raw.githubusercontent.com/RDXFGXY1/stillroom/main/update.json"

const repositoryURL = "https://github.com/RDXFGXY1/stillroom"
const maxUpdateBytes int64 = 64 << 20
const maxUnpackedBytes uint64 = 128 << 20

type windowsRelease struct {
	Format  int    `json:"format"`
	Version string `json:"version"`
	URL     string `json:"url"`
	SHA256  string `json:"sha256"`
	Size    int64  `json:"size"`
}
type appRelease struct {
	Schema     int            `json:"schema_version"`
	Version    string         `json:"version"`
	Title      string         `json:"title"`
	Changes    []string       `json:"changes"`
	ReleaseURL string         `json:"release_url"`
	Windows    windowsRelease `json:"windows"`
}

func versionNumbers(value string) ([4]uint64, error) {
	var result [4]uint64
	parts := strings.Split(strings.TrimPrefix(value, "v"), ".")
	if len(parts) < 1 || len(parts) > 4 {
		return result, errors.New("Invalid release version")
	}
	for i, part := range parts {
		if part == "" {
			return result, errors.New("Invalid release version")
		}
		for _, c := range part {
			if c < '0' || c > '9' {
				return result, errors.New("Invalid release version")
			}
		}
		n, err := strconv.ParseUint(part, 10, 16)
		if err != nil {
			return result, errors.New("Invalid release version")
		}
		result[i] = n
	}
	return result, nil
}
func newerVersion(candidate, current string) bool {
	a, err := versionNumbers(candidate)
	if err != nil {
		return false
	}
	b, err := versionNumbers(current)
	if err != nil {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return a[i] > b[i]
		}
	}
	return false
}
func validateAppRelease(release appRelease) (appRelease, error) {
	if release.Schema != 1 {
		return release, errors.New("Unsupported update feed format")
	}
	if _, err := versionNumbers(release.Version); err != nil {
		return release, err
	}
	release.Version = strings.TrimPrefix(release.Version, "v")
	if len(release.Title) > 160 || len(release.Changes) < 1 || len(release.Changes) > 30 {
		return release, errors.New("Invalid release notes")
	}
	for _, line := range release.Changes {
		if strings.TrimSpace(line) == "" || len(line) > 2000 {
			return release, errors.New("Invalid release notes")
		}
	}
	if release.Title == "" {
		release.Title = "Stillroom " + release.Version
	}
	if release.ReleaseURL != "" && release.ReleaseURL != repositoryURL+"/releases/tag/v"+release.Version {
		return release, errors.New("The release link is outside the Stillroom repository")
	}
	if release.Windows.Version == "" {
		return release, nil
	} // Older feeds announce extension updates only.
	w := release.Windows
	if w.Format != 1 || w.Version != release.Version {
		return release, errors.New("The Windows update format or version is invalid")
	}
	if w.URL != repositoryURL+"/releases/download/v"+w.Version+"/Stillroom-Update-x64.zip" {
		return release, errors.New("The Windows update must be a Stillroom GitHub release asset")
	}
	if w.Size < 1 || w.Size > maxUpdateBytes {
		return release, errors.New("The Windows update size is invalid")
	}
	checksum, err := hex.DecodeString(w.SHA256)
	if err != nil || len(checksum) != sha256.Size {
		return release, errors.New("The Windows update checksum is invalid")
	}
	release.Windows.SHA256 = strings.ToLower(w.SHA256)
	return release, nil
}
func updateHTTPClient(timeout time.Duration) *http.Client {
	return &http.Client{Timeout: timeout, CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) > 5 {
			return errors.New("Too many GitHub redirects")
		}
		u := req.URL
		if u.Scheme != "https" || u.User != nil || u.Port() != "" {
			return errors.New("Unsafe update redirect")
		}
		if u.Hostname() == "release-assets.githubusercontent.com" {
			return nil
		}
		if u.Hostname() == "github.com" && strings.HasPrefix(u.Path, "/RDXFGXY1/stillroom/releases/download/") {
			return nil
		}
		return errors.New("The update redirected outside GitHub release storage")
	}}
}
func updateRequest(ctx context.Context, address string) (*http.Request, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Stillroom/"+launcherVersion)
	req.Header.Set("Cache-Control", "no-cache")
	req.Header.Set("Accept", "application/json")
	return req, nil
}
func fetchAppRelease(ctx context.Context, client *http.Client, address string) (appRelease, error) {
	var release appRelease
	req, err := updateRequest(ctx, address)
	if err != nil {
		return release, err
	}
	response, err := client.Do(req)
	if err != nil {
		return release, err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return release, fmt.Errorf("GitHub returned HTTP %d", response.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(response.Body, 65537))
	if err != nil {
		return release, err
	}
	if len(data) > 65536 {
		return release, errors.New("The update feed is too large")
	}
	if err = json.Unmarshal(data, &release); err != nil {
		return release, errors.New("The update feed contains invalid JSON")
	}
	return validateAppRelease(release)
}
func hashFile(path string) (string, error) {
	file, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer file.Close()
	h := sha256.New()
	if _, err = io.Copy(h, file); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}
func downloadUpdate(ctx context.Context, client *http.Client, release windowsRelease, destination string, progress func(int)) error {
	if _, err := url.ParseRequestURI(release.URL); err != nil {
		return err
	}
	req, err := updateRequest(ctx, release.URL)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/octet-stream")
	response, err := client.Do(req)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("Update download returned HTTP %d", response.StatusCode)
	}
	if response.ContentLength > maxUpdateBytes || (response.ContentLength >= 0 && response.ContentLength != release.Size) {
		return errors.New("The downloaded update size does not match the release")
	}
	file, err := os.OpenFile(destination, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	ok := false
	defer func() {
		file.Close()
		if !ok {
			_ = os.Remove(destination)
		}
	}()
	h := sha256.New()
	writer := io.MultiWriter(file, h)
	buffer := make([]byte, 64<<10)
	var total int64
	last := -1
	for {
		n, readErr := response.Body.Read(buffer)
		if n > 0 {
			total += int64(n)
			if total > release.Size || total > maxUpdateBytes {
				return errors.New("The downloaded update is too large")
			}
			if _, err = writer.Write(buffer[:n]); err != nil {
				return err
			}
			percent := int(total * 100 / release.Size)
			if percent != last && progress != nil {
				progress(percent)
				last = percent
			}
		}
		if readErr == io.EOF {
			break
		}
		if readErr != nil {
			return readErr
		}
	}
	if total != release.Size || hex.EncodeToString(h.Sum(nil)) != release.SHA256 {
		return errors.New("The update failed its SHA-256 verification. Nothing was installed")
	}
	if err = file.Sync(); err != nil {
		return err
	}
	ok = true
	return nil
}

type stagedFile struct {
	Path   string `json:"path"`
	SHA256 string `json:"sha256"`
	Size   int64  `json:"size"`
}
type stagedUpdate struct {
	Version string       `json:"version"`
	Files   []stagedFile `json:"files"`
}

func validUpdatePath(name string) bool {
	if !fs.ValidPath(name) || strings.ContainsAny(name, "\\:\x00") {
		return false
	}
	for _, part := range strings.Split(name, "/") {
		if strings.HasPrefix(part, ".") || strings.TrimRight(part, " .") != part {
			return false
		}
		base := strings.ToUpper(strings.SplitN(part, ".", 2)[0])
		if base == "CON" || base == "PRN" || base == "AUX" || base == "NUL" || (len(base) == 4 && (strings.HasPrefix(base, "COM") || strings.HasPrefix(base, "LPT")) && base[3] >= '1' && base[3] <= '9') {
			return false
		}
	}
	if name == "Stillroom.exe" || name == "README.md" || name == "GO-LICENSE.txt" || name == "update-manifest.json" {
		return true
	}
	if strings.HasPrefix(name, "site/") && !strings.HasPrefix(name, "site/wallpapers/") {
		return allowedAsset(strings.TrimPrefix(name, "site/"))
	}
	return false
}
func stageUpdate(archivePath, destination, version string) (stagedUpdate, error) {
	result := stagedUpdate{Version: version}
	archive, err := zip.OpenReader(archivePath)
	if err != nil {
		return result, err
	}
	defer archive.Close()
	if len(archive.File) < 4 || len(archive.File) > 512 {
		return result, errors.New("The update archive has an invalid file count")
	}
	if err = os.Mkdir(destination, 0700); err != nil {
		return result, err
	}
	root, err := os.OpenRoot(destination)
	if err != nil {
		return result, err
	}
	defer root.Close()
	seen := map[string]bool{}
	var total uint64
	for _, entry := range archive.File {
		if !validUpdatePath(entry.Name) || entry.FileInfo().IsDir() || !entry.Mode().IsRegular() {
			return result, fmt.Errorf("Unsafe update file: %s", entry.Name)
		}
		key := strings.ToLower(entry.Name)
		if seen[key] {
			return result, errors.New("Duplicate or case-colliding update file")
		}
		seen[key] = true
		total += entry.UncompressedSize64
		if total > maxUnpackedBytes || entry.UncompressedSize64 > maxUnpackedBytes {
			return result, errors.New("The unpacked update is too large")
		}
		if err = root.MkdirAll(filepath.Dir(filepath.FromSlash(entry.Name)), 0700); err != nil {
			return result, err
		}
		out, err := root.OpenFile(filepath.FromSlash(entry.Name), os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err != nil {
			return result, err
		}
		in, err := entry.Open()
		if err != nil {
			out.Close()
			return result, err
		}
		h := sha256.New()
		count, copyErr := io.Copy(io.MultiWriter(out, h), io.LimitReader(in, int64(entry.UncompressedSize64)+1))
		in.Close()
		syncErr := out.Sync()
		closeErr := out.Close()
		if copyErr != nil {
			return result, copyErr
		}
		if syncErr != nil {
			return result, syncErr
		}
		if closeErr != nil {
			return result, closeErr
		}
		if uint64(count) != entry.UncompressedSize64 {
			return result, errors.New("Invalid unpacked file size")
		}
		if entry.Name != "update-manifest.json" {
			result.Files = append(result.Files, stagedFile{Path: entry.Name, SHA256: hex.EncodeToString(h.Sum(nil)), Size: count})
		}
	}
	for _, required := range []string{"Stillroom.exe", "GO-LICENSE.txt", "update-manifest.json", "site/index.html", "site/js/main.js", "site/css/tokens.css", "site/manifest.json", "site/update-config.json"} {
		if !seen[strings.ToLower(required)] {
			return result, fmt.Errorf("The update is missing %s", required)
		}
	}
	meta, err := root.ReadFile("update-manifest.json")
	if err != nil {
		return result, err
	}
	var embedded struct {
		WebVersion string `json:"webVersion"`
		Format     int    `json:"format"`
		Version    string `json:"version"`
	}
	if json.Unmarshal(meta, &embedded) != nil || embedded.Format != 1 || embedded.Version != version {
		return result, errors.New("The package format or version does not match the release")
	}
	manifest, err := root.ReadFile("site/manifest.json")
	if err != nil {
		return result, err
	}
	var site struct {
		Version string `json:"version"`
	}
	if embedded.WebVersion == "" {
		embedded.WebVersion = version
	}
	_, verErr := versionNumbers(embedded.WebVersion)
	if json.Unmarshal(manifest, &site) != nil || verErr != nil || site.Version != embedded.WebVersion {
		return result, errors.New("The website version does not match the release")
	}
	executable, err := pe.Open(filepath.Join(destination, "Stillroom.exe"))
	if err != nil {
		return result, errors.New("The update does not contain a valid Windows executable")
	}
	defer executable.Close()
	if executable.Machine != pe.IMAGE_FILE_MACHINE_AMD64 {
		return result, errors.New("This update is not for Windows x64")
	}
	return result, nil
}
