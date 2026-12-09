//go:build windows

package main

import (
	"testing"
	"unsafe"
)

func TestWindowsCallbackStructuresMatch64BitABI(t *testing.T) {
	if unsafe.Sizeof(uintptr(0)) != 8 {
		t.Skip("x64 Windows package")
	}
	for name, test := range map[string]struct{ actual, want uintptr }{"NOTIFYICONDATAW": {unsafe.Sizeof(notifyIconData{}), 976}, "DRAWITEMSTRUCT": {unsafe.Sizeof(drawItem{}), 64}, "WNDCLASSEXW": {unsafe.Sizeof(windowClass{}), 80}, "MSG": {unsafe.Sizeof(windowMessage{}), 48}, "PAINTSTRUCT": {unsafe.Sizeof(paintStruct{}), 72}} {
		if test.actual != test.want {
			t.Errorf("%s: size %d, want %d", name, test.actual, test.want)
		}
	}
}
