/* Experiences (the atlas). Fields:
   n notice, t thought, u urge, need, f first move [activity, specific instruction], fb different fallback,
   w what might make it worse, l later step if the trigger remains, en energy, dir default direction,
   nd need tags for matching, solv a solvable problem is likely, avoid activities not to suggest first,
   safety physical | support | urgent, kin close neighbours, why optional evidence note. */
TAFB.families = [
  { id: 'fear', name: 'Fear and uncertainty' },
  { id: 'anger', name: 'Anger and friction' },
  { id: 'sad', name: 'Sadness and loss' },
  { id: 'belong', name: 'Belonging and relationships' },
  { id: 'self', name: 'Self-worth and conscience' },
  { id: 'loops', name: 'Mental loops' },
  { id: 'overload', name: 'Overload' },
  { id: 'low', name: 'Low energy and disconnection' },
  { id: 'mixed', name: 'Mixed or hard to name' },
  { id: 'body', name: 'Situational and physical contributors' }
];
TAFB.experiences = [];
TAFB.X = function (id, fam, name, o) { o.id = id; o.fam = fam; o.name = name; TAFB.experiences.push(o); };
(function (X) {
  X('unease', 'fear', 'Unease', {
    aka: 'on edge, uneasy, something feels wrong, jittery, nervous, anxious, ghabrahat, bechaini, pareshan, tension',
    n: 'A low hum of alarm with no clear cause: restless hands, a tight stomach, scanning for what is wrong.',
    t: '\u201cSomething bad is about to happen. I just don\u2019t know what.\u201d',
    u: 'Check things, ask for reassurance, or keep busy so you don\u2019t feel it.',
    need: 'Steadiness, and a sense that right now is okay.',
    f: ['feet-anchor', 'Press your feet down and name one thing you can see. The room is here, and so is the unease.'],
    fb: ['needs-check', 'Check the ordinary things. Caffeine, hunger and poor sleep can all feel like unease.'],
    w: 'Searching for reassurance again and again, or more caffeine.',
    l: ['worry-later', 'If it keeps returning, give it a worry slot later today and see what it is about when you look on purpose.'],
    en: 'high', dir: 'calm', nd: 'steady safety', kin: 'anticipatory caffeine' });
  X('anticipatory', 'fear', 'Anticipatory anxiety', {
    aka: 'nervous about tomorrow, dreading the event, anxious before, worried about what is coming',
    n: 'A tight stomach and a busy mind, hours or days before something.',
    t: '\u201cWhat if it goes badly and everyone sees?\u201d',
    u: 'Over-prepare, cancel, or run through it again and again.',
    need: 'Some calm now, and a plan you trust for the hardest moment.',
    f: ['facts-forecasts', 'Say the event in one plain sentence, then your forecast. Find one other believable way it could go.'],
    fb: ['absorb', 'Give the worry a twenty-minute break with something absorbing, and set a time to prepare properly.'],
    w: 'Endless rehearsal, checking, or cancelling at the last minute.',
    l: ['if-then', 'Make one if\u2013then plan for the hardest moment: \u201cIf I blank, then I\u2019ll look at my notes and say the next heading.\u201d'],
    en: 'high', dir: 'calm', nd: 'plan steady', solv: 1, kin: 'worst-case performance' });
  X('performance', 'fear', 'Performance nerves', {
    aka: 'stage fright, nervous before a presentation, interview nerves, exam nerves, butterflies, before a talk',
    n: 'A racing heart, dry mouth, or a shaky voice or hands right before you are on.',
    t: '\u201cThey\u2019ll see I\u2019m nervous.\u201d',
    u: 'Try to get rid of the nerves before you start.',
    need: 'To keep your energy and focus without fighting the nerves.',
    f: ['first-move', 'Leave the nerves alone for a moment. Say the first sentence of your introduction once, slowly. Silent version: say it in your head, word by word.'],
    fb: ['look-forward', 'Pick one part you are glad to talk about, such as a project you enjoyed, and picture saying its first line.'],
    w: 'Trying to force the nerves away, or a last-minute cram that adds new worries.',
    l: ['friend-view', 'Afterwards, look back as a friend would: what went fine, and one thing to practise next time.'],
    en: 'high', dir: 'energy', nd: 'steady plan', solv: 1, kin: 'anticipatory impostor' });
  X('dread', 'fear', 'Dread', {
    aka: 'heavy feeling about something coming, sinking feeling, sense of doom, can\u2019t face it',
    n: 'A heavy, sinking weight, often first thing in the morning or before something you can\u2019t avoid.',
    t: '\u201cI can\u2019t face this.\u201d',
    u: 'Stay in bed, put it off, or numb out with a screen.',
    need: 'A small, manageable way into the day.',
    f: ['feet-anchor', 'Feet on the floor. Name one sight and one sound. You only have to manage the next few minutes.'],
    fb: ['first-move', 'Find the first physical move of the day, such as sitting up and putting on socks, and do only that.'],
    w: 'Picturing the whole day at once, or scrolling in bed until you are late.',
    l: ['if-then', 'Plan one specific step for the thing you dread: \u201cIf it\u2019s 10 a.m., I\u2019ll open the email and read the first line.\u201d'],
    en: 'low', dir: 'through', nd: 'steady plan', solv: 1, kin: 'anticipatory low-mood' });
  X('panic-like', 'fear', 'Panic-like sensations', {
    aka: 'panic, heart racing, can\u2019t breathe, chest tight, dizzy, shaking, sudden fear, panic attack',
    n: 'A sudden wave: pounding heart, breathlessness, dizziness, tingling or shaking.',
    t: '\u201cSomething is badly wrong with me.\u201d',
    u: 'Escape, grip something, or breathe fast.',
    need: 'Safety first, then something steady to hold on to while the wave passes.',
    f: ['feet-anchor', 'Press your feet down, look around, and name one sight and one sound. There is no need to control your breathing.'],
    fb: ['name-it', 'Name it silently: \u201cThis is a wave of fear.\u201d You don\u2019t need to control your breathing or make it stop.'],
    w: 'Fast breathing, holding your breath, or deciding on your own that chest pain or breathlessness must be anxiety.',
    l: ['ask-help', 'If this happens repeatedly or out of the blue, talk to a doctor so physical causes can be checked properly.'],
    en: 'high', dir: 'calm', nd: 'safety steady', safety: 'physical', avoid: 'slow-exhale tense-release let-be', kin: 'unease caffeine' });
  X('disappoint-fear', 'fear', 'Fear of disappointing someone', {
    aka: 'scared of letting them down, people pleasing, afraid they\u2019ll be upset with me',
    n: 'A tight chest, rehearsing their reaction, checking their face or messages.',
    t: '\u201cThey\u2019ll be disappointed in me, and that would be unbearable.\u201d',
    u: 'Say yes to everything, over-explain, or avoid them.',
    need: 'To separate what they actually expect from what you fear.',
    f: ['facts-forecasts', 'What have they actually said? What are you predicting? Find one other likely reaction.'],
    fb: ['kind-words', '\u201cI care about this person. Disappointing someone sometimes is part of being human.\u201d'],
    w: 'Agreeing to something you can\u2019t do, just to avoid their reaction.',
    l: ['ask-clarify', 'Ask what they actually need: \u201cWhat would be most helpful from me here?\u201d'],
    en: 'high', dir: 'calm', nd: 'clarity kindness', solv: 1, kin: 'guilt' });
  X('waiting', 'fear', 'Waiting for an answer', {
    aka: 'waiting for results, waiting to hear back, waiting for news, limbo, result anxiety',
    n: 'Checking, half-attention, a restless pull to know right now.',
    t: '\u201cI can\u2019t relax until I know.\u201d',
    u: 'Refresh, check, and imagine every outcome.',
    need: 'A way to live the next few hours alongside the uncertainty.',
    f: ['absorb', 'Pick something absorbing with an end, and set one time to check for news instead of checking every few minutes.'],
    fb: ['worry-later', 'Give the what-ifs a slot later today. When they come early: \u201cLater, at six.\u201d'],
    w: 'Checking every few minutes, or rehearsing the worst result in detail.',
    l: ['if-then', 'Plan your first step for each outcome: \u201cIf it\u2019s good, I\u2019ll call Mum. If not, I\u2019ll call Sam and take the evening off.\u201d'],
    en: 'high', dir: 'through', nd: 'space plan', kin: 'checking worst-case' });
})(TAFB.X);
