package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

type nativeUpdateStatus struct {
	Phase                      string
	Release                    *appRelease
	Error                      string
	Progress                   int
	ShowResult, ReadyToRestart bool
}
type nativeUpdater struct {
	mu                  sync.Mutex
	status              nativeUpdateStatus
	options             windowOptions
	assets, siteVersion string
	ctx                 context.Context
	cancel              context.CancelFunc
	changed             func()
	client              *http.Client
	feed                string
}

func newNativeUpdater(options windowOptions, assets string, changed func()) *nativeUpdater {
	ctx, cancel := context.WithCancel(context.Background())
	u := &nativeUpdater{options: options, assets: assets, ctx: ctx, cancel: cancel, changed: changed, client: updateHTTPClient(2 * time.Minute), feed: updateFeedURL, status: nativeUpdateStatus{Phase: "idle"}}
	data, err := os.ReadFile(filepath.Join(assets, "manifest.json"))
	if err == nil {
		var meta struct {
			Version string `json:"version"`
		}
		if json.Unmarshal(data, &meta) == nil {
			u.siteVersion = meta.Version
		}
	}
	if data, err = os.ReadFile(updateResultPath(options.Executable)); err == nil {
		var result updateResult
		if json.Unmarshal(data, &result) == nil {
			u.status.Error = result.Error
			u.status.ShowResult = result.Error != ""
		}
		_ = os.Remove(updateResultPath(options.Executable))
	}
	return u
}
func (u *nativeUpdater) available(status nativeUpdateStatus) bool {
	return status.Release != nil && status.Release.Windows.Version != "" && (newerVersion(status.Release.Windows.Version, launcherVersion) || newerVersion(status.Release.Windows.Version, u.siteVersion))
}
func (u *nativeUpdater) snapshot(consume bool) nativeUpdateStatus {
	u.mu.Lock()
	defer u.mu.Unlock()
	result := u.status
	if consume && u.status.Phase == "idle" {
		u.status.ShowResult = false
	}
	return result
}
func (u *nativeUpdater) notify() {
	if u.changed != nil {
		u.changed()
	}
}
func (u *nativeUpdater) start() {
	go func() {
		cleanupOldUpdateWork()
		u.check(false)
		ticker := time.NewTicker(6 * time.Hour)
		defer ticker.Stop()
		for {
			select {
			case <-u.ctx.Done():
				return
			case <-ticker.C:
				u.check(false)
			}
		}
	}()
}

func cleanupOldUpdateWork() {
	cache, err := updateCacheRoot()
	if err != nil {
		return
	}
	entries, err := os.ReadDir(cache)
	if err != nil {
		return
	}
	for _, entry := range entries {
		work := filepath.Join(cache, entry.Name())
		if !entry.IsDir() || !validWork(cache, work) {
			continue
		}
		info, err := entry.Info()
		if err != nil || time.Since(info.ModTime()) < 24*time.Hour {
			continue
		}
		if data, err := os.ReadFile(filepath.Join(work, "plan.json")); err == nil {
			var plan updatePlan
			if json.Unmarshal(data, &plan) == nil && updateInProgress(plan.Executable) {
				continue
			}
		}
		cleanupUpdateWork(work)
	}
}
func (u *nativeUpdater) close() { u.cancel(); u.client.CloseIdleConnections() }
func (u *nativeUpdater) check(showResult bool) {
	u.mu.Lock()
	if u.status.Phase != "idle" {
		if u.status.Phase == "checking" {
			u.status.ShowResult = u.status.ShowResult || showResult
		}
		u.mu.Unlock()
		return
	}
	u.status.Phase = "checking"
	u.status.ShowResult = showResult
	u.status.Error = ""
	u.mu.Unlock()
	u.notify()
	go func() {
		ctx, cancel := context.WithTimeout(u.ctx, 20*time.Second)
		defer cancel()
		release, err := fetchAppRelease(ctx, u.client, u.feed)
		u.mu.Lock()
		u.status.Phase = "idle"
		if err != nil {
			u.status.Error = "Could not check GitHub: " + err.Error()
		} else {
			u.status.Release = &release
			u.status.Error = ""
		}
		u.mu.Unlock()
		u.notify()
	}()
}
func probeWritable(folder string) error {
	file, err := os.CreateTemp(folder, ".stillroom-write-check-")
	if err != nil {
		return err
	}
	name := file.Name()
	closeErr := file.Close()
	removeErr := os.Remove(name)
	return errors.Join(closeErr, removeErr)
}
func (u *nativeUpdater) install(hidden bool) {
	u.mu.Lock()
	if u.status.Phase != "idle" || !u.available(u.status) {
		u.mu.Unlock()
		return
	}
	release := *u.status.Release
	u.status.Phase = "downloading"
	u.status.Error = ""
	u.status.Progress = 0
	u.status.ShowResult = false
	u.mu.Unlock()
	u.notify()
	go func() {
		var work string
		fail := func(err error) {
			if work != "" {
				cleanupUpdateWork(work)
			}
			u.mu.Lock()
			u.status.Phase = "idle"
			u.status.Error = "The update was not installed: " + err.Error()
			u.status.ShowResult = true
			u.mu.Unlock()
			u.notify()
		}
		if err := probeWritable(filepath.Dir(u.options.Executable)); err != nil {
			fail(errors.New("The app folder is not writable. Move Stillroom to a folder you own and retry"))
			return
		}
		if err := probeWritable(u.assets); err != nil {
			fail(errors.New("The website folder is not writable"))
			return
		}
		cache, err := updateCacheRoot()
		if err != nil {
			fail(err)
			return
		}
		if err = os.MkdirAll(cache, 0700); err != nil {
			fail(err)
			return
		}
		work, err = os.MkdirTemp(cache, "update-")
		if err != nil {
			fail(err)
			return
		}
		archive := filepath.Join(work, "package.zip")
		err = downloadUpdate(u.ctx, u.client, release.Windows, archive, func(percent int) { u.mu.Lock(); u.status.Progress = percent; u.mu.Unlock(); u.notify() })
		if err != nil {
			fail(err)
			return
		}
		u.mu.Lock()
		u.status.Phase = "preparing"
		u.mu.Unlock()
		u.notify()
		staged, err := stageUpdate(archive, filepath.Join(work, "staged"), release.Windows.Version)
		if err != nil {
			fail(err)
			return
		}
		options := u.options
		options.StartHidden = hidden
		options.AutoOpen = false
		plan := updatePlan{Format: 1, ParentPID: os.Getpid(), Work: work, ArchiveSHA256: release.Windows.SHA256, Executable: options.Executable, Assets: u.assets, Options: options, Update: staged}
		if err = u.ctx.Err(); err != nil {
			fail(err)
			return
		}
		if err = startUpdateHelper(u.ctx, plan); err != nil {
			fail(err)
			return
		}
		u.mu.Lock()
		u.status.Phase = "restarting"
		u.status.ReadyToRestart = true
		u.mu.Unlock()
		u.notify()
	}()
}
func (status nativeUpdateStatus) caption(available bool) string {
	switch status.Phase {
	case "checking":
		return "Checking…"
	case "downloading":
		return fmt.Sprintf("Downloading %d%%", status.Progress)
	case "preparing":
		return "Verifying update…"
	case "restarting":
		return "Restarting…"
	}
	if available {
		return "Update available"
	}
	return "Check for updates"
}
