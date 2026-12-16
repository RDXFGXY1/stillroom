package main

import (
	"os"
	"runtime"
	"testing"
	"unsafe"
)

// Opt in because this creates a real, briefly visible Win32 notification.
func TestPipReleaseWindow(t *testing.T) {
	if os.Getenv("STILLROOM_TEST_PIP_WINDOW") != "1" {
		t.Skip("requires a desktop")
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	previous := ui
	defer func() { ui = previous }()
	ui = &desktopUI{scale: 1, announcedVersion: "2.8.0"}
	ui.instance, _, _ = kernel32.NewProc("GetModuleHandleW").Call(0)
	ui.icon, _, _ = user32.NewProc("LoadImageW").Call(0, uintptr(unsafe.Pointer(utf16("pip.ico"))), 1, 48, 48, 0x10)
	if ui.icon == 0 {
		t.Fatal("Pip icon missing")
	}
	defer user32.NewProc("DestroyIcon").Call(ui.icon)
	ui.buttonFont = ui.font("Segoe UI", 14, 600)
	defer deleteObject.Call(ui.buttonFont)
	for _, msg := range []uintptr{0x202, 0x113} {
		ui.showPipNotice()
		if pipNotice == 0 {
			t.Fatal("could not create notice")
		}
		user32.NewProc("UpdateWindow").Call(pipNotice)
		if active, _, _ := user32.NewProc("GetForegroundWindow").Call(); active == pipNotice {
			t.Error("notice took focus")
		}
		sendMessage.Call(pipNotice, msg, 1, 330|(20<<16))
		if pipNotice != 0 {
			t.Fatalf("notice stayed open after message %x", msg)
		}
	}
}
