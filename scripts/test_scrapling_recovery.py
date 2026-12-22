"""Offline checks for transport recovery and access restrictions."""
import sys
import types
import unittest
from unittest.mock import patch

fetchers = types.ModuleType("scrapling.fetchers")
fetchers.StealthyFetcher = types.SimpleNamespace(fetch=None)
fetchers.Fetcher = types.SimpleNamespace(get=None)
with patch.dict(sys.modules, {"scrapling": types.ModuleType("scrapling"), "scrapling.fetchers": fetchers}):
    import scrapling_monitor as monitor


class RecoveryTests(unittest.TestCase):
    def setUp(self):
        monitor._access_blocked = False
        monitor._last_request = 0

    def tearDown(self):
        monitor._access_blocked = False
        monitor._last_request = 0

    def test_timeout_recovery_requires_no_access_signal(self):
        diagnostics = monitor.NavigationDiagnostics()
        self.assertTrue(monitor.is_recoverable_browser_error(TimeoutError(), diagnostics))
        for event in ({"stage": "challenge_detected"}, {"stage": "challenge_failed"},
                      {"stage": "clearance_wait_expired"}, {"status": 403}, {"status": 429},
                      {"cfMitigated": "challenge"}):
            diagnostics.events = [event]
            self.assertFalse(monitor.is_recoverable_browser_error(TimeoutError(), diagnostics))
        diagnostics.events = []
        self.assertFalse(monitor.is_recoverable_browser_error(TimeoutError("challenge timed out"), diagnostics))
        self.assertFalse(monitor.is_recoverable_browser_error(ValueError("bad configuration"), diagnostics))

    def test_http_recovery_uses_plain_request_and_stops_on_block(self):
        page = types.SimpleNamespace(status=403, html_content="Just a moment...", url="https://example.com")
        with patch.object(monitor, "FETCH_MODE", "http-recovery"), \
             patch.dict(sys.modules, {"scrapling.fetchers": fetchers}), \
             patch.object(fetchers.Fetcher, "get", return_value=page) as get:
            monitor.fetch_page("https://example.com")
            self.assertTrue(monitor._access_blocked)
            self.assertIsNone(get.call_args.kwargs["impersonate"])
            with self.assertRaises(RuntimeError):
                monitor.fetch_page("https://example.com/package/1")
            self.assertEqual(get.call_count, 1)

    def test_only_synced_transport_failure_requests_recovery(self):
        with patch.object(monitor, "configure_store_domain"), \
             patch.object(monitor, "CRON_SECRET", "test"), patch.object(monitor, "FETCH_MODE", "browser"), \
             patch.dict(monitor.os.environ, {"GITHUB_OUTPUT": ""}), \
             patch.object(monitor, "fetch_page", side_effect=monitor.RecoverableBrowserError("timeout")), \
             patch.object(monitor, "post_sync_to_worker", return_value=(202, "accepted")):
            self.assertEqual(monitor.main(), 2)
            with patch.object(monitor, "post_sync_to_worker", return_value=(503, "unavailable")):
                self.assertEqual(monitor.main(), 1)

    def test_challenge_never_requests_recovery(self):
        with patch.object(monitor, "configure_store_domain"), patch.object(monitor, "CRON_SECRET", "test"), \
             patch.object(monitor, "fetch_page", return_value=(403, "Just a moment...", "https://example.com")), \
             patch.object(monitor, "post_sync_to_worker", return_value=(202, "accepted")):
            self.assertEqual(monitor.main(), 1)

    def test_recovery_publishes_only_verified_category(self):
        html = "<h1>Limited Cars</h1>Tebex: no packages to display in this category" + " " * 250
        with patch.object(monitor, "configure_store_domain"), patch.object(monitor, "CRON_SECRET", "test"), \
             patch.object(monitor, "FETCH_MODE", "http-recovery"), \
             patch.object(monitor, "fetch_page", return_value=(200, html, monitor.STORE_URLS[0])), \
             patch.object(monitor, "get_currently_available_ids", return_value=[]), \
             patch.object(monitor, "post_sync_to_worker", return_value=(202, "accepted")) as sync:
            self.assertEqual(monitor.main(), 0)
            payload = sync.call_args.args[0]
            self.assertTrue(payload["authoritative"])
            self.assertEqual(payload["listings"], [])
            self.assertEqual(payload["targetUrl"], monitor.STORE_URLS[0])
            self.assertIn("HTTP recovery", payload["runner"])


if __name__ == "__main__":
    unittest.main()
