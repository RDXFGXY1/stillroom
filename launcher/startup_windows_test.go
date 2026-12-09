//go:build windows

package main

import (
	"errors"
	"fmt"
	"os"
	"reflect"
	"strings"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

func TestStartupCommandRoundTripsWithWindowsParser(t *testing.T) {
	options := windowOptions{Executable: `C:\Users\Study Room\école\Stillroom.exe`, ExplicitAssets: `C:\Study room\site`, Port: 4190}
	command, err := startupCommand(options)
	if err != nil {
		t.Fatal(err)
	}
	var count int32
	argv, err := syscall.CommandLineToArgv(utf16Pointer(command), &count)
	if err != nil {
		t.Fatal(err)
	}
	defer kernel32.NewProc("LocalFree").Call(uintptr(unsafe.Pointer(argv)))
	var got []string
	for i := int32(0); i < count; i++ {
		got = append(got, syscall.UTF16ToString(argv[i][:]))
	}
	want := []string{options.Executable, "--start-hidden", "--no-browser", "--assets", options.ExplicitAssets, "--port", "4190"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Windows parsed %q, want %q", got, want)
	}
}
func TestStartupRejectsInvalidPathsAndRunKeyLength(t *testing.T) {
	for _, options := range []windowOptions{
		{Executable: `Stillroom.exe`, Port: defaultPort},
		{Executable: `C:\` + strings.Repeat("folder\\", 40) + `Stillroom.exe`, Port: defaultPort},
		{Executable: "C:\\Stillroom.exe\n", Port: defaultPort},
		{Executable: `C:\Stillroom.exe`, ExplicitAssets: `relative\site`, Port: defaultPort},
		{Executable: `C:\Stillroom.exe`, Port: 0},
	} {
		if _, err := startupCommand(options); err == nil {
			t.Errorf("accepted invalid startup options %+v", options)
		}
	}
}

type memoryStartupStore struct {
	value                        string
	readErr, writeErr, removeErr error
}

func (s *memoryStartupStore) read() (string, error) { return s.value, s.readErr }
func (s *memoryStartupStore) write(value string) error {
	if s.writeErr != nil {
		return s.writeErr
	}
	s.value = value
	return nil
}
func (s *memoryStartupStore) remove() error {
	if s.removeErr != nil {
		return s.removeErr
	}
	s.value = ""
	return nil
}
func TestStartupOptInFailuresAndMovedInstallation(t *testing.T) {
	store := &memoryStartupStore{}
	manager := startupManager{store: store, options: windowOptions{Executable: `C:\Stillroom\Stillroom.exe`, Port: defaultPort}}
	if enabled, err := manager.enabled(); enabled || err != nil || store.value != "" {
		t.Fatal("reading startup must not enable it")
	}
	store.writeErr = errors.New("denied")
	if manager.setEnabled(true) == nil || store.value != "" {
		t.Fatal("failed enable was not preserved")
	}
	store.writeErr = nil
	if err := manager.setEnabled(true); err != nil {
		t.Fatal(err)
	}
	if enabled, err := manager.enabled(); !enabled || err != nil {
		t.Fatal("saved startup setting was not recognized")
	}
	store.value = strings.ToLower(store.value)
	if enabled, err := manager.enabled(); !enabled || err != nil {
		t.Fatal("Windows path capitalization changed the startup preference")
	}
	store.value = strings.Replace(store.value, "--start-hidden", "--START-HIDDEN", 1)
	if enabled, _ := manager.enabled(); enabled {
		t.Fatal("invalid flag capitalization must not be treated as a valid startup command")
	}
	if err := manager.setEnabled(true); err != nil {
		t.Fatal(err)
	}
	manager.options.Executable = `C:\Moved Stillroom\Stillroom.exe`
	if enabled, _ := manager.enabled(); enabled {
		t.Fatal("an old path was presented as the current installation")
	}
	if err := manager.setEnabled(true); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(store.value, `Moved Stillroom`) {
		t.Fatal("moved installation did not replace the old target")
	}
	store.removeErr = errors.New("denied")
	if manager.setEnabled(false) == nil || store.value == "" {
		t.Fatal("failed disable lost the existing setting")
	}
	store.removeErr = nil
	if err := manager.setEnabled(false); err != nil || store.value != "" {
		t.Fatal("disable did not remove the entry")
	}
	store.readErr = errors.New("unavailable")
	if _, err := manager.enabled(); err == nil {
		t.Fatal("registry read errors must not be hidden")
	}
}
func TestRegistryStartupStoreUnicodeAndOnlyOwnValue(t *testing.T) {
	// Exercise real Windows persistence in an isolated temporary key, not Run.
	path := fmt.Sprintf(`Software\StillroomLauncherTest-%d-%d`, os.Getpid(), time.Now().UnixNano())
	store := registryStartupStore{key: path, name: startupName}
	other := registryStartupStore{key: path, name: "Unrelated"}
	t.Cleanup(func() {
		_ = store.remove()
		_ = other.remove()
		result, _, _ := advapi32.NewProc("RegDeleteKeyW").Call(uintptr(syscall.HKEY_CURRENT_USER), uintptr(unsafe.Pointer(utf16Pointer(path))))
		if result != 0 && result != uintptr(syscall.ERROR_FILE_NOT_FOUND) {
			t.Errorf("test registry cleanup: %v", registryError(result))
		}
	})
	if value, err := store.read(); err != nil || value != "" {
		t.Fatal("missing entry should be off", err)
	}
	command := `"C:\Study room\école\Stillroom.exe" --start-hidden --no-browser`
	if err := store.write(command); err != nil {
		t.Fatal(err)
	}
	if err := other.write("keep this value"); err != nil {
		t.Fatal(err)
	}
	if value, err := store.read(); err != nil || value != command {
		t.Fatalf("Unicode command changed: %q, %v", value, err)
	}
	if err := store.remove(); err != nil {
		t.Fatal(err)
	}
	if value, err := store.read(); err != nil || value != "" {
		t.Fatal("entry was not removed", err)
	}
	if value, err := other.read(); err != nil || value != "keep this value" {
		t.Fatal("removing Stillroom affected another entry", err)
	}
	if err := store.remove(); err != nil {
		t.Fatal("repeated removal should be harmless", err)
	}
}
