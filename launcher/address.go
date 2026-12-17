package main

import (
	"encoding/binary"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

const defaultPort = 4175
const deskHost = "stillroom.localhost:4175"
const previousHost = "127.0.0.1:4174"

// Transfer in one top-level tab so the browser uses the same profile even with
// third-party storage partitioning. Only the new tab knows the read capability.
type addressMove struct {
	sync.Mutex
	read, write string
	file        *os.File
	ready       bool
	timer       *time.Timer
}

func (m *addressMove) clear() {
	if m.file != nil {
		m.file.Close()
		os.Remove(m.file.Name())
		m.file = nil
	}
	if m.timer != nil {
		m.timer.Stop()
	}
	m.read = ""
	m.write = ""
	m.ready = false
}
func (m *addressMove) close() { m.Lock(); defer m.Unlock(); m.clear() }
func (m *addressMove) handler(next http.Handler, host string, workspace *workspaceService) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/_stillroom/address" {
			next.ServeHTTP(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != "POST" || r.Host != host || r.Header.Get("Origin") != "http://"+host {
			w.WriteHeader(403)
			return
		}
		m.Lock()
		defer m.Unlock()
		key := r.Header.Get("X-Stillroom-Token")
		op := r.URL.Query().Get("op")
		if host == deskHost && op == "start" {
			workspace.mu.Lock()
			data, err := workspace.load()
			if err == nil && len(data) > 0 {
				name := "before-address-" + workspaceRevision(data) + ".json"
				if _, e := os.Stat(filepath.Join(workspace.folder, name)); os.IsNotExist(e) {
					err = atomicWorkspaceFile(workspace.folder, name, data)
				}
			}
			workspace.mu.Unlock()
			if err != nil {
				w.WriteHeader(500)
				return
			}
			m.clear()
			file, err := os.CreateTemp("", "stillroom-transfer-*.tmp")
			if err != nil {
				w.WriteHeader(500)
				return
			}
			m.file = file
			m.read = musicKey()
			m.write = musicKey()
			ticket := m.read
			m.timer = time.AfterFunc(15*time.Minute, func() {
				m.Lock()
				defer m.Unlock()
				if m.read == ticket {
					m.clear()
				}
			})
			io.WriteString(w, m.read+" "+m.write)
			return
		}
		if key == "" || m.file == nil {
			w.WriteHeader(410)
			return
		}
		if host == previousHost && key == m.write && !m.ready {
			if op == "send" {
				b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
				if err != nil {
					w.WriteHeader(413)
					return
				}
				if binary.Write(m.file, binary.LittleEndian, uint32(len(b))) != nil {
					w.WriteHeader(500)
					return
				}
				if _, err = m.file.Write(b); err != nil {
					w.WriteHeader(500)
				}
				return
			}
			if op == "finish" {
				m.ready = true
				return
			}
		}
		if host == deskHost && key == m.read {
			switch op {
			case "end":
				m.clear()
				return
			case "read":
				if !m.ready {
					w.WriteHeader(409)
					return
				}
				if r.URL.Query().Has("first") {
					if _, err := m.file.Seek(0, 0); err != nil {
						w.WriteHeader(500)
						return
					}
				}
				var n uint32
				if binary.Read(m.file, binary.LittleEndian, &n) != nil || n > 1<<20 {
					w.WriteHeader(400)
					return
				}
				w.Header().Set("Content-Type", "application/octet-stream")
				io.CopyN(w, m.file, int64(n))
				return
			}
		}
		w.WriteHeader(403)
	})
}
