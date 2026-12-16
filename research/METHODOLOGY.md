# Methodology

How the 60-day programme was designed. The research behind each choice is in [RESEARCH-REPORT.md](RESEARCH-REPORT.md).

## Design goals

1. **One method, practised daily.** Collecting techniques is a common reason people stall, so the app uses a single method for 60 days instead of rotating through dozens.
2. **It must survive a full-time job.** The default day takes about 30 minutes, split across waking, morning, the working day, evening and bedtime. A 5–10 minute day counts as a full day.
3. **Inner work plus outer work.** Every day includes one real-world action, tracked separately from the practices.
4. **Honest about evidence.** Spiritual teachings are presented as teachings. Psychological claims are cited. Nothing promises an outcome.
5. **Safe by default.** Practices protect sleep, never target another person's choices, and point to professional help when distress is high.

## The method: Arrive · Assume · Act · Release

| Anchor | What you do | Why it is there |
|---|---|---|
| **Arrive** | Notice how you are and name it, without judging it. | Mindfulness and naming emotions have modest, measurable benefits for anxiety and emotion regulation. |
| **Assume** | Rehearse the identity and the fulfilled ending, briefly and believably. | Imagery strengthens emotion and motivation, and believable identity statements work better than forced positive ones. |
| **Act** | Take one small, specific step and plan for the obstacle. | Mental contrasting and if-then planning reliably improve follow-through. |
| **Release** | Review the day, let go, and protect sleep. | Effortful control and constant checking backfire, while acceptance and offloading worries help. |

## Seven phases

| Phase | Days | Focus |
|---|---|---|
| 1. Foundation | 1–7 | Notice before you change. Choose one primary desire. Start small. |
| 2. Identity | 8–14 | Identity is built by repeated small actions plus kinder inner speech. |
| 3. Imagination | 15–21 | Short, felt, first-person scenes, then a plan for the obstacle. |
| 4. Integration | 22–30 | Persist with the practice and hold the outcome lightly. |
| 5. Embodiment | 31–40 | Live from the identity in ordinary moments. |
| 6. Application | 41–50 | Inner work plus outer work every week, across career, money, confidence, relationships, health and lifestyle. |
| 7. Independence | 51–60 | Keep what works, simplify, and design the routine you keep after Day 60. |

Reviews fall on days 7, 14, 21, 28, 30, 35, 42, 49, 56 and 60. Days 30 and 60 have extended reviews.

## Each day

Every one of the 60 days has a theme, an objective, a lesson and an explanation of why it matters. It also has a featured exercise with a worked example and a fallback for when you struggle, a meditation, a visualisation, an affirmation, reflection questions, a journal prompt, one meaningful action, a common mistake, a response for difficult moments, and a takeaway. The routine is split into five time slots: after waking, morning, during the day, evening and before sleep.

Your answers in **My Desires** fill in the daily text: your identity line, scene, feeling, next step and likely obstacle. Until you write them, the app uses neutral wording, for example "the person you are becoming".

## Three modes

The same routine is scaled rather than replaced, so switching modes never loses your ticks.

| Mode | Target | Actual range across 60 days | What it contains |
|---|---|---|---|
| Minimum | 5–10 min | 9–10 min | The check-in, one gratitude and today's intention, choosing the day's action, the featured exercise in short form, one daytime micro-practice, the three-line evening review, and a short bedtime imagination practice. |
| Standard | 25–35 min | 30–34 min | Adds the self-concept line with a 30-second scene, a morning meditation, an obstacle-to-if-then plan, a midday check-in, emotional processing if something lingers, optional revision, one specific evening gratitude, tomorrow's first step, and releasing the day. |
| Deep | 45–60 min | 49–59 min | Longer versions of the check-in, meditation, featured exercise and bedtime practice, plus identity journaling and spotting openings and evidence during the day. |

Doing the day's action is a separate, real-world item in every mode. It is not counted in the minutes.

Every practice's duration can be changed in Settings. `tools/validate-content.mjs` checks that every day stays inside its mode's range and that the duration written in each exercise matches its minutes.

## How techniques were classified

Each of the 58 techniques was answered against the same 15 questions, from "What exactly is it?" to "When should I modify or stop it?", and then given one classification:

- **Core daily practice:** supported by research or central to the method, low risk, and short enough to do daily.
- **Recommended optional:** useful and plausible, but not needed every day.
- **Situational:** helpful for a particular problem or moment.
- **Experimental or spiritual:** a framework or practice whose main claims are spiritual. It is kept, with its claims labelled.
- **Use with caution:** helpful only in an adapted form, or easy to turn into compulsion or self-blame.
- **Low priority:** no evidence, and a risk of compulsive repetition or misplaced effort.

## Rule-based insights

Reviews and the Progress page summarise your own entries: completion, mode, mood and energy trends, sleepiness during practices, and outcomes. Suggestions come from fixed rules. For example, if you often get sleepy during bedtime practice, the app suggests an earlier or shorter one. A rule only runs once there are at least three days of data, and today's unfinished day is never judged. There is no AI model in the file.

## Missed days

Missed days are expected. The app offers four choices: continue on schedule, shift the remaining dates, mark the days as rest, or restart with a Minimum day. Rest days are neutral in the "never miss twice" chain, and the chain can be hidden in Settings.

## Safety

- **Help now** gives every page access to 17 difficult moments in seven parts each, plus Indian crisis lines: Tele-MANAS 14416, emergency services 112, iCALL and the Vandrevala Foundation.
- Desires about other people are framed around your own actions and their consent.
- Bedtime practices are designed to feel like resting. SATS is optional.
- The app never calculates a "manifestation probability" and never treats a negative thought as a failure.
