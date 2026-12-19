package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

type updatePlan struct {
	LauncherOnly  bool          `json:"launcherOnly,omitempty"`
	Format        int           `json:"format"`
	ParentPID     int           `json:"parent_pid"`
	Work          string        `json:"work"`
	ArchiveSHA256 string        `json:"archive_sha256"`
	Executable    string        `json:"executable"`
	Assets        string        `json:"assets"`
	Options       windowOptions `json:"options"`
	Update        stagedUpdate  `json:"update"`
}

func updateCacheRoot() (string, error) {
	folder, err := os.UserCacheDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(folder, "Stillroom", "updates"), nil
}
func inside(parent, child string) bool {
	relative, err := filepath.Rel(parent, child)
	return err == nil && relative != ".." && !strings.HasPrefix(relative, ".."+string(filepath.Separator)) && !filepath.IsAbs(relative)
}
func validWork(root, work string) bool {
	return filepath.IsAbs(work) && strings.EqualFold(filepath.Dir(filepath.Clean(work)), filepath.Clean(root)) && strings.HasPrefix(filepath.Base(work), "update-") && len(filepath.Base(work)) > 8
}
func cleanupUpdateWork(work string) {
	root, err := updateCacheRoot()
	info, statErr := os.Lstat(work)
	if err == nil && statErr == nil && info.IsDir() && info.Mode()&os.ModeSymlink == 0 && validWork(root, work) {
		_ = os.RemoveAll(work)
	}
}
func installationKey(executable string) string {
	sum := sha256.Sum256([]byte(strings.ToLower(filepath.Clean(executable))))
	return hex.EncodeToString(sum[:8])
}
func writeJSON(path string, value any) error {
	data, err := json.Marshal(value)
	if err != nil {
		return err
	}
	return os.WriteFile(path, data, 0600)
}
func validateUpdatePlan(plan updatePlan, cacheRoot, helper string) error {
	if plan.Format != 1 || plan.ParentPID < 1 || !validWork(cacheRoot, plan.Work) || !strings.EqualFold(filepath.Dir(helper), plan.Work) {
		return errors.New("Invalid updater work directory or parent process")
	}
	if !filepath.IsAbs(plan.Executable) || !filepath.IsAbs(plan.Assets) || inside(cacheRoot, plan.Executable) || inside(cacheRoot, plan.Assets) || !strings.EqualFold(filepath.Ext(plan.Executable), ".exe") {
		return errors.New("Invalid updater installation paths")
	}
	if plan.Options.Port < 1 || plan.Options.Port > 65535 {
		return errors.New("Invalid restart port")
	}
	if plan.Options.ExplicitAssets != "" && !strings.EqualFold(filepath.Clean(plan.Options.ExplicitAssets), filepath.Clean(plan.Assets)) {
		return errors.New("The restart website folder changed")
	}
	if _, err := versionNumbers(plan.Update.Version); err != nil {
		return err
	}
	checksum, err := hex.DecodeString(plan.ArchiveSHA256)
	if err != nil || len(checksum) != sha256.Size {
		return errors.New("Invalid update archive checksum")
	}
	if len(plan.Update.Files) < 6 || len(plan.Update.Files) > 512 {
		return errors.New("Invalid staged file count")
	}
	seen := map[string]bool{}
	for _, file := range plan.Update.Files {
		if !validUpdatePath(file.Path) || file.Path == "update-manifest.json" || seen[strings.ToLower(file.Path)] || file.Size < 0 || uint64(file.Size) > maxUnpackedBytes {
			return errors.New("Invalid staged update file")
		}
		seen[strings.ToLower(file.Path)] = true
		checksum, err := hex.DecodeString(file.SHA256)
		if err != nil || len(checksum) != sha256.Size {
			return errors.New("Invalid staged file checksum")
		}
	}
	for _, name := range []string{"stillroom.exe", "go-license.txt", "site/index.html", "site/js/main.js", "site/css/tokens.css", "site/manifest.json", "site/update-config.json"} {
		if !seen[name] {
			return errors.New("The update plan is incomplete")
		}
	}
	return nil
}
func verifyStagedFiles(plan updatePlan) error {
	archiveHash, err := hashFile(filepath.Join(plan.Work, "package.zip"))
	if err != nil || archiveHash != plan.ArchiveSHA256 {
		return errors.New("The update archive changed after verification")
	}
	root, err := os.OpenRoot(filepath.Join(plan.Work, "staged"))
	if err != nil {
		return err
	}
	defer root.Close()
	for _, entry := range plan.Update.Files {
		file, err := root.Open(filepath.FromSlash(entry.Path))
		if err != nil {
			return err
		}
		info, err := file.Stat()
		if err != nil || !info.Mode().IsRegular() || info.Size() != entry.Size {
			file.Close()
			return errors.New("A staged update file changed")
		}
		hash := sha256.New()
		_, err = io.Copy(hash, file)
		file.Close()
		if err != nil {
			return err
		}
		if hex.EncodeToString(hash.Sum(nil)) != entry.SHA256 {
			return errors.New("A staged update file failed verification")
		}
	}
	return nil
}

type targetRoot struct {
	root    *os.Root
	scratch string
}
type installedFile struct {
	target                *targetRoot
	name, backup, newFile string
	hadOld                bool
}
type fileTransaction struct {
	roots     map[string]*targetRoot
	files     []installedFile
	committed int
}

func targetFor(plan updatePlan, name string) (string, string) {
	if name == "Stillroom.exe" {
		return filepath.Dir(plan.Executable), filepath.Base(plan.Executable)
	}
	if strings.HasPrefix(name, "site/") {
		return plan.Assets, filepath.FromSlash(strings.TrimPrefix(name, "site/"))
	}
	return filepath.Dir(plan.Executable), name
}
func ensureParents(root *os.Root, name string) error {
	parent := filepath.Dir(name)
	if parent == "." {
		return nil
	}
	current := ""
	for _, part := range strings.Split(parent, string(filepath.Separator)) {
		current = filepath.Join(current, part)
		info, err := root.Lstat(current)
		if errors.Is(err, os.ErrNotExist) {
			if err = root.Mkdir(current, 0700); err != nil {
				return err
			}
		} else if err != nil {
			return err
		} else if !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
			return errors.New("The installation contains a redirected directory")
		}
	}
	return nil
}
func copyInto(root *os.Root, name string, source io.Reader) error {
	if err := ensureParents(root, name); err != nil {
		return err
	}
	out, err := root.OpenFile(name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	_, copyErr := io.Copy(out, source)
	syncErr := out.Sync()
	closeErr := out.Close()
	return errors.Join(copyErr, syncErr, closeErr)
}
func prepareTransaction(plan updatePlan) (*fileTransaction, error) {
	t := &fileTransaction{roots: map[string]*targetRoot{}}
	var token [8]byte
	if _, err := rand.Read(token[:]); err != nil {
		return nil, err
	}
	scratch := ".stillroom-update-" + hex.EncodeToString(token[:])
	stage, err := os.OpenRoot(filepath.Join(plan.Work, "staged"))
	if err != nil {
		return nil, err
	}
	defer stage.Close()
	entries := append([]stagedFile(nil), plan.Update.Files...)
	sort.Slice(entries, func(i, j int) bool {
		if entries[i].Path == "Stillroom.exe" {
			return false
		}
		if entries[j].Path == "Stillroom.exe" {
			return true
		}
		return entries[i].Path < entries[j].Path
	})
	fail := func(err error) (*fileTransaction, error) { t.cleanup(); return nil, err }
	for _, entry := range entries {
		if plan.LauncherOnly && strings.HasPrefix(entry.Path, "site/") {
			continue
		}
		folder, name := targetFor(plan, entry.Path)
		key := strings.ToLower(filepath.Clean(folder))
		target := t.roots[key]
		if target == nil {
			root, err := os.OpenRoot(folder)
			if err != nil {
				return fail(err)
			}
			target = &targetRoot{root: root, scratch: scratch}
			t.roots[key] = target
			if err = root.Mkdir(scratch, 0700); err != nil {
				return fail(err)
			}
		}
		if err = ensureParents(target.root, name); err != nil {
			return fail(err)
		}
		file := installedFile{target: target, name: name, backup: filepath.Join(scratch, "old", name), newFile: filepath.Join(scratch, "new", name)}
		info, statErr := target.root.Lstat(name)
		if statErr == nil {
			if !info.Mode().IsRegular() {
				return fail(errors.New("An installation file is redirected or not a regular file"))
			}
			old, err := target.root.Open(name)
			if err != nil {
				return fail(err)
			}
			err = copyInto(target.root, file.backup, old)
			old.Close()
			if err != nil {
				return fail(err)
			}
			file.hadOld = true
		} else if !errors.Is(statErr, os.ErrNotExist) {
			return fail(statErr)
		}
		in, err := stage.Open(filepath.FromSlash(entry.Path))
		if err != nil {
			return fail(err)
		}
		err = copyInto(target.root, file.newFile, in)
		in.Close()
		if err != nil {
			return fail(err)
		}
		t.files = append(t.files, file)
	}
	return t, nil
}
func (t *fileTransaction) commit(before func(int, string) error) error {
	for i, file := range t.files {
		if before != nil {
			if err := before(i, file.name); err != nil {
				return err
			}
		}
		if err := file.target.root.Rename(file.newFile, file.name); err != nil {
			return fmt.Errorf("Could not replace %s: %w", file.name, err)
		}
		t.committed = i + 1
	}
	return nil
}
func (t *fileTransaction) rollback() error {
	var failures []error
	for i := t.committed - 1; i >= 0; i-- {
		file := t.files[i]
		var err error
		if file.hadOld {
			err = file.target.root.Rename(file.backup, file.name)
		} else {
			err = file.target.root.Remove(file.name)
		}
		if err != nil {
			failures = append(failures, fmt.Errorf("Could not restore %s: %w", file.name, err))
		}
	}
	return errors.Join(failures...)
}
func (t *fileTransaction) cleanup() {
	for _, target := range t.roots {
		// This name is generated above; Root constrains the recursive removal to
		// the installation and never removes the website or user video folders.
		if strings.HasPrefix(target.scratch, ".stillroom-update-") && len(target.scratch) == 34 {
			_ = target.root.RemoveAll(target.scratch)
		}
		target.root.Close()
	}
}
func restartArguments(plan updatePlan) []string {
	args := []string{"--no-browser"}
	if plan.Options.StartHidden {
		args = append(args, "--start-hidden")
	}
	if plan.Options.ExplicitAssets != "" {
		args = append(args, "--assets", plan.Options.ExplicitAssets)
	}
	if plan.Options.Port != defaultPort {
		args = append(args, "--port", fmt.Sprint(plan.Options.Port))
	}
	return args
}
