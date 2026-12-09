//go:build windows

package main

import (
	"strings"
	"unsafe"
)

func (d *desktopUI) checkUpdates() {
	d.showUpdatesWindow()
	d.updates.check(false)
}
func (d *desktopUI) offerUpdate(status nativeUpdateStatus) {
	d.showUpdatesWindow()
	d.paintUpdateWindow(status)
}
func (d *desktopUI) updateChanged() {
	status := d.updates.snapshot(true)
	available := d.updates.available(status)
	d.updateText = status.caption(available)
	if d.updateButton != 0 {
		user32.NewProc("SetWindowTextW").Call(d.updateButton, uintptr(unsafe.Pointer(utf16(d.updateText))))
		enabled := uintptr(0)
		if status.Phase == "idle" {
			enabled = 1
		}
		user32.NewProc("EnableWindow").Call(d.updateButton, enabled)
		user32.NewProc("InvalidateRect").Call(d.updateButton, 0, 1)
	}
	if status.ReadyToRestart {
		d.session.stop()
		return
	}
	if d.updateWindow != 0 {
		d.paintUpdateWindow(status)
	}
	if available && d.announcedVersion != status.Release.Windows.Version {
		d.announcedVersion = status.Release.Windows.Version
		message := "Stillroom " + status.Release.Windows.Version + " is available. Choose Check for updates in the tray to install it."
		d.tray.Flags |= 0x10
		title := "A new version is ready"
		tip := strings.TrimSpace(message)
		copy(d.tray.InfoTitle[:], mustUpdateUTF16(title))
		copy(d.tray.Info[:], mustUpdateUTF16(tip))
		d.tray.InfoFlags = 1
		shell32.NewProc("Shell_NotifyIconW").Call(1, uintptr(unsafe.Pointer(&d.tray)))
		d.tray.Flags &^= 0x10
	}
	if status.Phase == "idle" && status.ShowResult {
		d.offerUpdate(status)
	}
}
func mustUpdateUTF16(value string) []uint16 {
	result := make([]uint16, 0, len(value)+1)
	for _, r := range value {
		if r <= 0xffff {
			result = append(result, uint16(r))
		} else {
			r -= 0x10000
			result = append(result, uint16(0xd800+(r>>10)), uint16(0xdc00+(r&0x3ff)))
		}
	}
	return append(result, 0)
}
