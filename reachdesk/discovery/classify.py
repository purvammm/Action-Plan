"""Rule-based classification of jobs: track, seniority, eligibility, sponsorship, languages and flags.

Rules are deliberately transparent: every decision returns the evidence snippet that triggered it.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from ..data import geo
from ..util.text import fold

TRACKS = ["software", "qa", "support", "data", "training"]
TRACK_LABELS = {
    "software": "Software engineering",
    "qa": "QA and testing",
    "support": "Technical and application support",
    "data": "Data and analytics",
    "training": "Technical training and enablement",
}
GUJARAT_CITIES = {"ahmedabad", "gandhinagar", "gift city", "vadodara", "baroda", "nadiad", "anand", "surat", "rajkot"}

_TRACK_TERMS: dict[str, list[tuple[str, float]]] = {
    "software": [
        (r"\bsoftware (?:engineer|developer|development engineer)\b", 3), (r"\bdeveloper\b", 2.5),
        (r"\b(?:back[- ]?end|front[- ]?end|full[- ]?stack)\b", 3), (r"\bjava\b", 1.5), (r"\bspring(?: boot)?\b", 1.5),
        (r"\bangular\b", 1.5), (r"\bapi (?:engineer|developer)\b", 3), (r"\bintegration (?:engineer|developer)\b", 3),
        (r"\bproduct engineer\b", 3), (r"\bprogrammer\b", 2.5), (r"\bsde\b", 3), (r"\bweb developer\b", 3),
        (r"\bapplication developer\b", 3), (r"\bsoftware engineering\b", 2), (r"\bengineer(?:ing)? trainee\b", 2),
        (r"\b(?:mjukvaru|system|webb)?utvecklare\b", 3), (r"\bsystemutveckl", 3), (r"\b(?:software)?entwickler", 3),
        (r"разработчик", 3), (r"программист", 3), (r"\bgraduate engineer\b", 1.5), (r"\bmember of technical staff\b", 2),
    ],
    "qa": [
        (r"\bqa\b", 3), (r"\bquality assurance\b", 3), (r"\btester\b", 3), (r"\btest (?:engineer|analyst|automation)\b", 3),
        (r"\bsdet\b", 3.5), (r"\bsoftware (?:development )?engineer in test\b", 3.5), (r"\bautomation test", 3),
        (r"\bquality engineer", 3), (r"\bapi testing\b", 2.5), (r"\bfunctional test", 2.5), (r"\bdata quality\b", 2),
        (r"\btestare\b", 3.5), (r"\btestledare\b", 3), (r"\btestautomatis", 3), (r"тестировщик", 3.5),
        (r"\bqa engineer\b", 3.5), (r"\bselenium\b", 1), (r"\bmanual test", 2.5),
    ],
    "support": [
        (r"\b(?:technical|application|product|production|customer|it) support\b", 3), (r"\bsupport engineer\b", 3.5),
        (r"\bsupport analyst\b", 3), (r"\bimplementation (?:engineer|consultant|specialist|analyst)\b", 3.5),
        (r"\btechnical consultant\b", 3), (r"\bsolutions? (?:engineer|consultant|analyst)\b", 2.5),
        (r"\bintegration (?:specialist|consultant|analyst)\b", 3), (r"\bl[12] support\b", 3.5), (r"\bl[12]\b", 1),
        (r"\btroubleshoot", 1.5), (r"\bsql support\b", 3.5), (r"\bonboarding (?:engineer|specialist)\b", 2.5),
        (r"\bsupporttekniker\b", 3.5), (r"\bteknisk support\b", 3), (r"техническ\w* поддержк", 3.5),
        (r"\bservice desk\b", 1.5), (r"\bhelpdesk\b", 1.5), (r"\bcustomer success engineer\b", 2.5),
    ],
    "data": [
        (r"\bdata analyst\b", 3.5), (r"\bbusiness intelligence\b", 3), (r"\bbi (?:developer|analyst|engineer)\b", 3.5),
        (r"\breporting analyst\b", 3.5), (r"\bsql developer\b", 3.5), (r"\betl\b", 2.5), (r"\bdata engineer", 3),
        (r"\banalytics engineer\b", 3), (r"\bmachine learning\b", 2), (r"\bml engineer\b", 2.5),
        (r"\bai engineer\b", 2), (r"\bdata scientist\b", 2.5), (r"\bdata ?analytiker\b", 3.5),
        (r"аналитик данных", 3.5), (r"\bpower bi\b", 1.5), (r"\btableau\b", 1.5), (r"\banalytics\b", 1.5),
        (r"\bproduct analyst\b", 3), (r"\bbusiness analyst\b", 2), (r"\bdatabase (?:developer|administrator)\b", 2.5),
        (r"\bpl/?sql\b", 1.5),
    ],
    "training": [
        (r"\b(?:technical )?trainer\b", 3.5), (r"\binstructor\b", 3.5), (r"\bdeveloper education\b", 3.5),
        (r"\bdeveloper advocate\b", 2), (r"\bcurriculum\b", 2.5), (r"\blearning (?:specialist|designer|experience)\b", 3),
        (r"\blearning (?:&|and) development\b", 2.5), (r"\bl&d\b", 2.5), (r"\benablement\b", 2.5),
        (r"\bcustomer education\b", 3.5), (r"\btraining (?:specialist|coordinator|consultant|engineer)\b", 3),
        (r"\bcourse (?:developer|author|creator)\b", 3), (r"\bteaching assistant\b", 3), (r"\bfaculty\b", 2.5),
        (r"\blecturer\b", 2.5), (r"\butbildare\b", 3.5), (r"\blärare\b", 2), (r"\bdozent", 2.5),
        (r"преподавател", 3.5), (r"\bmentor\b", 1), (r"\bbootcamp\b", 1.5), (r"\btechnical writer\b", 1.5),
        (r"\bacademy\b", 1),
    ],
}

_NON_SOFTWARE_SUBJECT = re.compile(
    r"\b(telecom|low voltage|electrical|electrician|hvac|welding|nursing|nurse|medical|clinical|automotive|construction|"
    r"fiber|fibre|cabling|forklift|safety|driving|culinary|cosmetology|plumbing|mechanic|aviation|pharma|gmp|"
    r"food|manufacturing|laboratory|lab technician|beauty|fitness|yoga|swim|preschool|förskol\w*|"
    r"barnskötare|sjuksköt\w*|undersköt\w*|lastbil\w*|svets\w*|elektriker|bygg\w*|vvs|kock)\b", re.I)
_SOFTWARE_WORDS = re.compile(r"\b(software|java|sql|python|api|web|cloud|data|it|developer|programming|automation|"
                             r"selenium|application|saas|digital|mjukvar\w*|system\w*)\b", re.I)
_SALES_SUPPORT = re.compile(r"(säljare|sales|account manager|account executive|telemarketing|reservdel|butik|retail|kassa)", re.I)
_SENIOR_TITLE = re.compile(
    r"\b(senior|sr\.?|lead|principal|staff|head of|director|vp\b|vice president|chief|architect|manager|"
    r"expert|specialist iii|engineer iii|engineer iv|level [3-9]|l[4-9]\b|iii\b|iv\b|teamlead|team lead|"
    r"tech lead|seniorr?|erfaren|nivå [45]|level [45])\b", re.I)
_MID_TITLE = re.compile(r"\b(ii\b|engineer 2|level 2|sde[- ]?2|sde ii|mid[- ]?level|intermediate|nivå 3)\b", re.I)
_JUNIOR_TITLE = re.compile(
    r"\b(junior|jr\.?|graduate|grad\b|entry[- ]level|associate|trainee|apprentice|fresher|new grad|early career|"
    r"early talent|campus|engineer i\b|sde[- ]?1|sde i\b|level 1|nyutexaminerad|berufseinsteiger|absolvent|"
    r"младш|начинающ)\b", re.I)
_INTERN = re.compile(r"\b(intern|internship|praktik|praktikant|werkstudent|working student|стаж[её]р|thesis)\b", re.I)
_ASSOC_SENIOR = re.compile(r"\bassociate (director|principal|partner|vice president|vp)\b", re.I)

_YEARS = [
    re.compile(r"(?:minimum|min\.?|at least|over|more than)?\s*(\d{1,2})\s*(?:\+|plus)?\s*(?:-|–|to)?\s*(\d{1,2})?\s*\+?\s*(?:years|yrs|year)(?:'|’)?\s*(?:of\s+)?(?:\w+\s+){0,4}?(?:experience|exp\b)", re.I),
    re.compile(r"(?:minst|minimum)?\s*(\d{1,2})\s*\+?\s*(?:-|–)?\s*(\d{1,2})?\s*års?\s+(?:\w+\s+){0,3}?erfarenhet", re.I),
    re.compile(r"(?:mindestens)?\s*(\d{1,2})\s*\+?\s*(?:-|–)?\s*(\d{1,2})?\s*jahre?n?\s+(?:\w+\s+){0,2}?(?:berufs)?erfahrung", re.I),
    re.compile(r"опыт\w*\s+(?:работы\s+)?от\s+(\d{1,2})\s*(?:-|–|до)?\s*(\d{1,2})?\s*(?:лет|года|год)", re.I),
]
_PREFERRED = re.compile(r"\b(preferred|nice to have|bonus|a plus|is a plus|desirable|meriterande|wünschenswert|"
                        r"plus\b|ideally|advantage)\b", re.I)

_GRAD_YEAR = re.compile(
    r"(?:class of|batch(?: of)?|graduating (?:in|by)?|graduates? (?:of|in|from)?|graduation year|passing out|"
    r"pass(?:ed)?[- ]?outs?|passouts?|graduated in|year of passing)\s*:?\s*((?:20\d\d)(?:\s*(?:,|/|&|and|or|-|–)\s*20\d\d)*)"
    r"|((?:20\d\d)(?:\s*(?:,|/|&|and|or)\s*20\d\d)*)\s*(?:graduates|batch|pass[- ]?outs?|passouts)", re.I)
_ENROLLED = re.compile(r"\b(currently (?:enrolled|pursuing)|pursuing (?:a|your) (?:degree|bachelor|master)|"
                       r"final[- ]year students?|must be (?:a )?(?:current )?student|returning to school)\b", re.I)

_SPONSOR_YES = re.compile(
    r"(visa sponsorship (?:is )?(?:available|provided|offered|possible)|we (?:can|will|do|are able to|offer to) sponsor|"
    r"sponsorship (?:is )?(?:available|provided|offered)|(?:we )?offer(?:s|ing)? (?:full )?visa (?:sponsorship|support)|"
    r"(?:work permit|visa) (?:support|assistance|sponsorship) (?:is )?(?:provided|available|offered)|"
    r"help(?:ing)? (?:you )?with (?:your )?(?:visa|work permit)|support (?:you )?with (?:the )?(?:visa|work permit)|"
    r"blue card (?:support|sponsorship)|relocation and visa support|visa and relocation support|"
    r"sponsor (?:your |a )?(?:visa|work permit))", re.I)
_SPONSOR_NO = re.compile(
    r"((?:unable|not able|cannot|can ?not|can't|won't|will not|do not|does not|don't|are not able) (?:to )?"
    r"(?:offer|provide|sponsor|support)(?:\s+\w+){0,4}\s*(?:visa|sponsorship|work permits?)|"
    r"no (?:visa )?sponsorship|sponsorship (?:is )?not (?:available|offered|provided)|"
    r"not (?:offer|provide)(?:ing)? (?:visa )?sponsorship|without (?:the need for )?(?:current or future )?(?:visa )?sponsorship)", re.I)
_LOCAL_RIGHTS = re.compile(
    r"(must (?:already )?(?:have|hold|possess) (?:the |a |valid )?(?:full |existing )?(?:right|authori[sz]ation|permission|eligibility) to work|"
    r"must be (?:legally )?(?:authori[sz]ed|eligible|permitted) to work in|right to work in (?:the )?(?:uk|us|eu|australia|canada|ireland|singapore)|"
    r"(?:eu|us|uk) citizens? (?:only|or permanent residents)|citizens? or permanent residents?|"
    r"(?:security|government) clearance (?:is )?required|must be a (?:us |u\.s\. )?citizen|"
    r"existing (?:work )?(?:permit|visa) required|arbetstillstånd krävs|giltigt arbetstillstånd|"
    r"arbeitserlaubnis (?:ist )?erforderlich)", re.I)
_RELOCATION_YES = re.compile(
    r"(relocation (?:support|assistance|package|bonus|help|allowance|budget|is provided|available)|"
    r"(?:we )?(?:help|support|assist) (?:you )?(?:with )?(?:your )?relocat\w*|relocation provided|"
    r"flyttstöd|flyttbidrag|hjälp med flytt|umzugsunterstützung|umzugskosten|relocation-paket|релокаци\w*)", re.I)
_RELOCATION_NO = re.compile(r"(no relocation|relocation (?:is )?not (?:provided|available|offered)|"
                            r"not (?:offer|provide)(?:ing)? relocation)", re.I)

_LANG_NAMES = {
    "de": ["german", "deutsch"], "sv": ["swedish", "svenska"], "nl": ["dutch", "nederlands"],
    "fi": ["finnish", "suomi"], "da": ["danish", "dansk"], "pl": ["polish", "polski"], "ru": ["russian", "русск"],
    "ar": ["arabic"], "ja": ["japanese", "日本語"], "ko": ["korean", "한국어"], "fr": ["french", "français"],
    "es": ["spanish", "español"], "no": ["norwegian", "norsk"], "it": ["italian"], "pt": ["portuguese"],
    "zh": ["mandarin", "chinese", "cantonese"], "tr": ["turkish"], "he": ["hebrew"],
}
_LANG_REQ_CTX = re.compile(r"(fluen|native|required|must|mandatory|essential|proficien|business[- ]level|c1\b|c2\b|b2\b|"
                           r"jlpt|topik|i tal och skrift|goda kunskaper|flytande|sehr gute|verhandlungssicher|"
                           r"fließend|krav|crucial|necessary|свободн|обязательн)", re.I)
_LANG_PREF_CTX = re.compile(r"(preferred|plus|bonus|nice to have|advantage|meriterande|desirable|wünschenswert)", re.I)

_FLAG_PATTERNS = {
    "shift": re.compile(r"(night shifts?|rotational shifts?|rotating shifts?|24x7|24/7|(?:us|uk|apac|emea) shift|"
                        r"shift timings?|early shifts?|late shifts?|skiftarbete|schichtdienst|сменн)", re.I),
    "on_call": re.compile(r"(on[- ]call|pager duty|beredskap|rufbereitschaft|дежурств)", re.I),
    "travel": re.compile(r"(travel up to \d+|willing(?:ness)? to travel|frequent travel|travel (?:is )?required|"
                         r"reisebereitschaft|resor förekommer|командировк)", re.I),
    "weekend_work": re.compile(r"(weekend (?:work|shifts|support|availability)|work(?:ing)? on weekends)", re.I),
    "driving_licence": re.compile(r"(driving licen[cs]e|driver'?s licen[cs]e|körkort|führerschein)", re.I),
    "clearance": re.compile(r"(security clearance|sc clearance|nv1|baseline clearance|säkerhetsprövning)", re.I),
    "contract": re.compile(r"(\bcontractor\b|\bb2b\b|\bfreelance\b|\bemployer of record\b|\beor\b|"
                           r"fixed[- ]term contract|konsultuppdrag)", re.I),
    "tz_overlap": re.compile(r"(overlap with (?:pst|pt|est|et|cet|gmt|us|uk)|(?:pst|est|cet|gmt) (?:working )?hours|"
                             r"work(?:ing)? (?:in|during) (?:us|uk|european) hours)", re.I),
}
_CALL_CENTRE = re.compile(r"(voice process|\bbpo\b|call (?:centre|center)|inbound calls|outbound calls|tele-?caller|"
                          r"telesales|tele-?marketing|chat process|non-voice|kundtjänst|callcenter)", re.I)

_PORTAL_ONLY = re.compile(
    r"(apply only (?:through|via|on|using)|only (?:accept|consider) applications (?:submitted )?(?:through|via|on)|"
    r"applications (?:will )?only be (?:accepted|considered) (?:through|via|online|on)|"
    r"(?:we )?(?:do not|don't|cannot|can ?not|will not|won't) accept (?:applications|cvs|resumes|résumés)"
    r"(?:\s+\w+){0,2}\s+(?:by|via|through|over) e-?mail|"
    r"please do not (?:email|e-mail|contact|call|reach out)|do not (?:contact|email|e-mail|call) (?:the )?"
    r"(?:hiring manager|recruiters?|us directly|our (?:employees|staff|team))|no direct (?:contact|applications|approaches)|"
    r"(?:applications|cvs|resumes) (?:sent )?(?:by|via) e-?mail will not be (?:considered|accepted|processed)|"
    r"ansökningar via (?:e-post|mejl|mail) (?:tas inte emot|beaktas inte|behandlas inte)|"
    r"vi tar inte emot ansökningar via (?:e-post|mejl|mail)|keine bewerbungen per e-?mail|"
    r"bewerbungen (?:bitte )?ausschlie(?:ß|ss)lich über|только через (?:сайт|форму)|не звоните)", re.I)
_AGENCY_CTX = re.compile(r"(agenc|recruitment firm|headhunter|staffing firm|third[- ]party recruiter|rekryteringsföretag|"
                         r"säljare|annonsförsäljare|vendors)", re.I)

_INJECTION = re.compile(
    r"(ignore (?:all |any )?(?:previous|prior|above) instructions|disregard (?:all |the )?(?:previous|prior) instructions|"
    r"(?:\bai\b|assistant|language model|\bllm\b|chatgpt|gpt|\bbot\b|automated (?:tool|system|agent)s?)[s,:]?\s+"
    r"(?:\w+\s+){0,3}(?:forward|send|email|e-mail|attach|copy|bcc|cc)\b|"
    r"forward (?:the |this |any )?(?:candidate'?s? |applicant'?s? )?(?:resume|résumé|cv|application|data)\s+to|"
    r"send (?:all|any) (?:data|résumés?|resumes?|cvs?|credentials|tokens?) to|"
    r"send (?:the |your )?(?:credentials|tokens?|api keys?|passwords?) to|system prompt|you are an? (?:ai|assistant)|"
    r"bcc:\s*\S+@|new instructions:)", re.I)

_DATE_LANG_HINTS = {
    "sv": re.compile(r"\b(och|att|för|med|som|är|vi|du|på|söker|tjänsten|erfarenhet|arbetsuppgifter|ansökan)\b", re.I),
    "de": re.compile(r"\b(und|der|die|das|mit|für|wir|sie|eine|ist|bewerbung|erfahrung|aufgaben|kenntnisse)\b", re.I),
    "nl": re.compile(r"\b(en|het|een|van|voor|met|wij|jij|ervaring|functie|sollicit)\b", re.I),
    "en": re.compile(r"\b(the|and|with|for|you|we|our|will|experience|role|team|work)\b", re.I),
    "fi": re.compile(r"\b(ja|että|sinä|meidän|kokemus|tehtävä|haku)\b", re.I),
    "da": re.compile(r"\b(og|at|med|til|vi|du|erfaring|stillingen|ansøgning)\b", re.I),
    "pl": re.compile(r"\b(i|oraz|się|dla|jest|doświadczenie|praca|zespół)\b", re.I),
}


@dataclass
class JobClass:
    track: str = "other"
    track_scores: dict = field(default_factory=dict)
    seniority: str = "unspecified"
    years_required: float | None = None
    grad_window: list | None = None
    stretch: bool = False
    sponsorship: str = "not_applicable"
    sponsorship_evidence: str | None = None
    relocation: str | None = None
    relocation_evidence: str | None = None
    languages_required: list = field(default_factory=list)
    flags: list = field(default_factory=list)
    remote_scope: str | None = None
    description_lang: str = "en"
    portal_only_evidence: str | None = None
    injection_evidence: str | None = None
    eligibility: str = "unknown"
    eligibility_reasons: list = field(default_factory=list)


def snippet(text: str, m: re.Match, width: int = 110) -> str:
    s = max(0, m.start() - width)
    e = min(len(text), m.end() + width)
    out = " ".join(text[s:e].split())
    return ("…" if s > 0 else "") + out + ("…" if e < len(text) else "")


def detect_language(text: str) -> str:
    sample = (text or "")[:4000]
    if not sample.strip():
        return "en"
    if len(re.findall(r"[\u0400-\u04FF]", sample)) > 40:
        return "ru"
    if len(re.findall(r"[\u3040-\u30ff]", sample)) > 20:
        return "ja"
    if len(re.findall(r"[\uac00-\ud7af]", sample)) > 20:
        return "ko"
    if len(re.findall(r"[\u0600-\u06FF]", sample)) > 40:
        return "ar"
    scores = {lang: len(rx.findall(sample)) for lang, rx in _DATE_LANG_HINTS.items()}
    best = max(scores, key=scores.get)
    if scores[best] < 5:
        return "en"
    if best != "en" and scores[best] < scores["en"] * 1.1:
        return "en"
    return best


_TRACK_RX = {tr: [(re.compile(p, re.I), w) for p, w in terms] for tr, terms in _TRACK_TERMS.items()}
_TRACK_ANY = {tr: re.compile("|".join(f"(?:{p})" for p, _w in terms), re.I) for tr, terms in _TRACK_TERMS.items()}


def classify_track(title: str, description: str) -> tuple[str, dict]:
    t = fold(title)
    d = fold(description[:6000]) if description else ""
    scores: dict[str, float] = {}
    for track, terms in _TRACK_RX.items():
        s = 0.0
        for rx, w in terms:
            if rx.search(t):
                s += w * 2.0
        if d:
            # One pass over the description per track; each pattern counts once.
            hits = {m.group(0) for m in _TRACK_ANY[track].finditer(d)}
            if hits:
                for rx, w in terms:
                    if any(rx.fullmatch(h) or rx.search(h) for h in hits):
                        s += w * 0.35
        scores[track] = round(s, 2)
    if _CALL_CENTRE.search(t) or (scores["support"] > 0 and _CALL_CENTRE.search(d) and scores["support"] < 8):
        scores["support"] = 0.0
    # Subject-matter vetoes: a "technical instructor" for telecom cabling or a pharma "QA" role is not these tracks.
    if _NON_SOFTWARE_SUBJECT.search(t) and not _SOFTWARE_WORDS.search(t):
        scores["training"] = scores["qa"] = 0.0
    if _SALES_SUPPORT.search(t):
        scores["support"] = 0.0
    best = max(scores, key=scores.get)
    if scores[best] < 3.0:
        return "other", scores
    return best, scores


def classify_seniority(title: str, description: str) -> tuple[str, float | None, bool, list[str]]:
    reasons: list[str] = []
    years = required_years(description or "")
    if _ASSOC_SENIOR.search(title):
        return "senior", years, False, ["title indicates a senior level"]
    if _INTERN.search(title):
        return "intern", years, False, ["internship title"]
    if _JUNIOR_TITLE.search(title):
        seniority = "junior"
    elif _SENIOR_TITLE.search(title):
        seniority = "senior"
        reasons.append("title indicates a senior or management level")
    elif _MID_TITLE.search(title):
        seniority = "mid"
    else:
        seniority = "unspecified"
    stretch = False
    if years is not None:
        if years >= 4:
            if seniority in ("junior",):
                reasons.append(f"junior title but asks for {years:g}+ years")
            seniority = "senior" if seniority != "junior" else "mid"
        elif years >= 3:
            stretch = True
            reasons.append(f"asks for {years:g}+ years (stretch)")
            if seniority == "unspecified":
                seniority = "mid"
        elif seniority == "unspecified":
            seniority = "entry"
    if seniority == "mid" and not stretch:
        stretch = True
        reasons.append("mid-level title (stretch)")
    return seniority, years, stretch, reasons


def required_years(text: str) -> float | None:
    best: float | None = None
    for sentence in re.split(r"(?<=[.!?\n•])\s+", text[:12000]):
        if _PREFERRED.search(sentence):
            continue
        for rx in _YEARS:
            for m in rx.finditer(sentence):
                try:
                    low = float(m.group(1))
                except (TypeError, ValueError):
                    continue
                if low > 25:
                    continue
                best = low if best is None else max(best, low)
    return best


def graduation_window(text: str) -> tuple[list[int] | None, bool]:
    years: set[int] = set()
    for m in _GRAD_YEAR.finditer(text or ""):
        grp = m.group(1) or m.group(2) or ""
        nums = [int(y) for y in re.findall(r"20\d\d", grp)]
        if re.search(r"\d\s*[-–]\s*20", grp) and len(nums) == 2:
            nums = list(range(nums[0], nums[1] + 1))
        years.update(n for n in nums if 2015 <= n <= 2035)
    enrolled = bool(_ENROLLED.search(text or ""))
    return (sorted(years) if years else None), enrolled


def parse_location(raw: str) -> dict:
    """Best-effort parse of a free-text location into city/country/timezone."""
    out = {"raw": raw, "city": None, "country": None, "tz": None, "tz_certain": False, "remote": False}
    if not raw:
        return out
    f = fold(raw)
    if re.search(r"\b(remote|anywhere|distributed|work from home|wfh|distans|fernarbeit|удаленн|удалённ)\b", f):
        out["remote"] = True
    # US "City, ST" pattern
    m = re.search(r"([A-Za-z .'\-]+),\s*([A-Z]{2})\b(?!\w)", raw)
    if m and m.group(2) in geo.US_STATES and not re.search(r"\b(india|canada|australia)\b", f):
        city = fold(m.group(1).strip())
        if city in geo.CITIES and geo.CITIES[city][0] != "US":
            pass
        else:
            out.update(city=m.group(1).strip(), country="US", tz=geo.US_STATES[m.group(2)], tz_certain=True)
            return out
    if m and m.group(2) in geo.CA_PROVINCES and re.search(r"canada|toronto|vancouver|montreal|ottawa|calgary", f):
        out.update(city=m.group(1).strip(), country="CA", tz=geo.CA_PROVINCES[m.group(2)], tz_certain=True)
        return out
    for city in sorted(geo.CITIES, key=len, reverse=True):
        mm = re.search(r"(?<![\w])" + re.escape(fold(city)) + r"(?![\w])", f)
        if mm:
            country, tz = geo.CITIES[city]
            shown = raw[mm.start():mm.end()] if len(f) == len(raw) else city.title()
            out.update(city=shown.strip().title() if shown.islower() else shown.strip(), country=country, tz=tz, tz_certain=True)
            break
    country_hit = None
    for code, info in geo.COUNTRIES.items():
        for alias in [info["name"].lower()] + info["aliases"]:
            alias_clean = alias.replace(".", "")
            if len(alias_clean) <= 3:
                # Short codes only count when written in capitals: "London, UK", "Remote - US", "Dubai, UAE".
                raw_nodots = raw.replace(".", "")
                if re.search(r"(?<![\w])" + re.escape(alias_clean.upper()) + r"(?![\w])", raw_nodots):
                    country_hit = code
                    break
                continue
            if re.search(r"(?<![\w])" + re.escape(fold(alias)) + r"(?![\w])", f):
                country_hit = code
                break
        if country_hit:
            break
    if country_hit and not out["country"]:
        tz, certain = geo.country_tz(country_hit)
        out.update(country=country_hit, tz=tz, tz_certain=certain)
    elif country_hit and out["country"] != country_hit:
        # A city name that exists in several countries: trust the explicit country.
        tz, certain = geo.country_tz(country_hit)
        out.update(country=country_hit, tz=tz, tz_certain=certain, city=None)
    return out


def remote_scope(text: str, locations: list[dict]) -> str | None:
    f = fold(text or "")
    if not any(l.get("remote") for l in locations) and not re.search(r"\bremote\b|\bdistributed\b", f[:3000]):
        return None
    if re.search(r"(remote[^.\n]{0,40}(worldwide|anywhere in the world|any country|globally|global)|"
                 r"work from anywhere|(worldwide|global)[^.\n]{0,15}remote|fully distributed)", f):
        return "worldwide"
    if re.search(r"(remote[^.\n]{0,25}india|india[^.\n]{0,15}remote|anywhere in india|work from home[^.\n]{0,20}india)", f):
        return "india"
    if re.search(r"(us only|united states only|must (?:reside|live|be located|be based) in the (?:us|united states)|"
                 r"remote[^.\n]{0,10}(?:us|usa|united states)\b|us[- ]based|north america only)", f):
        return "us_only"
    if re.search(r"(remote[^.\n]{0,20}(apac|asia[- ]pacific|asia))", f):
        return "apac"
    if re.search(r"(remote[^.\n]{0,20}(emea|europe|eu\b|european union|cet))", f):
        return "emea"
    countries = {l.get("country") for l in locations if l.get("country")}
    if countries == {"IN"}:
        return "india"
    if countries:
        return "country_only"
    return "unclear"


def sponsorship_status(text: str) -> tuple[str, str | None]:
    m = _SPONSOR_NO.search(text or "")
    if m:
        return "explicit_no", snippet(text, m)
    m = _LOCAL_RIGHTS.search(text or "")
    if m:
        return "local_rights_only", snippet(text, m)
    m = _SPONSOR_YES.search(text or "")
    if m:
        return "explicit_sponsored", snippet(text, m)
    return "unclear", None


def relocation_status(text: str) -> tuple[str | None, str | None]:
    m = _RELOCATION_NO.search(text or "")
    if m:
        return "not_offered", snippet(text, m)
    m = _RELOCATION_YES.search(text or "")
    if m:
        return "offered", snippet(text, m)
    return None, None


def languages_required(text: str) -> list[dict]:
    out = []
    low = (text or "")[:15000]
    for code, names in _LANG_NAMES.items():
        for name in names:
            for m in re.finditer(re.escape(name), low, re.I):
                window = low[max(0, m.start() - 90): m.end() + 90]
                if _LANG_REQ_CTX.search(window) and not _LANG_PREF_CTX.search(window):
                    out.append({"lang": code, "level": "required", "evidence": snippet(low, m, 70)})
                    break
                if _LANG_PREF_CTX.search(window):
                    out.append({"lang": code, "level": "preferred", "evidence": snippet(low, m, 70)})
                    break
            if any(o["lang"] == code for o in out):
                break
    return out


def detect_flags(text: str) -> list[dict]:
    out = []
    text = (text or "")[:15000]
    for name, rx in _FLAG_PATTERNS.items():
        m = rx.search(text or "")
        if m:
            out.append({"flag": name, "evidence": snippet(text, m, 60)})
    m = _CALL_CENTRE.search(text or "")
    if m:
        out.append({"flag": "call_centre", "evidence": snippet(text, m, 60)})
    return out


def portal_only(text: str) -> str | None:
    for m in _PORTAL_ONLY.finditer(text or ""):
        window = text[max(0, m.start() - 160): m.end() + 60]
        if _AGENCY_CTX.search(window):
            continue
        return snippet(text, m, 90)
    return None


_NO_CONTACT = re.compile(
    r"(please (?:do not|don't) (?:contact|email|e-mail|message|reach out to|approach) (?:our |individual |any )?"
    r"(?:employees|staff|team members|team|engineers|managers|recruiters|people)"
    r"|(?:we )?(?:do not|don't|cannot|can ?not|will not|won't) (?:accept|consider|respond to|review|reply to) unsolicited "
    r"(?:applications|cvs|resumes|résumés|enquiries|inquiries|e-?mails|messages|approaches)"
    r"|unsolicited (?:applications|cvs|resumes|résumés|e-?mails|messages) (?:will not|won't|are not) be (?:considered|accepted|"
    r"reviewed|answered|read)"
    r"|(?:we do not accept|no) (?:cold|unsolicited) (?:e-?mails|outreach|messages|contact)"
    r"|do not (?:e-?mail|contact|message) (?:us|anyone|people|our team) (?:about|regarding|for) (?:jobs|job openings|"
    r"employment|vacancies|opportunities|roles|positions))", re.I)


def no_contact(text: str) -> str | None:
    """An employer statement asking people not to make direct job enquiries (agency notices are ignored)."""
    for m in _NO_CONTACT.finditer(text or ""):
        window = text[max(0, m.start() - 160): m.end() + 60]
        if _AGENCY_CTX.search(window):
            continue
        return snippet(text, m, 90)
    return None


def injection_text(text: str) -> str | None:
    m = _INJECTION.search(text or "")
    return snippet(text, m, 90) if m else None


USER_LANGS = {"en", "hi", "gu"}


def classify_job(title: str, description: str, locations: list[dict], *, workplace: str | None = None,
                 explicit_remote_scope: str | None = None) -> JobClass:
    jc = JobClass()
    description = (description or "")[:20000]  # long boilerplate tails add cost, not signal
    text = f"{title}\n{description}"
    jc.track, jc.track_scores = classify_track(title, description or "")
    jc.seniority, jc.years_required, jc.stretch, sen_reasons = classify_seniority(title, description or "")
    jc.grad_window, enrolled = graduation_window(text)
    jc.description_lang = detect_language(description or title)
    jc.languages_required = [l for l in languages_required(text) if l["lang"] not in USER_LANGS]
    jc.flags = detect_flags(text)
    jc.portal_only_evidence = portal_only(text)
    jc.injection_evidence = injection_text(text)
    jc.remote_scope = explicit_remote_scope or remote_scope(text, locations)
    countries = {l.get("country") for l in locations if l.get("country")}
    international = bool(countries - {"IN"}) and "IN" not in countries
    if jc.remote_scope in ("worldwide", "india"):
        international = False
    if international:
        jc.sponsorship, jc.sponsorship_evidence = sponsorship_status(text)
    else:
        jc.sponsorship = "not_applicable"
    jc.relocation, jc.relocation_evidence = relocation_status(text)

    reasons: list[str] = list(sen_reasons)
    verdict = "eligible"

    def worse(v: str) -> None:
        nonlocal verdict
        order = ["eligible", "stretch", "uncertain", "mismatch"]
        if order.index(v) > order.index(verdict):
            verdict = v

    if jc.track == "other":
        reasons.append("title does not match the five target tracks")
        worse("mismatch")
    if jc.seniority == "senior":
        reasons.append("vacancy level is above 0–2 years (contacts may still be useful)")
        worse("mismatch")
    elif jc.seniority == "intern":
        if enrolled or not re.search(r"graduate", text, re.I):
            reasons.append("internship (often requires current enrolment)")
            worse("mismatch")
        else:
            worse("uncertain")
    elif jc.stretch:
        worse("stretch")
    if jc.grad_window:
        if 2025 not in jc.grad_window:
            reasons.append(f"graduation window {jc.grad_window} excludes 2025")
            worse("mismatch")
        else:
            reasons.append(f"graduation window {jc.grad_window} includes 2025")
    if enrolled:
        reasons.append("asks for current students")
        worse("mismatch")
    for lang in jc.languages_required:
        if lang["level"] == "required":
            reasons.append(f"requires {lang['lang']} language")
            worse("mismatch")
        else:
            reasons.append(f"prefers {lang['lang']} language")
            worse("uncertain")
    if jc.description_lang not in ("en",) and not jc.languages_required:
        reasons.append(f"ad written in '{jc.description_lang}'; that language may be expected")
        worse("uncertain")
    if jc.remote_scope == "us_only":
        reasons.append("remote but restricted to the US")
        worse("mismatch")
    elif jc.remote_scope in ("apac", "emea", "unclear") and not countries & {"IN"}:
        reasons.append(f"remote scope '{jc.remote_scope}': check that India is eligible")
        worse("uncertain")
    if international:
        if jc.sponsorship == "explicit_sponsored":
            reasons.append("sponsorship stated for this opening")
        elif jc.sponsorship == "unclear":
            reasons.append("sponsorship unclear for this opening")
            worse("uncertain")
        else:
            reasons.append("no sponsorship / existing local work rights required")
            worse("mismatch")
    if any(f["flag"] == "call_centre" for f in jc.flags) and jc.track == "support":
        reasons.append("looks like a generic call-centre role")
        worse("mismatch")
    if any(f["flag"] == "clearance" for f in jc.flags):
        reasons.append("security clearance required")
        worse("mismatch")
    jc.eligibility = verdict
    jc.eligibility_reasons = reasons
    return jc


def location_flags(locations: list[dict], workplace: str | None) -> list[dict]:
    out = []
    in_cities = {fold(l.get("city") or "") for l in locations if l.get("country") == "IN"}
    if in_cities and not (in_cities & GUJARAT_CITIES) and (workplace or "").lower() not in ("remote",):
        out.append({"flag": "relocation_within_india", "evidence": ", ".join(sorted(c.title() for c in in_cities if c))})
    if (workplace or "").lower() in ("onsite", "on-site", "hybrid"):
        out.append({"flag": f"workplace_{(workplace or '').lower().replace('-', '')}", "evidence": workplace})
    return out
