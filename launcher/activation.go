package main

import "errors"

// Native windows can receive cross-process messages before their controls and
// tray are fully initialized. Remember a manual open request until they are.
type restoreGate struct{ ready, pending bool }

func (g *restoreGate) request(restore func()) {
	if g.ready {
		restore()
	} else {
		g.pending = true
	}
}
func (g *restoreGate) initialized(restore func()) bool {
	g.ready = true
	if g.pending {
		g.pending = false
		restore()
		return true
	}
	return false
}

// The local server can be ready before its native window. A second launch waits
// for that window and asks the owning UI thread to restore it, rather than
// silently losing the request while the first process is still initializing.
func restoreWhenReady(find func() uintptr, restore func(uintptr) error, wait func(), attempts int) error {
	for attempt := 0; attempt < attempts; attempt++ {
		if window := find(); window != 0 {
			return restore(window)
		}
		if attempt+1 < attempts {
			wait()
		}
	}
	return errors.New("Stillroom is running, but its launcher is not ready yet. Try opening it again in a moment")
}
