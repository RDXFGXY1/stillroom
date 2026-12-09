//go:build !windows

package main

import (
	"fmt"
	"os"
)

func showError(text string) { fmt.Fprintln(os.Stderr, text) }
func openBrowser(string) error {
	return fmt.Errorf("this launcher opens the browser on Windows; use --headless --no-browser here")
}
func activateWindow() {}
func runWindow(_, _ string, _ func(), _ bool) {
	showError("Use --headless --no-browser outside Windows.")
}
