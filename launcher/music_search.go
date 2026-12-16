package main

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

// Read public search metadata only. yt-dlp remains responsible for all streams
// and for search whenever YouTube changes its page layout.
func quickMusicSearch(ctx context.Context, query string) []musicTrack {
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, "GET", "https://www.youtube.com/results?search_query="+url.QueryEscape(query), nil)
	if err != nil {
		return nil
	}
	req.Header.Set("User-Agent", "Stillroom/2.7")
	req.Header.Set("Accept-Language", "en-US")
	client := http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := client.Do(req)
	if err != nil {
		return nil
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil
	}
	data, err := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	if err != nil {
		return nil
	}
	return searchVideos(data)
}

type videoText struct {
	SimpleText string
	Runs       []struct{ Text string }
}

func (v videoText) text() string {
	if v.SimpleText != "" {
		return v.SimpleText
	}
	var s strings.Builder
	for _, r := range v.Runs {
		s.WriteString(r.Text)
	}
	return s.String()
}
func searchVideos(data []byte) []musicTrack {
	var tracks []musicTrack
	seen := map[string]bool{}
	for _, chunk := range bytes.SplitN(data, []byte(`"videoRenderer":`), 32)[1:] {
		var video struct {
			VideoID                      string
			Title, OwnerText, LengthText videoText
			Badges                       []struct{ MetadataBadgeRenderer struct{ Style string } }
		}
		if json.NewDecoder(bytes.NewReader(chunk)).Decode(&video) != nil || !musicVideoID.MatchString(video.VideoID) || video.Title.text() == "" || seen[video.VideoID] {
			continue
		}
		info := musicInfo{ID: video.VideoID, Title: video.Title.text(), Channel: video.OwnerText.text()}
		for _, badge := range video.Badges {
			if badge.MetadataBadgeRenderer.Style == "BADGE_STYLE_TYPE_LIVE_NOW" {
				info.Live = true
			}
		}
		for _, part := range strings.Split(video.LengthText.text(), ":") {
			n, err := strconv.Atoi(part)
			if err != nil {
				info.Duration = 0
				break
			}
			info.Duration = info.Duration*60 + float64(n)
		}
		if !info.Live && info.Duration <= 0 {
			continue
		}
		tracks = append(tracks, info.track())
		seen[info.ID] = true
		if len(tracks) == 8 {
			break
		}
	}
	return tracks
}
