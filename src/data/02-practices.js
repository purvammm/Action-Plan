/* Foundation practices: the stable daily habits. Each has what/why/how/duration/example/struggle.
   {{tokens}} are filled from "My Desires" at runtime. */
AOB.data.practices = {
  'checkin': {
    name: 'Arrive & emotional check-in', anchor: 'arrive', evidence: 'research',
    what: 'Before you touch your phone, take one slow breath, name how you feel in one or two plain words, and rate your mood and energy.',
    why: 'Putting feelings into words ("affect labelling") slightly reduces their intensity, and an honest starting point stops you from pretending. Your ratings also let the Progress page show real trends rather than impressions.',
    how: [
      'Stay lying down or sit on the edge of the bed. Leave the phone face down for one more minute.',
      'Breathe in through the nose, then breathe out for longer than you breathed in.',
      'Ask yourself: "What am I feeling right now?" Name it simply: tired, anxious, flat, hopeful, heavy, calm, restless.',
      'Rate mood and energy from 1 to 10 in the check-in box. There are no good or bad numbers.',
      'Say silently: "This is how I am starting today, and that is allowed."'
    ],
    duration: '1 minute (2 minutes in Deep mode).',
    example: '"Anxious and a little tired. Mood 4, energy 5. Stand-up meeting at 10. This is how I am starting today, and that is allowed."',
    struggle: 'If you cannot name a feeling, "foggy" or "neutral" is a valid answer. If you notice very low mood on most mornings for two weeks or more, read "I feel emotionally exhausted" in Help Me Now and consider speaking with a professional.',
    sources: ['lieberman2007', 'ford2018']
  },
  'gratitude-intention': {
    name: 'One gratitude + today\'s intention', anchor: 'arrive', evidence: 'research',
    what: 'Think of one specific thing you appreciate, then set one intention for the kind of person you want to be today.',
    why: 'Gratitude exercises have small but real effects on well-being, and they work better when specific and varied rather than long and repetitive. An intention phrased as a way of being gives the day a direction without demanding an outcome.',
    how: [
      'Find one specific, small thing: "the cool water I just drank", not "my life".',
      'Feel it for one breath. Notice where in the body the appreciation shows up, if anywhere.',
      'Complete the sentence: "Today I intend to be someone who …"',
      'Keep the intention behavioural and kind: "… speaks up once in the team call", "… is patient with myself when I am tired".'
    ],
    duration: '1 minute (2 minutes in Standard and Deep).',
    example: '"I appreciate that my brother messaged me last night. Today I intend to be someone who answers emails calmly instead of anxiously."',
    struggle: 'If gratitude feels forced, choose something neutral but real ("the bed held me all night"). If you are grieving or in pain, skip gratitude and use the intention only. Gratitude should never be used to deny a hard situation.',
    sources: ['emmons2003', 'davis2016', 'lyubomirsky2005']
  },
  'identity-line': {
    name: 'Self-concept line + 30-second scene', anchor: 'assume', evidence: 'mixed',
    what: 'Say your personal identity statement once, slowly, then spend about 30 seconds in your imaginal scene for {{primary}}.',
    why: 'Neville Goddard taught that a change in self-concept comes first. Psychology agrees in a narrower way: how you see yourself shapes which actions feel natural, and brief imagery adds emotion and motivation. Keeping it to 30 seconds prevents it from becoming a fantasy that replaces action.',
    how: [
      'Read your statement: "{{affirmation}}". Say it once, at the speed of a calm conversation.',
      'Close your eyes and step into your scene: {{scene}}',
      'Experience it from inside your own body for 3–4 loops of a few seconds each. Let it feel ordinary, like a fact.',
      'Open your eyes and finish with: "Now let me live like this for one small moment today."'
    ],
    duration: '2 minutes.',
    example: 'Statement: "I am becoming someone who creates opportunities." Scene: my phone shows a message, "Congratulations, the offer letter is attached." I feel my shoulders drop with relief and I smile.',
    struggle: 'If you have no scene yet, use the identity statement alone and build the scene on Day 16. If images are faint or absent, use words ("It is done, I start on the first"), a felt sense, or simply knowing. Vividness is not required.',
    sources: ['goddard1944', 'goddard1949', 'holmes2010', 'markus1986']
  },
  'choose-action': {
    name: 'Choose one meaningful action', anchor: 'act', evidence: 'research',
    what: 'Pick one specific real-world action for today that moves {{primary}} forward, and decide when you will do it.',
    why: 'Imagination sets direction; actions create evidence and opportunities. Specific actions tied to a time and place are carried out far more often than vague intentions.',
    how: [
      'Look at today\'s suggested action in the "Today\'s meaningful action" card, or at your next step: {{nextStep}}.',
      'Make it small enough to finish in 5–30 minutes on a busy day.',
      'Write it with a time or cue: "At 1:30, after lunch, I will …"',
      'If the day turns chaotic, use the 2-minute version (just start).'
    ],
    duration: '1 minute.',
    example: '"After lunch I will rewrite one résumé bullet with a number in it." 2-minute version: open the résumé file.',
    struggle: 'If nothing feels doable, choose an action that supports you rather than the goal (sleep on time, take a walk). Rest and recovery are legitimate actions.',
    sources: ['gollwitzer2006', 'bandura1977', 'clear2018']
  },
  'meditation': {
    name: 'Morning meditation', anchor: 'arrive', evidence: 'research',
    what: 'A short guided meditation from the library, chosen for today\'s phase. Use the timer and, if you like, the voice guide.',
    why: 'Mindfulness programmes show moderate evidence for reducing anxiety and depressive symptoms, and they train the skill this whole programme relies on: noticing where your attention is and bringing it back without a fight.',
    how: [
      'Sit upright on a chair, cushion or the bed with your back supported but not slumped.',
      'Open today\'s meditation script and choose its duration.',
      'Press Start. Follow the voice or read the steps.',
      'Whenever you notice your mind has wandered, note "wandering" and return. That return is the exercise, not a failure.'
    ],
    duration: '5–8 minutes in Standard, 10–15 in Deep.',
    example: 'Day 4: 7 minutes of breath awareness. The mind wandered to a work email about 20 times. Each time I noticed, I said "planning" and returned to the breath.',
    struggle: 'If you feel sleepy, sit more upright, open your eyes slightly and lower your gaze, or meditate after washing your face. If sitting is hard, walk slowly and feel your feet. If meditation raises distress, shorten it to 2–3 minutes or switch to the grounding practice.',
    sources: ['goyal2014', 'kashdan2010']
  },
  'if-then': {
    name: 'Plan: obstacle → if-then', anchor: 'act', evidence: 'research',
    what: 'Name the most likely inner obstacle to today\'s action and write one if-then plan for it.',
    why: 'Mental contrasting (imagining the outcome, then the obstacle) combined with if-then plans has a small-to-medium effect on goal attainment across many studies. It is the most reliable bridge from "feeling it" to "doing it".',
    how: [
      'Wish: today\'s action. Outcome: the best thing about getting it done (feel it for a breath).',
      'Obstacle: what inside you is most likely to stop you? Tiredness, avoidance, phone, self-doubt?',
      'Plan: "If [obstacle], then I will [specific response]."',
      'Read the plan once out loud or in your head.'
    ],
    duration: '2 minutes.',
    example: 'Wish: send one networking message. Outcome: relief and momentum. Obstacle: fear that it will look desperate. Plan: "If I feel that fear, then I will send the short version within 60 seconds and close the app."',
    struggle: 'If you cannot think of an obstacle, use "If I notice I am delaying, then I will do it for 2 minutes." If the obstacle is external (a deadline, a manager), plan your response to it rather than trying to control it.',
    sources: ['oettingen2012', 'wang2021', 'gollwitzer2006', 'sheeran2024']
  },
  'identity-journal': {
    name: 'Identity journaling (Deep)', anchor: 'assume', evidence: 'mixed',
    what: 'Write three short lines, in the present tense, about today as lived by the person you are becoming.',
    why: 'Writing about a best possible future self has small, consistent benefits for optimism and positive mood. Keeping it to today keeps it practical rather than escapist.',
    how: [
      'Open the Scripting journal.',
      'Line 1: how {{identity}} feels waking up today.',
      'Line 2: how they handle the hardest moment of today.',
      'Line 3: one small thing they do that the old version of you would avoid.'
    ],
    duration: '3 minutes.',
    example: '"I wake up tired but steady. When the client pushes back, I ask a clarifying question instead of apologising. At 6 pm I spend 20 minutes on system design practice."',
    struggle: 'If it feels like lying, add "I am practising being someone who …" at the start of each line. Bridge language is allowed.',
    sources: ['carrillo2019', 'king2001']
  },
  'micro': {
    name: 'Daytime micro-practice', anchor: 'arrive', evidence: 'research',
    what: 'One short practice at a natural pause in the workday. Today\'s version is shown in your routine.',
    why: 'Short, scheduled practices are easier to sustain than constant self-monitoring, which tends to backfire.',
    how: ['Attach it to a cue you already have: after a meeting, when you refill water, before opening email.', 'Do the version shown for today.', 'Tick it off and return to your work.'],
    duration: '1 minute.',
    example: 'After the 11 am meeting, two slow sighs and three things I can hear.',
    struggle: 'If you forget, do it the next time you stand up. If the day is full of meetings, do it in the bathroom or on the stairs.',
    sources: ['balban2023', 'wegner1994']
  },
  'midday': {
    name: 'Midday check-in', anchor: 'arrive', evidence: 'research',
    what: 'Once, around lunch, pause for a moment and check how you are and whether today\'s action has happened.',
    why: 'Monitoring progress improves follow-through, especially when it is recorded. Once a day is enough; checking constantly increases doubt.',
    how: ['Stop what you are doing for a few seconds.', 'Take a breath and observe: body, mood, energy.', 'Ask: "Has my one action happened? If not, when?"', 'Proceed with one small adjustment if needed.'],
    duration: '1 minute.',
    example: '"Tense jaw, mood 5. Action not done. I will do it at 4:30 before the last call."',
    struggle: 'If midday is impossible, move this check to the commute home. If you feel behind, choose the 2-minute version of the action. Being behind is normal, not a failure.',
    sources: ['harkin2016', 'vandenhout2003']
  },
  'opportunity': {
    name: 'Opportunity & evidence spotting (Deep)', anchor: 'act', evidence: 'mixed',
    what: 'Ask once during the day: "What is one opening here?" and note one piece of evidence that you are changing.',
    why: 'Attention is selective: we tend to miss what we are not looking for. A clear goal makes relevant openings easier to notice. This is ordinary attention, not a magnetic force, and it only helps if you act on what you notice.',
    how: ['At a natural break, scan the last few hours: a conversation, a post, a problem nobody owns.', 'Write one possible opening in the Success journal.', 'Note one thing you did that the old you would not have done.'],
    duration: '1 minute.',
    example: '"Opening: the team needs someone to document the new API. I could volunteer. Evidence: I asked a question in the architecture review."',
    struggle: 'If you see nothing, write "nothing obvious today". Forcing signs leads to confirmation bias. The value builds over weeks, not hours.',
    sources: ['simons1999', 'nickerson1998']
  },
  'do-action': {
    name: 'Do your meaningful action', anchor: 'act', evidence: 'research',
    what: 'Carry out today\'s real-world action. Its time is not counted as practice time, because it is real work toward your goal.',
    why: 'Action produces mastery experiences, the strongest source of self-belief, and creates the openings that circumstances respond to.',
    how: ['At the time you chose, start with the first physical step: open the file, pick up the phone.', 'Work for the planned time, or for 2 minutes if it is a hard day.', 'Mark it done here, and log any outcome in Progress → Outcomes.'],
    duration: 'Your choice, usually 5–30 minutes.',
    example: 'Spent 25 minutes on LeetCode medium problems after dinner. Logged it as done.',
    struggle: 'If you avoid it, shrink it until it feels almost too easy. If something outside your control blocks it, do a different useful action. Your best effort on the day still counts.',
    sources: ['bandura1977', 'ekers2014']
  },
  'evening-review': {
    name: 'Evening review (3 lines)', anchor: 'release', evidence: 'research',
    what: 'Write three short lines: what I did, what went well or what I noticed, and one lesson or next step.',
    why: 'Reflection turns experience into learning and makes small progress visible, which supports motivation. Short is better than skipped.',
    how: ['Open the Evening journal (or the review box on Today).', 'Line 1 — Did: "I did …" (include practice and action).', 'Line 2 — Noticed: something that went well, or a feeling you noticed.', 'Line 3 — Learned/next: one lesson, adjustment or kind word.'],
    duration: '2 minutes in Minimum, 3 otherwise.',
    example: '"Did: minimum routine and sent the email to the recruiter. Noticed: I calmed down faster after the tense call. Next: start the action before lunch tomorrow."',
    struggle: 'If you are exhausted, write one line. If the day was painful, write what happened and "I got through it". That is enough.',
    sources: ['harkin2016', 'frattaroli2006']
  },
  'emotional-processing': {
    name: 'Emotional processing (if something lingers)', anchor: 'release', evidence: 'research',
    what: 'If a feeling from the day is still with you, name it, find it in the body, allow it for a few breaths and ask what it needs.',
    why: 'Accepting emotions, rather than judging or suppressing them, predicts better psychological health over time. Suppression tends to rebound.',
    how: [
      'Name: "There is frustration here."',
      'Locate: where is it in the body? Chest, throat, stomach, jaw?',
      'Allow: breathe around it for 3–5 breaths without trying to fix it. Imagine making space for it.',
      'Ask: "What do you need?" Rest, a boundary, a conversation, a plan, a cry? Note one answer.'
    ],
    duration: '2 minutes (3 in Deep). Skip it on days when nothing lingers.',
    example: '"Hurt, in the chest, after my lead dismissed my idea. I breathe around it. It needs me to ask for five minutes in tomorrow\'s meeting to explain properly."',
    struggle: 'If the feeling gets stronger and overwhelming, stop, open your eyes, name five things you can see and use the grounding meditation. Painful memories or trauma are best explored with a qualified therapist, not alone at night.',
    sources: ['ford2018', 'lieberman2007', 'webb2012']
  },
  'revision': {
    name: 'Revision (optional)', anchor: 'release', evidence: 'mixed',
    what: 'Pick one small moment from today that went badly and replay it in imagination the way you wish it had gone, then note one real lesson.',
    why: 'Neville Goddard taught revision as a nightly practice for changing how the day lives in you. Psychology has a related, evidence-based technique called imagery rescripting, which changes the emotional meaning of a memory. It does not change what happened, and the lesson keeps it honest.',
    how: [
      'Choose a small event: a sharp reply, an awkward silence, a rejection email. Not trauma.',
      'Briefly recall what actually happened.',
      'Now replay it as you wish it had gone. Hear the different words, feel the different outcome, from inside your body.',
      'Loop the revised version 2–3 times until it feels a little lighter.',
      'Write one line: "What I will do differently next time is …"'
    ],
    duration: '3 minutes.',
    example: 'Real: I froze when asked about my progress. Revised: I calmly say, "Two tasks are done, one is blocked, here is my plan." Lesson: prepare a 3-line status before stand-up.',
    struggle: 'If revision makes you replay the bad version more, skip it and use emotional processing instead. Never use revision to pretend a harmful situation is fine or to avoid a necessary conversation.',
    sources: ['goddard1954', 'morina2017']
  },
  'gratitude-evening': {
    name: 'One specific gratitude', anchor: 'release', evidence: 'research',
    what: 'Name one specific good thing from today, and why it happened.',
    why: 'Writing down good things and their causes has evidence for lifting mood. Asking "why did it happen?" often reveals your own contribution, which builds self-efficacy.',
    how: ['Pick one specific moment from today.', 'Write it in a single line.', 'Add: "It happened because …"'],
    duration: '1 minute.',
    example: '"The bug I was stuck on finally made sense. It happened because I asked for help instead of hiding it."',
    struggle: 'On a bad day, choose something tiny and true. If nothing comes, write "I am still here and still trying."',
    sources: ['seligman2005', 'emmons2003']
  },
  'tomorrow': {
    name: 'Write tomorrow\'s first step', anchor: 'release', evidence: 'research',
    what: 'Write a short, specific list of what you need to do tomorrow, starting with your first meaningful action.',
    why: 'In a sleep-lab study, people who wrote a specific to-do list for five minutes at bedtime fell asleep faster than people who wrote about completed tasks. Getting tasks out of your head reduces bedtime rumination.',
    how: ['Write tomorrow\'s first meaningful action.', 'Add up to three other must-dos.', 'Be specific: "Email Ravi about the API doc" rather than "work stuff".', 'Close the notebook or app. Tomorrow\'s tasks are now stored.'],
    duration: '1 minute.',
    example: '"1. 8:15 practise one interview answer out loud. 2. Submit the timesheet. 3. Book a dentist appointment."',
    struggle: 'If listing tasks makes you anxious, write only the first step and the phrase "the rest can wait until tomorrow".',
    sources: ['scullin2018', 'harvey2002']
  },
  'release': {
    name: 'Release the day', anchor: 'release', evidence: 'research',
    what: 'In bed, relax the body with longer out-breaths and consciously put the day down.',
    why: 'Long exhalations calm the body, and lowering mental arousal before sleep matters: worry and effort at bedtime are a common cause of difficulty falling asleep.',
    how: [
      'Lie on your back or your side, whichever is comfortable.',
      'Do 3–5 "sighs": a full breath in through the nose, a small top-up breath, then a long slow breath out through the mouth.',
      'Release shoulders, jaw, forehead and hands, one at a time.',
      'Say silently: "The day is done. Nothing else is needed from me tonight."'
    ],
    duration: '2 minutes.',
    example: 'Three sighs, jaw loosened, and "The day is done." I notice I was still mentally in the 6 pm call and let it go.',
    struggle: 'If breathing exercises make you more alert or uncomfortable, just let the breath be natural and focus on the feeling of the mattress supporting you.',
    sources: ['balban2023', 'harvey2002']
  },
  'bedtime': {
    name: 'Bedtime imagination', anchor: 'assume', evidence: 'spiritual',
    what: 'A gentle, sleep-friendly version of imaginal practice. Today\'s version is shown in your routine.',
    why: 'Neville Goddard and Joseph Murphy taught that the drowsy state before sleep is the best time to impress an idea. There is limited research on this (the sleep-onset state does seem to support creative insight), and none showing it causes external events. It is offered as a restful spiritual practice that must never cost you sleep.',
    how: ['Settle into your sleeping position.', 'Follow today\'s bedtime version for a few minutes.', 'If you fall asleep in the middle, that is fine and even ideal.'],
    duration: '1–6 minutes.',
    example: 'Repeating "thank you, it is done" softly in my mind until I drift off.',
    struggle: 'If practising at night makes you anxious or keeps you awake, use the "Rest only" version or skip it. Sleep is more important than any technique.',
    sources: ['goddard1944', 'goddard1949', 'murphy1963', 'lacaux2021']
  },
  'feature': {
    name: 'Today\'s featured exercise', anchor: 'assume', evidence: 'mixed',
    what: 'The new exercise for today, described in full on the Today page.',
    why: 'Each day adds one new skill on top of your stable foundation.',
    how: ['Read the steps.', 'Do the version that fits your mode (Minimum has a short version).'],
    duration: 'See today\'s card.',
    example: 'See today\'s card.',
    struggle: 'See "If I struggle" in today\'s card.',
    sources: []
  }
};

/* Daytime micro-practice variants. */
AOB.data.micro = {
  'reset-sigh': {
    name: 'One-minute reset',
    what: 'Two slow "physiological sighs", then notice three things you can see, hear or feel.',
    why: 'Exhale-focused breathing reduced physiological arousal and improved mood more than mindfulness alone in a 2023 randomised study. The senses pull attention out of rumination and into the present.',
    how: ['Breathe in through the nose, take a small extra sip of air at the top, then exhale slowly through the mouth.', 'Repeat once.', 'Silently name three things you can see, hear or feel right now.'],
    duration: '1 minute.',
    example: 'At my desk after a tense message: two sighs, then "monitor glare, fan noise, cold mug in my hand".',
    struggle: 'In an open office you can breathe through the nose only. If sighing feels odd, lengthen the out-breath quietly.',
    sources: ['balban2023']
  },
  'stop': {
    name: 'STOP',
    what: 'Stop. Take a breath. Observe what is happening inside you. Proceed with one deliberate choice.',
    why: 'A brief pause interrupts automatic reactions and gives you a moment to choose a response instead of reacting.',
    how: ['Stop whatever you are doing for a few seconds.', 'Take one slow breath.', 'Observe: body sensations, emotion, the thought in your head.', 'Proceed: choose the next action on purpose.'],
    duration: '30–60 seconds.',
    example: 'Before replying to a critical comment on my pull request: stop, breathe, observe defensiveness, proceed by asking a question instead of arguing.',
    struggle: 'If you forget, use a cue such as unlocking your laptop or before every reply to a difficult message.',
    sources: ['webb2012']
  },
  'notice-talk': {
    name: 'Notice your inner conversation',
    what: 'Once today, ask: "What am I telling myself right now?" and give the story a name.',
    why: 'Neville Goddard described inner conversations as the seeds of future experience. Psychology describes the same habit as automatic thoughts, which shape mood and behaviour. Naming them creates distance.',
    how: ['At a natural pause, listen to the sentence running in your head.', 'Write or note it word for word.', 'Name its type: "the not-good-enough story", "the comparison story", "the catastrophe story".', 'Do not argue with it yet. Noticing is enough today.'],
    duration: '1 minute.',
    example: '"They will think I am slow." That is the not-good-enough story.',
    struggle: 'If you catch many, just note the most frequent one. You are not trying to monitor every thought.',
    sources: ['goddard1954', 'hofmann2012']
  },
  'defuse': {
    name: '"I\'m noticing the thought that …"',
    what: 'When a painful thought shows up, add "I\'m noticing the thought that …" in front of it.',
    why: 'This defusion technique from Acceptance and Commitment Therapy reduces how believable and upsetting a thought feels without having to argue with it or push it away.',
    how: ['Catch the thought: "I will never get a better job."', 'Say silently: "I\'m having the thought that I will never get a better job."', 'Then: "I\'m noticing that I\'m having the thought that …"', 'Return to what you were doing.'],
    duration: '30 seconds.',
    example: '"I\'m noticing the thought that everyone else is ahead of me." The thought is still there, but quieter and less like a fact.',
    struggle: 'If it feels silly, that is part of how it works. If a thought is about real danger or self-harm, do not defuse it: reach out for help.',
    sources: ['masuda2004', 'kashdan2010']
  },
  'present': {
    name: 'Feet, hands, breath',
    what: 'Return to the present by feeling three anchors: your feet on the floor, your hands, one breath.',
    why: 'Brief attention to body sensations is a core mindfulness skill and a discreet way to interrupt worry about the future.',
    how: ['Feel the soles of your feet against the floor.', 'Feel your hands: their weight, temperature, contact.', 'Feel one full breath from start to finish.'],
    duration: '30 seconds.',
    example: 'Before joining a video call: feet, hands, breath. Then click "Join".',
    struggle: 'If the mind jumps back to worry, that is normal. Do one more breath and continue with your day.',
    sources: ['goyal2014']
  },
  'confident-act': {
    name: 'One confident micro-behaviour',
    what: 'Do one small thing the way a confident version of you would: speak first, ask one question, make one request, sit upright.',
    why: 'Self-efficacy grows mainly through mastery experiences, and we partly infer who we are from what we do. Small repeated acts are evidence your mind can believe.',
    how: ['Choose the behaviour before the situation: "In the 3 pm call I will ask one question."', 'When the moment comes, do it within the first five minutes.', 'Notice afterwards: what actually happened? Usually less than you feared.'],
    duration: 'A few seconds of action.',
    example: 'I asked, "What is the deadline for this?" in the planning meeting. Nobody reacted badly.',
    struggle: 'If your heart races, do it anyway at the smallest scale (a one-word question in chat). If it goes badly, you still gathered evidence of courage.',
    sources: ['bandura1977', 'bem1972']
  },
  'unexpected': {
    name: 'Pause, name, choose',
    what: 'When something unexpected happens, pause for one breath, name what you feel, then choose the next helpful step.',
    why: 'Labelling emotion reduces its intensity; choosing a concrete next step restores a sense of control over what is controllable.',
    how: ['Pause: one breath before reacting.', 'Name: "This is frustration" or "This is fear".', 'Choose: "The next helpful step is …"'],
    duration: '30–60 seconds.',
    example: 'The deployment failed at 5 pm. Pause. "This is panic." Next helpful step: tell my lead and open the logs.',
    struggle: 'If you have already reacted, use it afterwards: pause, name, choose a repair step.',
    sources: ['lieberman2007', 'webb2012']
  },
  'opportunity': {
    name: 'Opportunity scan',
    what: 'Ask once: "What is one small opening here that I would usually ignore?"',
    why: 'A clear goal helps you notice relevant openings. This is selective attention, not a magnetic force, so the value lies in acting on what you notice.',
    how: ['At the end of a meeting or a scroll, ask the question.', 'Look for unmet needs, people to thank, problems nobody owns, things you could volunteer for.', 'Note one and decide whether to act.'],
    duration: '1 minute.',
    example: 'The manager mentioned a new client in the US time zone. Opening: offer to join the initial calls.',
    struggle: 'If you see nothing, that is fine. Do not force meaning onto random events.',
    sources: ['simons1999']
  },
  'distanced': {
    name: 'Talk to yourself by name',
    what: 'In a stressful moment, coach yourself using your own name or "you" instead of "I".',
    why: 'Experiments show that self-talk using your own name or "you" helps people regulate emotion and perform better under social stress, because it creates a little psychological distance.',
    how: ['Notice the stressful thought in "I" form.', 'Rephrase it as a coach: "{{name}}, you have prepared for this. Take it one question at a time."', 'Add one practical instruction.'],
    duration: '30 seconds.',
    example: '"Purvam, you have handled harder reviews than this. Breathe, then answer the first comment."',
    struggle: 'If using your name feels strange, use "you". Keep the tone like a supportive friend, not a drill sergeant.',
    sources: ['kross2014', 'hatzi2011']
  },
  'kind-word': {
    name: 'Self-compassion break',
    what: 'Three short lines for a hard moment: this is hard; others feel this too; may I be kind to myself.',
    why: 'Self-compassion is linked with lower anxiety and, contrary to the fear that it makes us lazy, with greater motivation to improve after mistakes.',
    how: ['"This is a moment of difficulty."', '"Difficulty is part of everyone\'s life. I am not alone in this."', '"May I be kind to myself right now." If comfortable, rest a hand on your chest.'],
    duration: '30–60 seconds.',
    example: 'After a mistake in production: "This is hard. Every engineer has broken something. May I be kind to myself and fix it calmly."',
    struggle: 'If kindness feels fake, say what you would say to a friend in the same situation, word for word.',
    sources: ['neff2003', 'breines2012', 'ferrari2019']
  },
  'two-minute': {
    name: 'Two-minute start',
    what: 'Start your meaningful action for just two minutes. You may stop after that.',
    why: 'Starting is usually the hardest part. Making the first step tiny reduces avoidance, and continuing often feels easier once begun.',
    how: ['Set a 2-minute timer.', 'Do only the first physical step of your action.', 'When the timer ends, decide freely: stop or continue.'],
    duration: '2 minutes.',
    example: 'I opened the course video and watched for 2 minutes. I continued for 20.',
    struggle: 'If you stop after 2 minutes, that still counts as keeping the habit alive. Tomorrow\'s start will be easier.',
    sources: ['clear2018', 'fogg2019']
  },
  'values': {
    name: 'Values check',
    what: 'Ask: "What would the person I am becoming do in the next ten minutes?" Then do that.',
    why: 'Acting from chosen values, even while uncomfortable feelings are present, is central to psychological flexibility, which is linked to well-being.',
    how: ['Pause and recall your identity: {{identity}}.', 'Ask the question.', 'Do the first answer that is kind and practical.'],
    duration: '30 seconds.',
    example: 'The person I am becoming would close the YouTube tab and finish the test case. I closed it.',
    struggle: 'If the answer is "rest", rest. The person you are becoming also respects their limits.',
    sources: ['kashdan2010']
  },
  'checking-delay': {
    name: 'Checking delay',
    what: 'When you feel the urge to check for signs, results, messages or someone\'s profile, wait ten minutes and write the urge down.',
    why: 'Repeated checking increases doubt and lowers confidence in your own memory. Postponing checks to a set time reduces the loop.',
    how: ['Notice the urge: "I want to check whether the recruiter replied."', 'Write it in the urge list (Journal → Emotional reflection).', 'Wait ten minutes. Breathe out slowly twice.', 'Keep real checks to set windows (for example, email at 12 and 5) and outcome reviews to your weekly Reality Review.'],
    duration: '1 minute.',
    example: 'Urge to check LinkedIn for the third time. Wrote it down. Ten minutes later the urge had dropped.',
    struggle: 'If you check anyway, no problem. Note it and try the delay next time. This is practice, not a test.',
    sources: ['vandenhout2003']
  },
  'evidence': {
    name: 'Evidence catch',
    what: 'Notice one thing you did today that the person you are becoming would do, and note it.',
    why: 'We infer our identity partly from our own behaviour. Recording evidence makes slow change visible.',
    how: ['Look back over the morning.', 'Find one action, however small, that matches {{identity}}.', 'Note it in the Success & progress journal.'],
    duration: '1 minute.',
    example: '"I asked for clarification instead of guessing. That is what a confident engineer does."',
    struggle: 'If you find nothing, do one small matching action now, then note it.',
    sources: ['bem1972', 'clear2018']
  },
  'reframe': {
    name: '60-second reframe',
    what: 'Catch one unhelpful thought and write a balanced alternative that you can actually believe.',
    why: 'Cognitive restructuring is a core technique of cognitive behavioural therapy, one of the best-researched psychological approaches.',
    how: ['Write the thought.', 'Ask: "What is the evidence for and against it?"', 'Write a balanced version, not a forced positive one.'],
    duration: '1 minute.',
    example: 'Thought: "I always mess up presentations." Balanced: "I was nervous in the last two, and the second one went better than the first."',
    struggle: 'If you cannot find a balanced version, write "I don\'t know yet", which is more accurate than "always".',
    sources: ['hofmann2012']
  },
  'gratitude-micro': {
    name: 'One specific thank-you',
    what: 'Thank one person specifically today, or silently appreciate one detail of your day.',
    why: 'Expressing gratitude strengthens relationships and positive emotion. Specific thanks feel more genuine to both people.',
    how: ['Choose a person or moment.', 'Name the specific thing: "Thanks for reviewing my code so quickly."', 'Say it, type it, or just notice it.'],
    duration: '30 seconds.',
    example: 'Messaged a teammate: "Your explanation of the caching issue saved me an hour."',
    struggle: 'If you feel shy, a short chat message is enough.',
    sources: ['emmons2003']
  }
};

/* Bedtime variants. All are meant to be restful. */
AOB.data.bedtime = {
  'rest-only': {
    name: 'Rest only',
    what: 'No technique. Lie down, breathe out slowly and let the body be heavy.',
    why: 'In the first days, the most important bedtime habit is protecting sleep. A rested brain makes every other practice easier.',
    how: ['Lie in your sleeping position.', 'Breathe out a little longer than you breathe in.', 'Feel the bed holding your full weight.', 'If thoughts come, think "later" and return to the breath.'],
    duration: '1–4 minutes, or until you fall asleep.',
    example: 'I noticed my heels, hips and shoulders on the mattress and fell asleep around the fourth breath.',
    struggle: 'If you cannot sleep after about 20 minutes, get up, sit somewhere dim and quiet, and return when you feel sleepy.',
    sources: ['harvey2002']
  },
  'lullaby': {
    name: 'Lullaby phrase',
    what: 'Repeat a short phrase that implies your desire is already fulfilled, softly, like a lullaby, as you drift off.',
    why: 'Neville Goddard (Out of This World, 1949) described repeating a short phrase such as "Thank you" in a relaxed, sleepy state. It needs no imagery and very little effort, which makes it friendly to sleep.',
    how: ['Choose a phrase of one to five words: "Thank you", "It is done", "I\'m so relieved", or your own.', 'Let your body get heavy and sleepy.', 'Repeat the phrase slowly in your mind, matching it to the out-breath.', 'Let it get slower and quieter. Fall asleep whenever you do.'],
    duration: '1–5 minutes.',
    example: '"Thank you … it\'s done … thank you …" for {{primary}}, until I fell asleep.',
    struggle: 'If the phrase triggers doubt ("but it\'s not done"), change it to something true and gentle: "It is on its way, and I can rest."',
    sources: ['goddard1949']
  },
  'i-am': {
    name: '"I am" resting',
    what: 'Rest in the quiet feeling of being the person you are becoming, using a short "I am" statement.',
    why: 'Neville taught that "I am" statements describe states we can enter. Psychologically, it is a calm identity rehearsal at a low-effort time.',
    how: ['Settle into bed.', 'Say once: "I am {{identity}}."', 'Instead of repeating it many times, feel what it is like to simply be that person lying in this bed.', 'Let the feeling fade naturally into sleep.'],
    duration: '2–4 minutes.',
    example: '"I am someone who keeps promises to myself." I felt a kind of quiet steadiness in my chest.',
    struggle: 'If the statement feels false, use "I am becoming …" or "I am learning to …". If nothing is felt, that is fine.',
    sources: ['goddard1941', 'markus1986']
  },
  'sats-scene': {
    name: 'SATS with your scene',
    what: 'In the drowsy state just before sleep, loop your short imaginal scene for {{primary}} until you drift off.',
    why: 'Neville Goddard\'s SATS ("a state akin to sleep") uses drowsiness because attention there is effortless. He warned that effort is counterproductive. Research on the sleep-onset period suggests it supports creative insight, but there is no evidence that it causes external events.',
    how: ['Lie down and imagine that you are already sleepy.', 'When you feel heavy and slightly drifty, step into your scene: {{scene}}', 'Experience it from inside your body for a few seconds, then let it restart. Loop it gently.', 'Keep it light. If the scene changes or fades, return to it once, or switch to the lullaby phrase.', 'Fall asleep in it. That is the ideal ending.'],
    duration: '3–10 minutes. Never stay up later to do it.',
    example: 'The scene: a friend says, "Congratulations on the new role!" and I feel their hand in mine. I looped it four or five times and fell asleep.',
    struggle: 'If you keep falling asleep immediately, try it sitting up for 2 minutes first, or in the morning just after waking. If it makes you anxious about "doing it right", switch to the lullaby for a week.',
    sources: ['goddard1944', 'goddard1949', 'lacaux2021']
  },
  'congrats': {
    name: 'Congratulation scene',
    what: 'Imagine a friend congratulating you on {{primary}} as if it has just happened.',
    why: 'This is Neville Goddard\'s classic example in Out of This World (1949): an event that would naturally follow the fulfilment of your desire, felt in first person.',
    how: ['Choose one person who would genuinely be happy for you.', 'Imagine them in front of you. Feel their hand in yours, solid and real.', 'Hear one short line: "Congratulations! You did it." Answer naturally.', 'Loop the moment a few times while relaxed and drowsy.'],
    duration: '2–5 minutes.',
    example: 'My college friend Aarav shaking my hand: "Bro, finally! Congrats on the move." Me: "Thanks, man, I still can\'t believe it."',
    struggle: 'If you cannot feel the hand, focus on hearing the words. If no one feels right, imagine a message notification and its text.',
    sources: ['goddard1949']
  },
  'inner-conversation': {
    name: 'Imaginal conversation',
    what: 'Hear a short conversation that could only happen after your desire is fulfilled.',
    why: 'Neville taught that inner conversations shape experience. Hearing words can be easier than seeing images, so this suits people who think verbally.',
    how: ['Choose who speaks: a parent, friend, colleague or your future self.', 'Hear one line from them that implies fulfilment.', 'Respond in your own words.', 'Let the conversation flow for a few exchanges, calmly, then rest.'],
    duration: '2–5 minutes.',
    example: 'Mum: "You seem so relaxed these days." Me: "I am. Things finally feel settled at work."',
    struggle: 'If the conversation turns negative, gently restart it from the first line. If it keeps turning negative, use the acceptance practice tonight.',
    sources: ['goddard1954']
  },
  'gratitude-drift': {
    name: 'Gratitude drift',
    what: 'Recall three small, specific good moments from today and fall asleep on the third.',
    why: 'Gentle positive recall is a low-arousal way to end the day and it does not require believing anything about the future.',
    how: ['Recall one small good moment. Re-live it for a breath.', 'Recall a second one.', 'Recall a third and stay with it as long as you like.'],
    duration: '1–3 minutes.',
    example: 'Hot chai at 4 pm; a teammate\'s joke; the cool air on my walk home.',
    struggle: 'If you cannot find three, one is enough. If the day was bad, recall a good moment from any day.',
    sources: ['seligman2005']
  },
  'acceptance': {
    name: 'Accepting uncertainty',
    what: 'Acknowledge that you do not know how or when things will unfold, and rest anyway.',
    why: 'Trying to force certainty increases worry. Acceptance of uncertainty and non-attachment are linked with better well-being and are emphasised by teachers from Tolle to Zeland.',
    how: ['Breathe out slowly.', 'Say: "I don\'t know how or when. I have done my part for today."', 'Imagine placing the desire on a high shelf where it is safe.', 'Say: "I can rest now," and let your attention fall to the breath.'],
    duration: '2–3 minutes.',
    example: 'I put the job search on the shelf for the night. "I sent two applications. That was my part."',
    struggle: 'If worry keeps returning, write it on paper beside the bed with the word "tomorrow" and return to the breath.',
    sources: ['sahdra2010', 'ford2018', 'tolle1997']
  },
  'body-scan': {
    name: 'Body scan to sleep',
    what: 'Move your attention slowly from the toes to the head, relaxing each area. It is fine to fall asleep before you finish.',
    why: 'Gradual body relaxation lowers physiological arousal and gives the mind a gentle task that does not involve worrying.',
    how: ['Start at the toes: notice them, soften them.', 'Move to the feet, ankles, calves, knees, thighs, hips.', 'Continue to the belly, chest, back, hands, arms, shoulders, neck, face.', 'If you get to the head, rest in the whole body breathing.'],
    duration: '3–10 minutes.',
    example: 'I was asleep somewhere around my knees.',
    struggle: 'If attending to the body increases discomfort, focus on the sounds in the room instead.',
    sources: ['goyal2014']
  },
  'future-self': {
    name: 'Future self, ordinary evening',
    what: 'Imagine an ordinary evening in the life of the person who already has {{primary}}: nothing dramatic, just calm.',
    why: 'Feeling continuous with your future self is linked with better long-term decisions. An ordinary scene feels more natural than a celebration, which matches Neville\'s emphasis on naturalness.',
    how: ['Imagine lying in bed as your future self, a few months from now.', 'What is different about the room, the phone, the feeling in your body?', 'What did you do today that you are quietly glad about?', 'Rest in that ordinary calm.'],
    duration: '2–5 minutes.',
    example: 'Future me is in a slightly bigger room, not thinking about work, with savings that feel like a cushion. Calm.',
    struggle: 'If it creates longing or pain about the present, add: "And I can bring a little of this calm into tomorrow."',
    sources: ['hershfield2011', 'goddard1952']
  },
  'process-light': {
    name: 'Tomorrow\'s first step, done easily',
    what: 'Briefly imagine yourself doing tomorrow\'s first meaningful step with ease, then let it go.',
    why: 'Rehearsing the process (not just the result) improved studying and exam scores in a classic experiment. Keeping it brief at night prevents it turning into planning and worry.',
    how: ['Recall tomorrow\'s first step from your list.', 'Imagine the moment you begin: where you are, what you open, the first thing you do.', 'See it going smoothly for 10–20 seconds.', 'Say "done" and return to the breath.'],
    duration: '1–2 minutes.',
    example: 'I see myself at 8:15, coffee beside me, saying my interview answer out loud once. "Done."',
    struggle: 'If you start planning in detail, stop and use the release practice. Plans belong on paper, not in bed.',
    sources: ['pham1999', 'taylor1998']
  },
  'release-desire': {
    name: 'Release the desire for tonight',
    what: 'Consciously put down the wanting for the night, as you might take off a heavy backpack.',
    why: 'Holding a desire tightly creates tension. Zeland calls it "importance"; psychology describes how over-valuing an outcome can increase distress. Wanting without needing is gentler and more sustainable.',
    how: ['Notice the desire as a weight somewhere in the body.', 'Breathe out and imagine setting that weight down beside the bed.', 'Say: "I still want this. I don\'t need to hold it tonight."', 'Feel the lighter body, and rest.'],
    duration: '1–3 minutes.',
    example: 'The desire for the promotion felt like pressure in my stomach. I put it down beside the bed. My breathing slowed.',
    struggle: 'If you fear that letting go means giving up, remember you will pick the desire up again tomorrow morning.',
    sources: ['zeland2004', 'mauss2011', 'sahdra2010']
  }
};

/* Visualisation construction guide (used by days 15–21 and the Help section). */
AOB.data.sceneGuide = {
  title: 'How to build a first-person imaginal scene',
  steps: [
    { t: 'Choose an event that implies fulfilment', d: 'Not the desire itself, but a moment that would naturally happen after it is fulfilled: a congratulation, a message, a conversation, an ordinary moment of life afterwards.' },
    { t: 'Make it short', d: '3–10 seconds of action is enough. Long movies drift into daydreaming. A short loop can be repeated.' },
    { t: 'Be inside your body', d: 'Experience it from your own eyes: your hands, your voice, what you hear. Neville insisted on participating, not watching yourself on a screen.' },
    { t: 'Add one or two sensory anchors', d: 'A touch (a handshake, holding a phone), a sound (a voice, a notification), a place (your own desk, your own room).' },
    { t: 'Add one line of dialogue', d: 'One sentence someone would say only if the desire were fulfilled: "Congratulations, you start on the first."' },
    { t: 'Choose the feeling', d: 'Ask "How would I feel?" Relief, calm pride and ordinary contentment are often more natural than excitement.' },
    { t: 'Keep it believable and ethical', d: 'Imagine your own experience, not another person being forced to change. Leave other people free.' },
    { t: 'Loop, then let go', d: 'Replay it a few times, then return to your day or to sleep. Then plan one action.' }
  ],
  styles: {
    visual: 'You think in pictures: focus on what you see — the screen, the room, the face — and one sound.',
    verbal: 'You think in words: hear the line of dialogue and say a short phrase such as "It\'s done, I start on Monday." No pictures needed.',
    feeling: 'You think in sensations: focus on the handshake, the weight of the laptop, the drop of your shoulders, the warmth in your chest.',
    conceptual: 'You think in ideas or have little or no imagery (aphantasia): simply know the fact as a settled thought, like remembering what day it is. Write the scene as a sentence and read it slowly.'
  },
  example: 'Desire: a better job. Event after fulfilment: my friend Neha calls. Scene: I am on my balcony, phone to my ear. She says, "So? Did they confirm?" I say, "Yes! I start on the 1st," and I feel a relieved laugh in my chest. Loop: 5 seconds.',
  ifStruggle: 'If you cannot "see" anything, you are not doing it wrong. Many people have weak or no visual imagery. Use hearing, touch or knowing. If the scene turns into doubt, shorten it to the single line of dialogue. If you feel nothing, that is acceptable; consistency and action matter more than intensity.'
};
