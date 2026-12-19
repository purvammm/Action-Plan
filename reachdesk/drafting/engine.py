"""Local, evidence-based drafting. No network, no model. Every sentence comes from a template slot whose content
is traced to either the vacancy text (with excerpt) or an approved fact. Placeholders never reach the output.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from ..data import geo
from ..discovery import classify
from ..util.text import first_name, fold, normalize_space, word_count

COUNTRY_ADJ = {"SE": "Swedish", "DE": "German", "NL": "Dutch", "IE": "Irish", "FI": "Finnish", "DK": "Danish",
               "PL": "Polish", "GB": "UK", "AT": "Austrian", "AE": "UAE", "SG": "Singapore", "JP": "Japanese",
               "KR": "Korean", "CA": "Canadian", "AU": "Australian", "NZ": "New Zealand", "US": "US", "RU": "Russian",
               "SA": "Saudi", "QA": "Qatari", "KW": "Kuwaiti", "BH": "Bahraini", "OM": "Omani", "NO": "Norwegian",
               "CH": "Swiss", "BE": "Belgian", "FR": "French", "ES": "Spanish", "PT": "Portuguese", "IT": "Italian",
               "EE": "Estonian", "CZ": "Czech"}
ACTION_VERBS = {
    "build", "design", "develop", "write", "test", "maintain", "support", "troubleshoot", "debug", "investigate",
    "analyze", "analyse", "create", "implement", "collaborate", "work", "own", "help", "deliver", "document",
    "automate", "monitor", "review", "improve", "integrate", "configure", "deploy", "run", "teach", "train", "assist",
    "resolve", "respond", "manage", "coordinate", "participate", "contribute", "execute", "perform", "prepare",
    "conduct", "identify", "partner", "drive", "translate", "validate", "verify", "handle", "provide", "onboard",
    "guide", "mentor", "facilitate", "prototype", "optimize", "optimise", "refactor", "migrate", "model", "query",
    "report", "visualize", "visualise", "extract", "transform", "load", "clean", "triage", "escalate", "trace",
    "diagnose", "set", "plan", "map", "ship", "lead", "use", "make", "solve", "evaluate", "update", "explain",
    "create", "develop", "craft", "produce", "author", "curate", "simplify", "investigate", "design",
}
_GERUND_IRREGULAR = {"run": "running", "set": "setting", "get": "getting", "plan": "planning", "map": "mapping",
                     "ship": "shipping", "debug": "debugging", "be": "being", "see": "seeing", "put": "putting",
                     "model": "modelling", "travel": "travelling"}
_SECTION_GOOD = re.compile(r"^(what you('|’)ll do|what you will do|responsibilities|key responsibilities|your role|"
                           r"in this role|the role|role overview|your responsibilities|day to day|day-to-day|"
                           r"what you will be doing|you will|your tasks|arbetsuppgifter|dina arbetsuppgifter|"
                           r"deine aufgaben|ihre aufgaben|aufgaben|обязанности)\b", re.I)
_SECTION_BAD = re.compile(r"^(about us|about the company|who we are|benefits|perks|what we offer|our offer|compensation|"
                          r"salary|equal opportunit|eeo|diversity|privacy|how to apply|application process|"
                          r"requirements|qualifications|what you('|’)ll bring|what we('|’)re looking for|who you are|"
                          r"you have|must have|nice to have|bonus|location|om oss|vi erbjuder|kvalifikationer|"
                          r"wir bieten|dein profil|ihr profil)\b", re.I)
_BOILER = re.compile(r"(equal opportunity|eeo|benefit|salary|compensation|insurance|401k|pto|vacation|paid time|"
                     r"visa|sponsorship|accommodation|diversity|inclusive|background check|apply|privacy|"
                     r"we are a |our mission|founded|headquarter|perks|years of experience|degree|bachelor|"
                     r"qualification|you have|you are|we offer|reporting to|reports to|recruit|cookie|gdpr)", re.I)
TRACK_INTENT = {
    "software": "I'm looking to move into hands-on software development.",
    "qa": "I'm looking to move into hands-on testing work.",
    "support": "I'm looking for a role where I can do more hands-on troubleshooting.",
    "data": "I'm looking to move into hands-on data work.",
    "training": None,
}
TAUGHT = {"Java", "Spring Boot", "SQL", "JDBC", "Angular"}  # from facts f_teach_* and f_sql
TRACK_NOUN = {"software": "developer", "qa": "QA and testing", "support": "technical support", "data": "data and analytics",
              "training": "technical training"}


@dataclass
class DraftResult:
    subject: str
    body: str
    alt_subject: str
    alt_body: str
    purpose: str
    ask: str
    evidence: list = field(default_factory=list)
    missing: list = field(default_factory=list)
    detail: dict | None = None
    fact_id: str | None = None


def gerund(verb: str) -> str:
    v = verb.lower()
    if v in _GERUND_IRREGULAR:
        return _GERUND_IRREGULAR[v]
    if v.endswith("ie"):
        return v[:-2] + "ying"
    if v.endswith("e") and not v.endswith(("ee", "ye", "oe")):
        return v[:-1] + "ing"
    return v + "ing"


def _gerundize(phrase: str) -> str | None:
    p = phrase.strip().lstrip("•-*–·●▪◦ ").strip()
    p = re.sub(r"^(you('|’)ll|you will|you('|’)re going to|you are going to|responsible for|be responsible for)\s+", "",
               p, flags=re.I)
    words = p.split()
    if not words:
        return None
    first = re.sub(r"[^a-z]", "", words[0].lower())
    if first.endswith("ing") and len(first) > 5:
        out = [first] + words[1:]
    elif first in ACTION_VERBS:
        out = [gerund(first)] + words[1:]
        # "Design and build" -> "designing and building"
        if len(out) > 2 and out[1].lower() in ("and", "&") and re.sub(r"[^a-z]", "", out[2].lower()) in ACTION_VERBS:
            out[2] = gerund(re.sub(r"[^a-z]", "", out[2].lower()))
            out[1] = "and"
    else:
        return None
    return " ".join(out)


def _trim(phrase: str, max_words: int = 15) -> str:
    p = re.split(r"[;:.!?]\s|\s[–—]\s|\s-\s|\(", phrase)[0].strip()
    words = p.split()
    if len(words) > max_words:
        cut = " ".join(words[:max_words])
        for sep in [", ", " and ", " to ", " with ", " for "]:
            idx = cut.rfind(sep)
            if idx > 25:
                cut = cut[:idx]
                break
        p = cut
    p = re.sub(r"[,\s]+(and|or|to|with|for|of|the|a|an)$", "", p.strip(" ,"), flags=re.I)
    return p.strip(" ,")


def candidate_lines(description: str) -> list[tuple[str, float]]:
    out = []
    section_weight = 1.0
    for raw in (description or "").split("\n"):
        line = raw.strip()
        if not line:
            continue
        short = len(line.split()) <= 7
        if short and _SECTION_GOOD.search(line):
            section_weight = 2.0
            continue
        if short and _SECTION_BAD.search(line):
            section_weight = 0.0
            continue
        for sent in re.split(r"(?<=[.!?])\s+", line):
            s = sent.strip()
            if 4 <= len(s.split()) <= 40:
                out.append((s, section_weight))
    return out


def _overlap(a: str, b: str) -> float:
    wa = {w for w in re.findall(r"[a-z]{4,}", fold(a))}
    wb = {w for w in re.findall(r"[a-z]{4,}", fold(b))}
    if not wa or not wb:
        return 0.0
    return len(wa & wb) / min(len(wa), len(wb))


def pick_job_detail(description: str, keywords: set[str], track: str | None, avoid: str | None = None) -> dict | None:
    track_terms = [p for p, _w in classify._TRACK_TERMS.get(track or "", [])]
    best = None
    for line, weight in candidate_lines(description):
        if avoid and _overlap(line, avoid) > 0.5:
            continue
        if weight == 0.0 or _BOILER.search(line):
            continue
        if classify.detect_language(line) != "en" and len(line.split()) > 6:
            continue
        g = _gerundize(line)
        if not g:
            continue
        phrase = _trim(g)
        if len(phrase.split()) < 4:
            continue
        f = fold(phrase)
        kw_hits = sum(1 for k in keywords if k and re.search(r"(?<![a-z])" + re.escape(k) + r"(?![a-z])", f))
        tr_hits = sum(1 for p in track_terms if re.search(p, f, re.I))
        score = weight * (1 + 2 * kw_hits + tr_hits)
        if kw_hits == 0 and tr_hits == 0:
            score *= 0.4
        if best is None or score > best["score"]:
            best = {"phrase": phrase[0].lower() + phrase[1:] if not phrase[:2].isupper() else phrase,
                    "excerpt": line, "score": score, "kw_hits": kw_hits}
    if best and best["score"] >= 1.0:
        return best
    return None


def job_skills(description: str, title: str) -> list[str]:
    text = fold(title + " " + (description or ""))
    skills = []
    for label, pattern in [("Java", r"\bjava\b(?!script)"), ("Spring Boot", r"spring boot"), ("SQL", r"\bsql\b"),
                           ("JDBC", r"\bjdbc\b"), ("Angular", r"\bangular\b"), ("REST APIs", r"\brest(ful)? api"),
                           ("Hibernate", r"hibernate"), ("PL/SQL", r"pl/sql"), ("TypeScript", r"typescript"),
                           ("Python", r"\bpython\b"), ("Selenium", r"selenium"), ("Postman", r"\bpostman\b"),
                           ("Power BI", r"power bi"), ("Tableau", r"tableau"), ("Linux", r"\blinux\b|\bunix\b")]:
        if re.search(pattern, text):
            skills.append(label)
    return skills


def clean_title(title: str) -> str:
    t = re.sub(r"\((?:m|f|w|d|x|all genders?|h|k)(?:\s*/\s*(?:m|f|w|d|x|h|k))+\)", "", title, flags=re.I)
    t = re.sub(r"\s*\((remote|hybrid|on-?site)[^)]*\)", "", t, flags=re.I)
    parts = re.split(r"\s[|–—-]\s", t)
    if len(parts) > 1:
        suffix = parts[-1]
        loc = classify.parse_location(suffix)
        if loc.get("country") or loc.get("remote") or re.fullmatch(r"(remote|hybrid|on-?site|full[- ]time|part[- ]time)", suffix.strip(), re.I):
            t = " - ".join(parts[:-1])
    return " ".join(t.split())[:70].strip(" -,")


def choose_purpose(contact: dict, job: dict | None, applied: dict | None, override: str | None = None) -> str:
    if override:
        return override
    if contact.get("purpose_hint") == "follow_up":
        return "follow_up"
    if applied and applied.get("confirmed"):
        return "already_applied"
    if job and job.get("exploratory"):
        return "exploratory"
    fn = contact.get("function") or ""
    if fn in ("unknown", "") and contact.get("permitted_purpose") in ("role_enquiry", "applications", "candidate_enquiries"):
        fn = "recruiting"  # listed by the employer for questions about the role: treat as the hiring contact
    if contact.get("kind") == "inbox" or fn == "recruiting":
        if job and job.get("sponsorship") in ("unclear",) and job.get("primary_country") not in ("IN", "WW", None):
            return "eligibility"
        if contact.get("permitted_purpose") == "applications":
            return "application_route"
        return "recruiter_question"
    if fn == "manager":
        return "fit"
    if fn == "training_lead" or (job and job.get("track") == "training"):
        return "training"
    if fn == "peer":
        return "practical"
    if job and job.get("sponsorship") == "unclear" and job.get("primary_country") not in ("IN", "WW", None):
        return "eligibility"
    return "fit"


def _country(job: dict | None) -> str | None:
    return (job or {}).get("primary_country")


def compose(*, contact: dict, job: dict | None, employer: dict, facts: list[dict], voice: dict,
            applied: dict | None = None, purpose: str | None = None, variant: str | None = None,
            previous_sent: dict | None = None) -> DraftResult:
    usable = [f for f in facts if f.get("may_appear") and f.get("category") in ("work", "intent", "learning")
              and (f.get("claim") or "").strip()]
    job = job or {}
    track = job.get("track") or "software"
    purpose = choose_purpose(contact, job, applied, purpose)
    evidence: list[dict] = []
    missing: list[str] = []
    desc = job.get("description") or ""
    title = clean_title(job.get("title") or "")
    keywords = {k for f in usable for k in (f.get("keywords") or [])}

    # ---- the one verified detail about the role / team
    detail = None
    if not job.get("exploratory") and (job.get("description_lang") or "en") == "en":
        detail = pick_job_detail(desc, keywords, track)
    skills = [s for s in job_skills(desc, job.get("title") or "")
              if any(fold(s.split()[0]) in k for k in keywords)]

    # ---- the one approved fact about me (and a detail that does not just repeat it)
    fact = pick_fact(usable, track, fold((job.get("title") or "") + " " + desc + " " + (detail or {}).get("phrase", "")),
                     purpose)
    if fact is None:
        missing.append("an approved fact about you that may appear in emails (Settings → Profile)")
    elif detail and _overlap(detail["phrase"], fact["claim"]) > 0.5:
        alt = pick_job_detail(desc, keywords, track, avoid=fact["claim"])
        if alt:
            detail = alt

    first = greeting_name(contact) if contact.get("kind") == "person" else None
    greeting = voice.get("greeting_named", "Hi {first},").replace("{first}", first) if first else voice.get("greeting_inbox", "Hello,")
    fn = contact.get("function") or ("recruiting" if contact.get("kind") == "inbox" else "unknown")
    sig = voice.get("signature_short") if fn in voice.get("short_signature_for", ["peer"]) else voice.get("signature_full")
    sign_off = voice.get("sign_off", "Thanks,")
    country = _country(job)
    city = (job.get("primary_city") or "").title() or None
    req = job.get("requisition_id")
    team = job.get("team")
    role_label = title or "this"

    # ---- hook sentence
    if purpose == "follow_up" and previous_sent:
        hook = f"I wanted to follow up on my note from {previous_sent.get('date')} about the {role_label} role."
        evidence.append({"claim": hook, "kind": "history", "source": f"accepted by Gmail on {previous_sent.get('date')}"})
    elif purpose == "exploratory":
        hook = f"I couldn't find a current opening for {TRACK_NOUN.get(track, 'junior')} roles at {employer['name']}, so I'm writing to ask directly."
        evidence.append({"claim": "no vacancy implied", "kind": "exploratory", "source": job.get("canonical_url")})
    elif purpose == "eligibility" and country:
        where = f" in {city}" if city else ""
        hook = f"I'm based in India and came across the {role_label} opening{where}."
        evidence.append({"claim": f"{role_label} opening{where}", "kind": "job", "source": job.get("canonical_url"),
                         "excerpt": job.get("title")})
    elif detail:
        lead = "I noticed the" if fn != "peer" else "I saw that the"
        team_bit = f" on the {team} team" if team and len(team) < 40 and fn != "peer" and \
            fold(team) not in fold(detail["phrase"]) and fold(team) not in fold(role_label) else ""
        verb = "includes" if fn != "peer" else "involves"
        hook = f"{lead} {role_label} role{team_bit} {verb} {detail['phrase']}."
        evidence.append({"claim": detail["phrase"], "kind": "job_detail", "source": job.get("canonical_url"),
                         "excerpt": detail["excerpt"]})
    elif skills:
        hook = f"I noticed the {role_label} role works with {_join(skills[:3])}."
        evidence.append({"claim": f"uses {_join(skills[:3])}", "kind": "job_detail", "source": job.get("canonical_url"),
                         "excerpt": ", ".join(skills)})
    else:
        where = f" in {city}" if city else ""
        hook = f"I'm writing about the {role_label} opening{where}."
        missing.append("a concrete detail from the posting (responsibility, team or tool) to make this specific")
        evidence.append({"claim": f"{role_label} opening", "kind": "job", "source": job.get("canonical_url")})

    # ---- fact sentence
    fact_sentence = fact["claim"].strip() if fact else ""
    if fact:
        if fact["id"] == "f_sql" and purpose == "eligibility":
            fact_sentence = "I work with SQL in the database labs I teach at TCS."
        evidence.append({"claim": fact_sentence, "kind": "fact", "source": f"fact {fact['id']}",
                         "excerpt": fact.get("evidence"), "last_confirmed": fact.get("last_confirmed")})

    # ---- relocation / listing note for eligibility questions
    listing_note = ""
    if purpose == "eligibility":
        if job.get("relocation") == "offered":
            listing_note = "The listing mentions relocation support."
            evidence.append({"claim": "listing mentions relocation support", "kind": "job_detail",
                             "source": job.get("canonical_url"), "excerpt": job.get("relocation_evidence")})
        elif detail:
            listing_note = f"The listing mentions {detail['phrase']}."
            evidence.append({"claim": detail["phrase"], "kind": "job_detail", "source": job.get("canonical_url"),
                             "excerpt": detail["excerpt"]})
        elif [s for s in skills if s in TAUGHT]:
            # Works for local-language ads too: tool names are the same in every language. Only tools the
            # fact bank says you teach are named, so the clause stays true.
            taught = [s for s in skills if s in TAUGHT][:3]
            listing_note = f"The listing mentions {_join(taught)}, which I work with in the labs I teach."
            evidence.append({"claim": f"listing mentions {_join(taught)}", "kind": "job_detail",
                             "source": job.get("canonical_url"), "excerpt": ", ".join(skills)})
            evidence.append({"claim": "which I work with in the labs I teach", "kind": "fact",
                             "source": "facts f_teach_java / f_teach_jdbc / f_teach_spring / f_sql"})

    # ---- intent
    intent = None
    if purpose in ("fit", "practical", "recruiter_question") and track in TRACK_INTENT and TRACK_INTENT[track]:
        if any(f["id"] == "f_transition" for f in usable):
            intent = TRACK_INTENT[track]
            t_fold = fold(job.get("title") or "")
            if track == "software":
                if re.search(r"front[- ]?end|angular|react|ui\b|web developer", t_fold):
                    intent = "I'm looking to move into hands-on frontend development."
                elif re.search(r"back[- ]?end|api|spring|java", t_fold + " " + fold(desc[:1500])):
                    intent = "I'm looking to move into backend development."
            evidence.append({"claim": intent, "kind": "fact", "source": "fact f_transition"})

    # ---- the one question
    ask = build_ask(purpose, job=job, contact=contact, detail=detail, country=country, title=role_label,
                    usable_ids={f["id"] for f in usable}, team=team, previous_sent=previous_sent)
    evidence.append({"claim": ask, "kind": "ask", "source": f"purpose: {purpose}"})

    decline = ""
    if voice.get("decline_line", True):
        decline = {"recruiting": "If this isn't something you can help with, no worries.",
                   "manager": "If you're not the right person for this, no problem at all.",
                   "peer": "No worries if you don't have time to reply."}.get(fn, "If this isn't the right place to ask, no worries.")
    notice = ""
    from ..data.policies import region_for_country
    if contact.get("kind") == "person" and region_for_country(country) in ("EU_EEA", "GB"):
        notice = "I found your address in the job listing."

    p1 = " ".join(x for x in [hook, fact_sentence if purpose != "eligibility" else fact_sentence] if x)
    if purpose == "eligibility":
        p1 = " ".join(x for x in [hook, fact_sentence] if x)
        p2 = " ".join(x for x in [listing_note, ask] if x)
    elif purpose == "follow_up":
        p1 = hook
        p2 = ask
    else:
        p2 = " ".join(x for x in [intent, ask] if x)
    p3 = " ".join(x for x in [notice, decline] if x)
    if not voice.get("contractions", True):
        p1, p2, p3 = (_expand(x) for x in (p1, p2, p3))
    body = normalize_space("\n\n".join(x for x in [greeting, p1, p2, p3, f"{sign_off}\n{sig}"] if x))
    subject = build_subject(purpose, title=role_label, team=team, req=req, city=city, track=track,
                            employer=employer["name"], fn=fn)

    # concise alternative: hook + ask only
    alt_p1 = hook if purpose != "eligibility" else f"{hook} {fact_sentence}".strip()
    alt_body = "\n\n".join(x for x in [greeting, alt_p1, ask, f"{sign_off}\n{sig}"] if x)
    alt_subject = subject
    if variant == "concise":
        subject, body = alt_subject, alt_body
    elif variant == "shorter":
        body = "\n\n".join(x for x in [greeting, p1, ask, f"{sign_off}\n{sig}"] if x)
    elif variant == "warmer":
        warm = "Thank you for reading this." if fn != "peer" else "Thanks for reading."
        body = "\n\n".join(x for x in [greeting, p1, p2, f"{warm} {decline}".strip(), f"{sign_off}\n{sig}"] if x)
    elif variant == "direct":
        body = "\n\n".join(x for x in [greeting, f"{hook} {ask}", fact_sentence, f"{sign_off}\n{sig}"] if x)
    return DraftResult(subject=subject, body=body, alt_subject=alt_subject, alt_body=alt_body, purpose=purpose,
                       ask=ask, evidence=evidence, missing=missing, detail=detail, fact_id=fact["id"] if fact else None)


def greeting_name(contact: dict) -> str | None:
    """First name for the greeting. Multi-part given names ("Wei Ling") are kept when the mailbox confirms them."""
    name = contact.get("name")
    first = first_name(name)
    if not first:
        return None
    tokens = [t for t in re.findall(r"[^\W\d_]+", name or "")]
    local = fold((contact.get("email") or "").split("@", 1)[0]).split(".")[0].replace("_", "").replace("-", "")
    if len(tokens) >= 3 and local and fold(tokens[0] + tokens[1]) == local:
        return f"{tokens[0]} {tokens[1]}"
    return first


def _join(items: list[str]) -> str:
    if len(items) <= 1:
        return "".join(items)
    return ", ".join(items[:-1]) + " and " + items[-1]


def _expand(text: str) -> str:
    for a, b in [("I'm", "I am"), ("I've", "I have"), ("isn't", "is not"), ("don't", "do not"), ("you're", "you are"),
                 ("you'd", "you would"), ("I'd", "I would"), ("couldn't", "could not"), ("you'll", "you will")]:
        text = text.replace(a, b)
    return text


def pick_fact(usable: list[dict], track: str, job_text_folded: str, purpose: str) -> dict | None:
    prefs = {
        "software": ["f_teach_spring", "f_teach_jdbc", "f_debug", "f_teach_java"],
        "qa": ["f_debug", "f_labs", "f_assess", "f_teach_java"],
        "support": ["f_debug", "f_sql", "f_teach_jdbc"],
        "data": ["f_sql", "f_teach_jdbc"],
        "training": ["f_labs", "f_assess", "f_teach_java", "f_teach_spring"],
    }.get(track, [])
    best, best_score = None, -1.0
    for f in usable:
        if f["category"] != "work" or f["id"] in ("f_location", "f_languages", "f_degree", "f_tcs_role", "f_interview"):
            continue
        hits = sum(1 for k in (f.get("keywords") or []) if k and re.search(r"(?<![a-z])" + re.escape(k) + r"(?![a-z])", job_text_folded))
        score = hits * 2.0
        if track in (f.get("tracks") or []):
            score += 1.5
        if f["id"] in prefs:
            score += (len(prefs) - prefs.index(f["id"])) * 0.6
        if purpose == "eligibility" and f["id"] == "f_sql" and track == "data":
            score += 3
        if score > best_score:
            best, best_score = f, score
    if best is None:
        for f in usable:
            if f["id"] == "f_tcs_role":
                return f
    return best


def build_ask(purpose: str, *, job: dict, contact: dict, detail: dict | None, country: str | None, title: str,
              usable_ids: set[str], team: str | None, previous_sent: dict | None) -> str:
    desc = fold(job.get("description") or "")
    if purpose == "eligibility":
        adj = COUNTRY_ADJ.get(country or "", geo.country_name(country))
        return f"Before I apply, could you confirm whether the team also considers applicants who would need a {adj} work permit?"
    if purpose == "fit":
        return "Would your team consider someone coming from technical training for this role?"
    if purpose == "practical":
        two = _two_areas(job.get("description") or "")
        if two:
            return "Which of those areas tends to take up more of a new joiner's first few months?"
        return "What does a new joiner on the team usually spend most of their first few months on?"
    if purpose == "training":
        if "u_sample" in usable_ids:
            return "Would your team consider someone whose training work has been in Java and SQL? I can share a sample lab if that helps."
        return "Would your team consider someone whose training work has been in Java and SQL?"
    if purpose == "application_route":
        return "Would you prefer a CV sent here for this role, or an application through the careers page?"
    if purpose == "exploratory":
        return f"Does your team ever consider people moving from technical training into {TRACK_NOUN.get(job.get('track') or 'software', 'junior')} roles?"
    if purpose == "already_applied":
        return "Is there anything you'd find useful from me while the application is reviewed?"
    if purpose == "follow_up":
        return "If it's easier, I'm happy to continue through the portal instead."
    # recruiter_question: one requirement the posting leaves open (never one it already answers)
    grad, _ = classify.graduation_window(job.get("description") or "")
    grads_named = re.search(r"(graduates? (?:of|from) (?:any|all)|any year|graduates welcome|recent graduates|new grads?|"
                            r"freshers?|early[- ]career)", desc)
    locs = [l for l in (job.get("locations_list") or []) if l]
    if job.get("track") == "training":
        return "Is the role open to someone early in their career who teaches Java and SQL to new associates?"
    if job.get("seniority") in ("junior", "entry") and not grad and not grads_named:
        return "Is the role open to 2025 graduates who are already working?"
    if len(locs) > 1:
        return f"Is the role open in all the listed locations, or mainly {locs[0]}?"
    return "Would you consider someone whose Java and SQL experience comes from teaching and lab work?"


def _two_areas(description: str) -> bool:
    lines = [l for l, w in candidate_lines(description) if w >= 1.0 and _gerundize(l)]
    return len(lines) >= 2


def short_title(t: str, limit: int = 48) -> str:
    if len(t) <= limit:
        return t
    head = t[:limit]
    for sep in [" – ", " - ", " | ", ", ", " (", " to ", " for ", " till ", " with ", " in ", " på "]:
        i = head.find(sep) if sep.strip() in ("to", "for", "till", "with", "in", "på") else head.rfind(sep)
        if i >= 8:
            return head[:i].strip(" -,(")
    return head[: head.rfind(" ")].strip(" -,(") if " " in head else head


def build_subject(purpose: str, *, title: str, team: str | None, req: str | None, city: str | None, track: str,
                  employer: str, fn: str) -> str:
    t = short_title(title.strip())
    if req and (not re.search(r"\d", req) or fold(req) in fold(title)):
        req = None  # a "reference" without digits is usually the title repeated
    if purpose == "exploratory":
        s = f"Question about {TRACK_NOUN.get(track, 'junior')} roles at {employer}"
    elif purpose == "practical":
        s = f"A question about the {team} team" if team and len(team) < 40 else f"A question about the {t} role"
    elif purpose == "eligibility":
        s = f"{city + ' ' if city and city.lower() not in t.lower() else ''}{t} opening" + (f", {req}" if req and len(req) < 20 else "")
    elif purpose == "follow_up":
        s = f"Following up: {t}"
    elif team and len(team) < 30 and purpose == "fit":
        s = f"{t} role on the {team} team"
    elif req and len(req) < 20:
        s = f"{t}, {req}"
    else:
        s = f"Question about the {t} role"
    s = re.sub(r"^(re|fwd?|fw)\s*:\s*", "", s, flags=re.I)
    return s[:90]


def body_word_count(body: str) -> int:
    parts = body.split("\n\n")
    core = parts[1:-1] if len(parts) > 2 else parts
    return word_count(" ".join(core))
