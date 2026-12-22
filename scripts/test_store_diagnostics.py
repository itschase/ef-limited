import json
import logging
import types
import unittest

from store_diagnostics import NavigationDiagnostics, safe_header, safe_url


class DiagnosticsTests(unittest.TestCase):
    def test_urls_remove_credentials_queries_and_challenge_tokens(self):
        self.assertEqual(
            safe_url("https://user:secret@example.com/package/123?token=secret#secret"),
            "https://example.com/package/123",
        )
        self.assertEqual(safe_url("https://example.com/cdn-cgi/challenge/token"),
                         "https://example.com/[other]")
        self.assertEqual(safe_header("abc\nxyz", 4), "abcx")

    def test_navigation_captures_only_allowlisted_metadata(self):
        handlers = {}
        frame = object()
        page = types.SimpleNamespace(main_frame=frame, on=lambda name, fn: handlers.update({name: fn}))
        request = types.SimpleNamespace(
            frame=frame, is_navigation_request=lambda: True, method="GET",
            url="https://example.com/category/limited-cars?secret=hidden",
            headers={"user-agent": "Test Browser", "cookie": "secret-cookie",
                     "authorization": "secret-auth"},
            failure="net::ERR_CONNECTION_RESET",
        )
        response = types.SimpleNamespace(
            request=request, url=request.url, status=403,
            headers={"cf-ray": "ray-id", "cf-mitigated": "challenge", "set-cookie": "secret-cookie"},
        )
        diag = NavigationDiagnostics()
        diag.setup(page)
        handlers["request"](request)
        handlers["response"](response)
        handlers["requestfailed"](request)
        report = diag.report(request.url, outcome="response")
        encoded = json.dumps(report)
        self.assertIn("Test Browser", encoded)
        self.assertIn("ray-id", encoded)
        self.assertIn("net::ERR_CONNECTION_RESET", encoded)
        for secret in ("secret-cookie", "secret-auth", "secret=hidden"):
            self.assertNotIn(secret, encoded)
        request.frame = object()
        handlers["request"](request)
        self.assertEqual(len(diag.events), 3)

    def test_solver_stages_are_captured_without_raw_messages(self):
        diag = NavigationDiagnostics()
        logger = logging.getLogger("scrapling")
        handlers = logger.handlers[:]
        with diag.capture_solver_logs():
            logger.info('The turnstile version discovered is "managed"')
            logger.info("Cloudflare page didn't disappear after 10s, continuing...")
            logger.info("Fetched https://example.com/?token=secret")
            logger.error("Failed to solve the Cloudflare challenge after 3 attempts")
        self.assertEqual(logger.handlers, handlers)
        self.assertEqual([e["stage"] for e in diag.events],
                         ["challenge_detected", "clearance_wait_expired", "challenge_failed"])
        self.assertNotIn("secret", json.dumps(diag.events))

    def test_event_limit_and_browser_error(self):
        diag = NavigationDiagnostics()
        for _ in range(35):
            diag.add({"event": "test"})
        diag.finish_browser(object())
        self.assertEqual(len(diag.events), 30)
        self.assertEqual(diag.dropped, 5)
        self.assertTrue(diag.browser["metadataUnavailable"])


if __name__ == "__main__":
    unittest.main()
