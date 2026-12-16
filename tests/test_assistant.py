import importlib.util
import json
import threading
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.request import Request, urlopen
from urllib.error import HTTPError


spec = importlib.util.spec_from_file_location("app", Path(__file__).resolve().parents[1] / "scripts/serve-preview.py")
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)


class PlanTests(unittest.TestCase):
    def test_safe_errors(self):
        for code, detail, expected in [(403, "unrestricted", "restrictions"), (401, "bad", "rejected"),
                                       (429, "billing", "quota"), (404, "", "Model"), (400, "", "Request")]:
            status, result = app.provider_error("Gemini", code, (detail + " secret-marker").encode())
            self.assertEqual(status, 502)
            self.assertIn(expected, result["error"])
            self.assertNotIn("secret-marker", result["error"])


    @patch.object(app.http.client, "HTTPSConnection")
    def test_conversation_formats_and_privacy(self, https):
        messages = [{"role": "user", "content": "Quiz me"},
                    {"role": "assistant", "content": "Which subject?"},
                    {"role": "user", "content": "Physics"}]
        connection = https.return_value
        response = connection.getresponse.return_value
        response.status = 200
        for provider in ("Groq", "Gemini"):
            answer = ({"choices": [{"message": {"content": "Ready"}}]}
                      if provider == "Groq" else
                      {"candidates": [{"content": {"parts": [{"thought": True, "text": "skip"}, {"text": "Ready"}]}}]})
            response.read.return_value = json.dumps(answer).encode()
            self.assertEqual(app.ask_pip(provider, "test-only", messages, chat=True), (200, {"reply": "Ready"}))
            method, path, body, headers = connection.request.call_args.args
            self.assertNotIn("test-only", path + body)
            self.assertIn("test-only", str(headers))
            payload = json.loads(body)
            if provider == "Groq":
                self.assertEqual(payload["messages"][1:], messages)
                self.assertEqual(path, "/openai/v1/chat/completions")
                self.assertEqual(payload["messages"][0]["content"], app.CHAT_INSTRUCTIONS)
            else:
                self.assertEqual([m["role"] for m in payload["contents"]], ["user", "model", "user"])
                self.assertEqual([m["parts"][0]["text"] for m in payload["contents"]], [m["content"] for m in messages])
                self.assertEqual(payload["systemInstruction"]["parts"][0]["text"], app.CHAT_INSTRUCTIONS)

    @patch.object(app, "ask_pip", return_value=(200, {"reply": "Hello!"}))
    def test_chat_endpoint(self, service):
        server = app.ThreadingHTTPServer(("127.0.0.1", 0), app.PreviewHandler)
        origin = f"http://127.0.0.1:{server.server_port}"
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            def send(messages, site=origin):
                payload = json.dumps(dict(provider="Gemini", key="test-only", messages=messages)).encode()
                return urlopen(Request(origin + "/_stillroom/chat", data=payload,
                                       headers={"Origin": site, "Content-Type": "application/json"}), timeout=3)
            user = {"role": "user", "content": "Hi"}
            bot = {"role": "assistant", "content": "Yes?"}
            with self.assertRaises(HTTPError) as err:
                send([user], "https://example.com")
            self.assertEqual(err.exception.code, 403)
            for bad in [[], [bot], [user, bot], [user, user, user], [dict(user, role="system")],
                        [dict(user, content=" ")], [dict(user, content="a"*4001)], [dict(user, extra=True)],
                        [user, bot]*7+[user], [user, dict(bot, content="a"*5500)]*3+[user]]:
                with self.assertRaises(HTTPError) as err:
                    send(bad)
                self.assertEqual(err.exception.code, 400)
            service.assert_not_called()
            with send([user, bot, user]) as response:
                self.assertEqual(json.load(response), {"reply": "Hello!"})
            service.assert_called_once_with("Gemini", "test-only", [user, bot, user], chat=True)
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=3)

    @patch.object(app.http.client, "HTTPSConnection")
    def test_only_chosen_provider_receives_request(self, https):
        connection = https.return_value
        response = connection.getresponse.return_value
        response.status = 200
        for provider, host, header, output in [
            ("Groq", "api.groq.com", "Authorization", {"choices": [{"message": {"content": "Plan"}}]}),
            ("Gemini", "generativelanguage.googleapis.com", "x-goog-api-key", {"candidates": [{"content": {"parts": [{"thought": True, "text": "ignore"}, {"text": "Plan"}]}}]})
        ]:
            response.read.return_value = json.dumps(output).encode()
            self.assertEqual(app.study_plan(provider, "test-only", "Study math"), (200, {"plan": "Plan"}))
            self.assertEqual(https.call_args.args[0], host)
            method, path, body, headers = connection.request.call_args.args
            self.assertEqual(method, "POST")
            self.assertIn("test-only", headers[header])
            self.assertNotIn("test-only", body + path)
            self.assertIn("Study math", body)
            self.assertTrue(connection.close.called)
        response.status = 429
        code, result = app.study_plan("Gemini", "test-only", "Study")
        self.assertEqual(code, 502)
        self.assertIn("quota", result["error"])

    @patch.object(app, "study_plan", return_value=(200, {"plan": "Study math"}))
    def test_local_helper(self, service):
        server = app.ThreadingHTTPServer(("127.0.0.1", 0), app.PreviewHandler)
        origin = f"http://127.0.0.1:{server.server_port}"
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            def send(site, name="Groq", key="test-only"):
                payload = json.dumps(dict(provider=name, key=key, text="Math")).encode()
                return urlopen(Request(origin + "/_stillroom/plan", data=payload,
                                       headers={"Origin": site, "Content-Type": "application/json"}), timeout=3)
            with self.assertRaises(HTTPError) as err:
                send("https://example.com")
            self.assertEqual(err.exception.code, 403)
            for provider, key in [("Other", "x"), ("Groq", "AIza-test"), ("Gemini", "gsk_test"), ("Groq", "bad\nkey")]:
                with self.assertRaises(HTTPError) as err:
                    send(origin, provider, key)
                self.assertEqual(err.exception.code, 400)
            service.assert_not_called()
            with send(origin) as reply:
                self.assertEqual(json.load(reply)["plan"], "Study math")
            service.assert_called_once_with("Groq", "test-only", "Math")
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=3)


if __name__ == "__main__":
    unittest.main()
