package main

import (
	"io"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPipProviders(t *testing.T) {
	for _, tc := range []struct{ provider, key, host, raw string }{
		{"Groq", "gsk_test", "api.groq.com", `{"choices":[{"message":{"content":"hi"}}]}`},
		{"Gemini", "AIza-test", "generativelanguage.googleapis.com", `{"candidates":[{"content":{"parts":[{"thought":true,"text":"hidden"},{"text":"hi"}]}}]}`},
	} {
		p := pipInput{Provider: tc.provider, Key: tc.key, Text: "study"}
		if !p.valid(false) {
			t.Fatal(tc.provider)
		}
		req, err := p.request(httptest.NewRequest("POST", "/", nil), false)
		if err != nil || req.URL.Host != tc.host {
			t.Fatal("host")
		}
		b, _ := io.ReadAll(req.Body)
		if strings.Contains(string(b)+req.URL.String(), p.Key) || pipAnswer(p.Provider, []byte(tc.raw)) != "hi" {
			t.Fatal("payload")
		}
		p.Model = "../../other"
		if p.valid(false) {
			t.Fatal("invalid model")
		}
		p.Model = ""
		p.Key = "gsk_test"
		if p.Provider == "Groq" {
			p.Key = "AIza-test"
		}
		if p.valid(false) {
			t.Fatal("mismatched key")
		}
	}
	if strings.Contains(pipFailure(401, []byte("sensitive")), "sensitive") {
		t.Fatal("provider error echoed")
	}
	w := httptest.NewRecorder()
	servePip(w, httptest.NewRequest("POST", "/_stillroom/chat", nil))
	if w.Code != 403 {
		t.Fatal("missing origin")
	}
}
