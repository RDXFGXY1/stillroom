package main

import (
	"reflect"
	"testing"
)

func TestCloseKeepsServerOwnerAliveAndExplicitStopCleansTrayOnce(t *testing.T) {
	var events []string
	s := desktopSession{actions: desktopActions{
		installTray: func() bool { events = append(events, "install"); return true }, removeTray: func() { events = append(events, "remove") },
		hide: func() { events = append(events, "hide") }, minimize: func() { events = append(events, "minimize") }, show: func() { events = append(events, "show") }, destroy: func() { events = append(events, "destroy") },
	}}
	s.start()
	s.closeWindow()
	s.restore()
	s.closeWindow()
	if s.stopping || !s.trayPresent {
		t.Fatal("closing the window stopped the background app")
	}
	s.stop()
	s.destroyed()
	s.stop()
	s.closeWindow()
	s.shellRestarted()
	if want := []string{"install", "hide", "show", "hide", "remove", "destroy"}; !reflect.DeepEqual(events, want) {
		t.Fatalf("lifetime events: %v, want %v", events, want)
	}
}
func TestMissingTrayAndExplorerRestartAlwaysLeaveAppReachable(t *testing.T) {
	var events []string
	available := false
	s := desktopSession{actions: desktopActions{
		installTray: func() bool { events = append(events, "install"); return available }, removeTray: func() { events = append(events, "remove") },
		hide: func() { events = append(events, "hide") }, minimize: func() { events = append(events, "minimize") }, show: func() { events = append(events, "show") }, destroy: func() { events = append(events, "destroy") },
	}}
	s.start()
	s.closeWindow()
	s.shellRestarted()
	available = true
	s.shellRestarted()
	s.closeWindow()
	s.stop()
	if want := []string{"install", "minimize", "install", "show", "install", "hide", "remove", "destroy"}; !reflect.DeepEqual(events, want) {
		t.Fatalf("recovery events: %v, want %v", events, want)
	}
}
func TestUnexpectedWindowDestructionRemovesTrayWithoutRecursing(t *testing.T) {
	removed := 0
	s := desktopSession{trayPresent: true, actions: desktopActions{removeTray: func() { removed++ }, destroy: func() { t.Fatal("destroying an already destroyed window") }}}
	s.destroyed()
	s.destroyed()
	s.stop()
	if removed != 1 || !s.stopping || s.trayPresent {
		t.Fatal("unexpected destruction left a tray icon or live session")
	}
}
