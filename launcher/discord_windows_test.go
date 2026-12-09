//go:build windows

package main

import (
	"fmt"
	"os"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

func TestDiscordWindowsPipeDeadlines(t *testing.T) {
	// A private test pipe, never the user's real Discord session.
	path := fmt.Sprintf(`\\?\pipe\stillroom-discord-test-%d-%d`, os.Getpid(), time.Now().UnixNano())
	handle, _, err := kernel32.NewProc("CreateNamedPipeW").Call(uintptr(unsafe.Pointer(utf16(path))), 0x40000003, 0, 1, 65536, 65536, 0, 0)
	if handle == uintptr(syscall.InvalidHandle) {
		t.Fatal(err)
	}
	server := os.NewFile(handle, "discord-test")
	defer server.Close()
	client, err := os.OpenFile(path, os.O_RDWR|0x40000000, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer client.Close()
	// The client connected before ConnectNamedPipe, so ERROR_PIPE_CONNECTED is success.
	result, _, connectErr := kernel32.NewProc("ConnectNamedPipe").Call(handle, 0)
	if result == 0 && connectErr != syscall.Errno(535) {
		t.Fatal(connectErr)
	}
	if err = client.SetDeadline(time.Now().Add(40 * time.Millisecond)); err != nil {
		t.Fatal("pipe is not cancellable", err)
	}
	var b [1]byte
	if _, err = client.Read(b[:]); !os.IsTimeout(err) {
		t.Fatal("pipe read did not time out", err)
	}
	if err = client.SetDeadline(time.Now().Add(time.Second)); err != nil {
		t.Fatal(err)
	}
	go func() { _, _ = server.Write([]byte{42}) }()
	if _, err = client.Read(b[:]); err != nil || b[0] != 42 {
		t.Fatal("pipe did not recover after timeout", err, b)
	}
}
