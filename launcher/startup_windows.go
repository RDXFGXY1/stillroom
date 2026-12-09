//go:build windows

package main

import (
	"errors"
	"fmt"
	"path/filepath"
	"strings"
	"syscall"
	text16 "unicode/utf16"
	"unsafe"
)

const startupKey = `Software\Microsoft\Windows\CurrentVersion\Run`
const startupName = "Stillroom"

type startupStore interface {
	read() (string, error)
	write(string) error
	remove() error
}
type startupManager struct {
	store   startupStore
	options windowOptions
}

func startupCommand(options windowOptions) (string, error) {
	if !filepath.IsAbs(options.Executable) || strings.ContainsAny(options.Executable, "\x00\r\n") {
		return "", errors.New("The startup app path must be absolute")
	}
	args := []string{options.Executable, "--start-hidden", "--no-browser"}
	if options.ExplicitAssets != "" {
		if !filepath.IsAbs(options.ExplicitAssets) {
			return "", errors.New("The startup website folder must be absolute")
		}
		args = append(args, "--assets", options.ExplicitAssets)
	}
	if options.Port != defaultPort {
		if options.Port < 1 || options.Port > 65535 {
			return "", errors.New("The startup port is invalid")
		}
		args = append(args, "--port", fmt.Sprint(options.Port))
	}
	for i, arg := range args {
		if strings.ContainsAny(arg, "\x00\r\n") {
			return "", errors.New("The startup path is invalid")
		}
		args[i] = syscall.EscapeArg(arg)
	}
	command := strings.Join(args, " ")
	if len(text16.Encode([]rune(command))) > 260 {
		return "", errors.New("Windows startup needs a shorter app path. Move Stillroom to a shorter permanent folder, then enable this option again")
	}
	return command, nil
}
func (m startupManager) enabled() (bool, error) {
	stored, err := m.store.read()
	if err != nil {
		return false, err
	}
	command, err := startupCommand(m.options)
	return err == nil && sameStartupCommand(stored, command), nil
}

// Windows paths are case-insensitive. Recognize the same installation even if
// Explorer and the Run entry use different capitalization or equivalent quoting.
func sameStartupCommand(first, second string) bool {
	if first == second {
		return true
	}
	if first == "" || second == "" {
		return false
	}
	parse := func(command string) ([]string, error) {
		var count int32
		argv, err := syscall.CommandLineToArgv(utf16Pointer(command), &count)
		if err != nil {
			return nil, err
		}
		defer kernel32.NewProc("LocalFree").Call(uintptr(unsafe.Pointer(argv)))
		if count < 1 || count > 32 {
			return nil, errors.New("Invalid startup arguments")
		}
		args := make([]string, count)
		for i := range args {
			args[i] = syscall.UTF16ToString(argv[i][:])
		}
		return args, nil
	}
	a, err := parse(first)
	if err != nil {
		return false
	}
	b, err := parse(second)
	if err != nil || len(a) != len(b) {
		return false
	}
	for i := range a {
		if i == 0 || (i > 0 && b[i-1] == "--assets") {
			if !strings.EqualFold(filepath.Clean(a[i]), filepath.Clean(b[i])) {
				return false
			}
		} else if a[i] != b[i] {
			return false
		}
	}
	return true
}
func (m startupManager) setEnabled(enabled bool) error {
	if !enabled {
		return m.store.remove()
	}
	command, err := startupCommand(m.options)
	if err != nil {
		return err
	}
	return m.store.write(command)
}

// Only a single value in the current user's Run key is managed. No machine-wide
// permissions, services, StartupApproved overrides, or administrator rights.
type registryStartupStore struct{ key, name string }

var advapi32 = syscall.NewLazyDLL("advapi32.dll")

func registryError(result uintptr) error {
	if result == 0 {
		return nil
	}
	return syscall.Errno(result)
}
func (s registryStartupStore) read() (string, error) {
	var key syscall.Handle
	err := syscall.RegOpenKeyEx(syscall.HKEY_CURRENT_USER, utf16Pointer(s.key), 0, syscall.KEY_QUERY_VALUE, &key)
	if errors.Is(err, syscall.ERROR_FILE_NOT_FOUND) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	defer syscall.RegCloseKey(key)
	var kind, size uint32
	err = syscall.RegQueryValueEx(key, utf16Pointer(s.name), nil, &kind, nil, &size)
	if errors.Is(err, syscall.ERROR_FILE_NOT_FOUND) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	if kind != syscall.REG_SZ || size > 65536 || size%2 != 0 {
		return "", errors.New("The Stillroom startup entry is not a valid command")
	}
	if size == 0 {
		return "", nil
	}
	data := make([]uint16, size/2)
	err = syscall.RegQueryValueEx(key, utf16Pointer(s.name), nil, &kind, (*byte)(unsafe.Pointer(&data[0])), &size)
	if err != nil {
		return "", err
	}
	return syscall.UTF16ToString(data), nil
}
func (s registryStartupStore) write(command string) error {
	var key syscall.Handle
	result, _, _ := advapi32.NewProc("RegCreateKeyExW").Call(uintptr(syscall.HKEY_CURRENT_USER), uintptr(unsafe.Pointer(utf16Pointer(s.key))), 0, 0, 0, syscall.KEY_SET_VALUE, 0, uintptr(unsafe.Pointer(&key)), 0)
	if err := registryError(result); err != nil {
		return err
	}
	defer syscall.RegCloseKey(key)
	data, err := syscall.UTF16FromString(command)
	if err != nil {
		return err
	}
	result, _, _ = advapi32.NewProc("RegSetValueExW").Call(uintptr(key), uintptr(unsafe.Pointer(utf16Pointer(s.name))), 0, syscall.REG_SZ, uintptr(unsafe.Pointer(&data[0])), uintptr(len(data)*2))
	return registryError(result)
}
func (s registryStartupStore) remove() error {
	var key syscall.Handle
	err := syscall.RegOpenKeyEx(syscall.HKEY_CURRENT_USER, utf16Pointer(s.key), 0, syscall.KEY_SET_VALUE, &key)
	if errors.Is(err, syscall.ERROR_FILE_NOT_FOUND) {
		return nil
	}
	if err != nil {
		return err
	}
	defer syscall.RegCloseKey(key)
	result, _, _ := advapi32.NewProc("RegDeleteValueW").Call(uintptr(key), uintptr(unsafe.Pointer(utf16Pointer(s.name))))
	if result == uintptr(syscall.ERROR_FILE_NOT_FOUND) {
		return nil
	}
	return registryError(result)
}
func utf16Pointer(text string) *uint16 { return syscall.StringToUTF16Ptr(text) }

func (d *desktopUI) refreshStartup() {
	enabled, err := d.startup.enabled()
	if err != nil {
		enabled = false
	}
	checked := uintptr(0)
	if enabled {
		checked = 1
	}
	if d.startupCheckbox != 0 {
		sendMessage.Call(d.startupCheckbox, 0xf1, checked, 0)
	}
}
func (d *desktopUI) setStartup(enabled bool) {
	err := d.startup.setEnabled(enabled)
	d.refreshStartup()
	if err != nil {
		showError("Could not change Start with Windows.\n\n" + err.Error())
	}
}
