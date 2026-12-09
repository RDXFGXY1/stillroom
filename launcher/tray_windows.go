//go:build windows

package main

import (
	"syscall"
	"unsafe"
)

type notifyIconData struct {
	Size                       uint32
	Window                     uintptr
	ID, Flags, CallbackMessage uint32
	Icon                       uintptr
	Tip                        [128]uint16
	State, StateMask           uint32
	Info                       [256]uint16
	Version                    uint32
	InfoTitle                  [64]uint16
	InfoFlags                  uint32
	GUID                       [16]byte
	BalloonIcon                uintptr
}

func (d *desktopUI) installTray() bool {
	d.tray = notifyIconData{Window: d.window, ID: 1, Flags: 0xa7, CallbackMessage: trayCallback, Icon: d.icon, Version: 4, GUID: [16]byte{0x71, 0xe2, 0x66, 0x43, 0x52, 0x41, 0x49, 0x90, 0x91, 0x47, 0x37, 0xc0, 0x1d, 0x32, 0x2a, 0x55}}
	d.tray.Size = uint32(unsafe.Sizeof(d.tray))
	tip, _ := syscall.UTF16FromString("Stillroom — running in the background")
	copy(d.tray.Tip[:], tip)
	result, _, _ := shell32.NewProc("Shell_NotifyIconW").Call(0, uintptr(unsafe.Pointer(&d.tray)))
	if result == 0 {
		return false
	}
	shell32.NewProc("Shell_NotifyIconW").Call(4, uintptr(unsafe.Pointer(&d.tray)))
	return true
}
func (d *desktopUI) removeTray() {
	shell32.NewProc("Shell_NotifyIconW").Call(2, uintptr(unsafe.Pointer(&d.tray)))
}
func (d *desktopUI) trayMenu(anchor uintptr) {
	menu, _, _ := user32.NewProc("CreatePopupMenu").Call()
	if menu == 0 {
		return
	}
	defer user32.NewProc("DestroyMenu").Call(menu)
	appendItem := func(flags, id uintptr, label string) {
		user32.NewProc("AppendMenuW").Call(menu, flags, id, uintptr(unsafe.Pointer(utf16(label))))
	}
	appendItem(0, commandOpen, "Open Stillroom")
	appendItem(0, commandShow, "Show launcher")
	appendItem(0, commandDiscord, "Discord presence settings")
	checked := uintptr(0)
	if enabled, err := d.startup.enabled(); err == nil && enabled {
		checked = 8
	}
	appendItem(checked, commandStartup, "Start with Windows")
	updateFlags := uintptr(0)
	updateLabel := "Check for updates"
	if d.updates != nil {
		status := d.updates.snapshot(false)
		updateLabel = status.caption(d.updates.available(status))
		if status.Phase != "idle" {
			updateFlags = 1
		}
	}
	appendItem(updateFlags, commandUpdate, updateLabel)
	appendItem(0x800, 0, "")
	appendItem(0, commandStop, "Stop app")
	user32.NewProc("SetMenuDefaultItem").Call(menu, commandOpen, 0)
	point := struct{ X, Y int32 }{int32(int16(anchor & 0xffff)), int32(int16((anchor >> 16) & 0xffff))}
	if point.X == -1 && point.Y == -1 {
		user32.NewProc("GetCursorPos").Call(uintptr(unsafe.Pointer(&point)))
	}
	setForeground.Call(d.window)
	command, _, _ := user32.NewProc("TrackPopupMenuEx").Call(menu, 0x182, uintptr(point.X), uintptr(point.Y), d.window, 0)
	user32.NewProc("PostMessageW").Call(d.window, 0, 0, 0)
	if command != 0 {
		d.command(command)
	}
}

// The shell may not be ready when a Run entry starts. Wait quietly for it before
// falling back to a visible window, rather than leaving an unreachable process.
func (d *desktopUI) retryQuietTray() {
	if d.session.stopping {
		return
	}
	d.trayAttempts++
	d.session.trayPresent = d.installTray()
	if d.session.trayPresent || d.trayAttempts >= 30 {
		d.quietTrayRetry = false
		user32.NewProc("KillTimer").Call(d.window, 1)
		if !d.session.trayPresent {
			d.session.restore()
		}
	}
}
