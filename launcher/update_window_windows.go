//go:build windows

package main

import (
	"fmt"
	"strings"
	"syscall"
	"unsafe"
)

const updatesWindowClass = "StillroomUpdatesWindow"

func updateWindowProcedure(window uintptr, message uint32, wparam, lparam uintptr) uintptr {
	if ui != nil {
		switch message {
		case 0x10:
			showWindow.Call(window, 0)
			return 0
		case 0x02:
			ui.updateWindow = 0
			return 0
		case 0x111:
			switch wparam & 0xffff {
			case commandInstall:
				ui.updates.install(false)
			case commandRecheck:
				ui.updates.check()
			}
			return 0
		case 0x135, 0x138:
			style, ok := ui.textStyles[lparam]
			if !ok {
				style = staticStyle{foreground, ui.background}
			}
			setTextColor.Call(wparam, uintptr(style.text))
			setBkMode.Call(wparam, 1)
			return style.brush
		case 0x2b:
			ui.drawButton(*(**drawItem)(unsafe.Pointer(&lparam)))
			return 1
		}
	}
	result, _, _ := defWindowProc.Call(window, uintptr(message), wparam, lparam)
	return result
}

func (d *desktopUI) showUpdatesWindow() {
	if d.session != nil {
		d.session.restore()
	}
	if d.updateWindow != 0 {
		d.paintUpdateWindow(d.updates.snapshot())
		restoreLauncher(d.updateWindow)
		return
	}
	cursor, _, _ := user32.NewProc("LoadCursorW").Call(0, 32512)
	class := windowClass{Procedure: syscall.NewCallback(updateWindowProcedure), Instance: d.instance, Icon: d.icon, SmallIcon: d.icon, Cursor: cursor, Background: d.background, Name: utf16(updatesWindowClass)}
	class.Size = uint32(unsafe.Sizeof(class))
	if registered, _, err := registerClass.Call(uintptr(unsafe.Pointer(&class))); registered == 0 && err != syscall.Errno(1410) {
		showError("The Updates window could not be created.")
		return
	}
	var ownerRect rect
	user32.NewProc("GetWindowRect").Call(d.window, uintptr(unsafe.Pointer(&ownerRect)))
	x, y := int(ownerRect.Left)+int(d.px(15)), int(ownerRect.Top)+int(d.px(15))
	d.updateWindow, _, _ = createWindow.Call(0, uintptr(unsafe.Pointer(class.Name)), uintptr(unsafe.Pointer(utf16("Stillroom updates"))), 0x00CA0000, uintptr(x), uintptr(y), d.px(550), d.px(610), d.window, 0, d.instance, 0)
	if d.updateWindow == 0 {
		showError("The Updates window could not be opened.")
		return
	}
	// Controls share the launcher's theme/fonts and remain native and accessible.
	owner := d.window
	d.window = d.updateWindow
	defer func() { d.window = owner }()
	d.applyWindowTheme()
	heading := d.font(d.face, 24, 550)
	body := d.font(d.face, 13, 400)
	small := d.font(d.face, 12, 400)
	d.label("STILLROOM UPDATES", 28, 24, 475, 22, small, muted, d.background)
	d.updateHeading = d.label("Checking for updates…", 28, 62, 475, 38, heading, foreground, d.background)
	d.updateVersions = d.label("Installed version "+launcherVersion, 28, 111, 475, 40, small, muted, d.background)
	d.label("WHAT’S NEW", 28, 164, 475, 22, small, sage, d.background)
	d.updateNotes, _, _ = createWindow.Call(0, uintptr(unsafe.Pointer(utf16("EDIT"))), 0, 0x50210844, d.px(28), d.px(196), d.px(475), d.px(200), d.window, 0, d.instance, 0)
	d.textStyles[d.updateNotes] = staticStyle{foreground, d.background}
	sendMessage.Call(d.updateNotes, 0x30, body, 1)
	d.updateProgress = d.label("", 28, 414, 475, 40, small, muted, d.background)
	d.updateInstall = d.button("Install and restart", 28, 471, 285, 46, commandInstall)
	d.updateCheck = d.button("Check again", 327, 471, 176, 46, commandRecheck)
	d.label("Only you can start a launcher update.", 28, 533, 475, 20, small, muted, d.background)
	d.paintUpdateWindow(d.updates.snapshot())
	restoreLauncher(d.updateWindow)
}

func setWindowText(window uintptr, text string) {
	user32.NewProc("SetWindowTextW").Call(window, uintptr(unsafe.Pointer(utf16(text))))
}
func enableControl(window uintptr, enabled bool) {
	value := uintptr(0)
	if enabled {
		value = 1
	}
	user32.NewProc("EnableWindow").Call(window, value)
	user32.NewProc("InvalidateRect").Call(window, 0, 1)
}

func (d *desktopUI) paintUpdateWindow(status nativeUpdateStatus) {
	if d.updateWindow == 0 {
		return
	}
	available := d.updates.available(status)
	heading := "Ready to check for updates"
	versions := "Launcher " + launcherVersion
	notes := "Release notes appear here after checking GitHub."
	if status.Release != nil {
		versions += fmt.Sprintf("   ·   Latest %s", status.Release.Version)
		heading = "You’re up to date"
		if available {
			heading = "A new version is ready"
		}
		notes = status.Release.Title + "\r\n\r\n• " + strings.Join(status.Release.Changes, "\r\n\r\n• ")
	}
	webVersion := d.updates.siteVersion
	if web := d.updates.options.web; web != nil {
		webVersion = web.version()
	}
	versions += "\r\nWeb page " + webVersion
	caption := "Install and restart"
	progress := "Your workspace address and Windows startup setting are kept."
	switch status.Phase {
	case "checking":
		heading = "Checking GitHub…"
	case "downloading":
		heading = "Downloading your update"
		caption = fmt.Sprintf("Downloading %d%%", status.Progress)
		progress = "You can keep using your workspace while the download finishes."
	case "preparing":
		heading = "Verifying the download"
		caption = "Verifying…"
	case "restarting":
		heading = "Restarting Stillroom"
		caption = "Restarting…"
	}
	if status.InstallError != "" && status.Phase == "idle" {
		heading = "The previous update failed"
		progress = status.InstallError
	}
	if status.Error != "" {
		heading = "The update needs attention"
		progress = status.Error
	}
	setWindowText(d.updateHeading, heading)
	setWindowText(d.updateVersions, versions)
	// Do not reset the reader's scroll position on every progress message.
	length, _, _ := user32.NewProc("GetWindowTextLengthW").Call(d.updateNotes)
	buffer := make([]uint16, int(length)+1)
	user32.NewProc("GetWindowTextW").Call(d.updateNotes, uintptr(unsafe.Pointer(&buffer[0])), uintptr(len(buffer)))
	if syscall.UTF16ToString(buffer) != notes {
		setWindowText(d.updateNotes, notes)
	}
	setWindowText(d.updateProgress, progress)
	setWindowText(d.updateInstall, caption)
	enableControl(d.updateInstall, available && status.Phase == "idle" && status.Error == "")
	enableControl(d.updateCheck, status.Phase == "idle")
}
