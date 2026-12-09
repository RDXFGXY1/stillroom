//go:build !windows

package main

import "errors"

func dialDiscord() (discordPipe, error) {
	return nil, errors.New("Discord presence requires the Windows app")
}
