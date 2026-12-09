package main

import (
	"errors"
	"testing"
)

func TestEarlyManualOpenIsCoalescedUntilControlsAreReady(t *testing.T) {
	gate := restoreGate{}
	calls := 0
	restore := func() { calls++ }
	gate.request(restore)
	gate.request(restore)
	if calls != 0 {
		t.Fatal("window was shown before initialization finished")
	}
	if !gate.initialized(restore) || calls != 1 {
		t.Fatal("early restore request was lost or duplicated")
	}
	gate.request(restore)
	if calls != 2 {
		t.Fatal("a ready launcher did not restore immediately")
	}
	quiet := restoreGate{}
	if quiet.initialized(restore) || calls != 2 {
		t.Fatal("quiet startup opened a window without a manual request")
	}
}

func TestRestoreWaitsForWindowAfterServerStarts(t *testing.T) {
	lookups, waits, restores := 0, 0, 0
	err := restoreWhenReady(func() uintptr {
		lookups++
		if lookups < 3 {
			return 0
		}
		return 42
	}, func(window uintptr) error {
		restores++
		if window != 42 {
			t.Fatal("restored the wrong window")
		}
		return nil
	}, func() { waits++ }, 10)
	if err != nil || lookups != 3 || waits != 2 || restores != 1 {
		t.Fatalf("lost or duplicated delayed-window request: lookups=%d waits=%d restores=%d error=%v", lookups, waits, restores, err)
	}
}
func TestRestoreDoesNotPretendMissingOrUnresponsiveWindowSucceeded(t *testing.T) {
	waits := 0
	err := restoreWhenReady(func() uintptr { return 0 }, func(uintptr) error { t.Fatal("sent to a missing window"); return nil }, func() { waits++ }, 3)
	if err == nil || waits != 2 {
		t.Fatal("missing window must fail after a bounded wait")
	}
	blocked := errors.New("UI did not acknowledge restoration")
	if err = restoreWhenReady(func() uintptr { return 42 }, func(uintptr) error { return blocked }, func() { t.Fatal("retrying after an explicit UI failure") }, 3); !errors.Is(err, blocked) {
		t.Fatal("UI failure was hidden")
	}
}
