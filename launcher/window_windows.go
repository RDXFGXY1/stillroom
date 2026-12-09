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
	user32           = syscall.NewLazyDLL("user32.dll")
	gdi32            = syscall.NewLazyDLL("gdi32.dll")
	kernel32         = syscall.NewLazyDLL("kernel32.dll")
	shell32          = syscall.NewLazyDLL("shell32.dll")
	registerClass    = user32.NewProc("RegisterClassExW")
	createWindow     = user32.NewProc("CreateWindowExW")
	defWindowProc    = user32.NewProc("DefWindowProcW")
	showWindow       = user32.NewProc("ShowWindow")
	updateWindow     = user32.NewProc("UpdateWindow")
	destroyWindow    = user32.NewProc("DestroyWindow")
	getMessage       = user32.NewProc("GetMessageW")
	translateMessage = user32.NewProc("TranslateMessage")
	dispatchMessage  = user32.NewProc("DispatchMessageW")
	postQuit         = user32.NewProc("PostQuitMessage")
	sendMessage      = user32.NewProc("SendMessageW")
	messageBox       = user32.NewProc("MessageBoxW")
	loadIcon         = user32.NewProc("LoadIconW")
	loadImage        = user32.NewProc("LoadImageW")
	loadCursor       = user32.NewProc("LoadCursorW")
	getMetrics       = user32.NewProc("GetSystemMetrics")
	findWindow       = user32.NewProc("FindWindowW")
	setForeground    = user32.NewProc("SetForegroundWindow")
	getInstance      = kernel32.NewProc("GetModuleHandleW")
	createBrush      = gdi32.NewProc("CreateSolidBrush")
	deleteObject     = gdi32.NewProc("DeleteObject")
	createFont       = gdi32.NewProc("CreateFontW")
	setTextColor     = gdi32.NewProc("SetTextColor")
	setBkMode        = gdi32.NewProc("SetBkMode")
	shellExecute     = shell32.NewProc("ShellExecuteW")
	openAction       func()
	windowBrush      uintptr
)

const windowClassName = "StillroomLocalLauncherWindow"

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

func utf16(text string) *uint16 { return syscall.StringToUTF16Ptr(text) }

func showError(text string) {
	messageBox.Call(0, uintptr(unsafe.Pointer(utf16(text))), uintptr(unsafe.Pointer(utf16("Stillroom"))), 0x10)
}

func openBrowser(address string) error {
	result, _, _ := shellExecute.Call(0, uintptr(unsafe.Pointer(utf16("open"))), uintptr(unsafe.Pointer(utf16(address))), 0, 0, 1)
	if result <= 32 {
		return errors.New("Windows could not open your default browser")
	}
	return nil
}

func activateWindow() {
	window, _, _ := findWindow.Call(uintptr(unsafe.Pointer(utf16(windowClassName))), 0)
	if window != 0 {
		showWindow.Call(window, 9)
		setForeground.Call(window)
	}
}

func windowProcedure(window uintptr, message uint32, wparam, lparam uintptr) uintptr {
	switch message {
	case 0x111: // WM_COMMAND
		switch wparam & 0xffff {
		case 100:
			if openAction != nil {
				openAction()
			}
			return 0
		case 101:
			destroyWindow.Call(window)
			return 0
		}
	case 0x138: // WM_CTLCOLORSTATIC
		setTextColor.Call(wparam, 0x00463A37)
		setBkMode.Call(wparam, 1)
		return windowBrush
	case 0x10: // WM_CLOSE
		destroyWindow.Call(window)
		return 0
	case 0x02: // WM_DESTROY
		postQuit.Call(0)
		return 0
	}
	result, _, _ := defWindowProc.Call(window, uintptr(message), wparam, lparam)
	return result
}

func runWindow(address, assets string, open func(), autoOpen bool) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	user32.NewProc("SetProcessDPIAware").Call()
	scale := 1.0
	if dpi := user32.NewProc("GetDpiForSystem"); dpi.Find() == nil {
		value, _, _ := dpi.Call()
		if value > 0 {
			scale = float64(value) / 96
		}
	}
	px := func(value int) uintptr { return uintptr(float64(value) * scale) }
	instance, _, _ := getInstance.Call(0)
	icon, _, _ := loadImage.Call(0, uintptr(unsafe.Pointer(utf16(filepath.Join(assets, "favicon.ico")))), 1, 0, 0, 0x50)
	if icon == 0 {
		icon, _, _ = loadIcon.Call(0, 32512)
	}
	cursor, _, _ := loadCursor.Call(0, 32512)
	windowBrush, _, _ = createBrush.Call(0x00F8FAFC)
	defer deleteObject.Call(windowBrush)
	class := windowClass{Procedure: syscall.NewCallback(windowProcedure), Instance: instance, Icon: icon, SmallIcon: icon, Cursor: cursor, Background: windowBrush, Name: utf16(windowClassName)}
	class.Size = uint32(unsafe.Sizeof(class))
	if result, _, _ := registerClass.Call(uintptr(unsafe.Pointer(&class))); result == 0 {
		showError("The Stillroom window could not be created.")
		return
	}
	width, height := px(540), px(360)
	screenW, _, _ := getMetrics.Call(0)
	screenH, _, _ := getMetrics.Call(1)
	x, y := uintptr(0), uintptr(0)
	if screenW > width {
		x = (screenW - width) / 2
	}
	if screenH > height {
		y = (screenH - height) / 2
	}
	window, _, _ := createWindow.Call(0, uintptr(unsafe.Pointer(class.Name)), uintptr(unsafe.Pointer(utf16("Stillroom"))), 0x00CA0000, x, y, width, height, 0, 0, instance, 0)
	if window == 0 {
		showError("The Stillroom window could not be opened.")
		return
	}
	openAction = open
	defer func() { openAction = nil }()
	var fonts []uintptr
	font := func(size, weight int) uintptr {
		value, _, _ := createFont.Call(uintptr(-int(float64(size)*scale)), 0, 0, 0, uintptr(weight), 0, 0, 0, 1, 0, 0, 5, 0, uintptr(unsafe.Pointer(utf16("Segoe UI"))))
		fonts = append(fonts, value)
		return value
	}
	defer func() {
		for _, value := range fonts {
			deleteObject.Call(value)
		}
	}()
	headingFont, bodyFont, smallFont := font(32, 600), font(16, 400), font(13, 400)
	control := func(kind, text string, x, y, w, h int, id uintptr, style uintptr, f uintptr) {
		handle, _, _ := createWindow.Call(0, uintptr(unsafe.Pointer(utf16(kind))), uintptr(unsafe.Pointer(utf16(text))), 0x50000000|style, px(x), px(y), px(w), px(h), window, id, instance, 0)
		sendMessage.Call(handle, 0x30, f, 1)
	}
	control("STATIC", "stillroom", 30, 22, 460, 45, 0, 0, headingFont)
	control("STATIC", "A little space to focus.", 32, 72, 460, 26, 0, 0, bodyFont)
	control("STATIC", "Ready in your browser", 32, 120, 460, 25, 0, 0, bodyFont)
	control("STATIC", "Minimize this window to keep Stillroom running.", 32, 150, 460, 24, 0, 0, smallFont)
	control("BUTTON", "Open Stillroom", 32, 196, 218, 44, 100, 0x10001, bodyFont)
	control("BUTTON", "Stop and exit", 266, 196, 218, 44, 101, 0x10000, bodyFont)
	control("STATIC", "Running locally  |  "+address, 32, 263, 470, 23, 0, 0, smallFont)
	showWindow.Call(window, 1)
	updateWindow.Call(window)
	if autoOpen {
		open()
	}
	var message windowMessage
	for {
		result, _, _ := getMessage.Call(uintptr(unsafe.Pointer(&message)), 0, 0, 0)
		if result == 0 || int32(result) == -1 {
			break
		}
		// IsDialogMessage provides keyboard tab navigation for the native buttons.
		if handled, _, _ := user32.NewProc("IsDialogMessageW").Call(window, uintptr(unsafe.Pointer(&message))); handled == 0 {
			translateMessage.Call(uintptr(unsafe.Pointer(&message)))
			dispatchMessage.Call(uintptr(unsafe.Pointer(&message)))
		}
	}
}
