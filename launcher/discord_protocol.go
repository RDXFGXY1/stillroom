package main

import (
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"time"
)

// Discord's local IPC protocol. No account credentials or network API are used.
type discordPipe interface {
	io.ReadWriteCloser
	SetDeadline(time.Time) error
}

type discordConnection struct {
	pipe  discordPipe
	nonce uint64
}

func writeDiscordFrame(w io.Writer, opcode uint32, data []byte) error {
	if len(data) > 64<<10 {
		return errors.New("Discord frame is too large")
	}
	frame := make([]byte, 8+len(data))
	binary.LittleEndian.PutUint32(frame, opcode)
	binary.LittleEndian.PutUint32(frame[4:], uint32(len(data)))
	copy(frame[8:], data)
	for len(frame) > 0 {
		n, err := w.Write(frame)
		if err != nil {
			return err
		}
		if n == 0 {
			return io.ErrShortWrite
		}
		frame = frame[n:]
	}
	return nil
}

func readDiscordFrame(r io.Reader) (uint32, []byte, error) {
	var header [8]byte
	if _, err := io.ReadFull(r, header[:]); err != nil {
		return 0, nil, err
	}
	size := binary.LittleEndian.Uint32(header[4:])
	if size > 64<<10 {
		return 0, nil, errors.New("Discord frame is too large")
	}
	data := make([]byte, int(size))
	_, err := io.ReadFull(r, data)
	return binary.LittleEndian.Uint32(header[:]), data, err
}

func (c *discordConnection) reply(expectedNonce string, ready bool) error {
	for count := 0; count < 32; count++ {
		opcode, data, err := readDiscordFrame(c.pipe)
		if err != nil {
			return err
		}
		switch opcode {
		case 2:
			return errors.New("Discord closed the connection")
		case 3:
			if err := writeDiscordFrame(c.pipe, 4, data); err != nil {
				return err
			}
			continue
		case 1:
			var response struct {
				Nonce   string `json:"nonce"`
				Event   string `json:"evt"`
				Command string `json:"cmd"`
			}
			if json.Unmarshal(data, &response) != nil {
				return errors.New("Invalid Discord response")
			}
			if response.Event == "ERROR" {
				return errors.New("Discord rejected the presence. Check the Application ID")
			}
			if ready && response.Event == "READY" || !ready && response.Nonce == expectedNonce && response.Command == "SET_ACTIVITY" {
				return nil
			}
		default:
			return errors.New("Unexpected Discord opcode")
		}
	}
	return errors.New("Discord did not acknowledge the presence")
}

func connectDiscord(id string, dial func() (discordPipe, error)) (*discordConnection, error) {
	pipe, err := dial()
	if err != nil {
		return nil, err
	}
	c := &discordConnection{pipe: pipe}
	if err = pipe.SetDeadline(time.Now().Add(3 * time.Second)); err == nil {
		data, _ := json.Marshal(map[string]any{"v": 1, "client_id": id})
		if err = writeDiscordFrame(pipe, 0, data); err == nil {
			err = c.reply("", true)
		}
	}
	if err != nil {
		pipe.Close()
		return nil, err
	}
	return c, nil
}

func (c *discordConnection) activity(activity *discordActivity) error {
	if err := c.pipe.SetDeadline(time.Now().Add(3 * time.Second)); err != nil {
		return err
	}
	c.nonce++
	nonce := fmt.Sprint(c.nonce)
	data, _ := json.Marshal(map[string]any{"cmd": "SET_ACTIVITY", "nonce": nonce, "args": map[string]any{"pid": os.Getpid(), "activity": activity}})
	if err := writeDiscordFrame(c.pipe, 1, data); err != nil {
		return err
	}
	return c.reply(nonce, false)
}

func (c *discordConnection) close() { _ = c.activity(nil); _ = c.pipe.Close() }
