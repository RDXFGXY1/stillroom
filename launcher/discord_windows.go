//go:build windows

package main

import (
	"errors"
	"fmt"
	"os"
)

func dialDiscord() (discordPipe, error) {
	for index := 0; index < 10; index++ {
		// Overlapped I/O makes reads/writes cancellable with Go deadlines. Do not
		// open a synchronous pipe: a stopped Discord must never hang the launcher.
		file, err := os.OpenFile(fmt.Sprintf(`\\?\pipe\discord-ipc-%d`, index), os.O_RDWR|0x40000000, 0)
		if err == nil {
			return file, nil
		}
	}
	return nil, errors.New("Open the Discord desktop app to connect")
}
