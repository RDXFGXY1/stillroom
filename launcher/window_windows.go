//go:build windows

package main

import (
	"errors"
	"path/filepath"
	"runtime"
	"syscall"
	"unsafe"
)

var (
	user32        = syscall.NewLazyDLL("user32.dll")
	gdi32         = syscall.NewLazyDLL("gdi32.dll")
	kernel32      = syscall.NewLazyDLL("kernel32.dll")
	shell32       = syscall.NewLazyDLL("shell32.dll")
	registerClass = user32.NewProc("RegisterClassExW")
	createWindow  = user32.NewProc("CreateWindowExW")
	defWindowProc = user32.NewProc("DefWindowProcW")
	showWindow    = user32.NewProc("ShowWindow")
	destroyWindow = user32.NewProc("DestroyWindow")
	getMessage    = user32.NewProc("GetMessageW")
	sendMessage   = user32.NewProc("SendMessageW")
	messageBox    = user32.NewProc("MessageBoxW")
	setForeground = user32.NewProc("SetForegroundWindow")
	createBrush   = gdi32.NewProc("CreateSolidBrush")
	deleteObject  = gdi32.NewProc("DeleteObject")
	setTextColor  = gdi32.NewProc("SetTextColor")
	setBkMode     = gdi32.NewProc("SetBkMode")
	ui            *desktopUI
)

const windowClassName = "StillroomLocalLauncherWindow"
const (
	commandOpen  = 100
	commandStop  = 101
	commandShow  = 102
	commandHide  = 103
	trayCallback = 0x8001
)

type windowClass struct {
	Size, Style                        uint32
	Procedure                          uintptr
	ClassExtra, WindowExtra            int32
	Instance, Icon, Cursor, Background uintptr
	Menu, Name                         *uint16
	SmallIcon                          uintptr
}
type windowMessage struct {
	Window         uintptr
	Message        uint32
	WParam, LParam uintptr
	Time           uint32
	Point          struct{ X, Y int32 }
	Private        uint32
}
type rect struct{ Left, Top, Right, Bottom int32 }
type staticStyle struct {
	text  uint32
	brush uintptr
}
type desktopUI struct {
	window, instance, icon uintptr
	scale                  float64
	background, cardBrush  uintptr
	fonts, brushes         []uintptr
	textStyles             map[uintptr]staticStyle
	buttonFont             uintptr
	open                   func()
	session                *desktopSession
	tray                   notifyIconData
	taskbarCreated         uint32
}

func utf16(text string) *uint16 { return syscall.StringToUTF16Ptr(text) }
func showError(text string) {
	messageBox.Call(0, uintptr(unsafe.Pointer(utf16(text))), uintptr(unsafe.Pointer(utf16("Stillroom"))), 0x10)
}
func openBrowser(address string) error {
	result, _, _ := shell32.NewProc("ShellExecuteW").Call(0, uintptr(unsafe.Pointer(utf16("open"))), uintptr(unsafe.Pointer(utf16(address))), 0, 0, 1)
	if result <= 32 {
		return errors.New("Windows could not open your default browser")
	}
	return nil
}
func activateWindow() {
	window, _, _ := user32.NewProc("FindWindowW").Call(uintptr(unsafe.Pointer(utf16(windowClassName))), 0)
	if window != 0 {
		showWindow.Call(window, 9)
		setForeground.Call(window)
	}
}
func (d *desktopUI) px(n int) uintptr { return uintptr(float64(n) * d.scale) }
func (d *desktopUI) command(command uintptr) {
	switch command {
	case commandOpen:
		d.open()
	case commandStop:
		d.session.stop()
	case commandShow:
		d.session.restore()
	case commandHide:
		d.session.closeWindow()
	}
}
func windowProcedure(window uintptr, message uint32, wparam, lparam uintptr) uintptr {
	if ui != nil {
		if ui.taskbarCreated != 0 && message == ui.taskbarCreated && ui.session != nil {
			ui.session.shellRestarted()
			return 0
		}
		switch message {
		case 0x111:
			if ui.session != nil {
				ui.command(wparam & 0xffff)
			}
			return 0
		case 0x10:
			if ui.session != nil {
				ui.session.closeWindow()
			}
			return 0 // WM_CLOSE hides; only Stop quits.
		case 0x02:
			if ui.session != nil {
				ui.session.destroyed()
			}
			user32.NewProc("PostQuitMessage").Call(0)
			return 0
		case 0x11:
			return 1 // Allow Windows shutdown/sign-out.
		case 0x16:
			if wparam != 0 && ui.session != nil {
				ui.session.stop()
			}
			return 0
		case trayCallback:
			switch uint32(lparam) & 0xffff {
			case 0x7b, 0x205:
				ui.trayMenu(wparam)
			case 0x400, 0x401, 0x202:
				ui.session.restore()
			case 0x203:
				ui.open()
			}
			return 0
		case 0x138:
			style, ok := ui.textStyles[lparam]
			if !ok {
				style = staticStyle{foreground, ui.background}
			}
			setTextColor.Call(wparam, uintptr(style.text))
			setBkMode.Call(wparam, 1)
			return style.brush
		case 0x0f:
			ui.paint(window)
			return 0
		case 0x2b:
			// WM_DRAWITEM's LPARAM is a native DRAWITEMSTRUCT pointer whose
			// storage remains valid for this callback. Reinterpret its ABI slot.
			ui.drawButton(*(**drawItem)(unsafe.Pointer(&lparam)))
			return 1
		}
	}
	result, _, _ := defWindowProc.Call(window, uintptr(message), wparam, lparam)
	return result
}
func runWindow(address, assets string, open func(), autoOpen bool) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	user32.NewProc("SetProcessDPIAware").Call()
	d := &desktopUI{scale: 1, textStyles: map[uintptr]staticStyle{}, open: open}
	ui = d
	defer func() { ui = nil }()
	if dpi := user32.NewProc("GetDpiForSystem"); dpi.Find() == nil {
		value, _, _ := dpi.Call()
		if value > 0 {
			d.scale = float64(value) / 96
		}
	}
	d.instance, _, _ = kernel32.NewProc("GetModuleHandleW").Call(0)
	d.icon, _, _ = user32.NewProc("LoadImageW").Call(0, uintptr(unsafe.Pointer(utf16(filepath.Join(assets, "favicon.ico")))), 1, 0, 0, 0x50)
	if d.icon == 0 {
		d.icon, _, _ = user32.NewProc("LoadIconW").Call(0, 32512)
	} else {
		defer user32.NewProc("DestroyIcon").Call(d.icon)
	}
	cursor, _, _ := user32.NewProc("LoadCursorW").Call(0, 32512)
	d.background = d.brush(background)
	d.cardBrush = d.brush(card)
	defer func() {
		for _, f := range d.fonts {
			deleteObject.Call(f)
		}
		for _, b := range d.brushes {
			deleteObject.Call(b)
		}
	}()
	class := windowClass{Procedure: syscall.NewCallback(windowProcedure), Instance: d.instance, Icon: d.icon, SmallIcon: d.icon, Cursor: cursor, Background: d.background, Name: utf16(windowClassName)}
	class.Size = uint32(unsafe.Sizeof(class))
	if result, _, _ := registerClass.Call(uintptr(unsafe.Pointer(&class))); result == 0 {
		showError("The Stillroom window could not be created.")
		return
	}
	width, height := d.px(580), d.px(556)
	screenW, _, _ := user32.NewProc("GetSystemMetrics").Call(0)
	screenH, _, _ := user32.NewProc("GetSystemMetrics").Call(1)
	x, y := uintptr(0), uintptr(0)
	if screenW > width {
		x = (screenW - width) / 2
	}
	if screenH > height {
		y = (screenH - height) / 2
	}
	d.window, _, _ = createWindow.Call(0, uintptr(unsafe.Pointer(class.Name)), uintptr(unsafe.Pointer(utf16("Stillroom"))), 0x00CA0000, x, y, width, height, 0, 0, d.instance, 0)
	if d.window == 0 {
		showError("The Stillroom window could not be opened.")
		return
	}
	d.applyWindowTheme()
	fontPath := filepath.Join(assets, "fonts", "Manrope.ttf")
	fontAdded, _, _ := gdi32.NewProc("AddFontResourceExW").Call(uintptr(unsafe.Pointer(utf16(fontPath))), 0x10, 0)
	face := "Segoe UI"
	if fontAdded != 0 {
		face = "Manrope"
		defer gdi32.NewProc("RemoveFontResourceExW").Call(uintptr(unsafe.Pointer(utf16(fontPath))), 0x10, 0)
	}
	brandFont, heroFont := d.font(face, 25, 600), d.font(face, 32, 550)
	bodyFont, smallFont := d.font(face, 14, 400), d.font(face, 12, 400)
	d.buttonFont = d.font(face, 14, 600)
	d.label("stillroom", 86, 28, 260, 37, brandFont, foreground, d.background)
	d.label("a little space to focus", 88, 66, 300, 22, smallFont, muted, d.background)
	d.label("Less noise.", 32, 116, 500, 46, heroFont, foreground, d.background)
	d.label("More focus.", 32, 157, 500, 46, heroFont, foreground, d.background)
	d.label("Your workspace is ready in your browser.", 34, 216, 500, 27, bodyFont, muted, d.background)
	d.label("RUNNING", 68, 270, 430, 22, smallFont, sage, d.cardBrush)
	d.session = &desktopSession{actions: desktopActions{installTray: d.installTray, removeTray: d.removeTray, hide: func() { showWindow.Call(d.window, 0) }, minimize: func() { showWindow.Call(d.window, 6) }, show: func() { showWindow.Call(d.window, 9); setForeground.Call(d.window) }, destroy: func() { destroyWindow.Call(d.window) }}}
	d.session.start()
	hint := "Close this window. Stillroom stays in your system tray."
	if !d.session.trayPresent {
		hint = "Tray unavailable. Minimize this window to keep running."
	}
	d.label(hint, 50, 300, 470, 24, smallFont, muted, d.cardBrush)
	d.button("Open Stillroom", 32, 354, 500, 48, commandOpen)
	d.button("Hide to tray", 32, 418, 242, 42, commandHide)
	d.button("Stop app", 290, 418, 242, 42, commandStop)
	d.label("Private, on this computer", 32, 486, 270, 20, smallFont, muted, d.background)
	d.label(address, 310, 486, 240, 20, smallFont, muted, d.background)
	created, _, _ := user32.NewProc("RegisterWindowMessageW").Call(uintptr(unsafe.Pointer(utf16("TaskbarCreated"))))
	d.taskbarCreated = uint32(created)
	showWindow.Call(d.window, 1)
	user32.NewProc("UpdateWindow").Call(d.window)
	if autoOpen {
		open()
	}
	var message windowMessage
	for {
		result, _, _ := getMessage.Call(uintptr(unsafe.Pointer(&message)), 0, 0, 0)
		if result == 0 || int32(result) == -1 {
			break
		}
		if handled, _, _ := user32.NewProc("IsDialogMessageW").Call(d.window, uintptr(unsafe.Pointer(&message))); handled == 0 {
			user32.NewProc("TranslateMessage").Call(uintptr(unsafe.Pointer(&message)))
			user32.NewProc("DispatchMessageW").Call(uintptr(unsafe.Pointer(&message)))
		}
	}
}
