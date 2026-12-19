"""Parse untrusted HTML into plain data: visible text, links, mailto targets and JSON-LD blocks.

The HTML is never rendered. Scripts are never executed. Only `application/ld+json` script bodies are kept,
and only as JSON data.
"""
from __future__ import annotations

import html
import json
import re
from html.parser import HTMLParser
from urllib.parse import unquote, urljoin, urlsplit

_SKIP = {"script", "style", "noscript", "template", "svg", "canvas", "iframe", "object", "head"}
_BLOCK = {"p", "div", "li", "ul", "ol", "br", "tr", "td", "th", "h1", "h2", "h3", "h4", "h5", "h6", "section",
          "article", "header", "footer", "table", "dt", "dd", "blockquote", "address", "pre", "hr", "main", "nav"}


class _Extractor(HTMLParser):
    def __init__(self, base_url: str):
        super().__init__(convert_charrefs=True)
        self.base_url = base_url
        self.text_parts: list[str] = []
        self.links: list[dict] = []
        self.mailtos: list[dict] = []
        self.jsonld: list[str] = []
        self.title = ""
        self._skip_depth = 0
        self._in_title = False
        self._in_jsonld = False
        self._jsonld_buf: list[str] = []
        self._anchor: dict | None = None

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k, v in attrs}
        if tag == "script" and a.get("type", "").lower().strip() == "application/ld+json":
            self._in_jsonld = True
            self._jsonld_buf = []
            return
        if tag == "title":
            self._in_title = True
        if tag in _SKIP and tag != "head":
            self._skip_depth += 1
            return
        if tag in _BLOCK:
            self.text_parts.append("\n")
        if tag == "a":
            href = a.get("href", "").strip()
            self._anchor = {"href": href, "text": []}

    def handle_endtag(self, tag):
        if tag == "script" and self._in_jsonld:
            self._in_jsonld = False
            self.jsonld.append("".join(self._jsonld_buf))
            return
        if tag == "title":
            self._in_title = False
        if tag in _SKIP and tag != "head":
            self._skip_depth = max(0, self._skip_depth - 1)
            return
        if tag in _BLOCK:
            self.text_parts.append("\n")
        if tag == "a" and self._anchor is not None:
            anchor_text = " ".join("".join(self._anchor["text"]).split())
            href = self._anchor["href"]
            if href.lower().startswith("mailto:"):
                self.mailtos.append({"raw": href, "text": anchor_text, "pos": len("".join(self.text_parts))})
            elif href and not href.lower().startswith(("javascript:", "data:", "tel:", "#")):
                try:
                    absolute = urljoin(self.base_url, href)
                except ValueError:
                    absolute = None
                if absolute:
                    self.links.append({"url": absolute.split("#", 1)[0], "text": anchor_text})
            self._anchor = None

    def handle_data(self, data):
        if self._in_jsonld:
            self._jsonld_buf.append(data)
            return
        if self._in_title:
            self.title += data
        if self._skip_depth:
            return
        self.text_parts.append(data)
        if self._anchor is not None:
            self._anchor["text"].append(data)


def parse_html(markup: str, base_url: str) -> dict:
    p = _Extractor(base_url)
    try:
        p.feed(markup)
        p.close()
    except Exception:  # malformed markup: keep what was parsed
        pass
    text = "".join(p.text_parts)
    text = re.sub(r"[ \t\u00a0]+", " ", text)
    text = re.sub(r"\n\s*\n+", "\n", text)
    text = "\n".join(line.strip() for line in text.split("\n") if line.strip())
    return {"title": " ".join(p.title.split()), "text": text, "links": p.links, "mailtos": p.mailtos,
            "jsonld": p.jsonld}


def html_to_text(fragment: str) -> str:
    """For ATS descriptions (often HTML-escaped HTML)."""
    if not fragment:
        return ""
    raw = fragment
    if "&lt;" in raw and "<" not in raw:
        raw = html.unescape(raw)
    return parse_html(raw, "https://invalid.example/")["text"]


def decode_mailto(raw_href: str) -> list[str]:
    """`mailto:a@b.com?subject=x` -> ['a@b.com']. Query parameters (cc, bcc, body, subject) are ignored."""
    target = raw_href[len("mailto:"):] if raw_href.lower().startswith("mailto:") else raw_href
    target = target.split("?", 1)[0]
    target = unquote(target).strip()
    parts = [t.strip() for t in target.split(",") if t.strip()]
    return parts


def jsonld_objects(blocks: list[str]) -> list[dict]:
    out: list[dict] = []
    for b in blocks:
        try:
            data = json.loads(b.strip())
        except ValueError:
            continue
        stack = [data]
        while stack:
            item = stack.pop()
            if isinstance(item, list):
                stack.extend(item)
            elif isinstance(item, dict):
                if "@graph" in item and isinstance(item["@graph"], list):
                    stack.extend(item["@graph"])
                out.append(item)
    return out


def same_site(url: str, domains: set[str]) -> bool:
    host = (urlsplit(url).hostname or "").lower()
    return any(host == d or host.endswith("." + d) for d in domains)
