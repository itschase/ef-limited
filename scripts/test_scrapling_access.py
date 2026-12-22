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

    def test_store_domain_selection(self):
        self.assertEqual(monitor.resolve_store_origin(None), "https://store.everfallcommunity.com")
        self.assertEqual(monitor.resolve_store_origin(" Everfall.Tebex.io "), "https://everfall.tebex.io")
        for value in ("example.com", "https://everfall.tebex.io", "everfall.tebex.io/other"):
            with self.subTest(value=value), self.assertRaises(ValueError):
                monitor.resolve_store_origin(value)

    def test_package_checks_use_selected_domain(self):
        with patch.object(monitor, "STORE_ORIGIN", "https://everfall.tebex.io"), \
             patch.object(monitor, "fetch_page", return_value=(404, "", "")) as fetch:
            listing = monitor.parse_package_details("123")
            self.assertEqual(listing["url"], "https://everfall.tebex.io/package/123")
            fetch.assert_called_with("https://everfall.tebex.io/package/123")
            self.assertTrue(monitor.verify_sold_out("456"))
            fetch.assert_called_with("https://everfall.tebex.io/package/456")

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
