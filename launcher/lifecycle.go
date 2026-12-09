package main

// Closing the window must never quit the message loop while the app remains
// reachable from its tray. Only an explicit Stop ends the server's lifetime.
type desktopActions struct {
	installTray                   func() bool
	removeTray                    func()
	hide, minimize, show, destroy func()
}
type desktopSession struct {
	actions               desktopActions
	trayPresent, stopping bool
}

func (s *desktopSession) start() { s.trayPresent = s.actions.installTray() }
func (s *desktopSession) closeWindow() {
	if s.stopping {
		return
	}
	if s.trayPresent {
		s.actions.hide()
	} else {
		s.actions.minimize()
	}
}
func (s *desktopSession) restore() {
	if !s.stopping {
		s.actions.show()
	}
}
func (s *desktopSession) shellRestarted() {
	if s.stopping {
		return
	}
	s.trayPresent = s.actions.installTray()
	if !s.trayPresent {
		s.actions.show()
	}
}
func (s *desktopSession) removeIcon() {
	if s.trayPresent {
		s.actions.removeTray()
		s.trayPresent = false
	}
}
func (s *desktopSession) stop() {
	if s.stopping {
		return
	}
	s.stopping = true
	s.removeIcon()
	s.actions.destroy()
}
func (s *desktopSession) destroyed() { s.stopping = true; s.removeIcon() }
