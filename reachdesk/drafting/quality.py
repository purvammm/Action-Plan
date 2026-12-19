"""Quality checks run before review and again at freeze time.

Severity 'block' prevents freezing. Severity 'warn' is shown on the review and freeze screens.
"""
from __future__ import annotations

import re

from ..util.text import first_name, fold, jaccard, shingles, word_count

BANNED = [
    (r"i hope (this|my) (e-?mail|message|note) finds you well", "cliché opener"),
    (r"esteemed (organi[sz]ation|company|firm)", "cliché"),
    (r"\bpassionate\b", "filler adjective"),
    (r"results[- ]driven", "filler adjective"),
    (r"perfect fit", "overclaiming"),
    (r"dream (company|job|role)", "vague admiration"),
    (r"\bi (have )?always (admired|wanted to work)", "vague admiration"),
    (r"(huge|big) fan of", "vague admiration"),
    (r"\b(urgent|asap|immediately)\b", "invented urgency"),
    (r"\bany (job|role|position|opening)s? (that )?(is|are|you have|available)\b", "generic request for any job"),
    (r"\bto whom it may concern\b", "impersonal opener"),
    (r"\bkindly\b", "stiff wording"),
    (r"\bdo the needful\b", "stiff wording"),
    (r"\bsynerg", "jargon"),
    (r"\bleverag", "jargon"),
]
UNSUPPORTED = [
    (r"\b\d+\+?\s*(years?|yrs)\b(?! ago)", "duration claim not in your approved facts"),
    (r"\b(in|to) production\b|\bproduction (experience|systems|code)\b", "production experience claim"),
    (r"\bcertifi(ed|cation)\b", "certification claim"),
    (r"\bmy clients?\b|\bclient projects?\b", "client claim"),
    (r"\b(deployed|hosted) (it |them )?(on|to) (aws|azure|gcp|the cloud)\b", "cloud deployment claim"),
    (r"\bpublished (a |my )?(paper|article)\b", "publication claim"),
    (r"\b\d{2,}\s*(users|customers|downloads)\b", "user metric claim"),
]
FAMILIARITY = [
    (r"\bas (we )?(discussed|mentioned)\b", "implies a previous conversation"),
    (r"\b(we|i) (spoke|talked|met)\b", "implies a previous meeting"),
    (r"\bfollowing (up on )?our (call|conversation|chat|meeting)\b", "implies a previous conversation"),
    (r"\b(suggested|told me) (i|to) (reach out|contact|email)\b", "implies a referral"),
    (r"\breferred (me|by)\b", "referral claim"),
    (r"\bi (read|loved|enjoyed) your (article|post|blog|talk|paper)\b", "claims you read their work"),
    (r"\bi (use|have used|love) your (product|app|platform|tool)\b", "claims product use"),
    (r"\bopened my (e-?mail|message)\b", "implies tracking"),
]
APPLICATION_CLAIM = re.compile(r"\b(i (have )?(already )?applied|my application|i submitted)\b", re.I)
ATTACH_CLAIM = re.compile(r"\b(attached|attachment|enclosed|please find)\b", re.I)
VISA_CLAIM = re.compile(r"\b(you|your team) (sponsor|offer(s)? (visa )?sponsorship|provide(s)? visas?)\b|"
                        r"\bsince you (sponsor|offer)\b", re.I)
INBOX_CLAIM = re.compile(r"\b(i (can )?see (that )?you (read|opened)|delivered to your inbox)\b", re.I)
PLACEHOLDER = re.compile(r"\{[^}]*\}|\[[A-Z _]{2,}\]|<[A-Z _]{2,}>|\bTODO\b|\bXXX\b|\bTBD\b|lorem ipsum", re.I)
FALSE_THREAD = re.compile(r"^\s*(re|fwd?|fw|aw|sv|vs)\s*:", re.I)


def check(subject: str, body: str, *, contact: dict, job: dict | None, employer: dict, facts: list[dict],
          evidence: list[dict], attachment: bool, application_confirmed: bool, other_bodies: list[str] | None = None,
          other_employer_names: list[str] | None = None, other_contact_names: list[str] | None = None) -> dict:
    issues: list[dict] = []

    def add(code: str, severity: str, message: str) -> None:
        issues.append({"code": code, "severity": severity, "message": message})

    text = f"{subject}\n{body}"
    lt = fold(text)
    if FALSE_THREAD.search(subject or ""):
        add("false_thread", "block", "Subject pretends to be a reply or forward.")
    if "\n" in (subject or "") or "\r" in (subject or ""):
        add("subject_newline", "block", "Subject contains a line break.")
    if len(subject or "") > 90:
        add("subject_long", "warn", "Subject is longer than 90 characters.")
    if not (subject or "").strip():
        add("subject_empty", "block", "Subject is empty.")
    if PLACEHOLDER.search(text):
        add("placeholder", "block", "Unresolved placeholder or template marker.")
    for pattern, why in BANNED:
        if re.search(pattern, lt):
            add("cliche", "warn", f"Avoid: {why} (“{re.search(pattern, lt).group(0)}”).")
    approved_text = fold(" ".join(f.get("claim") or "" for f in facts if f.get("may_appear")))
    for pattern, why in UNSUPPORTED:
        m = re.search(pattern, lt)
        if m and m.group(0) not in approved_text:
            add("unsupported", "block", f"Unsupported statement: {why} (“{m.group(0)}”).")
    for pattern, why in FAMILIARITY:
        m = re.search(pattern, lt)
        if m:
            add("familiarity", "block", f"Fabricated familiarity: {why} (“{m.group(0)}”).")
    if APPLICATION_CLAIM.search(body or "") and not application_confirmed:
        add("application_claim", "block", "Mentions an application that you have not confirmed as submitted.")
    if ATTACH_CLAIM.search(body or "") and not attachment:
        add("attachment_claim", "block", "Mentions an attachment, but no attachment is included.")
    if job and VISA_CLAIM.search(body or "") and (job.get("sponsorship") != "explicit_sponsored"):
        add("visa_claim", "block", "Claims visa sponsorship that the posting does not state.")
    if INBOX_CLAIM.search(body or ""):
        add("inbox_claim", "block", "Implies knowledge of their inbox or delivery.")
    # numbers about you must come from an approved fact
    months = r"(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*"
    for m in re.finditer(r"\b(\d{2,4})\b", body or ""):
        n = m.group(1)
        after = (body or "")[m.end(): m.end() + 10].lower()
        before = (body or "")[max(0, m.start() - 10): m.start()].lower()
        if re.match(r"\s*" + months, after) or re.search(months + r"\s*$", before):
            continue  # a date such as "21 Dec"
        if n in ("2025", "2026", "2027") or n in ((job or {}).get("requisition_id") or "") or n in (subject or ""):
            continue
        if n not in approved_text and n not in fold((job or {}).get("description") or "")[:20000]:
            add("number", "block", f"Number “{n}” is not in your approved facts or the posting.")
            break
    # greeting / names
    expected = first_name(contact.get("name")) if contact.get("kind") == "person" else None
    first_line = (body or "").strip().split("\n", 1)[0]
    if expected and expected.lower() not in first_line.lower():
        add("wrong_name", "block", f"Greeting does not use the contact's name ({expected}).")
    if not expected and re.match(r"^(hi|hello|dear)\s+[A-Z][a-z]+,", first_line) and contact.get("kind") == "inbox":
        add("name_on_inbox", "block", "Greeting uses a personal name, but this is a team inbox.")
    for other in other_contact_names or []:
        fn = first_name(other)
        if fn and fn != expected and len(fn) > 2 and re.search(r"\b" + re.escape(fn) + r"\b", body or ""):
            add("other_name", "block", f"Mentions another contact's name ({fn}).")
            break
    for other in other_employer_names or []:
        if other and other.lower() != (employer.get("name") or "").lower() and len(other) > 3 and \
                re.search(r"\b" + re.escape(other) + r"\b", text, re.I):
            add("cross_company", "block", f"Mentions a different employer ({other}).")
            break
    # specificity (swap test)
    concrete = [e for e in evidence if e.get("kind") in ("job_detail", "history") and (e.get("claim") or "").strip()]
    in_body = [e for e in concrete if fold(e["claim"])[:30] in fold(body or "")]
    req = (job or {}).get("requisition_id")
    if not in_body and not (req and req in text) and not (job or {}).get("exploratory"):
        add("generic", "warn", "Swap test: replacing the company name would leave this equally plausible. "
                               "Add a concrete detail from the posting.")
    # structure
    core = (body or "").split("\n\n")
    core_text = " ".join(core[1:-1]) if len(core) > 2 else body or ""
    wc = word_count(core_text)
    if wc > 130:
        add("too_long", "warn", f"{wc} words; aim for 55–110.")
    if wc < 25:
        add("too_short", "warn", f"{wc} words; check it still says why you are writing.")
    q = (body or "").count("?")
    if q > 1:
        add("multiple_asks", "warn", f"{q} questions; keep one question they can answer quickly.")
    if q == 0:
        add("no_ask", "warn", "No question: give them one thing they can answer quickly.")
    words = [w for w in re.findall(r"[a-z']{5,}", fold(core_text)) if w not in {"would", "could", "there", "their", "about", "which", "where"}]
    for w in set(words):
        if words.count(w) >= 3:
            add("repetition", "warn", f"“{w}” appears {words.count(w)} times.")
            break
    starts = [s.strip().split(" ", 1)[0] for s in re.split(r"(?<=[.!?])\s+", core_text) if s.strip()]
    if len(starts) >= 4 and sum(1 for s in starts if s == "I") >= 4:
        add("i_starts", "warn", "Several sentences start with “I”.")
    if other_bodies:
        mine = shingles(core_text)
        for ob in other_bodies:
            if jaccard(mine, shingles(ob)) > 0.8:
                add("near_duplicate", "warn", "Nearly identical to another draft; personalise the hook or question.")
                break
    if re.search(r"https?://", body or ""):
        add("link", "warn", "Contains a link; it will be listed on the approval screen.")
    blocked = any(i["severity"] == "block" for i in issues)
    return {"ok": not blocked, "issues": issues, "word_count": wc, "questions": q}
