"""Checks run on every draft: when it is generated, edited, regenerated, proposed by the model adapter, frozen and
approved. Severity 'block' prevents freezing; 'warn' is shown on the review and freeze screens.

The v2 rules: say you want to join the company; one target role; one simple question about current or upcoming
openings; offer the résumé without claiming it is attached. Never: your current role, employer, history,
experience level, career change or personal story; asking for advice, mentoring, an opinion, a meeting, a
portfolio review or a referral; an invented vacancy or application; flattery, praise, skill lists, sales
language, urgency, fake familiarity, clickbait or fake reply prefixes. A short, clear email is never "too short".
"""
from __future__ import annotations

import re

from ..util.text import first_name, fold, word_count

PLACEHOLDER = re.compile(r"\{[^}]*\}|\[[A-Za-z _]{2,}\]|<[A-Z _]{2,}>|\bTODO\b|\bXXX\b|\bTBD\b|lorem ipsum", re.I)
FALSE_THREAD = re.compile(r"^\s*(re|fwd?|fw|aw|sv|vs)\s*:", re.I)
CLICKBAIT = [
    (r"\bquick question\b", "“Quick question” hides why you are writing"),
    (r"question about (this|an|the|your) opportunity", "vague subject"),
    (r"\bopportunity\b", "vague subject; name the role"),
    (r"\b(urgent|important|asap|time[- ]sensitive|last chance|act now)\b", "urgency"),
    (r"!!|\?\?|\?!", "clickbait punctuation"),
    (r"\b(re|fwd?)\b\s*:", "fake reply prefix"),
    (r"^\s*$", "empty subject"),
]
BACKSTORY = [
    (r"\b(teacher|trainer|faculty|instructor|lecturer|tutor|educator)\b", "introduces you as a teacher or trainer"),
    (r"\b(teach|teaching|taught|my students|my learners|my trainees|my batch(es)?)\b", "describes your teaching work"),
    (r"\bmy (current )?(role|job|position|employer|company|team|work|manager)\b", "mentions your current role or employer"),
    (r"\bi (currently )?work(ing)? (at|for|as|in|with|on)\b", "describes your current work"),
    (r"\b(currently|presently) (working|employed|at|with|i)\b|\bi'?m currently\b|\bi am currently\b", "describes your current work"),
    (r"\b(tcs|tata consultancy)\b", "names your current employer"),
    (r"\b(previously|formerly|in my previous|my past|i('ve| have) worked|worked (at|as|on|with))\b", "employment history"),
    (r"\b\d+\+?\s*(years?|yrs|months?) (of )?(experience|exp)\b|\b(my|some|hands-on|industry|prior) experience\b|"
     r"\bexperience (in|with|as)\b|\bmy background\b|\bbackground in\b", "experience or background"),
    (r"\b(transition(ing)?|switch(ing)? (careers?|fields?|roles?|to|into)|mov(e|ing) into|career change|"
     r"changing careers|pivot(ing)?)\b", "career transition"),
    (r"\b(fresher|fresh graduate|recent graduate|new grad|graduated|graduating|entry[- ]level|early[- ]career|"
     r"beginner|just starting)\b", "experience level"),
    (r"\b(my journey|my story|passion(ate)?|ever since i|dream (job|company|role))\b", "personal story"),
    (r"\b(need (some |more )?experience|gain experience|get experience|want to learn|eager to learn|keen to learn|"
     r"learn from|grow my skills|upskill\w*|improve my skills)\b", "says you need experience or want to learn"),
]
ASKS = [
    (r"\b(advice|advise|guidance|mentor(ing|ship)?|pick your brain)\b", "asks for advice or mentoring"),
    (r"\byour (opinion|thoughts|perspective|insights?|feedback|take)\b", "asks for an opinion"),
    (r"\b(meeting|meet up|meet with|a call|quick call|phone call|video call|chat|coffee|zoom|15 minutes|"
     r"hop on|catch up|connect for)\b", "asks for a meeting or call"),
    (r"\b(portfolio review|review my|look at my|feedback on my)\b", "asks for a review"),
    (r"\b(refer me|referral|introduce me|introduction to|put me in touch|forward my|pass (my|this) (on|along))\b",
     "asks for a referral or introduction"),
]
VACANCY = [
    (r"\b(saw|noticed|came across|read|found|spotted|seen) (your|the|a|an) (job|role|position|opening|vacancy|"
     r"posting|listing|ad|advert|advertisement)\b", "refers to a vacancy you have not linked"),
    (r"\byour (job )?(posting|listing|advert|advertisement|ad)\b", "refers to a posting"),
    (r"\b(the|this) (role|position|opening|vacancy) (you|that you|which you) (posted|advertised|listed|are hiring for)\b",
     "refers to a posting"),
    (r"\b(apply|applying) for (the|this|your) (role|position|opening|job)\b", "refers to a specific vacancy"),
]
APPLICATION_CLAIM = re.compile(r"\b(i (have )?(already )?applied|my application|i submitted|i've applied)\b", re.I)
ATTACH_CLAIM = re.compile(r"\b(attached|attachment|enclosed|please find)\b", re.I)
VISA_CLAIM = re.compile(r"\b(you|your team) (sponsor|offer(s)? (visa )?sponsorship|provide(s)? visas?)\b|"
                        r"\bsince you (sponsor|offer)\b", re.I)
INBOX_CLAIM = re.compile(r"\b(i (can )?see (that )?you (read|opened)|delivered to your inbox)\b", re.I)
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
FLATTERY = [
    (r"\b(impressed|admire|admiring|love what you|big fan|huge fan|amazing|incredible|inspiring|great work|fantastic|"
     r"awesome|world[- ]class|industry[- ]leading|innovative company|great company|best company|esteemed)\b|"
     r"\bi('ve| have) always (wanted|admired)\b|\bperfect fit\b", "flattery or generic praise"),
]
CLICHES = [
    (r"\besteemed (organi[sz]ation|company|firm)\b", "cliché"),
    (r"\bi hope (this|my) (e-?mail|message|note) finds you well\b|\bto whom it may concern\b|\bkindly\b|\bdo the needful\b",
     "stiff opener or wording"),
]
SALES = [(r"\b(synerg\w*|leverag\w*|value proposition|roi\b|win-win|game[- ]chang\w*|cutting[- ]edge|best[- ]in[- ]class|"
          r"free trial|demo\b|discount|offer you|solutions? for you|add value|bring value)\b", "sales language")]
URGENCY = [(r"\b(urgent(ly)?|asap|immediately|as soon as possible|right away|limited time)\b", "urgency")]
UNSUPPORTED = [
    (r"\b(in|to) production\b|\bproduction (experience|systems|code)\b", "production experience claim"),
    (r"\bcertifi(ed|cation)\b", "certification claim"),
    (r"\bmy clients?\b|\bclient projects?\b", "client claim"),
    (r"\b(deployed|hosted) (it |them )?(on|to) (aws|azure|gcp|the cloud)\b", "cloud deployment claim"),
    (r"\bpublished (a |my )?(paper|article)\b", "publication claim"),
    (r"\b\d{2,}\s*(users|customers|downloads)\b", "user metric claim"),
]
GENERIC_ASK = re.compile(r"\bany (job|role|position|opening)s? (that )?(is|are|you have|available)\b", re.I)
SKILLS = re.compile(r"\b(java|spring( boot)?|sql|python|angular|react|aws|azure|gcp|selenium|jdbc|hibernate|typescript|"
                    r"javascript|docker|kubernetes|git|linux|power bi|tableau|postman|kotlin|node(\.js)?|c\+\+|c#|"
                    r"\.net|go|rust|php|ruby|html|css|excel|jira|jenkins|terraform|kafka|spark|hadoop|mongodb|"
                    r"postgres(ql)?|mysql|oracle|pl/sql|rest assured|cypress|playwright|junit|pytest)\b", re.I)
SKILL_CLAIM = re.compile(r"\b(skills? (include|are|in)|proficient in|expertise in|skilled in|strong in|"
                         r"knowledge of|familiar with|hands-on with)\b", re.I)


def _strip(text: str, *phrases: str | None) -> str:
    out = text
    for p in phrases:
        if p and len(p) >= 2:
            out = re.sub(re.escape(p), " ", out, flags=re.I)
    return out


def sentences(core: str) -> list[str]:
    return [s for s in re.split(r"(?<=[.!?])\s+", core.strip()) if s.strip()]


def core_text(body: str) -> tuple[str, str | None]:
    """Body without greeting and sign-off. Returns (core, source_line)."""
    parts = [p.strip() for p in (body or "").strip().split("\n\n") if p.strip()]
    if len(parts) >= 2 and re.match(r"^(hi|hello|dear|hey)\b", parts[0], re.I) and len(parts[0]) < 60:
        parts = parts[1:]
    if parts and re.match(r"^(thanks|thank you|best|regards|kind regards|cheers|many thanks)\b", parts[-1], re.I):
        parts = parts[:-1]
    src = None
    if parts and re.match(r"^i found your address (on|through|in)\b", parts[-1], re.I):
        src = parts.pop()
    return " ".join(parts), src


def check(subject: str, body: str, *, contact: dict, employer: dict, job: dict | None = None,
          role_title: str | None = None, attachment: bool = False, application_confirmed: bool = False,
          other_employer_names: list[str] | None = None, other_contact_names: list[str] | None = None,
          current_employer_names: list[str] | None = None, other_bodies: list[str] | None = None,
          mode: str | None = None, follow_up: bool = False, **_ignored) -> dict:
    issues: list[dict] = []

    def add(code: str, severity: str, message: str) -> None:
        issues.append({"code": code, "severity": severity, "message": message})

    subject = subject or ""
    body = body or ""
    company = employer.get("name") or ""
    person = contact.get("name") if contact.get("kind") == "person" else None
    job_title = (job or {}).get("title")
    neutral = lambda t: _strip(t, role_title, company, person, job_title, (job or {}).get("title_clean"))  # noqa: E731
    subj_n = fold(neutral(subject))
    core, src_line = core_text(body)
    core_n = fold(neutral(core))
    full_n = fold(neutral(subject + "\n" + body))

    if FALSE_THREAD.search(subject):
        add("false_thread", "block", "Subject pretends to be a reply or forward.")
    if "\n" in subject or "\r" in subject:
        add("subject_newline", "block", "Subject contains a line break.")
    if not subject.strip():
        add("subject_empty", "block", "Subject is empty.")
    if len(subject) > 70:
        add("subject_long", "warn", "Subject is longer than 70 characters; the role should be visible in the inbox.")
    if PLACEHOLDER.search(subject + "\n" + body):
        add("placeholder", "block", "Unresolved placeholder or template marker.")
    for pat, why in CLICKBAIT:
        if pat == r"^\s*$":
            continue
        if pat.startswith(r"\b(re|fwd?)") and FALSE_THREAD.search(subject):
            continue
        if re.search(pat, subj_n) and not (follow_up and "following up" in subj_n):
            add("clickbait_subject", "block", f"Subject: {why}.")
            break
    if re.search(r"\b[A-Z]{5,}\b", subject) and not re.search(r"\b(SDET|AWS|DEVOPS)\b", subject):
        add("clickbait_subject", "block", "Subject uses shouting capitals.")
    for group, code in ((BACKSTORY, "backstory"), (ASKS, "asks_for_help"), (FLATTERY, "flattery"), (SALES, "sales"),
                        (URGENCY, "urgency")):
        for pat, why in group:
            m = re.search(pat, full_n)
            if m:
                add(code, "block", f"Remove: {why} (“{m.group(0)}”).")
                break
    for pat, why in CLICHES:
        m = re.search(pat, full_n)
        if m:
            add("cliche", "warn", f"Avoid: {why} (“{m.group(0)}”).")
    for name in current_employer_names or []:
        if name and len(name) > 2 and re.search(r"\b" + re.escape(fold(name)) + r"\b", fold(body)):
            add("backstory", "block", f"Names your current employer ({name}).")
            break
    if not job:
        for pat, why in VACANCY:
            m = re.search(pat, core_n)
            if m:
                add("vacancy_claim", "block", f"{why.capitalize()} (“{m.group(0)}”). Ask about openings instead.")
                break
    for pat, why in UNSUPPORTED:
        m = re.search(pat, full_n)
        if m:
            add("unsupported", "block", f"Unsupported statement: {why} (“{m.group(0)}”).")
    for pat, why in FAMILIARITY:
        m = re.search(pat, full_n)
        if m:
            add("familiarity", "block", f"Fabricated familiarity: {why} (“{m.group(0)}”).")
    if GENERIC_ASK.search(body):
        add("generic", "warn", "Asks for any job; name the one role you want.")
    if APPLICATION_CLAIM.search(body) and not application_confirmed:
        add("application_claim", "block", "Mentions an application that you have not confirmed as submitted.")
    if ATTACH_CLAIM.search(body) and not attachment:
        add("attachment_claim", "block", "Mentions an attachment, but no attachment is included. Offer to share it instead.")
    if VISA_CLAIM.search(body) and (not job or job.get("sponsorship") != "explicit_sponsored"):
        add("visa_claim", "block", "Claims visa sponsorship that no source states.")
    if INBOX_CLAIM.search(body):
        add("inbox_claim", "block", "Implies knowledge of their inbox or delivery.")
    skills = {fold(m.group(0)) for m in SKILLS.finditer(neutral(core))}
    if len(skills) >= 3 or SKILL_CLAIM.search(core):
        add("skill_list", "block", "Lists skills; the enquiry names one role only.")
    months = r"(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*"
    allowed_nums = fold(" ".join(x for x in [company, role_title, job_title, subject] if x))
    for m in re.finditer(r"\b(\d{1,4})\b", core):
        n = m.group(1)
        after = core[m.end(): m.end() + 10].lower()
        before = core[max(0, m.start() - 10): m.start()].lower()
        if re.match(r"\s*" + months, after) or re.search(months + r"\s*$", before) or n in allowed_nums:
            continue
        add("number", "block", f"Number “{n}” has no source; remove it.")
        break
    expected = first_name(person) if person and "*" not in (person or "") else None
    first_line = body.strip().split("\n", 1)[0]
    if expected and expected.lower() not in first_line.lower():
        add("wrong_name", "block", f"Greeting does not use the contact's first name ({expected}).")
    if not expected and contact.get("kind") == "inbox" and re.match(r"^(hi|hello|dear)\s+[A-Z][a-z]+,", first_line) and \
            not re.match(r"^(hi|hello|dear)\s+(team|there|all)\b", first_line, re.I):
        add("name_on_inbox", "block", "Greeting uses a personal name, but this is a team inbox.")
    for other in other_contact_names or []:
        fn = first_name(other)
        if fn and fn != expected and len(fn) > 2 and re.search(r"\b" + re.escape(fn) + r"\b", body):
            add("other_name", "block", f"Mentions another contact's name ({fn}).")
            break
    for other in other_employer_names or []:
        if other and other.lower() != company.lower() and len(other) > 3 and \
                re.search(r"\b" + re.escape(other) + r"\b", subject + "\n" + body, re.I):
            add("cross_company", "block", f"Mentions a different employer ({other}).")
            break
    if company and company.lower() not in (subject + " " + core).lower() and not follow_up:
        add("no_company", "warn", f"Does not name {company}.")
    q = core.count("?")
    if q > 1:
        add("multiple_asks", "block", f"{q} questions; ask one simple question about openings.")
    if q == 0:
        add("no_ask", "block", "No question: ask whether there are current or upcoming openings.")
    sents = sentences(core)
    wc = word_count(core)
    if len(sents) > 3:
        add("too_long", "warn", f"{len(sents)} sentences; two or three short ones are usually enough.")
    if wc > 60:
        add("too_long_words", "warn", f"{wc} words; keep it short.")
    if any(len(s.split()) > 25 for s in sents):
        add("long_sentence", "warn", "A sentence is longer than 25 words.")
    if re.search(r"https?://", body):
        add("link", "warn", "Contains a link; it will be listed on the approval screen.")
    blocked = any(i["severity"] == "block" for i in issues)
    return {"ok": not blocked, "issues": issues, "word_count": wc, "questions": q, "sentences": len(sents),
            "source_line": src_line}


def current_employer_names(conn) -> list[str]:
    rows = conn.execute("SELECT display, reason FROM suppressions WHERE kind='company'").fetchall()
    return [r["display"] for r in rows if "current employer" in (r["reason"] or "").lower()]


def recheck_row(conn, d: dict, contact: dict | None, employer: dict | None, job: dict | None) -> dict:
    """Re-run the checks on a stored draft's exact text (used at freeze and approval)."""
    import json

    try:
        role = json.loads(d.get("target_role") or "{}") or {}
    except (TypeError, ValueError):
        role = {}
    applied = bool(job and conn.execute("SELECT 1 AS x FROM applications WHERE job_id=? AND confirmed=1",
                                        (job["id"],)).fetchone())
    return check(d["subject"], d["body"], contact=contact or {}, employer=employer or {},
                 job=job if d.get("mode") == "job" else None, role_title=role.get("title"),
                 attachment=bool(d.get("attachment_resume_id")), application_confirmed=applied,
                 current_employer_names=current_employer_names(conn), follow_up=d.get("purpose") == "follow_up")
