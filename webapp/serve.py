"""Tiny dev server: http.server with no-cache headers so JSX/JS edits land
on the next refresh without forcing the user to hard-reload.

Threaded on purpose. Every page pulls a dozen-plus separate script tags (React,
Babel, the globals, one file per component), and a single-threaded server
serialises those, then resets connections once a browser opens several at once.
"""

import http.server
import socketserver
import sys


class ThreadedServer(socketserver.ThreadingTCPServer):
    daemon_threads = True
    allow_reuse_address = True
    # socketserver defaults the listen backlog to 5. Every page here opens ~20
    # connections at once (React, Babel, the globals, one file per component),
    # so the backlog overflows and the OS resets the surplus connections --
    # which the browser surfaces as a randomly missing script.
    request_queue_size = 128


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    # HTTP/1.1 keeps the connection alive between requests. The default 1.0
    # closes after each one, so a page with ~20 script tags burns ~20 sockets
    # every load; across a test run that piles up TIME_WAIT sockets until new
    # connections start getting reset. SimpleHTTPRequestHandler always sends a
    # Content-Length for files, so keep-alive is safe here.
    protocol_version = "HTTP/1.1"

    def handle_one_request(self):
        # Reloading cancels in-flight requests; that is normal, not an error.
        try:
            super().handle_one_request()
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            self.close_connection = True

    def log_message(self, fmt, *args):
        pass


class NoCacheHandler(QuietHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    # --cache keeps the default caching behaviour. Only the Playwright suite uses
    # it: every navigation there would otherwise re-download and re-transpile all
    # ~17 script tags, which pushes page loads past the navigation timeout.
    cached = "--cache" in sys.argv
    handler = QuietHandler if cached else NoCacheHandler
    with ThreadedServer(("127.0.0.1", port), handler) as httpd:
        mode = "cached" if cached else "no-cache"
        print(f"[Finch] Static server ({mode}) on http://localhost:{port}/")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
