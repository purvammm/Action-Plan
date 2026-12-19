"""Starting notes for outreach rules by region. These are research notes with official links, not legal advice.

Every region starts as `needs_confirmation`. Live sending to a region stays disabled until you read the notes and
confirm them in Settings. Re-check the links before relying on them; laws and provider policies change.
"""
from __future__ import annotations

CHECKED_ON = "2026-12-19"

POLICIES = [
    {
        "region": "GMAIL",
        "status": "needs_confirmation",
        "rationale": ("Gmail Program Policies (last updated 20 Oct 2026, read on 2026-12-19) prohibit spam and unsolicited "
                      "commercial mail and automating the Gmail interface in a misleading way. ReachDesk sends a small number "
                      "of individually reviewed, one-to-one job enquiries through the official API with the gmail.send scope, "
                      "never automates the web interface, uses no tracking and stops on bounces or complaints. Google's sender "
                      "guidelines (bulk thresholds start at 5,000 messages/day to Gmail accounts) do not change the rule that "
                      "each message must be wanted by its recipient."),
        "sources": ["https://support.google.com/mail/answer/16734397", "https://support.google.com/mail/answer/81126",
                    "https://developers.google.com/workspace/gmail/api/auth/scopes"],
        "notices": "Keep messages personal and low-volume. Honour any request to stop immediately.",
        "restrictions": "No bulk campaigns, no account rotation, no tracking pixels, no filter evasion.",
        "last_checked": CHECKED_ON,
    },
    {
        "region": "IN",
        "status": "needs_confirmation",
        "rationale": ("India's Digital Personal Data Protection Act, 2023 and its Rules govern processing of personal data. "
                      "A targeted job enquiry to a work address the employer published for candidate questions uses that "
                      "address for its published purpose. Keep data minimal, say where you found the address if asked, and "
                      "delete on request."),
        "sources": ["https://www.meity.gov.in/data-protection-framework"],
        "notices": "Offer an easy way to decline. Respect 'apply via portal only'.",
        "restrictions": None,
        "last_checked": None,
    },
    {
        "region": "EU_EEA",
        "status": "needs_confirmation",
        "rationale": ("GDPR applies to personal data of people in the EU/EEA, including work email addresses of named people. "
                      "Questions to answer before live use: lawful basis (commonly legitimate interests for a specific, "
                      "relevant enquiry to an address published for that purpose), transparency (state where the address "
                      "came from), data minimisation, and honouring objections at once. National e-privacy rules on "
                      "unsolicited electronic communications mainly target direct marketing; a personal job enquiry is a "
                      "different context, but check your national regulator's guidance."),
        "sources": ["https://eur-lex.europa.eu/eli/reg/2016/679/oj", "https://www.edpb.europa.eu/",
                    "https://www.imy.se/en/", "https://www.bfdi.bund.de/"],
        "notices": "Mention where you found the address in one short clause when writing to a named person.",
        "restrictions": "Never contact people whose address appears only in third-party lists.",
        "last_checked": None,
    },
    {
        "region": "GB",
        "status": "needs_confirmation",
        "rationale": ("UK GDPR and PECR. PECR's electronic mail rules concern direct marketing; an individual job enquiry "
                      "is not marketing a product, but the ICO guidance should be read before live use."),
        "sources": ["https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/"],
        "notices": None, "restrictions": None, "last_checked": None,
    },
    {
        "region": "AE",
        "status": "needs_confirmation",
        "rationale": "UAE Federal Decree-Law No. 45 of 2021 on Personal Data Protection; free zones (DIFC, ADGM) have their own regimes.",
        "sources": ["https://u.ae/en/about-the-uae/digital-uae/data/data-protection-laws"],
        "notices": None, "restrictions": "Check whether the employer sits in DIFC/ADGM (separate rules).", "last_checked": None,
    },
    {
        "region": "SG",
        "status": "needs_confirmation",
        "rationale": ("Singapore PDPA (including Do Not Call provisions for specified messages) and the Spam Control Act, "
                      "which targets unsolicited commercial electronic messages sent in bulk. Individual job enquiries are "
                      "neither commercial nor bulk, but read PDPC guidance first."),
        "sources": ["https://www.pdpc.gov.sg/", "https://sso.agc.gov.sg/Act/SCA2007"],
        "notices": None, "restrictions": None, "last_checked": None,
    },
    {
        "region": "RU",
        "status": "needs_confirmation",
        "rationale": ("Federal Law No. 152-FZ on Personal Data applies. Before any outreach also check current sanctions and "
                      "service restrictions affecting the employer, payroll and relocation (for example the EU, UK and US "
                      "consolidated sanctions lists), and whether Gmail delivery to the recipient domain is reliable."),
        "sources": ["http://pravo.gov.ru/", "https://sanctionssearch.ofac.treas.gov/",
                    "https://www.sanctionsmap.eu/"],
        "notices": None, "restrictions": "Treat as research-only until you confirm the employer and route are unrestricted.",
        "last_checked": None,
    },
    {
        "region": "US",
        "status": "needs_confirmation",
        "rationale": "CAN-SPAM covers commercial electronic mail; a personal job enquiry is not an advertisement, but keep it honest and easy to decline.",
        "sources": ["https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business"],
        "notices": None, "restrictions": None, "last_checked": None,
    },
    {
        "region": "CA",
        "status": "needs_confirmation",
        "rationale": "CASL regulates commercial electronic messages and is strict about consent; confirm a job enquiry falls outside its scope before live use.",
        "sources": ["https://crtc.gc.ca/eng/internet/anti.htm"],
        "notices": None, "restrictions": None, "last_checked": None,
    },
    {
        "region": "AU",
        "status": "needs_confirmation",
        "rationale": "Spam Act 2003 covers commercial electronic messages; Privacy Act 1988 covers personal information.",
        "sources": ["https://www.acma.gov.au/avoid-sending-spam"],
        "notices": None, "restrictions": None, "last_checked": None,
    },
    {
        "region": "OTHER",
        "status": "needs_confirmation",
        "rationale": ("No region-specific note yet. Read the recipient country's data protection and electronic messaging "
                      "rules before enabling live outreach there."),
        "sources": [], "notices": None, "restrictions": None, "last_checked": None,
    },
]


def region_for_country(country: str | None) -> str:
    from .geo import EU_EEA

    if not country:
        return "OTHER"
    if country in EU_EEA:
        return "EU_EEA"
    if country in ("IN", "GB", "AE", "SG", "RU", "US", "CA", "AU"):
        return country
    return "OTHER"
