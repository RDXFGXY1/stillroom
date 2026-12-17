package main

import (
	"bufio"
	"context"
	"crypto/sha256"
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

//go:embed music_worker.py
var workerScript string

// The optional Python archive is pinned to the tested upstream release.
const archiveDigest = "64dc23fcd1838b1c085d20b4e60c63add7d8847f93348f58f28dc91ddf9a07cf"

type extractorWorker struct {
	mu       sync.Mutex
	input    io.WriteCloser
	output   *bufio.Scanner
	stop     context.CancelFunc
	idle     *time.Timer
	disabled bool
}

func (w *extractorWorker) start(parent context.Context, tools map[string]string) bool {
	exe, err := os.Executable()
	if err != nil {
		return false
	}
	archive := filepath.Join(filepath.Dir(exe), "tools", "yt-dlp.pyz")
	data, err := os.ReadFile(archive)
	if err != nil || fmt.Sprintf("%x", sha256.Sum256(data)) != archiveDigest {
		return false
	}
	python := os.Getenv("STILLROOM_PYTHON")
	if python == "" {
		python, err = exec.LookPath("python")
	}
	if err != nil || !filepath.IsAbs(python) || strings.Contains(strings.ToLower(python), "pythonmanager") || strings.HasSuffix(strings.ToLower(filepath.Dir(python)), "\\python\\bin") {
		return false
	}
	// Avoid launching the Windows Store placeholder on PCs without Python.
	if strings.EqualFold(filepath.Base(filepath.Dir(python)), "WindowsApps") {
		versions, _ := filepath.Glob(filepath.Join(filepath.Dir(python), "PythonSoftwareFoundation.Python.3.*", "python.exe"))
		if len(versions) == 0 {
			return false
		}
		python = versions[len(versions)-1]
	}
	// A Python manager shim may try to download a runtime. Only use an
	// installed interpreter or an explicit Store runtime alias.
	if filepath.Separator == '\\' && !strings.Contains(strings.ToLower(python), "pythonsoftwarefoundation.python.3.") {
		if _, err := os.Stat(filepath.Join(filepath.Dir(python), "python3.dll")); err != nil {
			return false
		}
	}
	args := []string{"-I", "-S", "-u", "-c", workerScript, archive}
	for _, runtime := range []string{"deno", "node"} {
		if tools[runtime] != "" {
			args = append(args, runtime, tools[runtime])
			break
		}
	}
	ctx, cancel := context.WithCancel(parent)
	cmd := exec.CommandContext(ctx, python, args...)
	cmd.Env = append(os.Environ(), "PYTHON_MANAGER_AUTOMATIC_INSTALL=false")
	configureMusicCommand(cmd)
	in, err := cmd.StdinPipe()
	if err != nil {
		cancel()
		return false
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		in.Close()
		cancel()
		return false
	}
	if cmd.Start() != nil {
		in.Close()
		out.Close()
		cancel()
		return false
	}
	go func() { cmd.Wait() }()
	w.stop = cancel
	w.input = in
	w.output = bufio.NewScanner(out)
	w.output.Buffer(nil, 128<<10)
	return true
}

func (w *extractorWorker) reset() {
	if w.stop != nil {
		w.stop()
		w.stop = nil
		w.input.Close()
		w.output = nil
	}
}

// Both extraction slots can reuse Python, even when a different search
// result is being prepared. Fall back to the CLI if Python is unavailable.
func (m *musicService) resolveWithWorker(ctx context.Context, tools map[string]string, id string) []byte {
	if !musicVideoID.MatchString(id) {
		return nil
	}
	for i := range m.workers {
		w := &m.workers[i]
		if w.mu.TryLock() {
			defer w.mu.Unlock()
			return w.resolveLocked(m.ctx, ctx, tools, id)
		}
	}
	return nil
}

func (w *extractorWorker) resolveLocked(parent, ctx context.Context, tools map[string]string, id string) []byte {
	if w.disabled {
		return nil
	}
	if w.idle != nil {
		w.idle.Stop()
		w.idle = nil
	}
	if w.stop == nil && !w.start(parent, tools) {
		w.disabled = true
		return nil
	}
	interrupt := context.AfterFunc(ctx, w.stop)
	_, err := io.WriteString(w.input, id+"\n")
	ok := err == nil && w.output.Scan()
	if !interrupt() || !ok {
		w.reset()
		if ctx.Err() == nil {
			w.disabled = true
		}
		return nil
	}
	w.scheduleIdleLocked()
	var info musicInfo
	if json.Unmarshal(w.output.Bytes(), &info) != nil || info.ID != id || !musicStreamURL(info.URL) {
		w.reset()
		return nil
	}
	return append([]byte(nil), w.output.Bytes()...)
}

// Overlap Python imports with text search. No additional tracks are fetched.
func (m *musicService) warmExtractors() {
	tools := musicTools()
	for i := range m.workers {
		w := &m.workers[i]
		if !w.mu.TryLock() {
			continue
		}
		if !w.disabled && w.stop == nil && m.ctx.Err() == nil {
			if w.start(m.ctx, tools) {
				w.scheduleIdleLocked()
			} else {
				w.disabled = true
			}
		}
		w.mu.Unlock()
	}
}

func (w *extractorWorker) scheduleIdleLocked() {
	var timer *time.Timer
	timer = time.AfterFunc(5*time.Minute, func() {
		w.mu.Lock()
		defer w.mu.Unlock()
		if w.idle == timer {
			w.reset()
		}
	})
	w.idle = timer
}
