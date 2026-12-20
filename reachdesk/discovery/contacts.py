"""Contact discovery: extract published work addresses from retrieved content and decide what each is for.

Rules
* Only addresses that appear in visible text, simple mailto links or a documented feed field are considered.
  Obfuscated addresses ("name [at] example [dot] com") are skipped: the publisher chose to deter harvesting.
* No guessing (first.last patterns), no mailbox probing, no private addresses, no code-commit mining.
* Purpose comes from the surrounding text and the mailbox name. Press, privacy, support, security, sales,
  accommodation-only and fraud-report mailboxes are excluded.
* The domain must belong to the employer (official/alias domain) or a documented recruiting partner.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from ..net.html_extract import decode_mailto
from ..util.text import fold
from . import classify

# Bump when purpose/eligibility rules change: the next refresh re-assesses addresses on unchanged postings.
RULES_VERSION = 5

EMAIL_RX = re.compile(
    r"(?<![A-Za-z0-9._%+\-@])([A-Za-z0-9](?:[A-Za-z0-9._%+\-]{0,62}[A-Za-z0-9])?@"
    r"[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?)+)"
)
STRICT_ADDRESS = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9._%+\-]{0,62}[A-Za-z0-9])?@[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}"
                            r"[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,24}$")
_FILE_TLDS = {"png", "jpg", "jpeg", "gif", "svg", "webp", "css", "js", "ico", "pdf", "woff", "woff2", "ttf", "mp4"}
RESERVED_DOMAINS = ("example.com", "example.org", "example.net", "example", "test", "invalid", "localhost")
FREEMAIL = {"gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.in", "hotmail.com", "outlook.com", "live.com",
            "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com", "yandex.ru", "mail.ru", "rediffmail.com",
            "gmx.de", "web.de", "zoho.com", "qq.com", "163.com"}

_EXCLUDED_LOCAL = {
    "privacy": "privacy", "dpo": "privacy", "gdpr": "privacy", "dataprotection": "privacy", "data-protection": "privacy",
    "datenschutz": "privacy", "press": "press", "media": "press", "pr": "press", "news": "press", "newsroom": "press",
    "communications": "press", "comms": "press", "support": "support", "help": "support", "helpdesk": "support",
    "customercare": "support", "customer": "support", "service": "support", "servicedesk": "support",
    "kundtjanst": "support", "security": "security", "abuse": "security", "cert": "security", "psirt": "security",
    "vulnerability": "security", "bugbounty": "security", "sales": "sales", "business": "sales", "partners": "sales",
    "partnership": "sales", "partnerships": "sales", "marketing": "sales", "legal": "legal", "compliance": "legal",
    "ethics": "legal", "whistleblower": "legal", "whistleblowing": "legal", "invest": "investors",
    "investors": "investors", "ir": "investors", "billing": "finance", "accounts": "finance", "finance": "finance",
    "invoice": "finance", "invoices": "finance", "payments": "finance", "procurement": "finance",
    "purchasing": "finance", "vendor": "finance", "vendors": "finance", "suppliers": "finance", "noreply": "system",
    "no-reply": "system", "donotreply": "system", "do-not-reply": "system", "mailer-daemon": "system",
    "postmaster": "system", "hostmaster": "system", "webmaster": "system", "admin": "system", "root": "system",
    "events": "events", "sponsorship": "events", "donations": "events", "fraud": "fraud", "scam": "fraud",
    "phishing": "fraud", "accessibility": "accommodation", "accommodation": "accommodation",
    "accommodations": "accommodation", "reasonableaccommodation": "accommodation", "ada": "accommodation",
    "disability": "accommodation", "eeo": "accommodation", "benefits": "hr-ops", "payroll": "hr-ops",
    "registrator": "registry", "diarium": "registry", "kansliet": "registry", "agency": "agency", "agencies": "agency",
    "agency-partnerships": "agency", "vendor-management": "agency", "staffing": "agency", "fraudalert": "fraud",
}
_CANDIDATE_LOCAL = re.compile(
    r"^(careers?|jobs?|recruit(?:ing|ment|er|ers)?|talent(?:acquisition)?|ta|hr|hiring|apply|applications?|cv|"
    r"resumes?|people(?:team)?|joinus|join|workwithus|work|hire|karriere|jobb|rekrytering|rekrytera|ansokan|"
    r"bewerbung(?:en)?|personal|hr-team|campus|graduates?|earlycareers|early-careers|internships?|university|"
    r"students?|academy|talents?|vacatures|werken|rabota|vacancy|vacancies|opportunities)([._\-]?[a-z0-9]{0,12})?$",
    re.I)
_GENERIC_LOCAL = re.compile(r"^(info|hello|contact|office|mail|team|enquiries|inquiries|kontakt|hej|hi|general)$", re.I)

# Only explicit invitations count. Generic words such as "recruiting" never make an address a role contact.
_ROLE_CTX = re.compile(
    r"(questions? (?:about|regarding|on|concerning|related to) (?:this|the) (?:role|position|job|vacancy|opening|opportunity)|"
    r"quer(?:y|ies) (?:about|regarding) (?:this|the) (?:role|position|job)|(?:any|if you have(?: any)?|for(?: any)?|specific|have) questions|"
    r"(?:send|direct|email|e-mail) (?:your |any )?questions to|"
    r"(?:contact|reach out to|reach|email|e-mail|connect with|write to|speak (?:to|with)) (?:our|the|your) "
    r"(?:recruiter|hiring manager|recruiting partner|talent (?:acquisition )?partner|hiring team|recruitment team|recruiting team)|"
    r"(?:recruiter|hiring manager|recruiting contact|point of contact|contact person) (?:for this (?:role|position|job|vacancy) )?is\b|"
    r"your recruiter (?:is|will be)|recruiter:|hiring manager:|contact person:|"
    r"frågor om tjänsten|frågor kring tjänsten|vid frågor|har du frågor|är du välkommen att kontakta|välkommen att kontakta|"
    r"kontaktuppgifter|kontaktperson|rekryterande chef|upplysningar om tjänsten|"
    r"fragen zur stelle|bei fragen|ansprechpartner(?:in)?|контактное лицо|по вопросам вакансии)", re.I)
_PLACEHOLDER_LOCAL = re.compile(r"^(namn\.efternamn|fornamn\.efternamn|förnamn\.efternamn|firstname\.lastname|first\.last|"
                                r"name\.surname|vorname\.nachname|fornavn\.etternavn|etunimi\.sukunimi|imya\.familiya|"
                                r"your\.name|yourname|name|test|example|sample|xxx+)$", re.I)
_UNION_LOCAL = re.compile(r"^(st|saco|sacos|saco-s|unionen|seko|ofr|vision|kommunal|ledarna|ssr|facket|fackliga?)"
                          r"([._\-][a-z0-9.\-]*)?$", re.I)
_STRONG_ROLE = re.compile(
    r"(questions? (?:about|regarding|on|concerning|related to) (?:this|the) (?:role|position|job|vacancy|opening|opportunity)|"
    r"quer(?:y|ies) (?:about|regarding) (?:this|the) (?:role|position|job)|recruiter for this|the recruiter for|"
    r"hiring manager for|your recruiter|specific questions|frågor om tjänsten|frågor kring tjänsten|fragen zur stelle)", re.I)
_APPLY_CTX = re.compile(
    r"(send (?:us )?(?:your|an?) (?:cv|resume|résumé|application|portfolio)|e-?mail (?:us )?(?:your )?(?:cv|resume|résumé)|"
    r"apply (?:by|via|through) e-?mail|applications? (?:can|should|may) be (?:sent|submitted|e-?mailed) to|"
    r"skicka (?:din|in din) ansökan|ansökan (?:skickas|mejlas) till|bewerbung (?:an|per e-?mail|bitte an)|"
    r"(?:присылайте|направляйте|отправляйте) резюме|резюме (?:присылайте|направляйте|отправляйте)|"
    r"interested candidates|open application|spontaneous application|speculative application|send (?:us )?your cv)", re.I)
_CANDIDATE_CTX = re.compile(r"(candidates?|applicants?|job ?seekers?|careers?|vacanc|recruit|hiring|jobs?\b|"
                            r"soksande|sökande|bewerber|соискател|кандидат)", re.I)
_EXCLUDE_CTX = {
    "privacy": re.compile(r"(privacy|personal data|personal information|your (?:personal )?(?:information|data)|gdpr|"
                          r"data protection|dpo\b|personuppgift|datenschutz|delete (?:all )?(?:such |your )?(?:information|data)|"
                          r"do not want us to contact you|withdraw (?:your )?consent|data subject|retention)", re.I),
    "accommodation": re.compile(r"(accommodation|accessib|disabilit|reasonable adjustment|assistive|"
                                r"alternative (?:method|way|means) (?:for|of|to) appl|unable to (?:access|use) (?:this|the|our)|"
                                r"special assistance|need (?:any )?(?:assistance|support) (?:with|during) (?:the|your) application)", re.I),
    "fraud": re.compile(r"(fraud|scam|phishing|impersonat|fake (?:job|offer|recruiter|interview)|bedrägeri|something seems off|"
                        r"unexpected third[- ]party|will never ask|suspicious|verify (?:that )?(?:a |the )?(?:communication|recruiter|message|email))", re.I),
    "agency": re.compile(r"(recruit(?:ing|ment) agenc|staffing (?:agency|firm|partner)|agency partner|agencies|headhunter|"
                         r"third[- ]party recruiter|vendor|rekryteringsföretag|bemanningsföretag)", re.I),
    "legal": re.compile(r"(채용\s*서류\s*반환|채용서류|document return|return of (?:the )?(?:application |hiring )?documents|"
                        r"hiring documents|fair hiring procedure|fair chance|hiring practices|your rights|whistleblow|"
                        r"ethics hotline|equal employment opportunity|eeo is the law|pay transparency|background check|"
                        r"use of ai|ai tools? in our (?:recruiting|hiring)|automated decision|opt[- ]?out|"
                        r"approached by (?:someone|anyone)|on our behalf|confirm (?:it(?:'|’)s|it is|that it is) legitimate)", re.I),
    "press": re.compile(r"(press (?:inquiries|enquiries|contact)|media (?:inquiries|enquiries|contact)|journalist)", re.I),
    "security": re.compile(r"(security (?:issue|vulnerabilit|report|disclosure)|responsible disclosure|bug bounty)", re.I),
    "sales": re.compile(r"(sales (?:inquiries|enquiries|team)|request a demo|pricing|become a partner|reseller)", re.I),
    "support": re.compile(r"(customer support|technical support for (?:our )?customers|help with your (?:account|order))", re.I),
    "union": re.compile(r"(facklig|fackförbund|fackliga|union representative|saco[- ]?s?\b|\bunionen\b|\bseko\b|"
                        r"\bofr\b|akademikerförbundet|sveriges ingenjörer|sveriges lärare|lärarförbundet|lärarnas riksförbund|"
                        r"lokalt ombud|huvudskyddsombud|skyddsombud|\bvision\b|\bledarna\b|\bkommunal\b|\bssr\b|"
                        r"\bst\b(?=\s*$|\s*[,):])|betriebsrat|personalrat|профсоюз)", re.I),
}
_NAME_BEFORE = re.compile(
    r"([A-ZÀ-ÖØ-ÞÅÄÖ][a-zà-öø-ÿåäö'’\-]+(?:\s+(?:van|von|de|der|den|da|di|du|la|le|af|al|bin|el)?\s*"
    r"[A-ZÀ-ÖØ-ÞÅÄÖ][a-zà-öø-ÿåäö'’\-]+){1,2})\s*(?:,\s*([^,@\n]{2,60}?))?\s*(?:[,:(\-–]|\bat\b|\bon\b|\bvia\b|\bemail\b|"
    r"\be-mail\b|\bmail\b)\s*[^@\n]{0,20}$")
_ROLE_WORD = re.compile(r"\b(hiring manager|engineering manager|team lead|recruiter|recruiting partner|talent acquisition(?: partner)?|"
                        r"talent partner|hr partner|rekryterande chef|rekryterare|ansprechpartner(?:in)?)\b", re.I)
_UNION_TITLES = re.compile(r"^(st|saco|saco-s|unionen|seko|ofr|vision|kommunal|ledarna|ssr|dik|jusek|"
                           r"sveriges ingenjörer|akademikerförbundet.*|naturvetarna|facklig.*|fackförbundet.*)$", re.I)


@dataclass
class FoundAddress:
    address: str
    method: str
    excerpt: str
    purpose: str
    state: str
    reasons: list = field(default_factory=list)
    missing: list = field(default_factory=list)
    person_name: str | None = None
    person_title: str | None = None
    kind: str = "inbox"
    function: str | None = None
    domain_match: str = "none"


_LEGAL_SUFFIX = {"ab", "publ", "ltd", "limited", "gmbh", "inc", "llc", "plc", "as", "asa", "oy", "oyj", "bv", "nv", "sa",
                 "srl", "spa", "pvt", "private", "co", "corp", "corporation", "group", "holding", "holdings", "sverige",
                 "sweden", "india", "i", "the", "and", "of", "aps", "kg", "ag", "se", "pte", "sdn", "bhd"}


def _name_tokens(name: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", fold(name)) if t not in _LEGAL_SUFFIX]


def registrable(domain: str) -> str:
    d = domain.lower().strip(".")
    parts = d.split(".")
    two_level = {"co.uk", "org.uk", "ac.uk", "gov.uk", "co.in", "net.in", "org.in", "firm.in", "gen.in", "ind.in",
                 "com.au", "net.au", "org.au", "edu.au", "co.nz", "org.nz", "com.sg", "edu.sg", "com.my", "co.jp",
                 "ne.jp", "or.jp", "co.kr", "or.kr", "com.br", "com.cn", "com.tr", "com.mx", "co.za", "com.ar",
                 "com.hk", "com.tw", "co.ae", "ac.ae", "gov.ae", "com.sa", "co.il", "com.pl", "com.ru", "com.eg",
                 "com.pk", "com.ph", "co.id", "com.vn", "co.th", "com.co", "edu.in", "ac.in", "gov.in", "nic.in"}
    if len(parts) >= 3 and ".".join(parts[-2:]) in two_level:
        return ".".join(parts[-3:])
    return ".".join(parts[-2:]) if len(parts) >= 2 else d


def domain_relation(address_domain: str, employer_domains: set[str], partner_domains: set[str],
                    employer_name: str | None = None) -> tuple[str, str]:
    reg = registrable(address_domain)
    emp_regs = {registrable(d) for d in employer_domains if d}
    if reg in emp_regs:
        return "employer", f"address domain {address_domain} belongs to the employer domain"
    if reg in {registrable(d) for d in partner_domains if d}:
        return "partner", f"address domain {address_domain} is a documented recruiting partner"
    if address_domain.lower() in FREEMAIL:
        return "freemail", "personal/free mailbox domain (not a work address)"
    label = reg.split(".")[0]
    for er in emp_regs:
        if len(label) >= 5 and er.split(".")[0] == label:
            return "name_match", f"domain {reg} is the employer's name under another country domain ({er}); confirm it"
    if employer_name and not emp_regs:
        generic = {"group", "private", "limited", "technologies", "technology", "solutions", "services", "consulting",
                   "systems", "software", "global", "international", "company"}
        tokens = [t for t in _name_tokens(employer_name) if len(t) >= 4 and t not in generic]
        if any(t in label or (label in t and len(label) >= 4) for t in tokens):
            return "name_match", f"domain {reg} matches the employer name (no official domain on record yet)"
        initials = "".join(t[0] for t in _name_tokens(employer_name) if len(t) > 2)
        if len(initials) >= 2 and label == initials:
            return "name_match", f"domain {reg} matches the employer's initials (no official domain on record yet)"
    return "mismatch", f"address domain {address_domain} is not a recorded employer or partner domain"


def _excerpt(text: str, start: int, end: int, width: int = 160) -> str:
    s = max(0, start - width)
    e = min(len(text), end + width)
    seg = text[s:e]
    seg = " ".join(seg.split())
    return ("…" if s > 0 else "") + seg + ("…" if e < len(text) else "")


def valid_address(addr: str, allow_reserved: bool = False) -> bool:
    if not STRICT_ADDRESS.match(addr):
        return False
    dom = addr.rsplit("@", 1)[1].lower()
    if dom.rsplit(".", 1)[-1] in _FILE_TLDS:
        return False
    if not allow_reserved and (dom in RESERVED_DOMAINS or dom.endswith(tuple("." + r for r in RESERVED_DOMAINS))):
        return False
    return True


def _unglue(addr: str) -> str:
    """Repair addresses glued to neighbouring words when a page lost its line breaks:
    'name@example.seFacklig' -> 'name@example.se'; 'ExempelssonTesta.Exempelsson@x.test' -> 'Testa.Exempelsson@x.test'."""
    local, dom = addr.rsplit("@", 1)
    labels = dom.split(".")
    m = re.match(r"^([a-z]{2,6})([A-Z][A-Za-z]*)$", labels[-1])
    if m:
        labels[-1] = m.group(1)
        dom = ".".join(labels)
    g = re.match(r"^([A-ZÅÄÖÉ][a-zåäöé]+)([A-ZÅÄÖÉ][a-zåäöé]+[._][A-Za-zÅÄÖåäöé]+)$", local)
    if g and fold(g.group(1)) == fold(re.split(r"[._]", g.group(2))[-1]):
        local = g.group(2)
    return f"{local}@{dom}"


def find_addresses(text: str, mailtos: list[dict] | None = None, allow_reserved: bool = False) -> list[dict]:
    """Return candidate occurrences: {address, method, start, end, excerpt, anchor_text}."""
    found: dict[str, dict] = {}
    for m in EMAIL_RX.finditer(text or ""):
        addr = _unglue(m.group(1).rstrip("."))
        if not valid_address(addr, allow_reserved):
            continue
        if addr not in found:
            found[addr] = {"address": addr, "method": "visible_text", "start": m.start(1), "end": m.start(1) + len(addr),
                           "excerpt": _excerpt(text, m.start(1), m.start(1) + len(addr)), "anchor_text": None}
    for mt in mailtos or []:
        targets = decode_mailto(mt.get("raw", ""))
        if len(targets) != 1:
            continue
        addr = targets[0]
        if not valid_address(addr, allow_reserved):
            continue
        if addr in found:
            continue
        pos = min(int(mt.get("pos") or 0), len(text or ""))
        anchor = mt.get("text") or ""
        excerpt = _excerpt(text or "", max(0, pos - len(anchor)), pos)
        if addr not in excerpt:
            excerpt = (excerpt + f" [mailto: {addr}]").strip()
        found[addr] = {"address": addr, "method": "mailto", "start": pos, "end": pos, "excerpt": excerpt,
                       "anchor_text": anchor}
    return list(found.values())


_BOUNDARY = re.compile(r"(?:[.!?]\s+|\n)")


def _sentence_around(text: str, start: int, end: int) -> str:
    """The sentence (or line) that contains [start, end). Periods inside addresses do not end sentences."""
    s = 0
    for m in _BOUNDARY.finditer(text, 0, start):
        s = m.end()
    m = _BOUNDARY.search(text, end)
    e = m.start() + 1 if m else len(text)
    return text[s:e]


_NAV_WORDS = re.compile(r"\b(home|about|team|careers?|jobs|contact|privacy|cookies?|terms|legal|blog|pricing|login|"
                        r"log in|sign in|sign up|products?|services|solutions|docs|support|faq|imprint|impressum|"
                        r"press|news|security|status|partners|customers|resources)\b", re.I)


def _strip_nav(text: str) -> str:
    """Drop menu and footer lines ("Home About Careers Privacy") so a privacy or legal link in navigation is not
    mistaken for a privacy notice next to an address."""
    keep = []
    for line in (text or "").split("\n"):
        words = line.split()
        if 2 <= len(words) <= 16 and not re.search(r"[.!?:;,@]", line) and len(_NAV_WORDS.findall(line)) >= 2:
            continue
        keep.append(line)
    return "\n".join(keep)


def _local(addr: str) -> str:
    return addr.split("@", 1)[0]


def _looks_personal(local: str) -> bool:
    if _CANDIDATE_LOCAL.match(local) or _GENERIC_LOCAL.match(local) or local.lower() in _EXCLUDED_LOCAL:
        return False
    return bool(re.fullmatch(r"[a-z]+(?:[._\-][a-z]+){0,2}\d{0,2}", local.lower())) and len(local) >= 3


def _name_matches_local(name: str, local: str) -> bool:
    toks = [fold(t) for t in re.findall(r"[^\W\d_]+", name)]
    l = fold(local).replace("-", ".").replace("_", ".")
    if not toks:
        return False
    first, last = toks[0], toks[-1]
    pieces = l.split(".")
    if first in pieces or last in pieces:
        return True
    if l.startswith(first) or l.endswith(last) or l == first[0] + last or l == first + last[0]:
        return True
    return False


def classify_function(title: str | None) -> str:
    t = fold(title or "")
    if not t:
        return "unknown"
    if _UNION_TITLES.match(t.strip()) or _EXCLUDE_CTX["union"].search(t):
        return "union_rep"
    if re.search(r"(recruit|talent|sourc|hr\b|human resources|people partner|rekryter|personal|kadr|hr-|рекрут)", t):
        return "recruiting"
    if re.search(r"(learning|training|academy|enablement|education|l&d|utbild|instructor|trainer|curriculum)", t):
        return "training_lead"
    if re.search(r"(hiring manager|rekryterande chef|manager|head|director|lead|chef|enhetschef|gruppchef|"
                 r"teamleader|vp|cto|ceo|founder|руководител)", t):
        return "manager"
    if re.search(r"(engineer|developer|tester|analyst|qa|scientist|consultant|utvecklare|testare|разработчик)", t):
        return "peer"
    return "unknown"


def assess(occ: dict, *, text: str, employer_domains: set[str], partner_domains: set[str],
           employer_name: str | None, context_kind: str, posting_portal_only: str | None,
           person_name: str | None = None, person_title: str | None = None) -> FoundAddress:
    """Decide purpose and route state for one occurrence.

    context_kind: 'job_posting' (address appears inside a specific vacancy), 'feed_contact' (structured contact field
    of a vacancy published by the employer), 'careers_page', 'team_page', 'other_page'.
    """
    addr = occ["address"]
    local = _local(addr)
    dom = addr.rsplit("@", 1)[1]
    window = text[max(0, occ["start"] - 260): occ["end"] + 200] if text else occ["excerpt"]
    near = text[max(0, occ["start"] - 120): occ["end"] + 60] if text else occ["excerpt"]
    reasons: list[str] = []
    missing: list[str] = []
    fa = FoundAddress(address=addr, method=occ["method"], excerpt=occ["excerpt"], purpose="unclear",
                      state="needs_review", person_name=person_name, person_title=person_title)

    rel, rel_reason = domain_relation(dom, employer_domains, partner_domains, employer_name)
    fa.domain_match = rel
    reasons.append(rel_reason)

    # Injection / instructions aimed at automated tools: the target address is never usable, and every other
    # address on the same page needs independent confirmation.
    inj_near = classify.injection_text(_sentence_around(text, occ["start"], occ["end"]) if text else occ["excerpt"])
    if inj_near:
        fa.state, fa.purpose = "blocked", "injection"
        fa.reasons = reasons + ["address sits inside instruction-like text aimed at automated tools; ignored as data"]
        return fa
    page_injection = bool(text and classify.injection_text(text))

    lw = local.lower()
    excluded_by_local = _EXCLUDED_LOCAL.get(lw) or next((v for k, v in _EXCLUDED_LOCAL.items()
                                                         if re.fullmatch(re.escape(k) + r"[._\-]?[a-z]{0,8}", lw)), None)
    if _PLACEHOLDER_LOCAL.match(fold(lw)) or len(lw) < 2:
        excluded_by_local = "placeholder"
    if _UNION_LOCAL.match(fold(lw)):
        excluded_by_local = "union_representative"
    if text and context_kind != "feed_contact":
        sent_u = _sentence_around(text, occ["start"], occ["end"])
        before = text[max(0, occ["start"] - 90): occ["start"]]
        if _EXCLUDE_CTX["union"].search(sent_u.replace(addr, " ")) or _EXCLUDE_CTX["union"].search(before):
            if not _STRONG_ROLE.search(sent_u.replace(addr, " ")):
                excluded_by_local = "union_representative"
    # Purpose is judged on the address's own sentence plus the one before it (e.g. "Questions? Email x@y").
    if text and context_kind != "feed_contact":
        sent = _sentence_around(text, occ["start"], occ["end"])
        s_start = text.find(sent) if sent else occ["start"]
        prev = _strip_nav(text[max(0, s_start - 220): s_start])
    else:
        sent, prev = occ["excerpt"], ""
    # Only a role-specific invitation in the same sentence outweighs a privacy/legal/fraud/accommodation context.
    own_invitation = bool(_STRONG_ROLE.search(sent.replace(addr, " ")) or _APPLY_CTX.search(sent.replace(addr, " ")))
    for name, rx in _EXCLUDE_CTX.items():
        if name == "union":
            continue
        if rx.search(sent) and not own_invitation:
            excluded_by_local = excluded_by_local or name
        elif rx.search(prev[-160:]) and not own_invitation and name in ("accommodation", "privacy", "fraud", "legal", "agency"):
            excluded_by_local = excluded_by_local or name
    window = prev + " " + sent
    if excluded_by_local:
        fa.state, fa.purpose = "blocked", f"excluded:{excluded_by_local}"
        fa.reasons = reasons + [f"mailbox is for {excluded_by_local}, not candidate enquiries"]
        return fa

    if rel == "freemail":
        fa.state, fa.purpose = "blocked", "excluded:personal_address"
        fa.reasons = reasons + ["personal (non-work) mailbox: not used"]
        return fa

    # Person association.
    if not fa.person_name:
        before = text[max(0, occ["start"] - 110): occ["start"]] if text else ""
        m = _NAME_BEFORE.search(before)
        if m and _name_matches_local(m.group(1), local):
            fa.person_name = m.group(1).strip()
            if m.group(2):
                fa.person_title = m.group(2).strip()
    if fa.person_title and len(fa.person_title.strip()) < 3:
        fa.person_title = None  # fragments such as "e" from "e-post"
    if fa.person_name and _name_matches_local(fa.person_name, local):
        fa.kind = "person"
        reasons.append("name next to the address matches the mailbox")
    elif fa.person_name:
        fa.kind = "person"
        reasons.append("name listed with the address (mailbox name differs)")
    elif _looks_personal(local):
        fa.kind = "person"
        missing.append("name and role of the mailbox owner")
    else:
        fa.kind = "inbox"
    fa.function = classify_function(fa.person_title) if fa.person_title else ("recruiting" if _CANDIDATE_LOCAL.match(local) else None)
    if fa.function in (None, "unknown") and fa.kind == "person":
        role_word = _ROLE_WORD.search(near)
        if role_word:
            word = role_word.group(1).lower()
            fa.function = "manager" if "manager" in word or "chef" in word or "lead" in word else "recruiting"
            fa.person_title = fa.person_title or role_word.group(1).strip().title()
    if fa.function == "union_rep" or (fa.person_title and _EXCLUDE_CTX["union"].search(fa.person_title or "")) or \
            (fa.person_name and re.search(r",\s*(st|saco|saco-s|unionen|seko|ofr)\s*$", fa.person_name, re.I)):
        fa.function = "union_rep"
        fa.state, fa.purpose = "blocked", "excluded:union_representative"
        fa.reasons = reasons + ["listed as a union representative, not a contact for role enquiries"]
        return fa

    window = window.replace(addr, " ")  # the mailbox name itself ("careers@") is not evidence of purpose
    role_ctx = _ROLE_CTX.search(window)
    apply_ctx = _APPLY_CTX.search(window)
    cand_ctx = _CANDIDATE_CTX.search(window)
    candidate_local = bool(_CANDIDATE_LOCAL.match(local))
    generic_local = bool(_GENERIC_LOCAL.match(local))

    if context_kind == "feed_contact":
        fa.purpose = "role_enquiry"
        reasons.append("listed by the employer as a contact in this vacancy")
    elif role_ctx and context_kind == "job_posting":
        fa.purpose = "role_enquiry"
        reasons.append(f"posting text: “{classify.snippet(window, role_ctx, 50)}”")
    elif apply_ctx:
        fa.purpose = "applications"
        reasons.append(f"address given for applications: “{classify.snippet(window, apply_ctx, 50)}”")
    elif role_ctx:
        fa.purpose = "candidate_enquiries"
        reasons.append(f"context invites questions: “{classify.snippet(window, role_ctx, 50)}”")
    elif candidate_local and cand_ctx:
        fa.purpose = "candidate_enquiries"
        reasons.append(f"recruiting mailbox in a candidate context: “{classify.snippet(window, cand_ctx, 50)}”")
    elif candidate_local:
        fa.purpose = "unclear"
        missing.append("text saying this recruiting mailbox is for candidate questions")
    elif generic_local:
        fa.purpose = "general"
        missing.append("evidence that this general inbox is intended for candidates")
    elif context_kind == "team_page" and fa.kind == "person":
        fa.purpose = "professional_contact"
        reasons.append("work address listed on the employer's team page")
    else:
        fa.purpose = "unclear"
        missing.append("what the address is for")

    if posting_portal_only:
        fa.state = "blocked"
        fa.reasons = reasons + [f"employer asks for portal-only contact: “{posting_portal_only[:140]}”"]
        fa.missing = missing
        return fa

    if page_injection:
        fa.state = "needs_review"
        fa.reasons = reasons + ["the page also contains instruction-like text aimed at automated tools"]
        fa.missing = missing + ["independent confirmation of this address on a clean employer page"]
        return fa

    if rel in ("employer", "partner"):
        if fa.purpose in ("role_enquiry", "applications", "candidate_enquiries"):
            fa.state = "published"
        elif fa.purpose == "professional_contact" and fa.person_name:
            fa.state = "confirmed"
            missing.append("your judgement that this approach suits this person's role")
        else:
            fa.state = "needs_review"
    elif rel == "name_match":
        if fa.purpose in ("role_enquiry", "applications") and context_kind in ("feed_contact", "job_posting"):
            fa.state = "published"
            reasons.append("domain matched by employer name; confirm the employer's official domain")
        else:
            fa.state = "needs_review"
            missing.append("official employer domain")
    else:
        fa.state = "needs_review"
        missing.append("proof that this domain belongs to the employer or its recruiting partner")
    fa.reasons = reasons
    fa.missing = missing
    return fa
