# How ReachDesk writes an enquiry

Every email has one purpose: to ask politely whether the company has any current or upcoming openings in your
field. The same rules apply to every path that produces text: the templates (`drafting/enquiry.py`), regenerated
versions, the optional model adapter (`optional.MODEL_RULES`), fallbacks and follow-ups. The checks in
`drafting/quality.py` run when a draft is written, edited or regenerated, and again when it is frozen and when it
is approved, so an older draft cannot slip through.

## What every enquiry does

* Says you want to join the company, naming one target role (for example "as a Java developer").
* Asks one simple question about current or upcoming openings.
* Offers to share your résumé without saying it is attached (left out for developers and other peers).
* Usually two or three short sentences, then the sign-off.

## What it never does

* Introduces you as a teacher, trainer or faculty member, or mentions your current role, employer, history,
  experience level, career change or personal story.
* Asks for advice, mentoring, an opinion, a meeting or call, a portfolio review or a referral.
* Invents a vacancy, refers to a posting you did not link, or says you applied.
* Uses flattery, praise, skill lists, sales language, urgency, fake familiarity ("as we discussed"), clickbait
  subjects or fake `Re:`/`Fwd:` prefixes.

A violation blocks the draft from being frozen. Edit it or regenerate it.

## The four styles

ReachDesk picks the style from the person's actual role (shown in the draft editor; you can change it). These are
the brief's examples, which the templates reproduce word for word (`tests/test_v2_people_first.py` checks this):

**Recruiter** (also used for talent acquisition, HR and recruiting inboxes). Subject: *Java developer openings at
[Company]*

> Hi [Name],
>
> I'm interested in joining [Company] as a Java developer. Are there any current or upcoming openings for this role?
>
> I'd be happy to share my résumé.
>
> Thanks,
> Purvam Prajapati

**Manager or team lead** (also hiring managers, engineering managers, heads of department, founders and CTOs).
Subject: *Is your backend team hiring?*

> Hi [Name],
>
> I'd love to join your backend team at [Company]. Do you have any openings now or coming up soon?
>
> I'd be happy to send over my résumé.
>
> Thanks,
> Purvam Prajapati

**Overseas remote team** (Remote from India). Subject: *Remote Java roles at [Company]*

> Hi [Name],
>
> I'd love to join [Company] as a Java developer. Do you have any current or upcoming openings where I could work
> remotely from India?
>
> I'd be happy to share my résumé.
>
> Thanks,
> Purvam Prajapati

**Developer or other employee.** Subject: *QA openings at [Company]*

> Hi [Name],
>
> I'm interested in joining [Company] as a QA engineer. Do you know of any current or upcoming openings on your
> team?
>
> Thanks,
> Purvam Prajapati

Overseas (relocation) enquiries add the city or country when it is recorded (in the demo: "I'd love to join your
backend team at Fjordline Tech in Stockholm"). For named people in the EU, EEA and UK, one short line says where the address was found (Settings →
`source_line_regions`).

## Subject lines

Each style offers three subjects and recommends the first. Remote enquiries offer *Remote Java roles at
[Company]*, *Is your Java team hiring remotely?* and *Java developer enquiry — remote from India*. Vague or
misleading subjects are blocked: "Quick question", "Question about this opportunity", anything with
"opportunity", urgency words, `!!`/`??`, fake reply prefixes and empty subjects.

Results → **Outcomes by subject style** counts useful replies, résumé requests, introductions and interviews per
subject style, so you can compare subjects on your own outcomes. Opens are never tracked.

## Where the rules come from

The rules are the v2 brief's. Two references were read for ideas; where they conflict with the brief, the brief
wins.

* University of Toronto Mississauga Career Centre, [Cold Calling & Emailing](https://www.utm.utoronto.ca/careers/tips-cold-calling-emailing)
  (updated May 2025). Used: contact the person most likely to hire in your area, keep the message short, say where
  you found their contact details (the EU/UK source line), and do not follow up more than twice (ReachDesk
  suggests at most one follow-up, only if you turn follow-ups on, and it needs a new approval). Not used: the
  advice to describe your background and to praise the recipient's work, because the brief rules out backstory and
  flattery.
* Gong with 30MPC, *How to master cold email: a data-backed guide based on 85 million emails* (PDF).
  This is sales data, so ReachDesk treats it as ideas to test, not rules. In their data, emails of three sentences
  had the highest reply rate (2.9%, against 1.9% for one sentence), emails of 51–100 words did better than longer
  ones, short subject lines did better than long ones, and asking for a meeting cut replies by 44%. ReachDesk's
  two- or three-sentence enquiries, short subjects and no meeting requests are consistent with this. Their advice
  to send about six emails over 14–28 days is a sales practice and is **not** used: there are no automatic
  follow-ups.
