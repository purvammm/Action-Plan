/* Activities. Each one leads with a verb and has 1-3 short steps.
   req: what it needs. move 0 = fine if you can't move much, 1 = small movements, 2 = standing or walking.
        think 0-2 = how much thinking it asks. Other keys are 0/1.
   pl: where it suits. w work, h home, t public transport (passenger), o outdoors, b in bed.
   disc: can be done unnoticed around people.  hn: meets every "Help me now" condition.
   dirs: directions it serves.  out: lift (more good feeling), ease (less distress), both, change (changes the situation).
   en: energy it asks for.  ar: what it tends to do to arousal.  joy: now / forward / relive for enjoyable activities.
   meets: needs it addresses.  m: method (evidence).  fit: direct / adapted / practical. */
(function () {
  var L = [];
  function A(o) { L.push(o); }

  /* ---------------- SETTLE ---------------- */
  A({ id: 'hands-rest', g: 'settle', m: 'm-ground', fit: 'practical', hn: 1,
    t: 'Rest your hands. Notice one sound.',
    s: ['Let your hands rest where they are: lap, desk or seat.', 'Notice one sound or one texture near you.', 'Give yourself a moment before you decide what to do next.'],
    d: [20, 60], say: 'One thing at a time.',
    sign: 'Your breathing slows by itself, or the pull to act loosens a notch.',
    stop: 'If noticing sound or touch feels uncomfortable, rest your eyes on one still object instead.',
    alt: 'name-it', rem: 'Hands down. One sound. Then decide.',
    why: 'It asks almost nothing of you and puts a small gap between the feeling and your next move.',
    more: 'This is a pause, not a fix. Turning attention to something neutral outside you gives the first wave room to pass, and the gap protects you from acting on an urge straight away. This exact 20-second version has not been tested; it borrows from the grounding skill in the WHO stress guide (who2020).',
    req: {}, pl: 'whtob', disc: 1, dirs: 'calm through speak', out: 'ease', en: 'low', ar: 'down', meets: 'steady space' });

  A({ id: 'unclench', g: 'settle', m: 'm-relax', fit: 'adapted', hn: 1,
    t: 'Unclench your jaw, shoulders and hands.',
    s: ['Let your jaw loosen so your teeth part slightly.', 'Let your shoulders drop a little.', 'Open your hands and let your fingers soften.'],
    d: [20, 60], say: 'Loosen, drop, open.',
    sign: 'You notice tension you were holding, and some of it lets go.',
    stop: 'Skip any area that hurts. If paying attention to your body feels worse, look around the room instead.',
    alt: 'tiny-game', rem: 'Jaw, shoulders, hands.',
    why: 'It is a tiny version of body relaxation, the quick calming method with the best single-session evidence.',
    more: 'Single sessions of muscle relaxation reduced anxiety compared with sitting quietly, but those sessions lasted about 20 minutes (chin2024). This 20-second version is adapted from them and has not been tested itself.',
    req: {}, pl: 'whtob', disc: 1, dirs: 'calm through speak', out: 'ease', en: 'low', ar: 'down', meets: 'steady' });

  A({ id: 'tense-release', g: 'settle', m: 'm-relax', fit: 'adapted',
    t: 'Tense gently for five seconds, then let go.',
    s: ['Make soft fists at about half strength for five seconds.', 'Let go and notice the difference for ten seconds.', 'Repeat with your shoulders (lift them towards your ears), then your feet (press your toes down).'],
    long: 'With 10 to 20 minutes, work slowly from your feet up to your face, one muscle group at a time. Studied sessions lasted about 20 minutes.',
    d: [60, 1200], say: '',
    sign: 'The part you let go feels heavier, warmer or looser than before.',
    stop: 'Stop if you feel pain or cramp, skip injured areas and never squeeze hard. Stop if relaxing makes you more anxious.',
    alt: 'song-peak', rem: 'Half-squeeze, five seconds, let go.',
    why: 'Muscle relaxation has the strongest single-session evidence among quick calming methods.',
    more: 'In small single-session trials, about 20 minutes of tense-and-release or guided body relaxation lowered anxiety more than sitting quietly (chin2024). For a few people, trying to relax brings on anxiety (kim2019); if that happens, stop and switch to something outward-facing.',
    req: { move: 1 }, pl: 'whtob', disc: 1, dirs: 'calm', out: 'ease', en: 'low', ar: 'down', meets: 'steady rest' });

  A({ id: 'feet-anchor', g: 'settle', m: 'm-ground', fit: 'adapted', hn: 1,
    t: 'Press your feet down and look around.',
    s: ['Press your feet into the floor, or your hands into the seat.', 'Silently name one thing you can see and one thing you can hear.', 'Notice that you are here, and the feeling is here too.'],
    d: [30, 90], say: 'I\u2019m here, and this is here too.',
    sign: 'The room feels a bit more solid and the feeling a bit less total.',
    stop: 'If pressing down is uncomfortable, just look around. If you feel faint or unwell, get help.',
    alt: 'tiny-game', rem: 'Feet down. One sight, one sound.',
    why: 'Grounding gives a strong wave something steady to hold on to, without asking you to change the feeling.',
    more: 'Adapted from the grounding skill in the WHO guide (who2020). WHO recommends it for stress, but no trial has tested grounding on its own.',
    req: {}, pl: 'whtob', disc: 1, dirs: 'calm through', out: 'ease', en: 'low', ar: 'down', meets: 'steady safety' });

  A({ id: 'turn-down', g: 'settle', m: 'm-input', fit: 'practical',
    t: 'Turn the input down.',
    s: ['Lower one input: screen brightness, volume or the number of open tabs.', 'If you can, turn away from the busiest part of the room or cover one ear.', 'Rest your eyes on something still for a few seconds.'],
    d: [30, 120], say: 'Less coming in.',
    sign: 'Your eyes or shoulders ease, or you can think one clear thought.',
    stop: 'If you can\u2019t change the input, choose one quiet spot to look at and keep coming back to it.',
    alt: 'change-room', rem: 'Dimmer, quieter, fewer.',
    why: 'When too much is coming in, turning it down is the most direct change you can make.',
    more: 'A practical idea. We found no trial of reducing sensory input as a mood technique, but it changes the situation itself rather than asking you to cope harder.',
    req: {}, pl: 'whtob', disc: 1, dirs: 'calm through', out: 'ease', en: 'low', ar: 'down', meets: 'space' });

  A({ id: 'slow-exhale', g: 'settle', m: 'm-breath', fit: 'adapted',
    t: 'Lengthen your out-breath a little, if that feels comfortable.',
    s: ['Breathe in normally, through your nose if that\u2019s easy.', 'Breathe out a little more slowly, as if gently fogging a window.', 'Keep going for a few breaths only while it feels easy, then breathe however you like.'],
    d: [60, 300], say: '',
    sign: 'Your breathing evens out without you forcing it.',
    stop: 'Stop straight away if you feel dizzy, short of breath or more anxious, and switch to \u201cRest your hands\u201d. No breath-holding and no fast breathing.',
    alt: 'unclench', rem: 'In as usual, out a little slower.',
    why: 'Slower breathing helps some people settle, so it is here as an option rather than the default.',
    more: 'Breathwork programmes modestly reduce stress (fincham2023), but single sessions of breathing alone were not reliably better than sitting quietly (chin2024), and focusing on relaxing makes some people more anxious (kim2019). This guide never requires breath focus.',
    req: { breath: 1 }, pl: 'whtob', disc: 1, dirs: 'calm', out: 'ease', en: 'low', ar: 'down', meets: 'steady' });

  A({ id: 'warm-hold', g: 'settle', m: 'm-comfort', fit: 'practical',
    t: 'Hold something warm.',
    s: ['Wrap your hands around something warm: a cup, a hot-water bottle, or your own arms under a blanket.', 'Notice the warmth in your palms.', 'Let yourself be looked after for a minute.'],
    d: [60, 300], say: 'I can be looked after too.',
    sign: 'Your hands warm up and your body softens a little.',
    stop: 'Keep it comfortably warm, never hot enough to hurt.',
    alt: 'caring-voice', rem: 'Something warm in both hands.',
    why: 'Physical comfort is a simple way to look after yourself when you are sad or alone.',
    more: 'A practical idea for comfort, not a tested treatment.',
    req: { object: 1 }, pl: 'whb', disc: 1, dirs: 'calm through connect', out: 'ease', en: 'low', ar: 'down', meets: 'comfort' });

  /* ---------------- UNTANGLE ---------------- */
  A({ id: 'name-it', g: 'untangle', m: 'm-label', fit: 'adapted', hn: 1,
    t: 'Name the feeling, roughly.',
    s: ['Pick a word that roughly fits: hurt, irritated, flat, on edge.', 'Say it silently: \u201cThis is hurt.\u201d', 'If nothing fits, \u201cThis is a hard moment\u201d is enough.'],
    d: [20, 45], say: 'This is ___.',
    sign: 'The feeling seems a little more like something you have, and less like everything.',
    stop: 'You don\u2019t need the perfect word. Skip this if labelling makes you dwell.',
    alt: 'feet-anchor', rem: 'Name it, roughly.',
    why: 'Putting a feeling into words can take a little of its heat away, even if it doesn\u2019t feel like it.',
    more: 'Studied mainly in brief lab tasks (torre2018). Naming is optional in this guide: you can start anywhere.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'calm speak unstuck through', out: 'ease', en: 'low', ar: 'down', meets: 'clarity' });

  A({ id: 'let-be', g: 'untangle', m: 'm-accept', fit: 'adapted',
    t: 'Let the feeling be here for a minute.',
    s: ['Notice where the feeling sits: throat, chest, stomach or face.', 'Say silently: \u201cI can let this be here for a minute.\u201d', 'Let it rise and fall without fixing it, then choose what\u2019s next.'],
    d: [45, 180], say: 'I can let this be here for a minute.',
    sign: 'The feeling changes shape or size, even slightly.',
    stop: 'If it grows instead of moving, stop and turn your attention outward, for example with a colour hunt.',
    alt: 'colour-hunt', rem: 'Let it be here for a minute.',
    why: 'Making room for a feeling, instead of fighting it, can help it move. It is one of the five WHO stress skills.',
    more: 'Brief acceptance exercises did better than inactive comparisons in lab studies (levin2012), and the WHO guide calls this \u201cmaking room\u201d (who2020).',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'calm through', out: 'ease', en: 'low', ar: 'down', meets: 'steady' });

  A({ id: 'step-back', g: 'untangle', m: 'm-defuse', fit: 'adapted',
    t: 'Put \u201cI\u2019m having the thought that\u2026\u201d in front of it.',
    s: ['Catch the thought in a few words, such as \u201cI\u2019m useless\u201d.', 'Say silently: \u201cI\u2019m having the thought that I\u2019m useless.\u201d', 'Then try \u201cI notice I\u2019m having the thought\u2026\u201d and see if it loosens a little.'],
    d: [30, 90], say: 'I\u2019m having the thought that\u2026',
    sign: 'The thought feels a bit less like a fact.',
    stop: 'If it starts an argument with yourself, drop it and do something with your hands.',
    alt: 'finish-small', rem: '\u201cI\u2019m having the thought that\u2026\u201d',
    why: 'It doesn\u2019t argue with the thought. It just turns it back into a thought.',
    more: 'The WHO guide calls this \u201cunhooking\u201d (who2020). Brief exercises like this beat inactive comparisons in lab studies (levin2012); tests against other active strategies are scarce.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'calm unstuck through', out: 'ease', en: 'low', ar: 'down', meets: 'perspective' });

  A({ id: 'facts-forecasts', g: 'untangle', m: 'm-reappraise', fit: 'adapted',
    t: 'Split what happened from what you predict.',
    s: ['Say what actually happened, in one plain sentence.', 'Say what you\u2019re predicting will happen next.', 'For the prediction, ask \u201cWhat else could happen?\u201d and find one believable option.'],
    d: [60, 300], say: 'That\u2019s a forecast, not a fact yet.',
    sign: 'The worst case shrinks to one possibility among several.',
    stop: 'If the risk is real and close, skip this and act on it, or get help.',
    alt: 'tiny-game', rem: 'Fact or forecast?',
    why: 'Rethinking a situation is one of the better-supported ways to take the edge off a feeling, at least in the short term.',
    more: 'In lab studies, rethinking a situation reduced unwanted feelings (webb2012), and a single reappraisal session lowered anxiety in one trial (chin2024). It takes some thinking, so it is suggested when the feeling is past its peak.',
    req: { think: 2 }, pl: 'whtob', disc: 1, dirs: 'calm unstuck', out: 'ease', en: 'some', ar: 'down', meets: 'clarity perspective' });

  A({ id: 'second-reading', g: 'untangle', m: 'm-reappraise', fit: 'adapted',
    t: 'Find a second reading you can partly believe.',
    s: ['Notice your first reading, for example \u201cShe ignored me on purpose.\u201d', 'Find one other reading that is at least a little believable: \u201cShe might be swamped.\u201d', 'Keep whatever is true in the first reading. A real problem can stay real.'],
    d: [45, 180], say: 'That\u2019s one reading. Here\u2019s another.',
    sign: 'The heat drops a degree, or you feel less sure of the worst.',
    stop: 'Don\u2019t use this to explain away mistreatment. If something wrong happened, see \u201cSay what you need\u201d.',
    alt: 'pause-send', rem: 'One more reading.',
    why: 'A second, believable reading can soften anger or hurt without asking you to pretend.',
    more: 'Based on reappraisal research (webb2012). The rule that you should only rethink situations you can\u2019t change did not replicate (willroth2025), so use this alongside action, not instead of it.',
    req: { think: 2 }, pl: 'whtob', disc: 1, dirs: 'calm speak', out: 'ease', en: 'some', ar: 'down', meets: 'perspective' });

  A({ id: 'friend-view', g: 'untangle', m: 'm-distance', fit: 'adapted',
    t: 'Talk to yourself the way a good friend would, using your name.',
    s: ['Imagine a friend told you this exact story.', 'What would you say to them? Keep it honest and kind.', 'Say it to yourself using your own name: \u201cAsha, that was one hard meeting.\u201d'],
    d: [45, 180], say: '[Your name], this is one hard moment, not your whole story.',
    sign: 'You can see the situation from a little further away.',
    stop: 'If no kind words come, borrow some: \u201cThis is hard, and you\u2019re doing your best.\u201d',
    alt: 'savour-small', rem: 'What would I tell a friend?',
    why: 'Looking from a step away tends to help more, and for longer, than replaying it up close.',
    more: 'Reflecting from a distanced view helped as much as distraction at first, and still helped a day and a week later (kross2008). Taking another perspective was among the stronger strategies in a large meta-analysis (webb2012).',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'calm unstuck', out: 'both', en: 'low', ar: 'down', meets: 'perspective kindness' });

  A({ id: 'worry-later', g: 'untangle', m: 'm-postpone', fit: 'adapted',
    t: 'Park the worry until a set time.',
    s: ['Choose a 15-minute worry slot later today, not close to bedtime.', 'Capture the worry in a few words, on paper or in your head.', 'When it comes back, say \u201cLater, at six\u201d and return to what you were doing.'],
    d: [45, 120], say: 'Later, at [time].',
    sign: 'You get a stretch of minutes without the worry in charge.',
    stop: 'If the worry is about something you can act on now, act instead. If it\u2019s about safety, get help now.',
    alt: 'if-then', rem: 'Later, at [time].',
    why: 'Worry often eases when it has a time and place, instead of all day.',
    more: 'Two weeks of a daily scheduled worry slot reduced worry, anxiety and sleep problems in one small trial (mcgowan2013). Doing it once is adapted from that routine.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'calm through unstuck', out: 'ease', en: 'low', ar: 'down', meets: 'plan space' });

  A({ id: 'absorb', g: 'untangle', m: 'm-distract', fit: 'adapted',
    t: 'Take an absorbing break with an end point.',
    s: ['Pick something absorbing with a natural end: one puzzle, one chapter, one episode, one chore.', 'Decide when you\u2019ll come back to the issue, if it needs you.', 'Start it now, with the issue parked.'],
    d: [300, 1800], say: 'Break now, back at [time].',
    sign: 'Time passes without the loop.',
    stop: 'If you keep checking on the issue, try \u201cPark the worry\u201d instead.',
    alt: 'facts-forecasts', rem: 'Something absorbing, with an end.',
    why: 'A bounded distraction gives quick relief, and planning to come back keeps it from becoming avoidance.',
    more: 'Distraction reduced unwanted feelings in short experiments (webb2012) and eased sad mood even in people who were depressed (joormann2007). Its benefit had faded a day later in another study (kross2008), so the guide pairs it with a return plan.',
    req: { think: 1 }, pl: 'whtb', disc: 1, dirs: 'calm through joy', out: 'both', en: 'low', ar: 'flat', joy: 'now', meets: 'fun space' });

  /* ---------------- RESTORE ---------------- */
  A({ id: 'phone-down', g: 'restore', m: 'm-break', fit: 'adapted',
    t: 'Put your phone face down for three minutes.',
    s: ['After reading this, turn the screen over or put the phone in a pocket.', 'Look at something at least a few metres away.', 'When you pick the phone up again, decide what you actually need it for.'],
    d: [180, 300], say: 'Three minutes, phone down.',
    sign: 'The pull to check fades, or your eyes feel rested.',
    stop: 'If you need your phone for safety or directions, keep it and just look away for a minute.',
    alt: 'colour-hunt', rem: 'Face down, look far.',
    why: 'A short break from the screen interrupts checking and scrolling and gives tired attention a rest.',
    more: 'Breaks of ten minutes or less raised vigour and reduced fatigue (albulescu2022). A few minutes of negative news lowered positive mood in one experiment (buchanan2021), so stepping out of a scroll can stop the slide.',
    req: {}, pl: 'whtob', disc: 1, dirs: 'calm energy through unstuck', out: 'ease', en: 'low', ar: 'down', meets: 'space rest' });

  A({ id: 'change-room', g: 'restore', m: 'm-leave', fit: 'practical',
    t: 'Change rooms, seats or your view.',
    s: ['Stand up and go somewhere different: another room, a corridor, a window, a different seat.', 'Notice one thing that is different about this spot.', 'Decide what you\u2019ll do here for the next few minutes.'],
    d: [60, 300], say: '',
    sign: 'The situation feels slightly less like it fills everything.',
    stop: 'If leaving isn\u2019t possible, turn your chair or look out of a window instead.',
    alt: 'tiny-game', rem: 'New spot, new minute.',
    why: 'Changing your surroundings changes what is feeding the feeling, without needing to think your way out.',
    more: 'A practical idea: it changes the input rather than asking you to cope harder. We found no trial of this exact step.',
    req: { move: 2, stand: 1 }, pl: 'whto', disc: 1, dirs: 'calm energy unstuck through', out: 'ease', en: 'some', ar: 'flat', meets: 'space' });

  A({ id: 'needs-check', g: 'restore', m: 'm-needs', fit: 'practical',
    t: 'Check the ordinary needs.',
    s: ['Ask: have I eaten in the last few hours, and had some water?', 'Am I too hot, cold, tired or in pain? Do I need the loo or a stretch?', 'Fix the easiest one now. It may not be the whole story, and that\u2019s fine.'],
    d: [30, 120], say: 'Body first, then the big questions.',
    sign: 'One small discomfort goes, and the mood may ease a little with it.',
    stop: 'Skip this if it turns into blaming yourself. You don\u2019t have to find the cause.',
    alt: 'name-it', rem: 'Food, water, temperature, rest.',
    why: 'Hunger and poor sleep can make everything feel heavier, and they are often the easiest things to fix.',
    more: 'Sleep loss reduced positive feelings and increased anxiety in experiments (palmer2024), and hunger made negative situations feel worse when people weren\u2019t paying attention to it (maccormack2019). No study tested a quick needs check as a mood fix.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'calm energy through', out: 'ease', en: 'low', ar: 'flat', meets: 'fuel rest' });

  A({ id: 'easy-walk', g: 'restore', m: 'm-move', fit: 'adapted',
    t: 'Walk at an easy pace for a few minutes.',
    s: ['Walk for three to ten minutes, indoors or out, at a pace that feels easy.', 'Let your arms swing a little.', 'Notice one thing you pass that you\u2019d usually miss.'],
    d: [180, 1200], say: '',
    sign: 'You feel a little more awake, or your thoughts loosen.',
    stop: 'Stop if you feel pain, dizziness or chest discomfort. Keep it easy, never a punishment.',
    alt: 'rhythm', rem: 'Easy pace, arms loose.',
    why: 'One bout of movement reliably lifts general mood within half an hour.',
    more: 'A meta-analysis of single exercise sessions found a small-to-moderate lift in general mood within 30 minutes (weinstein2024). For anger, arousing exercise such as jogging did not help and sometimes made it worse (kjaervik2024), so when angry, keep the pace calm or choose a calmer activity.',
    req: { move: 2, stand: 1 }, pl: 'who', disc: 1, dirs: 'energy joy unstuck', out: 'lift', en: 'some', ar: 'up', meets: 'energy' });

  A({ id: 'seated-stretch', g: 'restore', m: 'm-move', fit: 'adapted',
    t: 'Move a little in your seat.',
    s: ['Roll your shoulders back slowly, three times.', 'Stretch your arms up or out as far as feels good.', 'Circle your ankles or press your heels down a few times.'],
    d: [30, 120], say: '',
    sign: 'You feel a little more awake in your body.',
    stop: 'Move within comfort and skip anything that hurts.',
    alt: 'rhythm', rem: 'Roll, reach, circle.',
    why: 'A little movement is an easy way to shift a heavy, stuck feeling when a walk isn\u2019t possible.',
    more: 'Adapted from single-session exercise research (weinstein2024) and micro-break studies that included short physical breaks (albulescu2022). This exact routine is untested.',
    req: { move: 1 }, pl: 'whtb', disc: 1, dirs: 'energy unstuck through', out: 'lift', en: 'low', ar: 'up', meets: 'energy' });

  A({ id: 'green-look', g: 'restore', m: 'm-nature', fit: 'adapted',
    t: 'Find a bit of nature, even through a window.',
    s: ['Go to a window, a plant, a tree or a patch of sky.', 'Look at it for a minute, noticing colours and movement.', 'If you can step outside, stay for a few minutes.'],
    d: [60, 600], say: '',
    sign: 'Your attention widens and your shoulders drop.',
    stop: 'If going outside isn\u2019t safe or possible, a window or a plant is enough.',
    alt: 'savour-small', rem: 'Find something green, or the sky.',
    why: 'Brief contact with nature tends to raise positive feelings and slightly lower negative ones.',
    more: 'A meta-analysis of brief contact with nature found a moderate rise in positive feelings and a smaller drop in negative ones (mcmahan2015). Studies varied a lot in the kind of exposure, so a window view is an adaptation.',
    req: {}, pl: 'whto', disc: 1, dirs: 'calm joy energy', out: 'both', en: 'low', ar: 'flat', joy: 'now', meets: 'space fun' });

  A({ id: 'lie-back', g: 'restore', m: 'm-rest', fit: 'practical',
    t: 'Rest for ten minutes without earning it.',
    s: ['Lie down or lean back somewhere comfortable.', 'Let your eyes close or rest on one spot, whichever feels better.', 'Set a gentle alarm if you need one. Nothing else is required.'],
    d: [300, 1200], say: '',
    sign: 'Your body gets heavier and your thoughts slow down.',
    stop: 'If lying still makes your thoughts race, sit up and try something gently absorbing instead.',
    alt: 'voice-comfort', rem: 'Ten minutes, nothing required.',
    why: 'When you are depleted, rest is a reasonable goal in itself, not a reward you have to earn.',
    more: 'Short breaks reduced fatigue in work and lab studies (albulescu2022). Resting at home is an adaptation of that idea, not a tested treatment.',
    req: { private: 1 }, pl: 'hb', disc: 0, dirs: 'calm through', out: 'ease', en: 'low', ar: 'down', meets: 'rest' });

  A({ id: 'transition', g: 'restore', m: 'm-input', fit: 'practical', only: 'e:fatigue e:social-exhaustion e:letdown e:tired-wired s:exhausted-after-work s:cant-switch-off s:after-party d:rested',
    t: 'Make a quiet doorway between work and evening.',
    s: ['Before the evening starts, change one thing: clothes, shoes, or wash your hands and face with warm water.', 'Sit for a few minutes with no input: no screen, no talk, no plan.', 'Then choose one gentle first thing for the evening.'],
    d: [300, 900], say: 'Work is over for now.',
    sign: 'The day starts to feel finished.',
    stop: 'If quiet makes the day replay louder, put on something familiar and low-key instead.',
    alt: 'voice-comfort', rem: 'Change, sit, then choose.',
    why: 'A quiet transition asks nothing of you before you decide what the evening needs.',
    more: 'A practical idea built on the evidence that short breaks reduce fatigue (albulescu2022). This exact routine is untested.',
    req: { move: 1 }, pl: 'h', disc: 0, dirs: 'calm through', out: 'ease', en: 'low', ar: 'down', meets: 'rest space' });

  A({ id: 'sleep-getup', g: 'restore', m: 'm-sleep', fit: 'adapted', only: 'p:bed n:night e:tired-wired e:poor-sleep s:bedtime-overthinking',
    t: 'Get up for a while if sleep won\u2019t come.',
    s: ['If you\u2019ve been awake for what feels like 20 minutes, get up and go somewhere dim.', 'Do something quiet and a bit dull, away from screens: fold clothes, or read something easy on paper.', 'Go back to bed when you feel sleepy. Keep your usual wake-up time tomorrow.'],
    d: [600, 1800], say: '',
    sign: 'Sleepiness returns, even a little.',
    stop: 'If getting up isn\u2019t possible, stay in bed and try \u201cSettle in bed with the phone out of reach\u201d instead.',
    alt: 'tense-release', rem: 'Awake a while? Up, dim, dull, back when sleepy.',
    why: 'Sleep guidance suggests not lying awake for long, so that bed stays linked with sleep.',
    more: 'This follows American Academy of Sleep Medicine advice (aasm2020). The rule comes from multi-week insomnia treatment and has not been tested as a single-night tip. If poor sleep goes on for weeks, talk to a doctor.',
    req: { move: 2, stand: 1 }, pl: 'b', disc: 0, dirs: 'calm through', out: 'ease', en: 'low', ar: 'down', meets: 'rest' });

  A({ id: 'bed-settle', g: 'restore', m: 'm-sleep', fit: 'practical', only: 'p:bed n:night e:tired-wired e:poor-sleep s:bedtime-overthinking s:lonely-night s:wake-dread',
    t: 'Settle in bed with the phone out of reach.',
    s: ['Put the phone face down, out of arm\u2019s reach.', 'Feel the weight of the covers and where your body touches the bed.', 'When a thought arrives, give it a time: \u201cTomorrow, at nine.\u201d'],
    d: [60, 600], say: 'Tomorrow, at nine.',
    sign: 'You stop reaching for the phone, and your body gets heavier.',
    stop: 'If you\u2019re still wide awake after a long while, try \u201cGet up for a while if sleep won\u2019t come\u201d.',
    alt: 'tense-release', rem: 'Phone away, feel the covers, park the thought.',
    why: 'It lowers stimulation and makes it easy to put the phone down, without asking you to focus on your breathing.',
    more: 'A practical combination of sleep guidance on keeping screens out of bed (aasm2020) and postponing worry (mcgowan2013). Untested as a single routine.',
    req: {}, pl: 'b', disc: 1, dirs: 'calm through', out: 'ease', en: 'low', ar: 'down', meets: 'rest plan' });

  /* ---------------- ENJOY ---------------- */
  A({ id: 'song-peak', g: 'enjoy', m: 'm-music', fit: 'practical',
    t: 'Play the best ten seconds of a song in your head.',
    s: ['Think of a song you love.', 'Jump straight to its best ten seconds, in your head.', 'Which instrument comes in first?'],
    d: [20, 60], say: '',
    sign: 'A small lift, or you notice you\u2019re tapping along.',
    stop: 'If the song brings up something painful, pick another, or a sound you like, such as rain.',
    alt: 'colour-hunt', rem: 'Best ten seconds. First instrument.',
    why: 'It is a quick, silent way to reach something you already enjoy.',
    more: 'A practical idea. Music is a real source of pleasure for many people, but brief listening after a lab stressor did not reliably speed recovery (adiasto2022). Treat this as a pleasant experiment, not a treatment.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'joy energy through', out: 'lift', en: 'low', ar: 'up', joy: 'now', meets: 'fun' });

  A({ id: 'colour-hunt', g: 'enjoy', m: 'm-play', fit: 'practical', play: 1,
    t: 'Pick a colour. Find three things in it.',
    s: ['Pick a colour.', 'Find three things in that colour around you.', 'Give the strangest one a ridiculous name.'],
    d: [45, 180], say: '',
    sign: 'You smile at the name, or the world looks more interesting for a moment.',
    stop: 'If looking around is uncomfortable, recall the funniest line a friend said recently instead.',
    alt: 'funny-recall', rem: 'One colour, three things, one silly name.',
    why: 'Play pulls attention outward and adds a little absurdity, which is hard to keep up while spiralling.',
    more: 'This is play. We found no study of this game; it borrows the finding that shifting attention outward gives quick relief (webb2012). Try it as a personal experiment.',
    req: { think: 1 }, pl: 'whto', disc: 1, dirs: 'joy energy through', out: 'lift', en: 'low', ar: 'up', joy: 'now', meets: 'fun' });

  A({ id: 'funny-recall', g: 'enjoy', m: 'm-humour', fit: 'adapted',
    t: 'Replay the funniest thing someone said recently.',
    s: ['Recall the funniest line or moment from a friend, a show or a stranger.', 'Replay it like a clip: who said it, and how.', 'Let yourself smile if it comes.'],
    d: [20, 90], say: '',
    sign: 'A smile, a snort, or a softer face.',
    stop: 'If nothing funny comes, that\u2019s fine. Try the colour hunt instead.',
    alt: 'colour-hunt', rem: 'Replay the funniest line.',
    why: 'Good-natured humour can raise positive feelings and lower negative ones at the same time.',
    more: 'In lab studies, good-natured humour raised positive feelings and lowered negative ones more than mean humour did (samson2012). Recalling a funny moment is adapted from that.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'joy energy connect through', out: 'both', en: 'low', ar: 'up', joy: 'relive', meets: 'fun' });

  A({ id: 'gentle-sitcom', g: 'enjoy', m: 'm-humour', fit: 'adapted',
    t: 'Picture this as a scene in a gentle sitcom.',
    s: ['Picture the situation as a scene in a kind, silly sitcom.', 'What would the narrator say about it?', 'Keep the joke on the situation, never on you or on anyone who is hurting.'],
    d: [30, 120], say: '',
    sign: 'The situation looks a little smaller or more absurd.',
    stop: 'Skip this for anything serious, painful or unfair. Humour shouldn\u2019t shrink a real problem.',
    alt: 'second-reading', rem: 'What would the narrator say?',
    why: 'Seeing the absurd side kindly can loosen irritation without pretending all is fine.',
    more: 'Based on research where good-natured humour about an upsetting picture helped more than mean humour (samson2012). Lab pictures are not real life, so use this for small annoyances.',
    req: { think: 2 }, pl: 'whtob', disc: 1, dirs: 'joy calm', out: 'both', en: 'some', ar: 'up', joy: 'now', meets: 'fun perspective' });

  A({ id: 'savour-small', g: 'enjoy', m: 'm-savour', fit: 'adapted',
    t: 'Savour one small good thing for 30 seconds.',
    s: ['Find one small pleasant thing: a sip of tea, sun on your skin, a soft sleeve, a good smell.', 'Give it your full attention for thirty seconds.', 'Name what\u2019s good about it in two words.'],
    d: [30, 90], say: '',
    sign: 'The pleasant thing gets a bit brighter, or lasts a bit longer.',
    stop: 'If nothing feels pleasant right now, pick something neutral and simply notice it.',
    alt: 'song-peak', rem: 'One small good thing, thirty seconds.',
    why: 'Savouring stretches a good moment instead of letting it slip past.',
    more: 'Practising savouring for about two weeks increased positive feelings and reduced negative symptoms (chen2026). A 30-second version is adapted from that practice and untested.',
    req: {}, pl: 'whtob', disc: 1, dirs: 'joy calm through', out: 'lift', en: 'low', ar: 'flat', joy: 'now', meets: 'fun comfort' });

  A({ id: 'look-forward', g: 'enjoy', m: 'm-savour', fit: 'adapted',
    t: 'Name something real to look forward to.',
    s: ['Name one thing this week you\u2019re looking forward to, however small.', 'Picture the first minute of it: where you are and what you can hear.', 'If nothing comes, plan one small thing for tomorrow: a walk, a call, a favourite meal.'],
    d: [45, 180], say: '',
    sign: 'A flicker of anticipation.',
    stop: 'Keep it small and real. If it turns into pressure, let it go.',
    alt: 'funny-recall', rem: 'One real thing to look forward to.',
    why: 'Looking forward to something real lets a future good moment help now.',
    more: 'Savouring programmes included savouring the future as well as the present and past (chen2026). This brief version is adapted from them.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'joy energy unstuck', out: 'lift', en: 'low', ar: 'up', joy: 'forward', meets: 'meaning fun' });

  A({ id: 'warm-memory', g: 'enjoy', m: 'm-memory', fit: 'adapted',
    t: 'Revisit one warm memory, if that feels welcome.',
    s: ['Pick one specific good moment, not a whole period of your life.', 'Recall the details: where you were, what you could see and hear.', 'Stay with the one detail that makes you smile.'],
    d: [45, 180], say: '',
    sign: 'Warmth, a smile, or a softer feeling in your chest.',
    stop: 'If it turns bittersweet or makes now feel worse, let it go and switch to something in the present.',
    alt: 'colour-hunt', rem: 'One specific good moment, one detail.',
    why: 'Recalling a specific good moment can soften stress.',
    more: 'Recalling positive memories after stress reduced the stress-hormone rise and negative feelings in healthy students (speer2017). In people who were currently depressed, recalling happy memories made sad mood worse, while distraction helped (joormann2007). So the guide never suggests this first when mood is very low.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'joy calm connect', out: 'both', en: 'low', ar: 'flat', joy: 'relive', meets: 'comfort company' });

  A({ id: 'tiny-game', g: 'enjoy', m: 'm-play', fit: 'practical', play: 1,
    t: 'Play a tiny alphabet game in your head.',
    s: ['Pick a category: fruits, cities, films or animals.', 'Go through the alphabet: A, B, C\u2026', 'See how far you get, and enjoy the silly answers.'],
    d: [45, 300], say: '',
    sign: 'You get absorbed for a minute, or laugh at an answer.',
    stop: 'If it feels like a test, pick an easier category or stop at any letter.',
    alt: 'song-peak', rem: 'A category and the alphabet.',
    why: 'A light game occupies the same mental space a loop would use.',
    more: 'This is play. It borrows the evidence that distraction gives quick relief (webb2012); the game itself is untested.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'joy through calm', out: 'lift', en: 'low', ar: 'flat', joy: 'now', meets: 'fun' });

  A({ id: 'doodle', g: 'enjoy', m: 'm-play', fit: 'practical', play: 1,
    t: 'Doodle badly on purpose for three minutes.',
    s: ['Grab any pen and paper, or a notes app.', 'Draw your shoe, a cat or the view, badly on purpose.', 'Add one ridiculous detail.'],
    d: [120, 300], say: '',
    sign: 'You stop judging and start playing.',
    stop: 'If it becomes about doing it well, make it worse on purpose.',
    alt: 'song-peak', rem: 'Badly on purpose.',
    why: 'Making something with no standard to meet is a small, low-stakes pleasure.',
    more: 'This is play, offered as a personal experiment. We found no verified study of doodling and mood.',
    req: { write: 1, object: 1 }, pl: 'whtb', disc: 1, dirs: 'joy calm unstuck', out: 'lift', en: 'low', ar: 'flat', joy: 'now', meets: 'fun' });

  A({ id: 'curious-question', g: 'enjoy', m: 'm-play', fit: 'practical', play: 1,
    t: 'Ask one curious question about something near you.',
    s: ['Pick an object near you.', 'Ask a question you can\u2019t answer yet: who designed it, what is it made of, how old is it?', 'Guess. If you have a minute and a screen, look one answer up.'],
    d: [60, 300], say: '',
    sign: 'A flicker of interest.',
    stop: 'If looking something up turns into scrolling, stop at one answer.',
    alt: 'green-look', rem: 'One curious question.',
    why: 'Curiosity is a good feeling in its own right, and it pulls attention away from the loop.',
    more: 'A practical idea and a personal experiment. We found no verified study of brief curiosity prompts and mood.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'joy energy unstuck', out: 'lift', en: 'some', ar: 'up', joy: 'now', meets: 'fun energy' });

  A({ id: 'rhythm', g: 'enjoy', m: 'm-play', fit: 'practical', play: 1,
    t: 'Tap a rhythm you like on your knee.',
    s: ['Softly tap the beat of a song you like on your knee or the desk.', 'Add a second rhythm with the other hand.', 'Speed up for a few beats, then slow down.'],
    d: [30, 90], say: '',
    sign: 'You feel a bit more awake or playful.',
    stop: 'If it irritates you, stop. Some moments call for quiet instead.',
    alt: 'savour-small', rem: 'Two hands, one beat.',
    why: 'Rhythm is a quick, quiet way to add a little energy and play.',
    more: 'A practical idea offered as a personal experiment; untested.',
    req: { move: 1 }, pl: 'whtb', disc: 1, dirs: 'joy energy', out: 'lift', en: 'low', ar: 'up', joy: 'now', meets: 'energy fun' });

  A({ id: 'new-route', g: 'enjoy', m: 'm-play', fit: 'practical', play: 1,
    t: 'Do one ordinary thing differently.',
    s: ['Pick one routine thing you\u2019re about to do.', 'Do it differently: another route, another chair, another mug, the other hand.', 'Notice one thing the change shows you.'],
    d: [60, 600], say: '',
    sign: 'The day feels slightly less like a loop.',
    stop: 'Keep it small and safe. Skip it if change feels stressful today.',
    alt: 'easy-walk', rem: 'Same thing, different way.',
    why: 'A little novelty can wake up attention on a flat, same-y day.',
    more: 'A practical idea offered as a personal experiment; untested.',
    req: { move: 1 }, pl: 'whto', disc: 1, dirs: 'energy joy unstuck', out: 'lift', en: 'some', ar: 'up', joy: 'now', meets: 'energy fun' });

  A({ id: 'borrow-smile', g: 'enjoy', m: 'm-smile', fit: 'adapted',
    t: 'Borrow a smile you love.',
    s: ['Picture someone\u2019s real, easy smile: a friend, a child, a favourite actor.', 'Let your own face copy it, just slightly.', 'Notice anything that shifts. If it feels fake, drop it.'],
    d: [20, 60], say: '',
    sign: 'Your face softens, or a real smile follows.',
    stop: 'Never force cheer. If it feels false or the mood is very low, skip this.',
    alt: 'funny-recall', rem: 'Borrow a smile you love.',
    why: 'A natural smile gives a small, brief lift for many people. Forced cheer is not the goal.',
    more: 'In large preregistered studies, copying a natural smile gave a small, immediate mood lift, while the famous pen-in-the-mouth version failed to replicate (folk2024). The effect is small and short.',
    req: {}, pl: 'whtob', disc: 1, dirs: 'joy', out: 'lift', en: 'low', ar: 'up', joy: 'now', meets: 'fun' });

  A({ id: 'kit-delight', g: 'enjoy', m: 'm-savour', fit: 'practical', kit: 1,
    t: 'Use one of your own delights.',
    s: ['Pick one thing from your kit: a song, a funny moment, a place, a person or something ahead.', 'Spend a minute with it: hear it, picture it, or plan it.', 'Let it be enough for now.'],
    d: [20, 300], say: '',
    sign: 'The thing that usually works for you works a little now.',
    stop: 'If your usual delight doesn\u2019t land today, that\u2019s normal. Try something new instead.',
    alt: 'colour-hunt', rem: 'One of my delights.',
    why: 'Things you already know delight you are the quickest route to feeling good.',
    more: 'A practical idea. Your kit is a personal list; the guide treats what works for you as an observation, not proof.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'joy energy connect', out: 'lift', en: 'low', ar: 'up', joy: 'now', meets: 'fun' });

  /* ---------------- CONNECT ---------------- */
  A({ id: 'no-reply-msg', g: 'connect', m: 'm-social', fit: 'adapted',
    t: 'Send a message that needs no reply.',
    s: ['Pick someone safe who\u2019d be glad to hear from you.', 'Send something light: \u201cSaw this and thought of you\u201d, or \u201cNo need to reply, just saying hi.\u201d', 'Put the phone down. The message did its job when you sent it.'],
    d: [60, 180], say: 'No need to reply, just thinking of you.',
    sign: 'A small sense of being connected, whether or not they answer.',
    stop: 'Skip anyone who has asked for space or who doesn\u2019t feel safe to contact.',
    alt: 'caring-voice', rem: 'A message that needs nothing back.',
    why: 'Reaching out without needing a reply gives connection without the waiting.',
    more: 'Brief sociable contact lifted mood in preregistered experiments (folk2024). A message that needs no reply is a practical adaptation designed to avoid waiting for an answer.',
    req: { screen: 1, other: 1, write: 1 }, pl: 'whtob', disc: 1, dirs: 'connect joy', out: 'lift', en: 'low', ar: 'flat', meets: 'company' });

  A({ id: 'ask-company', g: 'connect', m: 'm-social', fit: 'adapted',
    t: 'Ask a trusted friend for a little company.',
    s: ['Choose someone safe and kind, not someone who hurt you or asked for space.', 'Send or say: \u201cHave a few minutes to talk tomorrow? I\u2019d love some company.\u201d', 'Then do one thing that doesn\u2019t depend on their reply.'],
    d: [60, 180], say: 'Have a few minutes to talk tomorrow? I\u2019d love some company.',
    sign: 'Something to look forward to, whatever the timing.',
    stop: 'If no one comes to mind, try \u201cBe near people without having to talk\u201d or \u201cImagine what someone on your side would say\u201d.',
    alt: 'caring-voice', rem: '\u201cI\u2019d love some company.\u201d',
    why: 'Asking for company is direct, and naming a later time takes the pressure off right now.',
    more: 'Being more sociable lifted mood in preregistered experiments (folk2024). This script is a practical adaptation.',
    req: { screen: 1, other: 1 }, pl: 'whtob', disc: 1, dirs: 'connect', out: 'both', en: 'low', ar: 'flat', meets: 'company' });

  A({ id: 'listen-ask', g: 'connect', m: 'm-listen', fit: 'adapted',
    t: 'Ask someone to listen, not fix.',
    s: ['Pick someone who listens well.', 'Say: \u201cCan I tell you about something? I don\u2019t need advice, just someone to listen.\u201d', 'Afterwards, if it helps, ask: \u201cIs there another way to see this?\u201d'],
    d: [300, 1800], say: 'I don\u2019t need advice, just someone to listen.',
    sign: 'Feeling understood, or less alone with it.',
    stop: 'If the conversation goes round in circles or they dismiss you, it\u2019s fine to wrap up.',
    alt: 'friend-view', rem: '\u201cJust listen, no fixing.\u201d',
    why: 'Being listened to well can ease loneliness after a hurt.',
    more: 'Attentive, non-judgemental listening lowered loneliness straight after people shared a rejection (itzchakov2023). Most of those conversations were imagined or scripted.',
    req: { other: 1, speak: 1, private: 1 }, pl: 'who', disc: 0, dirs: 'connect calm speak', out: 'both', en: 'some', ar: 'down', meets: 'company expression' });

  A({ id: 'share-funny', g: 'connect', m: 'm-social', fit: 'practical',
    t: 'Share something that made you laugh.',
    s: ['Find a photo, meme or line that made you laugh recently.', 'Send it to one person who\u2019d get it, with no explanation needed.', 'Put the phone down and let the laugh be enough.'],
    d: [60, 180], say: '',
    sign: 'You enjoy it twice: once now, and once picturing them seeing it.',
    stop: 'Skip anything that could hurt someone or that you\u2019d worry about later.',
    alt: 'funny-recall', rem: 'Pass on one laugh.',
    why: 'Sharing a laugh is connection without needing a deep talk.',
    more: 'Combines good-natured humour (samson2012) with brief social contact (folk2024). The combination itself is untested.',
    req: { screen: 1, other: 1 }, pl: 'whtob', disc: 1, dirs: 'connect joy', out: 'lift', en: 'low', ar: 'up', joy: 'now', meets: 'company fun' });

  A({ id: 'parallel', g: 'connect', m: 'm-social', fit: 'practical',
    t: 'Be near people without having to talk.',
    s: ['Go where people are quietly doing their own thing: a caf\u00e9, library, park or common room.', 'Or ask a friend to do chores on a muted video call with you.', 'Let their presence be enough. No conversation required.'],
    d: [600, 3600], say: '',
    sign: 'Less alone, without the effort of talking.',
    stop: 'Leave whenever you like. If being around people is too much today, try a familiar voice at home.',
    alt: 'warm-hold', rem: 'Near people, no talking needed.',
    why: 'It gives company when you are too drained for a conversation.',
    more: 'A practical idea. We found no trial of \u201cparallel company\u201d; it is offered for days when you want company but not conversation.',
    req: { move: 2, stand: 1 }, pl: 'who', disc: 1, dirs: 'connect calm through', out: 'both', en: 'low', ar: 'flat', meets: 'company' });

  A({ id: 'small-hello', g: 'connect', m: 'm-social', fit: 'adapted',
    t: 'Have one small, friendly exchange.',
    s: ['With someone you\u2019re already meeting (a cashier, guard, driver or colleague), make eye contact and smile.', 'Add one warm sentence: \u201cThanks, that really helped\u201d, or \u201cHow\u2019s your day going?\u201d', 'Notice how it felt, whatever they said.'],
    d: [20, 120], say: 'Thanks, that really helped.',
    sign: 'A small moment of warmth.',
    stop: 'Skip it if you feel unsafe, or if the other person seems busy or uncomfortable.',
    alt: 'savour-small', rem: 'One warm sentence.',
    why: 'Brief friendly contact, even with strangers, tends to make the moment more pleasant than people expect.',
    more: 'In preregistered studies, commuters asked to talk to a stranger were in a better mood during the journey (folk2024).',
    req: { other: 1, speak: 1 }, pl: 'wto', disc: 1, dirs: 'connect joy energy', out: 'lift', en: 'some', ar: 'up', meets: 'company fun' });

  A({ id: 'voice-comfort', g: 'connect', m: 'm-comfort', fit: 'practical',
    t: 'Put on one familiar, comforting voice.',
    s: ['Choose one familiar voice: a podcast you love, an old voice note, an audiobook or a favourite show.', 'Play one short piece, with headphones if others are around.', 'When it ends, set the phone aside rather than starting another.'],
    d: [300, 1800], say: '',
    sign: 'The room feels less empty.',
    stop: 'Skip anything that makes you miss someone more than it comforts you.',
    alt: 'savour-small', rem: 'One familiar voice, then phone down.',
    why: 'It gives a sense of company that doesn\u2019t depend on anyone replying.',
    more: 'A practical idea for nights when the person you want isn\u2019t answering. Untested.',
    req: { sound: 1, screen: 1 }, pl: 'whtb', disc: 1, dirs: 'connect calm through', out: 'ease', en: 'low', ar: 'down', meets: 'company comfort' });

  A({ id: 'caring-voice', g: 'connect', m: 'm-selfcomp', fit: 'adapted',
    t: 'Imagine what someone on your side would say.',
    s: ['Think of someone who is on your side: a friend, grandparent, teacher, or even a pet.', 'Picture them seeing you right now.', 'What would they say? Let them say it in your head.'],
    d: [30, 120], say: '',
    sign: 'A little warmth, or feeling less alone.',
    stop: 'If no one comes to mind, imagine a kind stranger, or try \u201cSay one kind, believable sentence to yourself\u201d.',
    alt: 'parallel', rem: 'What would they say?',
    why: 'It brings in a kind, familiar perspective when no one is available.',
    more: 'Related to self-compassion: brief kind reflection increased motivation after setbacks (breines2012), and the WHO guide teaches being kind to yourself (who2020). This imagined version is adapted and untested.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'connect calm', out: 'both', en: 'low', ar: 'down', meets: 'company kindness' });

  /* ---------------- REGAIN AGENCY ---------------- */
  A({ id: 'first-move', g: 'agency', m: 'm-plan', fit: 'adapted',
    t: 'Shrink the task to one visible first move.',
    s: ['Name the task in a few words.', 'Find the first physical move: open the file, write the title, put on your shoes.', 'Do only that move. Then decide whether to keep going.'],
    d: [60, 300], say: 'Just the first move.',
    sign: 'You\u2019ve started, which is often the hardest part.',
    stop: 'If even the first move feels too big, make it smaller: touching the laptop counts.',
    alt: 'change-room', rem: 'What\u2019s the first physical move?',
    why: 'A visible first move turns a heavy task into something you can do now.',
    more: 'Planning research shows specific plans help people follow through (sheeran2024). Whether starting lifts mood was not measured; that part is practical judgement.',
    req: { think: 1, move: 1 }, pl: 'wh', disc: 1, dirs: 'unstuck energy', out: 'change', en: 'some', ar: 'up', meets: 'control plan' });

  A({ id: 'finish-small', g: 'agency', m: 'm-plan', fit: 'practical',
    t: 'Finish one tiny thing.',
    s: ['Pick something that takes under two minutes: reply to one message, wash one cup, file one paper.', 'Finish it completely.', 'Say \u201cdone\u201d and notice it.'],
    d: [60, 180], say: 'Done.',
    sign: 'A small click of completion.',
    stop: 'If it snowballs into a cleaning spree you didn\u2019t want, stop after one.',
    alt: 'seated-stretch', rem: 'One tiny thing, finished.',
    why: 'A finished small thing gives a quick sense of control when everything feels open.',
    more: 'A practical idea. We found no single-session trial of finishing a small task as a mood fix.',
    req: { move: 1 }, pl: 'wh', disc: 1, dirs: 'unstuck energy', out: 'change', en: 'low', ar: 'up', meets: 'control' });

  A({ id: 'if-then', g: 'agency', m: 'm-plan', fit: 'direct',
    t: 'Make one if\u2013then plan.',
    s: ['Pick one thing you\u2019ll do about this.', 'Decide when and where: \u201cIf it\u2019s 9 a.m. and I\u2019m at my desk, then I\u2019ll email Priya.\u201d', 'Say it once, or write it where you\u2019ll see it.'],
    d: [45, 180], say: 'If [time and place], then I\u2019ll [action].',
    sign: 'The problem feels parked in a plan instead of floating.',
    stop: 'If you can\u2019t pick an action yet, plan when you\u2019ll decide.',
    alt: 'worry-later', rem: 'If [when], then I\u2019ll [do].',
    why: 'Specific if\u2013then plans reliably help people follow through.',
    more: 'Across 642 tests, if\u2013then plans improved follow-through, though the effect is small after correcting for bias (sheeran2024). Those studies measured action, not mood; the form here matches what was studied.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'unstuck speak calm', out: 'change', en: 'low', ar: 'flat', meets: 'plan control' });

  A({ id: 'ask-clarify', g: 'agency', m: 'm-boundary', fit: 'practical', only: 'e:disappoint-fear e:distrust e:disrespected e:boundary e:anticipatory s:criticised-meeting s:left-on-read s:family-tension m:speak',
    t: 'Ask one clarifying question.',
    s: ['Find the part you\u2019re unsure about.', 'Ask: \u201cI want to make sure I understand. Could you give me one example?\u201d', 'Listen for what is actually being asked of you.'],
    d: [60, 300], say: 'Could you give me one example?',
    sign: 'The problem gets smaller and more specific.',
    stop: 'If the conversation turns hostile, it\u2019s fine to say \u201cLet\u2019s pick this up later.\u201d',
    alt: 'facts-forecasts', rem: '\u201cOne example?\u201d',
    why: 'A clear question turns a vague threat into something specific you can work on.',
    more: 'A practical idea. We found no trial of clarifying questions and mood.',
    req: { other: 1, speak: 1 }, pl: 'wh', disc: 1, dirs: 'speak unstuck', out: 'change', en: 'some', ar: 'flat', meets: 'clarity control' });

  A({ id: 'repair', g: 'agency', m: 'm-repair', fit: 'adapted', only: 'e:guilt e:shame e:embarrassment e:hurt-conflict e:angry-hurt e:regret e:relieved-guilty s:mistake-affected-others s:argument s:criticised-meeting',
    t: 'Repair what you can.',
    s: ['Name what you did, not who you are: \u201cI sent the wrong figures.\u201d', 'Say what you\u2019ll do to fix it: \u201cI\u2019ve corrected them, and I\u2019ll double-check next time.\u201d', 'Ask what would help: \u201cIs there anything else you need from me?\u201d'],
    d: [120, 600], say: 'I got this wrong. Here\u2019s what I\u2019m doing about it.',
    sign: 'The guilt turns into something you can act on.',
    stop: 'If you keep apologising after the repair, stop. One clear apology is enough.',
    alt: 'kind-words', rem: 'What I did, the fix, what would help.',
    why: 'Guilt is about an action, and actions can be repaired.',
    more: 'Guilt tends to go with apology and repair, while shame about the whole self tends to go with hiding (tangney2007). The evidence is mostly correlational, and no study tested whether repairing lifts mood soon afterwards.',
    req: { other: 1, think: 1 }, pl: 'whto', disc: 1, dirs: 'speak unstuck', out: 'change', en: 'some', ar: 'flat', meets: 'repair' });

  A({ id: 'say-need', g: 'agency', m: 'm-boundary', fit: 'practical',
    t: 'Say what you need, in one sentence.',
    s: ['Name the line: \u201cI\u2019m not okay with being spoken to like that.\u201d', 'Name the need or next step: \u201cI\u2019ll talk about this when we\u2019re both calmer.\u201d', 'Then follow through, even if that just means leaving the room.'],
    d: [30, 300], say: 'I\u2019m not okay with ___. I need ___.',
    sign: 'You feel steadier, even if the other person doesn\u2019t like it.',
    stop: 'If you feel unsafe, skip the conversation. Leave and get help.',
    alt: 'listen-ask', rem: 'Not okay with ___. I need ___.',
    why: 'A clear, calm sentence protects you without escalating.',
    more: 'A practical idea. We found no controlled trial of boundary statements and mood. Never stay in a situation that isn\u2019t safe to argue in.',
    req: { other: 1, speak: 1 }, pl: 'whto', disc: 0, dirs: 'speak', out: 'change', en: 'some', ar: 'flat', meets: 'expression control' });

  A({ id: 'pause-send', g: 'agency', m: 'm-calmanger', fit: 'adapted', only: 'f:anger e:angry-hurt e:hurt-conflict e:humiliation s:criticised-meeting s:argument s:line-crossed s:family-tension d:anger-safe',
    t: 'Take your thumb off Send.',
    s: ['Take your thumb off Send and rest your hands on the desk or your lap.', 'Decide what you want clarified, rather than what you want to say back.', 'Save it as a draft. Send it later, once you\u2019re calmer, or not at all.'],
    d: [20, 120], say: 'I want to understand the feedback. Can we go through one example after the meeting?',
    sign: 'The urgency to reply drops, even a little.',
    stop: 'If you can\u2019t stop typing, put the phone in a pocket for two minutes.',
    alt: 'hands-rest', rem: 'Thumb off Send. What do I want clarified?',
    why: 'Calming down before you reply usually cools anger more than letting it out does.',
    more: 'Calming activities reduced anger and aggression on average, while arousing activities such as venting did not (kjaervik2024). The pause itself is a practical adaptation.',
    req: {}, pl: 'whtob', disc: 1, dirs: 'calm speak through', out: 'ease', en: 'low', ar: 'down', meets: 'steady control' });

  A({ id: 'exit-plan', g: 'agency', m: 'm-boundary', fit: 'practical', only: 'f:overload e:invisible e:trapped e:boundary s:family-tension s:after-party m:through p:work',
    t: 'Choose when you\u2019ll leave.',
    s: ['Pick a time or signal: \u201cI\u2019ll stay until nine, then head home.\u201d', 'Tell one person if it helps: \u201cI\u2019ll need to leave around nine.\u201d', 'If you need a break before then, step out for five minutes.'],
    d: [30, 120], say: 'I\u2019ll need to head off around nine.',
    sign: 'It feels more bearable because it has an end.',
    stop: 'If you are not safe, leave now and get help.',
    alt: 'change-room', rem: 'Leave at [time]. Step out if needed.',
    why: 'Knowing there is an exit makes a draining situation easier to stay in for now.',
    more: 'A practical idea; untested.',
    req: { think: 1 }, pl: 'whto', disc: 1, dirs: 'through calm', out: 'change', en: 'low', ar: 'down', meets: 'control space' });

  A({ id: 'ask-help', g: 'agency', m: 'm-support', fit: 'practical',
    t: 'Ask for help with the actual problem.',
    s: ['Name the problem in one sentence.', 'Pick who could help: a manager, friend, family member, doctor or helpline.', 'Say: \u201cCould you help me think this through? I\u2019ve got stuck.\u201d'],
    d: [120, 600], say: 'Could you help me think this through? I\u2019ve got stuck.',
    sign: 'The problem is no longer only yours.',
    stop: 'If you might not be safe, skip this and go to Urgent help now.',
    alt: 'if-then', rem: '\u201cCould you help me think this through?\u201d',
    why: 'Some feelings are signals that a problem needs more than one person.',
    more: 'Health guidance recommends getting support when low mood lasts, when you are struggling to cope, or when self-help isn\u2019t working (nhslowmood; who2020).',
    req: { other: 1 }, pl: 'whtob', disc: 1, dirs: 'unstuck speak connect', out: 'change', en: 'some', ar: 'flat', meets: 'control company' });

  /* ---------------- BE ON MY OWN SIDE ---------------- */
  A({ id: 'kind-words', g: 'side', m: 'm-selfcomp', fit: 'adapted', hn: 1,
    t: 'Say one kind, believable sentence to yourself.',
    s: ['If you like, put a hand somewhere comforting: chest, cheek or arm.', 'Say something true and kind: \u201cThis is hard. Lots of people would feel this. I can go gently.\u201d', 'If it feels fake, make it smaller: \u201cThis is a rough minute.\u201d'],
    d: [20, 90], say: 'This is hard, and I can go gently.',
    sign: 'A little softening, or less of a fight with yourself.',
    stop: 'If kindness feels impossible right now, try a practical step instead.',
    alt: 'finish-small', rem: '\u201cThis is hard, and I can go gently.\u201d',
    why: 'Believable kindness tends to help more than big positive statements.',
    more: 'A few minutes of self-compassion after a setback increased motivation to make amends and improve (breines2012). Big positive affirmations have weak evidence either way (wood2009; flynn2020), so this guide sticks to sentences you can believe.',
    req: {}, pl: 'whtob', disc: 1, dirs: 'calm through speak', out: 'both', en: 'low', ar: 'down', meets: 'kindness' });

  A({ id: 'action-not-self', g: 'side', m: 'm-repair', fit: 'adapted', only: 'f:self e:cant-start s:mistake-affected-others s:criticised-meeting s:failed-interview',
    t: 'Describe the action, not yourself.',
    s: ['Swap \u201cI\u2019m useless\u201d for what actually needs changing: \u201cOne figure in the report needs checking.\u201d', 'Ask: what would I check or fix first?', 'Do that first step, or decide when you will.'],
    d: [30, 120], say: 'One thing needs fixing. I am not the thing that\u2019s broken.',
    sign: 'The problem feels the right size: one task, not your whole self.',
    stop: 'If you\u2019re too upset to work on it now, take a short pause first.',
    alt: 'kind-words', rem: 'Name the fix, not the flaw.',
    why: 'Shame aims at your whole self. A specific action is something you can change.',
    more: 'Shame about the whole self tends to go with hiding, while guilt about a specific act tends to go with repair (tangney2007). Rewording a mistake as an action has not been tested directly; this is practical judgement based on that research.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'unstuck calm speak', out: 'change', en: 'low', ar: 'flat', meets: 'repair perspective' });

  A({ id: 'allow-grief', g: 'side', m: 'm-accept', fit: 'adapted', only: 'e:grief e:missing e:heartbreak e:nostalgia e:homesick s:anniversary s:lonely-night s:new-city d:company-sad',
    t: 'Let yourself miss them.',
    s: ['Say their name, or name what you\u2019ve lost.', 'Let the sadness be the size it is. Tears are allowed.', 'Then choose: comfort, or a brief welcome distraction. Both are fine.'],
    d: [60, 600], say: 'I miss you.',
    sign: 'The sadness moves, even if it doesn\u2019t shrink.',
    stop: 'If it becomes too much, turn to something comforting, or to someone, and leave the rest for later.',
    alt: 'voice-comfort', rem: 'Their name. Let it be its size.',
    why: 'Grief doesn\u2019t need fixing or a silver lining. It needs room.',
    more: 'Based on making room for feelings (who2020) and acceptance research (levin2012). This guide never asks you to find a lesson in a loss.',
    req: {}, pl: 'whtob', disc: 1, dirs: 'calm through connect', out: 'ease', en: 'low', ar: 'down', meets: 'comfort expression' });

  A({ id: 'realistic-hope', g: 'side', m: 'm-values', fit: 'practical',
    t: 'Find one realistic reason for hope.',
    s: ['Ask: what has helped me through something like this before?', 'Ask: what is still possible, even if the best outcome isn\u2019t?', 'Pick one small thing that keeps that possibility open.'],
    d: [60, 300], say: '',
    sign: 'The future feels a little less closed.',
    stop: 'If hope feels out of reach, that\u2019s okay. Talking to someone is a good next step, especially if this has lasted a while.',
    alt: 'ask-help', rem: 'What helped before? What\u2019s still possible?',
    why: 'Realistic hope looks for what is still possible, rather than insisting everything will be fine.',
    more: 'A practical idea. Forced optimism is not the goal. If hopelessness lasts or deepens, health guidance recommends getting support (nhslowmood).',
    req: { think: 2 }, pl: 'whtob', disc: 1, dirs: 'unstuck energy', out: 'lift', en: 'some', ar: 'up', meets: 'meaning' });

  A({ id: 'values-step', g: 'side', m: 'm-values', fit: 'adapted',
    t: 'Do one small thing that matters to you.',
    s: ['Name what matters to you here: kindness, learning, family, honesty or something else.', 'Pick one tiny action that fits it, today.', 'Do it, or put it in your calendar.'],
    d: [60, 600], say: '',
    sign: 'A sense of being yourself, even on a hard day.',
    stop: 'Keep it tiny. This isn\u2019t a test.',
    alt: 'first-move', rem: 'What matters? One tiny step.',
    why: 'Acting on what matters can give a hard day some meaning without pretending it is fine.',
    more: 'Acting on your values is one of the five WHO stress skills (who2020). Its effect on its own hasn\u2019t been isolated.',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'unstuck energy joy', out: 'lift', en: 'some', ar: 'up', meets: 'meaning' });

  A({ id: 'went-okay', g: 'side', m: 'm-gratitude', fit: 'adapted',
    t: 'Notice one thing that went okay (optional).',
    s: ['If it feels genuine, name one thing that went okay today, or someone who helped.', 'Say what it gave you: \u201cThat tea gave me five quiet minutes.\u201d', 'Skip it if it feels forced. Gratitude is never required.'],
    d: [30, 120], say: '',
    sign: 'A small, warm feeling.',
    stop: 'Skip this when grieving, or when it feels like an obligation.',
    alt: 'savour-small', rem: 'One thing that went okay.',
    why: 'Noticing something good can give a small, short lift.',
    more: 'In preregistered experiments, expressing gratitude lifted mood straight away, but the lift from one letter had gone five days later (folk2024).',
    req: { think: 1 }, pl: 'whtob', disc: 1, dirs: 'joy calm', out: 'lift', en: 'low', ar: 'flat', joy: 'now', meets: 'fun meaning' });

  A({ id: 'good-enough', g: 'side', m: 'm-standards', fit: 'practical',
    t: 'Decide what \u201cgood enough\u201d looks like.',
    s: ['Ask: what would a good-enough version of this look like?', 'Pick the smallest version that would still count.', 'Do that version, and stop.'],
    d: [60, 300], say: 'Good enough is the goal today.',
    sign: 'The pressure drops and you can start.',
    stop: 'If the stakes really are high, ask someone what level is actually needed.',
    alt: 'first-move', rem: 'Smallest version that counts.',
    why: 'A clear finish line stops perfectionism from making a task endless.',
    more: 'A practical idea; untested as a single step.',
    req: { think: 1 }, pl: 'wh', disc: 1, dirs: 'unstuck calm', out: 'change', en: 'some', ar: 'flat', meets: 'control plan' });

  TAFB.activities = L;
  /* Default first steps (practical judgement): the step that asks least of anyone, and the brief's example lift. */
  TAFB.defaults = { now: 'hands-rest', lift: 'song-peak' };
})();

TAFB.groups = [
  { id: 'settle', name: 'Settle', blurb: 'Lower the volume in your body and surroundings.' },
  { id: 'untangle', name: 'Untangle', blurb: 'Loosen a thought, name a feeling, or park a worry.' },
  { id: 'restore', name: 'Restore', blurb: 'Breaks, ordinary needs, rest, movement and nature.' },
  { id: 'enjoy', name: 'Enjoy', blurb: 'Pleasure, play, curiosity, humour and savouring.' },
  { id: 'connect', name: 'Connect', blurb: 'Company, with or without talking, and solo options.' },
  { id: 'agency', name: 'Regain agency', blurb: 'Change something: a first move, a plan, a repair, a boundary.' },
  { id: 'side', name: 'Be on my own side', blurb: 'Believable kindness, grief, hope and what matters.' }
];
