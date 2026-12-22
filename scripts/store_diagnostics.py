"""Privacy-conscious browser navigation diagnostics for store checks."""
from __future__ import annotations

import logging
import re
import time
from contextlib import contextmanager
from typing import Any
from urllib.parse import urlsplit


def safe_url(url: str) -> str:
    """Keep the origin and known public paths, dropping credentials and queries."""
    try:
        parsed = urlsplit(url)
        host = parsed.hostname or "unknown"
        path = parsed.path
        if not (re.fullmatch(r"/category/limited-cars/?", path) or re.fullmatch(r"/package/\d+/?", path)):
            path = "/[other]"
        return f"{parsed.scheme}://{host}{path}"
    except ValueError:
        return "[invalid URL]"


def safe_header(value: Any, limit: int = 240) -> str | None:
    if not isinstance(value, str):
        return None
    return re.sub(r"[\x00-\x1f\x7f]", "", value)[:limit]


class NavigationDiagnostics:
    def __init__(self) -> None:
        self.started = time.monotonic()
        self.events: list[dict[str, Any]] = []
        self.browser: dict[str, Any] = {}
        self.dropped = 0

    def add(self, event: dict[str, Any]) -> None:
        if len(self.events) >= 30:
            self.dropped += 1
            return
        event["elapsedMs"] = round((time.monotonic() - self.started) * 1000)
        self.events.append(event)

    @contextmanager
    def capture_solver_logs(self):
        """Keep useful solver stages while suppressing raw library URLs and messages."""
        diagnostics = self

        class SafeHandler(logging.Handler):
            def emit(self, record):
                message = record.getMessage()
                stage = None
                details = {}
                match = re.search(r'The turnstile version discovered is "(managed|embedded|non-interactive|interactive)"', message)
                if match:
                    stage = "challenge_detected"
                    details["type"] = match.group(1)
                elif "Cloudflare page didn't disappear after 10s" in message:
                    stage = "clearance_wait_expired"
                elif "Looks like Cloudflare captcha is still present" in message:
                    stage = "challenge_retry"
                elif "Cloudflare captcha is solved" in message:
                    stage = "challenge_cleared"
                elif "Failed to solve the Cloudflare challenge" in message:
                    stage = "challenge_failed"
                elif "No Cloudflare challenge found" in message:
                    stage = "no_challenge"
                elif record.levelno >= logging.WARNING:
                    stage = "library_warning"
                    details["level"] = record.levelname
                if stage:
                    diagnostics.add({"event": "solver", "stage": stage, **details})

        logger = logging.getLogger("scrapling")
        old_handlers, old_level, old_propagate = logger.handlers[:], logger.level, logger.propagate
        logger.handlers = [SafeHandler()]
        logger.setLevel(logging.INFO)
        logger.propagate = False
        try:
            yield
        finally:
            logger.handlers = old_handlers
            logger.setLevel(old_level)
            logger.propagate = old_propagate

    def setup(self, page: Any) -> None:
        def is_main_navigation(request: Any) -> bool:
            try:
                return request.is_navigation_request() and request.frame == page.main_frame
            except Exception:
                return False

        def on_request(request: Any) -> None:
            if not is_main_navigation(request):
                return
            try:
                headers = request.headers
                self.add({
                    "event": "request", "url": safe_url(request.url),
                    "method": safe_header(request.method, 12),
                    "userAgent": safe_header(headers.get("user-agent")),
                    "acceptLanguage": safe_header(headers.get("accept-language"), 100),
                    "secChUa": safe_header(headers.get("sec-ch-ua")),
                    "secFetchSite": safe_header(headers.get("sec-fetch-site"), 40),
                })
            except Exception:
                self.add({"event": "request_metadata_unavailable"})

        def on_response(response: Any) -> None:
            if not is_main_navigation(response.request):
                return
            try:
                headers = response.headers
                self.add({
                    "event": "response", "url": safe_url(response.url),
                    "status": response.status,
                    "cfRay": safe_header(headers.get("cf-ray"), 80),
                    "cfMitigated": safe_header(headers.get("cf-mitigated"), 40),
                    "server": safe_header(headers.get("server"), 80),
                    "contentType": safe_header(headers.get("content-type"), 100),
                    "retryAfter": safe_header(headers.get("retry-after"), 80),
                })
            except Exception:
                self.add({"event": "response_metadata_unavailable"})

        def on_failed(request: Any) -> None:
            if is_main_navigation(request):
                failure = request.failure or ""
                code = re.search(r"net::ERR_[A-Z_]+", failure)
                self.add({"event": "request_failed", "url": safe_url(request.url),
                          "errorCode": code.group(0) if code else "unknown"})

        page.on("request", on_request)
        page.on("response", on_response)
        page.on("requestfailed", on_failed)

    def finish_browser(self, page: Any) -> None:
        try:
            values = page.evaluate("""() => ({
                userAgent: navigator.userAgent,
                platform: navigator.platform,
                language: navigator.language,
                webdriver: navigator.webdriver
            })""")
            self.browser = {k: safe_header(v) if isinstance(v, str) else v
                            for k, v in values.items()
                            if k in ("userAgent", "platform", "language", "webdriver")
                            and isinstance(v, (str, bool))}
        except Exception:
            self.browser = {"metadataUnavailable": True}

    def report(self, url: str, **outcome: Any) -> dict[str, Any]:
        return {"target": safe_url(url), "durationMs": round((time.monotonic() - self.started) * 1000),
                "browser": self.browser, "navigation": self.events,
                "droppedEvents": self.dropped, **outcome}
