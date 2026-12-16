# Research report

This report explains the research behind **The Art of Becoming**: what was read, how reliable each part is, what the evidence supports, and how that shaped the app. The full bibliography is in [SOURCES.md](SOURCES.md) and the 58 technique profiles are in [TECHNIQUES.md](TECHNIQUES.md). Both files are generated from the same data the app uses, so the app and these documents cannot drift apart.

## 1. Scope

The brief asked for research into manifestation teachings and the psychology that might explain why some of their practices help. It covered:

- **Teachers:** Neville Goddard, Joseph Murphy, Vadim Zeland, Rhonda Byrne, Joe Dispenza, Florence Scovel Shinn, Maxwell Maltz, Napoleon Hill, Esther and Jerry Hicks, Eckhart Tolle, Michael A. Singer, James Clear and Gabriele Oettingen.
- **Programmes:** Assume School and its 21-Day Practicum, courses called "The Art of Manifestation" or "The Art of Manifesting", and something referred to as "Accelerated Reality".
- **Research:** two starting papers, [Wang et al. (2021)](https://pubmed.ncbi.nlm.nih.gov/34054628/) and [Harkin et al. (2016)](https://pubmed.ncbi.nlm.nih.gov/26479070/), then the wider literature on goals, imagery, self-concept, emotion regulation, habits, gratitude and sleep.
- **Techniques:** about 58 named techniques, each answered against the same 15 questions and given one classification.

## 2. How the research was done

| Material | How it was consulted |
|---|---|
| Neville Goddard | Read in a free public archive. *Feeling Is the Secret*, *Out of This World*, *The Power of Awareness* and *Awakened Imagination* were read in full. *At Your Command* (key passages), *Five Lessons* (lesson structure), *Your Faith Is Your Fortune* and *The Law and the Promise* (chapter structure) were read in part. |
| Other public-domain texts | Florence Scovel Shinn and Émile Coué (Project Gutenberg, key chapters or passages) and Emmet Fox's *The Seven Day Mental Diet* (full text). |
| Copyrighted books | Murphy, Zeland, Byrne, Dispenza, Maltz, Hill, Hicks, Tolle, Singer, Clear and Oettingen were **not** read in full. Their ideas are described from official websites, publisher descriptions, the authors' own articles and verified secondary sources, and each entry says which. |
| Academic papers | Records were checked in Europe PMC and OpenAlex, which also gave access to abstracts. PubMed pages could not be opened from the research environment, so the two starting papers were read through their Europe PMC records. |
| Courses | Only public pages were read: course descriptions, curricula, overviews and help pages. No account was created and no paid or restricted material was accessed. |
| Communities | Used only to understand common difficulties. Reddit was blocked from the research environment, so public posts surfaced by search engines were used. All personal stories are treated as anecdotes. |

**Verification levels.** There are 126 sources: 78 academic, 33 manifestation and self-help texts, 12 courses, platforms and communities, and 3 mental-health services.

- **Academic sources:** for 63 of the 78, the record (authors, title, journal, year, DOI) was verified, and the one-line finding in the app reflects the published abstract or the standard summary of the paper. The other 15 were checked against the abstract or a verified summary. Every number quoted in the app (effect sizes, sample sizes, percentages, day counts) comes from one of those 15. No full texts of papers were read.
- **Links:** all 76 DOIs are registered at doi.org, and 107 of the 119 links were confirmed automatically on 16 December 2026 (`tools/qa/links.mjs`). The other 12 refused automated requests: the Neville Goddard archive (9 pages), Gizmodo, a Colette Baron-Reid help page, and Reddit. The archive page and the Gizmodo article were opened by another route, and the help page was confirmed through a search index. Reddit could not be checked.

## 3. Evidence labels

Every claim in the app carries one of five labels, and a single technique often has several:

- **Spiritual and philosophical teaching:** claims about consciousness, the universe or the subconscious that cannot be tested scientifically.
- **Supported by psychological research:** evidence from controlled studies or meta-analyses.
- **Promising, limited evidence:** plausible mechanisms or early studies, not yet well established.
- **Anecdotal experience:** personal stories and testimonials.
- **Unsupported or misleading:** contradicted by evidence, or presented as science without support.

For example, the Law of Assumption is labelled spiritual (consciousness as the only reality), research-supported in part (expectations do change attention, effort and behaviour) and unsupported in one respect (there is no evidence that assumptions alone change external events or other people's choices).

## 4. What the research supports

The findings below shaped the method. Each one ends with the decision it led to.

### 4.1 Imagining the goal is not enough on its own

- Idealised positive fantasies predicted *less* effort and success than realistic positive expectations ([Oettingen & Mayer, 2002](https://doi.org/10.1037/0022-3514.83.5.1198)). Positive fantasies also lowered energy, measured as systolic blood pressure, and later achievement ([Kappes & Oettingen, 2011](https://doi.org/10.1016/j.jesp.2011.02.003)).
- Mental contrasting with implementation intentions (MCII, known as WOOP) improved goal attainment across 21 studies with 15,907 participants, with g = 0.336. The effect was stronger when delivery was interactive ([Wang et al., 2021](https://pubmed.ncbi.nlm.nih.gov/34054628/)).
- If-then plans had an effect of d = 0.65 on goal attainment across 94 tests ([Gollwitzer & Sheeran, 2006](https://doi.org/10.1016/S0065-2601(06)38002-1)).
- Monitoring progress promoted goal attainment across 138 studies (d = 0.40), and more so when progress was recorded or made public ([Harkin et al., 2016](https://pubmed.ncbi.nlm.nih.gov/26479070/)).

**Decision:** imagination sets direction and feeling, then the day moves to the obstacle and one specific action. The **Act** anchor (one meaningful action with an if-then plan) is part of every day. Practice and real-world outcomes are tracked separately, so a good practice week counts as success even when nothing outside has changed yet.

### 4.2 Imagery works best when it is brief, felt and includes the process

- Mental imagery has stronger emotional effects than verbal thought ([Holmes & Mathews, 2010](https://doi.org/10.1016/j.cpr.2010.01.001)), which supports Neville's emphasis on feeling.
- Students who rehearsed the *process* of studying studied more and got better grades than those who imagined only the outcome ([Pham & Taylor, 1999](https://doi.org/10.1177/0146167299025002010)). Mental practice reliably improves performance ([Driskell et al., 1994](https://doi.org/10.1037/0021-9010.79.4.481)).
- Perspective matters in both directions. First-person imagery is more emotionally vivid, but third-person imagery of voting increased actual voting (about 90% against 72%) ([Libby et al., 2007](https://doi.org/10.1111/j.1467-9280.2007.01872.x)).
- Some people have no voluntary visual imagery at all ([Zeman et al., 2015](https://doi.org/10.1016/j.cortex.2015.05.019)).
- At least 15 seconds in the first stage of sleep (N1) tripled the chance of a later insight, from 30% to 83% ([Lacaux et al., 2021](https://doi.org/10.1126/sciadv.abj5866)). That makes the drowsy state Neville describes for SATS psychologically interesting, but it says nothing about changing external events.

**Decision:** the daily **Assume** anchor is a 30-second first-person scene plus an identity line. Process rehearsal is used before important events. Every imagery practice offers non-visual options (words, sounds, a felt sense). SATS is optional and must never cost sleep.

### 4.3 Self-concept changes through believable statements and repeated action

- "I'm a lovable person" made people with low self-esteem feel *worse* ([Wood, Perunovic & Lee, 2009](https://doi.org/10.1111/j.1467-9280.2009.02370.x)). Affirming personal values, by contrast, reduces threat and can support change ([Cohen & Sherman, 2014](https://doi.org/10.1146/annurev-psych-010213-115137)).
- People infer their attitudes partly from their own behaviour ([Bem, 1972](https://doi.org/10.1016/S0065-2601(08)60024-6)), and mastery experiences are the strongest source of self-efficacy ([Bandura, 1977](https://doi.org/10.1037/0033-295X.84.2.191)).
- Talking to yourself by name or as "you" improved emotion regulation and performance under stress ([Kross et al., 2014](https://doi.org/10.1037/a0035173)).
- Self-fulfilling expectation effects are real but generally small ([Jussim & Harber, 2005](https://doi.org/10.1207/s15327957pspr0902_3)).

**Decision:** affirmations are written as believable "becoming" statements and built up with an affirmation ladder. Identity is reinforced by small daily actions that act as evidence. Robotic repetition (369, 55×5) is low priority.

### 4.4 Accepting feelings works better than forcing positivity

- Mindfulness programmes showed moderate evidence for reducing anxiety (effect size 0.38), depression (0.30) and pain, with no advantage over other active treatments ([Goyal et al., 2014](https://doi.org/10.1001/jamainternmed.2013.13018)).
- Naming an emotion reduced the amygdala response to it ([Lieberman et al., 2007](https://doi.org/10.1111/j.1467-9280.2007.01916.x)). Accepting negative emotions predicted better psychological health ([Ford et al., 2018](https://doi.org/10.1037/pspp0000157)), while valuing happiness too intensely can reduce it ([Mauss et al., 2011](https://doi.org/10.1037/a0022010)).
- Trying to suppress a thought can make it return ([Wegner, 1994](https://doi.org/10.1037/0033-295X.101.1.34)). Believing that a thought makes an event more likely is linked to obsessive symptoms ([Shafran et al., 1996](https://doi.org/10.1016/0887-6185(96)00018-7)).
- Self-compassion after a failure increased the effort people put into improving ([Breines & Chen, 2012](https://doi.org/10.1177/0146167212445599)). Venting anger, on the other hand, increased anger and aggression ([Bushman, 2002](https://doi.org/10.1177/0146167202289002)).

**Decision:** each day starts with **Arrive**, an honest emotional check-in. The app teaches that a negative thought does not cancel anything, because thoughts are events in the mind and not orders to the universe. The "mental diet" is kept only in a form that drops the all-or-nothing restart. Emotional processing is gentle rather than cathartic.

### 4.5 Checking for signs keeps doubt alive

- Repeated checking *reduced* memory confidence and vividness ([van den Hout & Kindt, 2003](https://doi.org/10.1016/S0005-7967(02)00012-8)). Scheduling worry into a fixed window reduced worry and anxiety ([McGowan & Behar, 2013](https://doi.org/10.1177/0145445512455661)).
- People favour evidence that confirms what they already believe ([Nickerson, 1998](https://doi.org/10.1037/1089-2680.2.2.175)), and attention strongly filters what they notice ([Simons & Chabris, 1999](https://doi.org/10.1068/p281059)).

**Decision:** the app offers fixed checking windows and a "name the urge" practice. It explains that a clear goal changes what you notice, which is the defensible version of the popular "reticular activating system" claim, and it warns that signs are easy to over-read.

### 4.6 Habits take about two months, and one missed day does not undo them

- New daily habits took a median of 66 days to become automatic, with a range of 18 to 254 days, and missing one opportunity did not materially affect habit formation ([Lally et al., 2010](https://doi.org/10.1002/ejsp.674)). A 2024 systematic review found medians of 59 to 66 days and individual ranges from 4 to 335 days ([Singh et al., 2024](https://doi.org/10.3390/healthcare12232488)).
- Maltz's observation of "a minimum of about 21 days" became the 21-day habit myth.

**Decision:** the programme lasts 60 days, starts deliberately light, and uses "never miss twice". Minimum days count as full days, rest days are neutral, and missed days can be shifted.

### 4.7 Gratitude helps a little, and brief and specific beats long and frequent

- Gratitude interventions have small effects, which are smaller still against active control conditions ([Davis et al., 2016](https://doi.org/10.1037/cou0000107)), and small effects on depression and anxiety ([Cregg & Cheavens, 2020](https://doi.org/10.1007/s10902-020-00236-6)).
- In one study, counting blessings once a week helped more than doing it three times a week ([Lyubomirsky et al., 2005](https://doi.org/10.1037/1089-2680.9.2.111)).

**Decision:** gratitude is one specific line, with its reason, rather than a long list.

### 4.8 Sleep is part of the practice

- Pre-sleep worry and arousal maintain insomnia ([Harvey, 2002](https://doi.org/10.1016/S0005-7967(01)00061-4)). Writing a specific five-minute to-do list helped people fall asleep faster ([Scullin et al., 2018](https://doi.org/10.1037/xge0000374)). Sleep loss impairs emotion regulation ([Palmer & Alfano, 2017](https://doi.org/10.1016/j.smrv.2015.12.006)).

**Decision:** the evening routine includes writing tomorrow's first step, a short form of the to-do list, and bedtime practices are designed to feel like resting. Falling asleep during a practice is fine.

### 4.9 Research on manifestation itself

- In survey studies, more than a third of participants endorsed manifestation beliefs. Believers reported more success and higher aspirations, but also more risky investment and more experience of bankruptcy ([Dixon et al., 2023](https://doi.org/10.1177/01461672231181162)).
- Placebo effects are mostly limited to patient-reported outcomes such as pain and nausea ([Hróbjartsson & Gøtzsche, 2010](https://doi.org/10.1002/14651858.CD003974.pub3)). This bounds claims that belief alone heals, which appear in Murphy and Dispenza.
- The EEG and blood-marker studies from Dispenza's retreats ([Stapleton et al., 2020](https://doi.org/10.1016/j.ibror.2020.10.006); [Jinich-Diamant et al., 2025](https://doi.org/10.1038/s42003-025-09088-3)) are observational, have no control groups and involve his own organisation.

**Decision:** money, health and safety decisions should rest on evidence. The app never shows a "manifestation probability" or any other made-up score.

The DOIs above were taken from the app's source list and are all confirmed as registered. For the full record of each paper, see [SOURCES.md](SOURCES.md).

## 5. The teachers

| Teacher | Core ideas | What the app uses | Main limits | How consulted |
|---|---|---|---|---|
| Neville Goddard | Imagination creates reality; assume the feeling of the wish fulfilled; self-concept; persistence; revision; inner conversations | The framework of the **Assume** anchor: short scenes, feeling, the identity line, revision of small events, optional SATS | Untested metaphysics; failure can be read as the practitioner's fault | Primary texts (see section 2) |
| Joseph Murphy | The conscious mind impresses the subconscious through belief and repetition | Relaxed, drowsy repetition of a short phrase (the lullaby method) | Anecdotal healing claims; "subconscious programming" goes beyond the evidence | Excerpts and summaries only |
| Vadim Zeland | Space of variations; pendulums; importance and "balanced forces"; outer intention; slides; Tufti's two screens of attention | Lowering importance (want without need); noticing attention | Metaphysics presented in scientific terms; untested | Official site and public summaries |
| Rhonda Byrne | Law of Attraction; ask, believe, receive; gratitude | Gratitude, kept brief | Presents LoA as physics; criticised for implying people attract misfortune (Ehrenreich, 2009) | Official site and descriptions |
| Joe Dispenza | Thoughts and emotions form habits of being; meditation changes brain and body | Identity as habit; meditation | Placebo effects are mostly subjective; quantum claims unsupported; retreat studies uncontrolled | Book descriptions and published retreat studies |
| Florence Scovel Shinn | The spoken word; non-resistance; intuition ("hunches") | Kind, deliberate inner speech | Anecdotal; can imply misfortune comes from wrong words | Public-domain text |
| Maxwell Maltz | Self-image as a thermostat; imagination as rehearsal | Self-image work, mental rehearsal | Origin of the 21-day habit myth | Secondary sources and quotations |
| Napoleon Hill | Burning desire, faith, autosuggestion, mastermind, persistence | Persistence with practice, support from others | Journalists have questioned his claimed interviews and biography (Novak, 2016) | Institute summary and critical journalism |
| Esther and Jerry Hicks | Emotions as guidance; the Emotional Guidance Scale; allowing | Reaching for a slightly better feeling instead of forcing joy | Channelled source; strong metaphysical claims | Secondary lists of the 22 processes; official site |
| Eckhart Tolle | Presence; you are not your thoughts; acceptance | Present-moment awareness, acceptance | Philosophical claims about time and the ego | Familiar content, not re-read |
| Michael A. Singer | You are the one who notices; relax and release | Release practices, defusion | Little guidance on practical goals | Familiar content, not re-read |
| James Clear | Identity-based habits; make habits obvious, attractive, easy, satisfying; habit stacking | Identity habits, habit stacking, environment design | A popular synthesis; some figures simplified | Author's website articles |
| Gabriele Oettingen | Positive fantasies can sap energy; WOOP | The **Act** anchor, WOOP and if-then plans | Small to medium effects that depend on how feasible the wish is | Peer-reviewed papers and woopmylife.org |

## 6. Assume School and the 21-Day Practicum

[Assume School](https://assumeschool.com/) is a free, structured course on Neville Goddard's teachings created by Furqaan Khazi. Its public curriculum has 32 lessons in five modules (Start, Foundations, Techniques, Living in the End, Mastery), plus troubleshooting pages. The **21-Day Practicum** overview describes three weeks:

1. **Week 1:** enter the state, with one objective and nightly SATS.
2. **Week 2:** hold the state, using the mental diet and revision.
3. **Week 3:** live from it, with fewer techniques.

Only the public curriculum, the Practicum overview and one troubleshooting page were reviewed. No account was created and no restricted content was accessed. Its advice on checking (fixed checking windows, naming the urge) matches the research in section 4.5. The app's arc follows a similar logic of entering, holding and then living from the state, but stretches it over 60 days and seven phases, adds the evidence-based anchors, and is not affiliated with Assume School.

## 7. "The Art of Manifestation" courses

Several unrelated programmes share this name. Only their public descriptions were read, and none was used as a source of exercises:

- Mindvalley's **The Art of Manifesting** quest by Regan Hillyer: 27 days of 15–20 minute lessons, with a "movie screen" visualisation and dated money goals.
- Colette Baron-Reid's **The Art of Manifesting** programme and facilitator certification.
- Insight Timer courses, including **The Art of Manifestation: Strategies to Attract Opportunities of Success** by Sensei Paul David (10 days) and a separate 5-day course of the same name.
- Natasha Ickes-Saman's mini-course on Teachable, and various Udemy courses.

## 8. "Accelerated Reality"

No book, course or author with the exact title "Accelerated Reality" in the manifestation field could be verified. These are the closest matches found:

- Ryuu Shinohara, *Accelerated Manifesting: 7 Hidden Secrets to Supercharge Your Reality, Rapidly Shift Your Identity, and Speed Up the Manifestation of Your Desires* (c. 2021).
- Ana Silvia Lara, *Accelerated Manifestation (Manifestación Acelerada)*.
- Vadim Zeland, *Transurfing in 78 Days*, a practical course in creating your own reality.
- The "Accelerating Physical Results" module in Mindvalley's *The Art of Manifesting*.

No teachings are attributed to any of them. If you meant a specific book, course or video, its exact title or creator would allow it to be checked.

## 9. Conflicting teachings

Teachers disagree on several points. The app's Knowledge Library sets out both sides of each conflict, and the method resolves them as follows:

| Conflict | How the app resolves it |
|---|---|
| Persistence versus letting go | Persist with the practice and the actions. Let go of the outcome and its timing. |
| Repetition versus detachment | Repeat practices calmly at fixed times. If you feel driven to repeat until it "feels right", stop: once is enough. |
| Positive thinking versus emotional acceptance | Accept first, then choose your focus. |
| Outcome versus process visualisation | Use both: a short outcome scene for direction and feeling, process rehearsal for important tasks, and an if-then plan to connect them. |
| Living in the end versus acknowledging current circumstances | "Both–and": "It is true that … and I choose to …". Review reality weekly and act on what it tells you. |
| Inspired versus disciplined action | One small, scheduled action every day. Inspired ideas are welcome bonuses, worth testing if they are low-risk. |
| Spiritual belief versus scientific evidence | Keep the spiritual meaning if it inspires you. Rely on evidence for decisions about money, health and safety. |

## 10. Technique classification

The 58 techniques were classified as follows. The full profiles are in [TECHNIQUES.md](TECHNIQUES.md).

- **Core daily practice (13):** first-person visualisation, self-concept transformation, gratitude journaling, mindfulness meditation, breath awareness, self-compassion, emotional awareness, relaxation before sleep, implementation intentions, identity-based habits, daily meaningful action, habit stacking, progress monitoring.
- **Recommended optional (27):** for example living in the end, feeling the wish fulfilled, revision, the lullaby method, the congratulatory scene, process rehearsal, future-self work, believable affirmations, loving-kindness, acceptance, mental contrasting and WOOP.
- **Situational (8):** acting as if, scripting, mirror work, a letter from the future self, belief identification, emotional release, managing intrusive thoughts, managing anxiety about outcomes.
- **Experimental or spiritual (3):** the Law of Assumption, the Law of Attraction and SATS. These are kept as frameworks or optional practices, with their claims labelled.
- **Use with caution (3):** the mental diet (adapted form only), robotic affirmations, and outcome-only success visualisation.
- **Low priority (4):** the 369 method, the 55×5 method, manifestation lists and vision boards.

## 11. Selected, adapted and excluded

- **Core daily practices:** emotional check-in, brief mindfulness, the identity line with a 30-second first-person scene, one meaningful action with an if-then plan, a three-line evening review, brief specific gratitude, tomorrow's first step written before bed, and a restful bedtime practice.
- **Recommended or situational:** SATS, the lullaby phrase, the congratulation scene, revision (small events only), process rehearsal, WOOP, future-self work, loving-kindness, self-compassion and defusion.
- **Adapted:**
  - The mental diet drops the all-or-nothing restart.
  - Acting as if becomes small behavioural experiments.
  - Detachment becomes "want without need".
  - Living in the end comes with a wise-friend check.
- **Not included as practices:**
  - The 369 and 55×5 methods and robotic affirmations, which have no evidence and risk compulsive repetition.
  - Luxury vision boards.
  - Techniques for controlling a specific person. The desire workbook asks you to respect other people's consent and choices.
  - Anything that requires sacrificing sleep.
- **Not used as explanations:** quantum physics, vibration frequencies, the "reticular activating system filter" and subconscious programming, because those specific claims are not supported.

## 12. What could not be accessed

- Full texts of the copyrighted books listed in section 2.
- Joseph Murphy's book, beyond excerpts and summaries.
- Paid courses (Mindvalley, Colette Baron-Reid, Udemy, Teachable) and Assume School's account-only Practicum content.
- Reddit, which was blocked from the research environment.
- PubMed web pages, also blocked. The same records were read through Europe PMC.
- Anything called "Accelerated Reality" (see section 8).

## 13. Limitations

- Most academic findings were checked at the level of the record and abstract, not the full paper. Effect sizes are averages across studies and say little about what will happen for one person.
- Many studies used student or Western samples. Few were run in India.
- The psychological explanations for why manifestation practices help (attention, expectation, emotion, behaviour) are plausible and partly supported. They have not been tested as a package, and this programme has not been tested in a trial.
- The teachers' copyrighted books were described from secondary sources. Nuances in the original books may be missing.
- Crisis line numbers were checked against official sources in December 2026. Services and hours can change.
