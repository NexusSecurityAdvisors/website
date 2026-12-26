#!/usr/bin/env python3
"""Fail a pull request whose public text breaks the publishing rules.

Checks the PR title and body, every commit message in the PR, and every commit author and committer.
Input comes from the environment only (never interpolated into a shell): PR_TITLE, PR_BODY,
BASE_SHA, HEAD_SHA, ALLOWED_AUTHORS (comma-separated emails). Stdlib only.
"""
import os
import re
import subprocess
import sys

# Built from parts so this file doesn't match itself when other tools scan the repo.
_AI = r"(?:clau" r"de|anthro" r"pic|chat ?gpt|open ?ai|copi" r"lot|gemi" r"ni|code" r"x|cur" r"sor)"
RULES = [
    ("AI co-author trailer", re.compile(r"co-authored-by:[^\n]*" + _AI, re.I)),
    ("'Generated with' AI line", re.compile(r"generated (?:with|by)[^\n]{0,40}" + _AI, re.I)),
    ("AI session trailer or link", re.compile(r"clau" r"de-session:|clau" r"de\.ai/code|clau" r"de\.com/clau" r"de-code", re.I)),
    ("AI noreply address", re.compile(r"noreply@anthro" r"pic\.com", re.I)),
    ("robot emoji signature", re.compile("\N{ROBOT FACE}")),
]
BOT = re.compile(r"\[bot\]@users\.noreply\.github\.com$|^noreply@github\.com$", re.I)


def text_findings(where: str, text: str) -> list[str]:
    return [f"{where}: {name}" for name, rx in RULES if rx.search(text or "")]


def author_findings(sha: str, email: str, allowed: set[str], role: str = "author") -> list[str]:
    e = email.strip().lower()
    return [] if e in allowed or BOT.search(e) else [f"commit {sha[:7]}: {role} {email} is not an allowed {role}"]


def commits(base: str, head: str) -> list[tuple[str, str, str, str]]:
    out = subprocess.run(["git", "log", "--format=%H%x1f%ae%x1f%ce%x1f%B%x1e", f"{base}..{head}"],
                         check=True, capture_output=True, text=True).stdout
    return [tuple(r.strip("\n").split("\x1f", 3)) for r in out.split("\x1e") if r.strip()]


def main() -> int:
    allowed = {a.strip().lower() for a in os.environ.get("ALLOWED_AUTHORS", "").split(",") if a.strip()}
    found = text_findings("PR title", os.environ.get("PR_TITLE", "")) + text_findings("PR body", os.environ.get("PR_BODY", ""))
    base, head = os.environ.get("BASE_SHA"), os.environ.get("HEAD_SHA")
    if base and head:
        for sha, author, committer, msg in commits(base, head):
            found += text_findings(f"commit {sha[:7]} message", msg) + author_findings(sha, author, allowed)
            found += author_findings(sha, committer, allowed, "committer")
    for f in found:
        print(f"::error::{f}")
    print("public-text guard: " + ("FAIL" if found else "OK"))
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
