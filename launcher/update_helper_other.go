//go:build !windows

package main

import (
	"context"
	"errors"
)

func updateInProgress(string) bool { return false }
func startUpdateHelper(context.Context, updatePlan) error {
	return errors.New("Self-installation is available on Windows")
}
func runUpdateHelper(string) error   { return errors.New("Self-installation is available on Windows") }
func updateResultPath(string) string { return "" }

type updateResult struct {
	Version string `json:"version"`
	Error   string `json:"error"`
}
