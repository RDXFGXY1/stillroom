//go:build !windows

package main

import "os/exec"

func configureMusicCommand(cmd *exec.Cmd) {}
