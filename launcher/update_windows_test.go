//go:build windows

package main

import (
	"path/filepath"
	"testing"
)

func TestUpdateMutexIsReleasedForRestartAndFutureUpdates(t *testing.T) {
	path := filepath.Join(t.TempDir(), "Stillroom.exe")
	for i := 0; i < 2; i++ {
		unlock, err := lockUpdate(path)
		if err != nil {
			t.Fatal(err)
		}
		result := make(chan bool, 1)
		go func() { result <- updateInProgress(path) }()
		if !<-result {
			unlock()
			t.Fatal("another thread did not observe the install lock")
		}
		unlock()
		go func() { result <- updateInProgress(path) }()
		if <-result {
			t.Fatal("restart remained blocked after unlocking")
		}
	}
}
