import unittest
from unittest.mock import patch, MagicMock
import os
import json
import sys
import types

fetchers = types.ModuleType("scrapling.fetchers")
fetchers.StealthyFetcher = types.SimpleNamespace(fetch=None)
with patch.dict(sys.modules, {"scrapling": types.ModuleType("scrapling"), "scrapling.fetchers": fetchers}):
    import scrapling_monitor as monitor


class DashboardDomainTests(unittest.TestCase):
    def setUp(self):
        self.origin = monitor.STORE_ORIGIN
        self.urls = monitor.STORE_URLS

    def tearDown(self):
        monitor.STORE_ORIGIN = self.origin
        monitor.STORE_URLS = self.urls

    def test_dashboard_domain_is_used_for_all_store_requests(self):
        response = MagicMock()
        response.__enter__.return_value.read.return_value = json.dumps({"domain": "everfall.tebex.io"}).encode()
        with patch.dict(os.environ, {"USE_MONITOR_STORE_DOMAIN": "true", "STORE_DOMAIN": ""}), \
             patch.object(monitor.urllib.request, "urlopen", return_value=response) as fetch:
            monitor.configure_store_domain()
            self.assertEqual(monitor.STORE_ORIGIN, "https://everfall.tebex.io")
            self.assertEqual(monitor.STORE_URLS, ["https://everfall.tebex.io/category/limited-cars"])
            self.assertEqual(fetch.call_args.args[0].full_url, monitor.PUBLIC_ORIGIN + "/api/monitor/store-domain")
            request = fetch.call_args.args[0]
            self.assertEqual(request.get_header("User-agent"), monitor.WORKER_USER_AGENT)
            self.assertEqual(request.get_header("X-cron-secret"), monitor.CRON_SECRET)

    def test_explicit_override_does_not_fetch_dashboard(self):
        with patch.dict(os.environ, {"USE_MONITOR_STORE_DOMAIN": "true", "STORE_DOMAIN": "everfall.tebex.io"}), \
             patch.object(monitor.urllib.request, "urlopen") as fetch:
            monitor.configure_store_domain()
            fetch.assert_not_called()

    def test_invalid_dashboard_domain_is_rejected(self):
        response = MagicMock()
        response.__enter__.return_value.read.return_value = b'{"domain":"example.com"}'
        with patch.dict(os.environ, {"USE_MONITOR_STORE_DOMAIN": "true", "STORE_DOMAIN": ""}), \
             patch.object(monitor.urllib.request, "urlopen", return_value=response), self.assertRaises(ValueError):
            monitor.configure_store_domain()


if __name__ == "__main__":
    unittest.main()
