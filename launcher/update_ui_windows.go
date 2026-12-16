//go:build windows

package main

import (
	"syscall"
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
		visible, _, _ := user32.NewProc("IsWindowVisible").Call(d.updateWindow)
		if visible == 0 && !status.ShowResult {
			d.showPipNotice()
		}
	}
	if status.Phase == "idle" && status.ShowResult {
		d.offerUpdate(status)
	}
}

var pipNotice uintptr // Owned by the launcher message loop.

func (d *desktopUI) showPipNotice() {
	if pipNotice != 0 {
		user32.NewProc("DestroyWindow").Call(pipNotice)
	}
	var work rect
	if ok, _, _ := user32.NewProc("SystemParametersInfoW").Call(0x30, 0, uintptr(unsafe.Pointer(&work)), 0); ok == 0 {
		return
	}
	cursor, _, _ := user32.NewProc("LoadCursorW").Call(0, 32649)
	class := windowClass{Procedure: syscall.NewCallback(pipProcedure), Instance: d.instance, Cursor: cursor, Name: utf16("StillroomPipRelease")}
	class.Size = uint32(unsafe.Sizeof(class))
	if ok, _, err := registerClass.Call(uintptr(unsafe.Pointer(&class))); ok == 0 && err != syscall.Errno(1410) {
		return
	}
	x, y := int(work.Right)-int(d.px(378)), int(work.Bottom)-int(d.px(126))
	// Topmost tool window with WS_EX_NOACTIVATE, so typing stays in the current app.
	pipNotice, _, _ = createWindow.Call(0x08000088, uintptr(unsafe.Pointer(class.Name)), uintptr(unsafe.Pointer(utf16("Stillroom "+d.announcedVersion+" available"))), 0x80000000, uintptr(x), uintptr(y), d.px(360), d.px(108), 0, 0, d.instance, 0)
	if pipNotice == 0 {
		return
	}
	r, _, _ := gdi32.NewProc("CreateRoundRectRgn").Call(0, 0, d.px(360)+1, d.px(108)+1, d.px(32), d.px(32))
	if ok, _, _ := user32.NewProc("SetWindowRgn").Call(pipNotice, r, 0); ok == 0 {
		deleteObject.Call(r)
	}
	showWindow.Call(pipNotice, 4)
	user32.NewProc("SetTimer").Call(pipNotice, 1, 15000, 0)
}

func pipProcedure(w uintptr, msg uint32, wp, lp uintptr) uintptr {
	if ui != nil {
		switch msg {
		case 0xF: // WM_PAINT
			var p paintStruct
			dc, _, _ := user32.NewProc("BeginPaint").Call(w, uintptr(unsafe.Pointer(&p)))
			defer user32.NewProc("EndPaint").Call(w, uintptr(unsafe.Pointer(&p)))
			rounded(dc, ui.r(0, 0, 360, 108), int32(ui.px(32)), rgb(35, 29, 38), rgb(107, 84, 85))
			user32.NewProc("DrawIconEx").Call(dc, ui.px(17), ui.px(28), ui.icon, ui.px(50), ui.px(50), 0, 0, 3)
			setBkMode.Call(dc, 1)
			old, _, _ := gdi32.NewProc("SelectObject").Call(dc, ui.buttonFont)
			defer gdi32.NewProc("SelectObject").Call(dc, old)
			line := func(s string, x, y, width int, c uint32) {
				b := ui.r(x, y, width, 24)
				setTextColor.Call(dc, uintptr(c))
				user32.NewProc("DrawTextW").Call(dc, uintptr(unsafe.Pointer(utf16(s))), ^uintptr(0), uintptr(unsafe.Pointer(&b)), 0x8024)
			}
			line("Pip  ·  New release", 81, 13, 225, peach)
			line("Stillroom "+ui.announcedVersion+" is ready!", 81, 39, 265, foreground)
			line("See what’s new  →", 81, 69, 240, sage)
			line("×", 332, 9, 24, foreground)
			return 0
		case 0x202, 0x113, 0x205: // Left click, timeout or right-click
			user32.NewProc("DestroyWindow").Call(w)
			if msg == 0x202 && !(lp&0xffff >= ui.px(314) && lp>>16 < ui.px(44)) {
				ui.showUpdatesWindow()
			}
			return 0
		case 2:
			pipNotice = 0
			return 0
		}
	}
	result, _, _ := defWindowProc.Call(w, uintptr(msg), wp, lp)
	return result
}
