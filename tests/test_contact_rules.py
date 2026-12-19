"""Purpose rules for published addresses. Phrasing mirrors patterns seen in real postings (names/domains invented)."""
import pytest

from reachdesk.discovery import contacts as cx


def judge(text, domain="acme.example", employer="Acme", kind="job_posting", portal=None):
    occs = cx.find_addresses(text, None, allow_reserved=True)
    assert occs, text
    return [cx.assess(o, text=text, employer_domains={domain}, partner_domains=set(), employer_name=employer,
                      context_kind=kind, posting_portal_only=portal) for o in occs]


@pytest.mark.parametrize("text", [
    "If you require a reasonable accommodation to apply for a job, please contact us via e-mail at hr@acme.example.",
    "ACCOMMODATIONS: Candidates with disabilities may request accommodations. For more on this, contact us at ta-ops@acme.example if you are invited.",
    "If at any time you do not want us to contact you or use your information as described herein please contact us at jobs@acme.example and we will delete all such information.",
    "We will never ask for payment. If something seems off or you're contacted by an unexpected third party, reach out to careers@acme.example.",
    "If you suspect a recruiting scam, please contact us at wwrecruitingteam@acme.example.",
    "If you're a recruiting agency and want to partner with us, please reach out to agency-partnerships@acme.example.",
    "If you are unable to use this online application process and need an alternative method for applying, contact recruiting_us@acme.example.",
    "채용 서류 반환 청구서를 작성하여 이메일 (recruitingops@acme.example) 로 제출하면",
    "Applicants should fill out a Request for Return of Hiring Documents and submit it by email (recruitingops@acme.example).",
    "Fair Chance Act: Applicants are encouraged to inquire about their rights. If you have questions regarding our hiring practices, please contact careers@acme.example.",
    "We use AI tools in our recruiting process. If you have questions about our use of AI or wish to opt out, please contact recruiting@acme.example.",
    "If you have been approached by someone on our behalf and want to confirm it's legitimate, please contact us directly at careers@acme.example.",
])
def test_non_enquiry_mailboxes_are_excluded(text):
    for f in judge(text):
        assert f.state == "blocked", (f.address, f.purpose, f.reasons)


@pytest.mark.parametrize("text,purpose", [
    ("You'll hear from us throughout the process, but if you have any specific questions ahead of this please contact us on "
     "tech-hiring@acme.example. Please also use that email to tell us about adjustments.", ("role_enquiry", "candidate_enquiries")),
    ("The Recruiter for this role is Riya Kapoor — riya@acme.example. You can connect with her for queries about the role.",
     ("role_enquiry",)),
    ("Please send us your resume and a link to your work to sam.lee@acme.example.", ("applications",)),
    ("Har du frågor om tjänsten är du välkommen att kontakta rekryterande chef Anna Berg, anna.berg@acme.example.",
     ("role_enquiry",)),
    ("QUESTIONS? If you have any questions about this role, please feel free to email our Talent team at jobs@acme.example.",
     ("role_enquiry", "candidate_enquiries")),
])
def test_explicit_invitations_are_published(text, purpose):
    f = judge(text)[0]
    assert f.state == "published" and f.purpose in purpose, (f.purpose, f.reasons, f.missing)


def test_recruiting_mailbox_without_invitation_needs_review():
    f = judge("Acme Inc, 1 Main Street. jobs@acme.example")[0]
    assert f.state == "needs_review"


def test_union_representatives_are_excluded():
    text = "Contact listed in the vacancy: Olle Exempel, Lokalt ombud, Sveriges Lärare: olle.exempel@acme.example"
    occ = {"address": "olle.exempel@acme.example", "method": "feed_field", "start": 0, "end": 0, "excerpt": text}
    f = cx.assess(occ, text=text, employer_domains={"acme.example"}, partner_domains=set(), employer_name="Acme",
                  context_kind="feed_contact", posting_portal_only=None, person_name="Olle Exempel",
                  person_title="Lokalt ombud, Sveriges Lärare")
    assert f.state == "blocked" and f.purpose == "excluded:union_representative"


def test_glued_domain_is_repaired():
    occ = cx.find_addresses("Rekryterande chef: Testa.Exempelsson@insure.testFacklig representant", None, True)
    assert occ[0]["address"] == "Testa.Exempelsson@insure.test"
    occ = cx.find_addresses("Kontakta Testa ExempelssonTesta.Exempelsson@health.example för frågor", None, True)
    assert occ[0]["address"] == "Testa.Exempelsson@health.example"


@pytest.mark.parametrize("text", [
    "Fackliga företrädare: ST: st-myndigheten@acme.example, Saco: saco@acme.example.",
    "Frågor om tjänsten besvaras av rekryterande chef. Fackliga företrädare nås på saco-styrelsen@acme.example.",
    "Alla medarbetare nås på namn.efternamn@acme.example.",
])
def test_union_and_placeholder_mailboxes_in_text_are_excluded(text):
    for f in judge(text):
        assert f.state == "blocked", (f.address, f.purpose)


def test_domain_relations():
    assert cx.domain_relation("seb.se", set(), set(), "Skandinaviska Enskilda Banken AB")[0] == "name_match"
    assert cx.domain_relation("rekryteringshuset.se", {"rekryteringshuset.com"}, set(), "Rekryteringshuset i Sverige AB")[0] == "name_match"
    assert cx.domain_relation("coupangfs.com", {"coupang.com"}, set(), "Coupang")[0] == "mismatch"
    assert cx.domain_relation("gmail.com", {"acme.example"}, set(), "Acme")[0] == "freemail"
    assert cx.domain_relation("careers.acme.example", {"acme.example"}, set(), "Acme")[0] == "employer"


def test_obfuscated_addresses_are_not_harvested():
    assert cx.find_addresses("Write to jobs [at] acme [dot] example", None, True) == []
