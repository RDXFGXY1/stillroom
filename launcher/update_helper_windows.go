//go:build windows

package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

func updateMutexName(executable string) string {
	return `Local\Stillroom.Update.` + installationKey(executable)
}
func updateInProgress(executable string) bool {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	handle, _, _ := kernel32.NewProc("OpenMutexW").Call(0x100001, 0, uintptr(unsafe.Pointer(utf16(updateMutexName(executable)))))
	if handle == 0 {
		return false
	}
	defer syscall.CloseHandle(syscall.Handle(handle))
	state, _, _ := kernel32.NewProc("WaitForSingleObject").Call(handle, 0)
	if state == 0 || state == 0x80 {
		kernel32.NewProc("ReleaseMutex").Call(handle)
		return false
	}
	return state == 0x102
}
func lockUpdate(executable string) (func(), error) {
	runtime.LockOSThread()
	handle, _, err := kernel32.NewProc("CreateMutexW").Call(0, 1, uintptr(unsafe.Pointer(utf16(updateMutexName(executable)))))
	if handle == 0 {
		runtime.UnlockOSThread()
		return nil, err
	}
	if err == syscall.ERROR_ALREADY_EXISTS {
		state, _, _ := kernel32.NewProc("WaitForSingleObject").Call(handle, 0)
		if state != 0 && state != 0x80 {
			syscall.CloseHandle(syscall.Handle(handle))
			runtime.UnlockOSThread()
			return nil, errors.New("Another Stillroom update is already installing")
		}
	}
	return func() {
		kernel32.NewProc("ReleaseMutex").Call(handle)
		syscall.CloseHandle(syscall.Handle(handle))
		runtime.UnlockOSThread()
	}, nil
}
func quietCommand(path string, args ...string) *exec.Cmd {
	command := exec.Command(path, args...)
	command.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000200}
	return command
}
func copyFile(source, destination string) error {
	in, err := os.Open(source)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(destination, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0700)
	if err != nil {
		return err
	}
	_, copyErr := io.Copy(out, in)
	syncErr := out.Sync()
	closeErr := out.Close()
	return errors.Join(copyErr, syncErr, closeErr)
}
func startUpdateHelper(ctx context.Context, plan updatePlan) error {
	if err := writeJSON(filepath.Join(plan.Work, "plan.json"), plan); err != nil {
		return err
	}
	helper := filepath.Join(plan.Work, "installer.exe")
	if err := copyFile(plan.Executable, helper); err != nil {
		return err
	}
	command := quietCommand(helper, "--apply-update", filepath.Join(plan.Work, "plan.json"))
	command.Dir = plan.Work
	if err := command.Start(); err != nil {
		return err
	}
	deadline := time.NewTimer(45 * time.Second)
	defer deadline.Stop()
	ticker := time.NewTicker(50 * time.Millisecond)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			_ = command.Process.Kill()
			return ctx.Err()
		case <-deadline.C:
			_ = command.Process.Kill()
			return errors.New("The update installer could not start. Stillroom was left running")
		case <-ticker.C:
			if _, err := os.Stat(filepath.Join(plan.Work, "ready")); err == nil {
				_ = command.Process.Release()
				return nil
			}
			if data, err := os.ReadFile(filepath.Join(plan.Work, "helper-error.txt")); err == nil {
				_ = command.Process.Release()
				return errors.New(string(data))
			}
		}
	}
}
func openUpdateParent(plan updatePlan) (syscall.Handle, error) {
	handle, _, err := kernel32.NewProc("OpenProcess").Call(0x101000, 0, uintptr(plan.ParentPID))
	if handle == 0 {
		return 0, fmt.Errorf("The running app could not be identified: %w", err)
	}
	var name [32768]uint16
	size := uint32(len(name))
	result, _, err := kernel32.NewProc("QueryFullProcessImageNameW").Call(handle, 0, uintptr(unsafe.Pointer(&name[0])), uintptr(unsafe.Pointer(&size)))
	if result == 0 || !strings.EqualFold(filepath.Clean(syscall.UTF16ToString(name[:size])), filepath.Clean(plan.Executable)) {
		syscall.CloseHandle(syscall.Handle(handle))
		return 0, errors.New("The update parent is not the installed Stillroom app")
	}
	return syscall.Handle(handle), nil
}
func updateResultPath(executable string) string {
	root, err := updateCacheRoot()
	if err != nil {
		return ""
	}
	return filepath.Join(root, "result-"+installationKey(executable)+".json")
}

type updateResult struct {
	Version string `json:"version"`
	Error   string `json:"error"`
}

func saveUpdateResult(plan updatePlan, message string) {
	_ = writeJSON(updateResultPath(plan.Executable), updateResult{Version: plan.Update.Version, Error: message})
}
func waitForInstalledVersion(port int, version string) bool {
	client := &http.Client{Timeout: 700 * time.Millisecond, Transport: &http.Transport{Proxy: nil}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	defer client.CloseIdleConnections()
	deadline := time.Now().Add(20 * time.Second)
	for time.Now().Before(deadline) {
		response, err := client.Get(addressFor(port) + "/_stillroom/health")
		if err == nil {
			var status health
			decodeErr := json.NewDecoder(io.LimitReader(response.Body, 4096)).Decode(&status)
			response.Body.Close()
			if decodeErr == nil && status.App == applicationID && status.Version == version && status.LauncherVersion == version {
				return true
			}
		}
		time.Sleep(150 * time.Millisecond)
	}
	return false
}
func runUpdateHelper(planPath string) error {
	helper, err := os.Executable()
	if err != nil {
		return err
	}
	cache, err := updateCacheRoot()
	if err != nil {
		return err
	}
	if !strings.EqualFold(filepath.Clean(planPath), filepath.Join(filepath.Dir(helper), "plan.json")) {
		return errors.New("Invalid installer plan location")
	}
	data, err := os.ReadFile(planPath)
	if err != nil {
		return err
	}
	if len(data) > 1<<20 {
		return errors.New("Update plan is too large")
	}
	var plan updatePlan
	if err = json.Unmarshal(data, &plan); err != nil {
		return err
	}
	if err = validateUpdatePlan(plan, cache, helper); err != nil {
		return err
	}
	failBeforeExit := func(err error) error {
		_ = os.WriteFile(filepath.Join(plan.Work, "helper-error.txt"), []byte(err.Error()), 0600)
		return err
	}
	if err = verifyStagedFiles(plan); err != nil {
		return failBeforeExit(err)
	}
	parent, err := openUpdateParent(plan)
	if err != nil {
		return failBeforeExit(err)
	}
	defer func() {
		if parent != 0 {
			syscall.CloseHandle(parent)
		}
	}()
	unlock, err := lockUpdate(plan.Executable)
	if err != nil {
		return failBeforeExit(err)
	}
	locked := true
	defer func() {
		if locked {
			unlock()
		}
	}()
	// Prepare all replacement files and backups before asking the app to exit.
	transaction, err := prepareTransaction(plan)
	if err != nil {
		return failBeforeExit(err)
	}
	keepBackups := false
	defer func() {
		if !keepBackups {
			transaction.cleanup()
		}
	}()
	if err = os.WriteFile(filepath.Join(plan.Work, "ready"), []byte("ready"), 0600); err != nil {
		return failBeforeExit(err)
	}
	state, _, _ := kernel32.NewProc("WaitForSingleObject").Call(uintptr(parent), 45000)
	if state != 0 {
		return failBeforeExit(errors.New("Stillroom did not exit; no update files were installed"))
	}
	syscall.CloseHandle(parent)
	parent = 0
	start := func() (*exec.Cmd, error) {
		command := quietCommand(plan.Executable, restartArguments(plan)...)
		command.Dir = filepath.Dir(plan.Executable)
		return command, command.Start()
	}
	rollback := func(cause error) error {
		if !locked {
			newUnlock, lockErr := lockUpdate(plan.Executable)
			if lockErr != nil {
				keepBackups = true
				saveUpdateResult(plan, errors.Join(cause, lockErr).Error())
				return errors.Join(cause, lockErr)
			}
			unlock = newUnlock
			locked = true
		}
		restoreErr := transaction.rollback()
		if restoreErr != nil {
			keepBackups = true
			cause = errors.Join(cause, restoreErr, errors.New("Backups remain in the app's .stillroom-update folder"))
		}
		saveUpdateResult(plan, cause.Error())
		if locked {
			unlock()
			locked = false
		}
		if restoreErr == nil {
			command, startErr := start()
			if startErr == nil {
				_ = command.Process.Release()
			} else {
				cause = errors.Join(cause, startErr)
			}
		}
		return cause
	}
	if err = transaction.commit(nil); err != nil {
		return rollback(err)
	}
	unlock()
	locked = false
	command, err := start()
	if err != nil {
		return rollback(err)
	}
	if !waitForInstalledVersion(plan.Options.Port, plan.Update.Version) {
		_ = command.Process.Kill()
		_, _ = command.Process.Wait()
		newUnlock, lockErr := lockUpdate(plan.Executable)
		if lockErr != nil {
			keepBackups = true
			saveUpdateResult(plan, "The updated app did not respond; backups were kept. "+lockErr.Error())
			return lockErr
		}
		unlock = newUnlock
		locked = true
		return rollback(errors.New("The new version did not start correctly. The previous version was restored"))
	}
	_ = command.Process.Release()
	saveUpdateResult(plan, "")
	transaction.cleanup()
	transaction.roots = map[string]*targetRoot{}
	cleanupUpdateWork(plan.Work) // The running helper is locked on Windows; remove unlocked files on the next launch.
	return nil
}
