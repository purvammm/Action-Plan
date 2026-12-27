"""Unit tests for the build's Markdown rendering of lists (tools/build.py: loosen_lists, render_md).

A list may start right after a paragraph line, as CommonMark allows; wrapped prose that happens to start with a
number ("2026." or "8192.") stays prose, and lists inside callouts, tables and fenced code behave as before.

    /root/.cache/venvs/course/bin/python tests/unit/markdown_lists.test.py      (exit code 1 on any failure)
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))
import build  # noqa: E402

CTX = build.Ctx({"matrix": {"models": []}, "facts": {}, "changed": {}})
CASES = [
    ("a bullet list after a paragraph line", "Steps:\n- one\n- two",
     "<p>Steps:</p>\n<ul>\n<li>one</li>\n<li>two</li>\n</ul>"),
    ("an ordered list after a paragraph line", "Do this:\n1. one\n2. two",
     "<p>Do this:</p>\n<ol>\n<li>one</li>\n<li>two</li>\n</ol>"),
    ("a wrapped line starting with a year stays prose", "The duty applies from 2 August\n2026. It covers providers.",
     "<p>The duty applies from 2 August\n2026. It covers providers.</p>"),
    ("a wrapped line starting with a number stays prose", "We set num_ctx to\n8192. Answers then fit.",
     "<p>We set num_ctx to\n8192. Answers then fit.</p>"),
    ("emphasis at the start of a line stays prose", "This is\n*not* a list.",
     "<p>This is\n<em>not</em> a list.</p>"),
    ("wrapped list items keep their continuation lines", "- a long item\n  that wraps\n- second",
     "<ul>\n<li>a long item\n  that wraps</li>\n<li>second</li>\n</ul>"),
    ("a callout marker directly followed by a list", "> [!TIP]\n> - one\n> - two",
     '<div class="callout callout-tip" role="note"><p class="callout-title">Tip</p>\n<ul>\n<li>one</li>\n<li>two</li>\n</ul>\n</div>'),
    ("a callout paragraph followed by a list", "> [!WATCH]\n> Check these:\n> - one\n> - two",
     '<div class="callout callout-watch" role="note"><p class="callout-title">Watch out</p><p>Check these:</p>\n<ul>\n<li>one</li>\n'
     '<li>two</li>\n</ul>\n</div>'),
    ("a paragraph after a list, then a second list", "- a\n- b\n\nAfter the list:\n- c",
     "<ul>\n<li>a</li>\n<li>b</li>\n</ul>\n<p>After the list:</p>\n<ul>\n<li>c</li>\n</ul>"),
    ("a dash inside a table cell is not a list", "| a | b |\n|---|---|\n| - x | y |", None),
    ("fenced code is untouched", "Run:\n```console\n$ ls\n- not a list\n```", None),
]


def main() -> int:
    failures = 0
    for name, src, want in CASES:
        got = build.render_md(CTX, src)
        if want is not None:
            ok = got == want
        elif "table" in name:
            ok = "<ul>" not in got and "<td>- x</td>" in got
        else:
            ok = "<ul>" not in got and "- not a list" in got and "<pre>" in got
        if not ok:
            failures += 1
            print(f"FAIL {name}\n  source: {src!r}\n  got:    {got!r}" + (f"\n  want:   {want!r}" if want else ""))
    print(f"markdown lists: {len(CASES)} cases, {failures} failure(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
