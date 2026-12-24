#!/usr/bin/env python3
"""Preview site/ with the response headers from site/_headers, as Cloudflare sends them.

  python3 tools/serve.py site        # http://127.0.0.1:8088

Rules apply in file order: a page rule adds to the /* rule, and "! Name" removes a header set earlier.
Cloudflare does not apply that removal for the bare "/" rule, so the home page gets both policies and
browsers enforce both (#152); this server does the same, so Lighthouse CI sees what visitors see (#199).
Left out on purpose: HSTS and upgrade-insecure-requests (this is plain HTTP) and CSP reporting, so
local and CI runs never send reports to production.
"""
import http.server
import os
import re
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else "site"
SKIP = {"strict-transport-security", "reporting-endpoints", "report-to"}
RULES = []  # [(path regex, bare "/" rule?, [(name, value or None to remove)])]

for line in open(os.path.join(ROOT, "_headers"), encoding="utf-8"):
    text = line.strip()
    if not text or text.startswith("#"):
        continue
    if not line[0].isspace():
        RULES.append((re.compile(re.escape(text).replace(r"\*", ".*") + r"\Z"), text == "/", []))
    elif text.startswith("!"):
        RULES[-1][2].append((text[1:].strip(), None))
    else:
        name, value = text.split(":", 1)
        if name.lower() not in SKIP:
            value = re.sub(r";?\s*(upgrade-insecure-requests|report-uri [^;]*|report-to [^;]*)(?=;|$)", "", value)
            RULES[-1][2].append((name.strip(), value.strip()))


def headers_for(path):
    out = []
    for pattern, bare_root, items in RULES:
        if not pattern.match(path):
            continue
        for name, value in items:
            if value is not None:
                out.append((name, value))
            elif not bare_root:
                out = [h for h in out if h[0].lower() != name.lower()]
    return out


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def url_path(self):
        return self.path.split("?")[0].split("#")[0]

    def translate_path(self, path):
        full = super().translate_path(path)
        return full + ".html" if not os.path.exists(full) and os.path.exists(full + ".html") else full

    def end_headers(self):
        for name, value in headers_for(self.url_path()):
            self.send_header(name, value)
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    print("Serving http://127.0.0.1:8088", flush=True)
    http.server.ThreadingHTTPServer(("127.0.0.1", 8088), Handler).serve_forever()
