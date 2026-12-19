"""Infer writing preferences from a few of your own emails. Only aggregate style settings are kept: no sample text,
names or recipient details are stored."""
from __future__ import annotations

import re


def infer_voice(samples: list[str]) -> dict:
    greetings, signoffs, lengths, contractions, questions = [], [], [], 0, []
    for s in samples:
        s = s.strip()
        if not s:
            continue
        lines = [l.strip() for l in s.split("\n") if l.strip()]
        if not lines:
            continue
        g = re.match(r"^(hi|hello|hey|dear|good (morning|afternoon))\b", lines[0], re.I)
        if g:
            greetings.append(g.group(1).capitalize())
        for l in lines[-4:]:
            m = re.match(r"^(thanks|thank you|best|regards|kind regards|best regards|cheers|warm regards|sincerely)[,!.]?$", l, re.I)
            if m:
                signoffs.append(m.group(1)[0].upper() + m.group(1)[1:].lower() + ",")
        body = " ".join(lines[1:-2]) if len(lines) > 3 else " ".join(lines)
        for sent in re.split(r"(?<=[.!?])\s+", body):
            w = len(sent.split())
            if w:
                lengths.append(w)
        contractions += len(re.findall(r"\b\w+'(m|re|ve|ll|d|s|t)\b", body))
        questions += re.findall(r"[^.?!]*\?", body)
    out = {}
    if greetings:
        g = max(set(greetings), key=greetings.count)
        out["greeting_named"] = f"{g} {{first}},"
        out["greeting_inbox"] = "Hello," if g in ("Hi", "Hey", "Hello") else "Dear Hiring Team,"
    if signoffs:
        out["sign_off"] = max(set(signoffs), key=signoffs.count)
    if lengths:
        avg = sum(lengths) / len(lengths)
        out["max_sentence_words"] = int(max(12, min(28, round(avg * 1.6))))
        out["avg_sentence_words"] = round(avg, 1)
    out["contractions"] = contractions >= max(1, len(samples) // 2)
    if questions:
        starts = [q.strip().split(" ", 1)[0].lower() for q in questions if q.strip()]
        out["request_style"] = "would/could question" if any(s in ("would", "could", "can") for s in starts) else "direct question"
    out["style_name"] = "Inferred from your samples"
    return out
