//go:build windows

package main

import (
	"syscall"
	"unsafe"
)

func rgb(r, g, b uint32) uint32 { return r | g<<8 | b<<16 }

var (
	background = rgb(25, 27, 35)
	card       = rgb(35, 38, 48)
	foreground = rgb(244, 239, 232)
	muted      = rgb(157, 166, 184)
	sage       = rgb(171, 202, 175)
	peach      = rgb(246, 213, 185)
)

func (d *desktopUI) brush(color uint32) uintptr {
	brush, _, _ := createBrush.Call(uintptr(color))
	d.brushes = append(d.brushes, brush)
	return brush
}
func (d *desktopUI) font(face string, size, weight int) uintptr {
	f, _, _ := gdi32.NewProc("CreateFontW").Call(uintptr(-int(float64(size)*d.scale)), 0, 0, 0, uintptr(weight), 0, 0, 0, 1, 0, 0, 5, 0, uintptr(unsafe.Pointer(utf16(face))))
	d.fonts = append(d.fonts, f)
	return f
}
func (d *desktopUI) label(text string, x, y, w, h int, font uintptr, color uint32, brush uintptr) uintptr {
	handle, _, _ := createWindow.Call(0, uintptr(unsafe.Pointer(utf16("STATIC"))), uintptr(unsafe.Pointer(utf16(text))), 0x50000000, d.px(x), d.px(y), d.px(w), d.px(h), d.window, 0, d.instance, 0)
	d.textStyles[handle] = staticStyle{color, brush}
	sendMessage.Call(handle, 0x30, font, 1)
	return handle
}
func (d *desktopUI) button(text string, x, y, w, h int, id uintptr) uintptr {
	handle, _, _ := createWindow.Call(0, uintptr(unsafe.Pointer(utf16("BUTTON"))), uintptr(unsafe.Pointer(utf16(text))), 0x5001000b, d.px(x), d.px(y), d.px(w), d.px(h), d.window, id, d.instance, 0)
	sendMessage.Call(handle, 0x30, d.buttonFont, 1)
	return handle
}
func (d *desktopUI) applyWindowTheme() {
	dwm := syscall.NewLazyDLL("dwmapi.dll").NewProc("DwmSetWindowAttribute")
	if dwm.Find() != nil {
		return
	}
	dark := uint32(1)
	dwm.Call(d.window, 20, uintptr(unsafe.Pointer(&dark)), 4)
	corner := uint32(2)
	dwm.Call(d.window, 33, uintptr(unsafe.Pointer(&corner)), 4)
	caption := background
	dwm.Call(d.window, 35, uintptr(unsafe.Pointer(&caption)), 4)
	text := foreground
	dwm.Call(d.window, 36, uintptr(unsafe.Pointer(&text)), 4)
}

type paintStruct struct {
	DC                 uintptr
	Erase              int32
	Paint              rect
	Restore, IncUpdate int32
	Reserved           [32]byte
}
type drawItem struct {
	Type, ID, ItemID, Action, State uint32
	Window, DC                      uintptr
	Rect                            rect
	Data                            uintptr
}

func rounded(dc uintptr, r rect, radius int32, fill, border uint32) {
	brush, _, _ := createBrush.Call(uintptr(fill))
	defer deleteObject.Call(brush)
	pen, _, _ := gdi32.NewProc("CreatePen").Call(0, 1, uintptr(border))
	defer deleteObject.Call(pen)
	oldBrush, _, _ := gdi32.NewProc("SelectObject").Call(dc, brush)
	oldPen, _, _ := gdi32.NewProc("SelectObject").Call(dc, pen)
	gdi32.NewProc("RoundRect").Call(dc, uintptr(r.Left), uintptr(r.Top), uintptr(r.Right), uintptr(r.Bottom), uintptr(radius), uintptr(radius))
	gdi32.NewProc("SelectObject").Call(dc, oldBrush)
	gdi32.NewProc("SelectObject").Call(dc, oldPen)
}
func (d *desktopUI) r(x, y, w, h int) rect {
	return rect{int32(d.px(x)), int32(d.px(y)), int32(d.px(x + w)), int32(d.px(y + h))}
}
func (d *desktopUI) paint(window uintptr) {
	var p paintStruct
	dc, _, _ := user32.NewProc("BeginPaint").Call(window, uintptr(unsafe.Pointer(&p)))
	defer user32.NewProc("EndPaint").Call(window, uintptr(unsafe.Pointer(&p)))
	rounded(dc, d.r(32, 256, 500, 78), int32(d.px(20)), card, card)
	rounded(dc, d.r(50, 277, 7, 7), int32(d.px(7)), sage, sage)
	user32.NewProc("DrawIconEx").Call(dc, d.px(32), d.px(32), d.icon, d.px(40), d.px(40), 0, 0, 3)
}
func (d *desktopUI) drawButton(item *drawItem) {
	if item == nil || item.Type != 4 {
		return
	}
	dc := item.DC
	bounds := item.Rect
	user32.NewProc("FillRect").Call(dc, uintptr(unsafe.Pointer(&bounds)), d.background)
	fill, border, text := card, rgb(57, 62, 76), foreground
	label := ""
	switch item.ID {
	case commandOpen:
		fill = peach
		border = peach
		text = background
		label = "Open Stillroom"
	case commandHide:
		label = "Hide to tray"
	case commandStop:
		label = "Stop app"
	case commandUpdate:
		label = d.updateText
	default:
		var caption [256]uint16
		user32.NewProc("GetWindowTextW").Call(item.Window, uintptr(unsafe.Pointer(&caption[0])), uintptr(len(caption)))
		label = syscall.UTF16ToString(caption[:])
		if item.ID == commandInstall {
			fill = peach
			border = peach
			text = background
		}
	}
	if item.State&1 != 0 {
		if item.ID == commandOpen {
			fill = rgb(225, 190, 163)
		} else {
			fill = rgb(47, 51, 63)
		}
	}
	if item.State&0x10 != 0 {
		border = foreground
	}
	if item.State&4 != 0 {
		text = muted
		fill = card
		border = card
	}
	bounds.Right--
	bounds.Bottom--
	rounded(dc, bounds, int32(d.px(18)), fill, border)
	setBkMode.Call(dc, 1)
	setTextColor.Call(dc, uintptr(text))
	previous, _, _ := gdi32.NewProc("SelectObject").Call(dc, d.buttonFont)
	defer gdi32.NewProc("SelectObject").Call(dc, previous)
	user32.NewProc("DrawTextW").Call(dc, uintptr(unsafe.Pointer(utf16(label))), ^uintptr(0), uintptr(unsafe.Pointer(&bounds)), 0x25)
}
