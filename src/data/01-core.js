/* The Art of Becoming — core programme structure.
   All content is authored for this app. Personal values are inserted at runtime with {{tokens}}. */
window.AOB = window.AOB || {};
AOB.data = AOB.data || {};

AOB.data.meta = {
  appName: 'The Art of Becoming',
  subtitle: 'A research-informed 60-day practice',
  version: '1.0.0',
  schemaVersion: 1,
  programDays: 60,
  defaultName: 'Purvam'
};

AOB.data.method = {
  name: 'Arrive · Assume · Act · Release',
  summary: 'Every day uses the same four movements. Arrive in the present moment and notice how you are. Assume the identity and the ending you are working toward, in a way that feels believable. Act on one meaningful step in the real world. Release the day so you can rest without pressure.',
  anchors: [
    { id: 'arrive', name: 'Arrive', line: 'Notice how you actually are, without judging it.', evidence: 'Mindfulness training and naming emotions have measurable, modest benefits for anxiety and emotional regulation.' },
    { id: 'assume', name: 'Assume', line: 'Rehearse the identity and the fulfilled ending, briefly and believably.', evidence: 'Imagery strengthens emotion and motivation; believable, identity-based statements work better than forced positive statements.' },
    { id: 'act', name: 'Act', line: 'Take one small, specific step and plan for the obstacle.', evidence: 'Mental contrasting and if-then planning reliably improve follow-through.' },
    { id: 'release', name: 'Release', line: 'Review, let go and protect your sleep.', evidence: 'Effortful control and constant checking backfire; acceptance and offloading worries help.' }
  ],
  principles: [
    { title: 'Practice is not proof', text: 'The app tracks your practice and your real-world outcomes separately. A good practice week is a success even if nothing outside has changed yet.' },
    { title: 'One primary desire', text: 'Work on one primary desire and at most two secondary ones. Depth beats breadth.' },
    { title: 'Minimum counts', text: 'A five-minute Minimum day is a complete day. Consistency matters more than intensity.' },
    { title: 'Imagine, then contrast, then act', text: 'Imagination sets direction and feeling. Naming the obstacle and making an if-then plan turns it into movement.' },
    { title: 'Hold assumptions lightly', text: 'A negative thought does not cancel anything. Thoughts are events in the mind, not orders to the universe.' },
    { title: 'Feelings are allowed', text: 'Acknowledge what you feel first. Then choose where to put your attention.' },
    { title: 'Protect sleep', text: 'Bedtime practices should feel like resting, not working. If you fall asleep mid-practice, that is fine.' },
    { title: 'Never miss twice', text: 'A missed day is information, not a verdict. Come back with the Minimum routine the next day.' },
    { title: 'Stop collecting methods', text: 'For 60 days this app is your one method. New books and videos can wait until Day 60.' },
    { title: 'Respect other people', text: 'Your practice can shape how you show up. It never overrides another person\'s free choice.' }
  ]
};

AOB.data.phases = [
  { id: 1, short: 'Foundation', name: 'Awareness, clarity & emotional foundation', start: 1, end: 7,
    intro: 'You will observe how your mind works, decide what you want most, take an honest baseline and build a routine small enough to survive a busy week.',
    focus: 'Notice before you change. Choose one primary desire. Start small.' },
  { id: 2, short: 'Identity', name: 'Self-concept & identity', start: 8, end: 14,
    intro: 'You will map how you currently see yourself, soften self-criticism, build believable affirmations and start collecting behavioural evidence for the person you are becoming.',
    focus: 'Identity is built by repeated, small actions plus kinder inner speech.' },
  { id: 3, short: 'Imagination', name: 'Imagination & mental rehearsal', start: 15, end: 21,
    intro: 'You will learn to construct a short first-person scene, practise SATS without sacrificing sleep, rehearse the process (not only the result) and connect imagination to a WOOP plan.',
    focus: 'Short, felt, first-person scenes, then a plan for the obstacle.' },
  { id: 4, short: 'Integration', name: 'Persistence, detachment & integration', start: 22, end: 30,
    intro: 'You will learn to meet doubt and disappointment without abandoning yourself, reduce outcome-checking, hold your desire without desperation and complete a full 30-day review.',
    focus: 'Persist with the practice; hold the outcome lightly.' },
  { id: 5, short: 'Embodiment', name: 'Strengthening the new identity', start: 31, end: 40,
    intro: 'You will apply your self-concept in real situations and decisions, build evidence through action, strengthen resilience and make your practice less dependent on motivation.',
    focus: 'Live from the identity in ordinary moments.' },
  { id: 6, short: 'Application', name: 'Applying it to real-life goals', start: 41, end: 50,
    intro: 'You will apply the method to career, money, confidence, relationships, health and lifestyle, recognise opportunities, take practical action and respond to setbacks.',
    focus: 'Inner work plus outer work, every week.' },
  { id: 7, short: 'Independence', name: 'Long-term integration & independence', start: 51, end: 60,
    intro: 'You will find out which practices actually helped, simplify your routine, rely less on rituals, measure real progress and design the routine you will keep after Day 60.',
    focus: 'Keep what works. Make it yours.' }
];

AOB.data.reviewDays = [7, 14, 21, 28, 30, 35, 42, 49, 56, 60];

AOB.data.modes = {
  min: { id: 'min', name: 'Minimum', range: '5–10 min', blurb: 'For busy, tiring or emotionally difficult days. Counts as a full day.' },
  std: { id: 'std', name: 'Standard', range: '25–35 min', blurb: 'The recommended routine, spread through the day.' },
  deep: { id: 'deep', name: 'Deep', range: '45–60 min', blurb: 'For weekends or days with extra time and energy.' }
};

AOB.data.slots = [
  { id: 'wake', name: 'Immediately after waking', short: 'Wake', icon: 'sunrise', time: 'wake', hint: 'Before you check your phone.' },
  { id: 'morning', name: 'Morning practice', short: 'Morning', icon: 'sun', time: 'morning', hint: 'Before work starts.' },
  { id: 'day', name: 'During work & the day', short: 'Daytime', icon: 'briefcase', time: 'midday', hint: 'Small, discreet, no constant monitoring.' },
  { id: 'evening', name: 'Evening practice', short: 'Evening', icon: 'sunset', time: 'evening', hint: 'After dinner, not in bed.' },
  { id: 'bed', name: 'Immediately before sleep', short: 'Bedtime', icon: 'moon', time: 'bed', hint: 'Restful, never effortful.' }
];

/* Routine items. minutes: per mode; absent mode = item not in that mode.
   dynamic: content comes from the day (feature, meditation, micro, bedtime).
   realWorld: real-world action, time not counted as practice time.
   optional: shown but not counted toward completion in that mode. */
AOB.data.items = [
  { id: 'w-arrive', slot: 'wake', practice: 'checkin', minutes: { min: 1, std: 1, deep: 2 } },
  { id: 'w-gratitude', slot: 'wake', practice: 'gratitude-intention', minutes: { min: 1, std: 2, deep: 2 } },
  { id: 'w-identity', slot: 'wake', practice: 'identity-line', minutes: { std: 2, deep: 2 } },
  { id: 'w-action', slot: 'wake', practice: 'choose-action', minutes: { min: 1, std: 1, deep: 1 } },
  { id: 'm-meditate', slot: 'morning', practice: 'meditation', dynamic: 'meditation', minutes: { std: 6, deep: 10 } },
  { id: 'm-feature', slot: 'morning', practice: 'feature', dynamic: 'feature', minutes: { min: 2, std: 6, deep: 10 } },
  { id: 'm-plan', slot: 'morning', practice: 'if-then', minutes: { std: 2, deep: 2 } },
  { id: 'm-identity', slot: 'morning', practice: 'identity-journal', minutes: { deep: 3 } },
  { id: 'd-reset', slot: 'day', practice: 'micro', dynamic: 'micro', minutes: { min: 1, std: 1, deep: 1 } },
  { id: 'd-checkin', slot: 'day', practice: 'midday', minutes: { std: 1, deep: 1 } },
  { id: 'd-opportunity', slot: 'day', practice: 'opportunity', minutes: { deep: 1 } },
  { id: 'x-action', slot: 'day', practice: 'do-action', realWorld: true, minutes: { min: 0, std: 0, deep: 0 } },
  { id: 'e-review', slot: 'evening', practice: 'evening-review', minutes: { min: 2, std: 3, deep: 3 } },
  { id: 'e-process', slot: 'evening', practice: 'emotional-processing', minutes: { std: 2, deep: 3 }, optionalIn: ['std'] },
  { id: 'e-revision', slot: 'evening', practice: 'revision', minutes: { std: 3, deep: 3 }, requires: 'revision', optionalIn: ['std'] },
  { id: 'e-gratitude', slot: 'evening', practice: 'gratitude-evening', minutes: { std: 1, deep: 1 } },
  { id: 'e-tomorrow', slot: 'evening', practice: 'tomorrow', minutes: { std: 1, deep: 1 } },
  { id: 'b-release', slot: 'bed', practice: 'release', minutes: { std: 2, deep: 2 } },
  { id: 'b-imagine', slot: 'bed', practice: 'bedtime', dynamic: 'bedtime', minutes: { min: 1, std: 4, deep: 6 } }
];

AOB.data.areas = [
  { id: 'career', name: 'Career & opportunities', hint: 'Role, growth, skills, recognition' },
  { id: 'finance', name: 'Financial growth', hint: 'Income, savings, security, freedom' },
  { id: 'confidence', name: 'Confidence & self-concept', hint: 'How you see and speak to yourself' },
  { id: 'health', name: 'Health & fitness', hint: 'Energy, movement, sleep, body' },
  { id: 'relationships', name: 'Relationships & social life', hint: 'Partner, friends, family, community' },
  { id: 'lifestyle', name: 'Lifestyle & quality of life', hint: 'Home, time, travel, daily rhythm' },
  { id: 'emotional', name: 'Emotional stability & peace', hint: 'Calm, resilience, inner steadiness' },
  { id: 'identity', name: 'Identity & self-respect', hint: 'Integrity, boundaries, keeping promises' },
  { id: 'dreams', name: 'Long-term dreams', hint: 'The bigger picture, 3–10 years' }
];

/* Fallbacks shown when the user has not filled in their desire yet. */
AOB.data.fallbacks = {
  name: 'friend',
  primary: 'your primary desire',
  identity: 'the person you are becoming',
  feeling: 'calm, settled and quietly proud',
  affirmation: 'I am learning to trust myself and take the next step',
  scene: 'a short scene that would happen after your desire is fulfilled',
  nextStep: 'the smallest useful step toward your primary desire',
  milestone: 'your next meaningful milestone',
  obstacle: 'your most likely inner obstacle',
  response: 'your if-then response',
  need: 'the deeper need behind your desire',
  control: 'what is within your control',
  area: 'your focus area',
  secondary: 'your secondary goals'
};
