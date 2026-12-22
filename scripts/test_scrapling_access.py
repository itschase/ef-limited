"""Offline tests for store access blocking."""
import sys
import types
import unittest
from unittest.mock import patch

fetchers = types.ModuleType("scrapling.fetchers")
fetchers.StealthyFetcher = types.SimpleNamespace(fetch=None)
with patch.dict(sys.modules, {"scrapling": types.ModuleType("scrapling"), "scrapling.fetchers": fetchers}):
    import scrapling_monitor as monitor


class StoreAccessTests(unittest.TestCase):
    def setUp(self):
        monitor._access_blocked = False
        monitor._last_request = 0

    def tearDown(self):
        monitor._access_blocked = False
        monitor._last_request = 0

    def test_challenge_stops_further_requests(self):
        page = types.SimpleNamespace(status=403, html_content="Just a moment...", url="https://example.com")
        with patch.object(monitor.StealthyFetcher, "fetch", return_value=page) as fetch:
            monitor.fetch_page("https://example.com")
            with self.assertRaises(RuntimeError):
                monitor.fetch_page("https://example.com/package/1")
            self.assertEqual(fetch.call_count, 1)
            self.assertTrue(fetch.call_args.kwargs["solve_cloudflare"])

    def test_rate_limit_without_challenge_stops_requests(self):
        page = types.SimpleNamespace(status=429, html_content="Too many requests")
        with patch.object(monitor.StealthyFetcher, "fetch", return_value=page):
            monitor.fetch_page("https://example.com")
            self.assertTrue(monitor._access_blocked)


if __name__ == "__main__":
    unittest.main()
