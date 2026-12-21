(function (S) {
  S('afternoon-slump', 'An afternoon slump', {
    ctx: 'It is mid-afternoon, your energy has dropped, and work feels like wading through mud.', pl: 'w', loop: 'slump',
    feel: 'fatigue brain-fog boredom',
    cue: 'Reading the same line three times.',
    f: ['seated-stretch', 'Roll your shoulders, reach up, and circle your ankles.'],
    fb: ['easy-walk', 'Walk for five minutes at an easy pace, ideally where you can see daylight or something green.'],
    joy: ['rhythm', 'Tap a favourite rhythm on your knee for thirty seconds.'],
    w: 'Pushing through without a break, or a large late coffee if it affects your sleep.',
    l: ['good-enough', 'Move demanding tasks to your better hours tomorrow, and choose good-enough versions for now.'] });
  S('cancelled-plan', 'A cancelled plan', {
    ctx: 'Someone cancelled plans you were looking forward to.',
    feel: 'disappointment plans-changed lonely',
    cue: 'Reading the message twice and feeling the evening go flat.',
    f: ['name-it', 'Name it: disappointment, relief, or both.'],
    fb: ['look-forward', 'Pick one small, enjoyable thing to do with the freed-up time tonight.'],
    joy: ['kit-delight', 'Use one of your own delights: a song, a show, a favourite meal.'],
    w: 'Deciding it means they don\u2019t care about you.',
    l: ['if-then', 'Reschedule: \u201cIf it\u2019s Thursday, I\u2019ll text to pick a new date.\u201d'],
    script: 'No worries! Want to pick another evening next week?' });
  S('family-tension', 'Family tension', {
    ctx: 'Tension at home: a comment at dinner, an old argument, pressure about your choices.', pl: 'h',
    feel: 'irritable boundary hurt-conflict trapped',
    cue: 'Your shoulders rising as the topic comes up again.',
    f: ['change-room', 'Step out for a few minutes: the balcony, a walk to the shop, the bathroom.'],
    fb: ['hands-rest', 'Hands still, one sound, and let a comment pass without answering it right now.'],
    w: 'Arguing about everything at once, or explaining away something that genuinely isn\u2019t okay.',
    l: ['say-need', 'Choose one thing to raise at a calm time: \u201cI know you worry about my job. I\u2019d like us to talk about it once, not at every dinner.\u201d'],
    script: 'I know you care. Can we talk about this calmly on Sunday, just the two of us?',
    safety: 'If you are not safe at home, go to Urgent help now.' });
  S('bedtime-overthinking', 'Overthinking at bedtime', {
    ctx: 'You are in bed and your mind won\u2019t stop going over tomorrow, or today.', pl: 'b', loop: 'bedtime',
    feel: 'tired-wired worst-case replaying',
    cue: 'Lights off, and the first \u201cwhat if\u201d arrives.',
    f: ['bed-settle', 'Phone out of reach, feel the covers, and give each thought a time: \u201cTomorrow, at nine.\u201d'],
    fb: ['sleep-getup', 'If you have been awake a while, get up, go somewhere dim, do something dull, and return when sleepy.'],
    w: 'Scrolling in bed, checking the time, or trying hard to sleep.',
    l: ['worry-later', 'Tomorrow, set an early-evening worry slot so thoughts have a place before bed.'] });
  S('sunday-drop', 'A Sunday evening drop', {
    ctx: 'It is Sunday evening, and the week ahead is already pressing on you.', pl: 'h',
    feel: 'dread anticipatory letdown',
    cue: 'Checking your work calendar on the sofa.',
    f: ['if-then', 'Write one plan for Monday morning: \u201cIf it\u2019s 9 a.m., I\u2019ll start with the email to Priya.\u201d Then close the laptop.'],
    fb: ['worry-later', 'Give Monday\u2019s worries a slot: \u201cMonday, at nine.\u201d'],
    joy: ['savour-small', 'Make Sunday\u2019s last hour pleasant on purpose: one small good thing, savoured.'],
    w: 'Checking work email on Sunday night.',
    l: ['look-forward', 'Put one small nice thing in the week: lunch with a friend on Wednesday, a film on Thursday.'] });
  S('study-session', 'A difficult study session', {
    ctx: 'You are studying and nothing is going in, or the material feels impossible.', pl: 'h',
    feel: 'frustration brain-fog inadequate cant-start',
    cue: 'Reading the same page again, or opening your phone mid-sentence.',
    f: ['phone-down', 'Take a three-minute break: phone face down, eyes on something far away.'],
    fb: ['first-move', 'Shrink the next step to one question, one page or one paragraph.'],
    joy: ['rhythm', 'Tap a favourite rhythm for thirty seconds before you go back in.'],
    w: 'Hours of re-reading without breaks.',
    l: ['ask-help', 'Ask for help with the one concept that is blocking you: \u201cCould you explain this part in a different way?\u201d'] });
  S('long-commute', 'A long commute', {
    ctx: 'A long, slow, crowded journey to or from work.', pl: 't',
    feel: 'commute irritable boredom',
    cue: 'Checking the time every few minutes.',
    f: ['song-peak', 'As a passenger: play the best ten seconds of a song in your head.'],
    fb: ['small-hello', 'If it feels okay, say one friendly sentence to the driver, the conductor or the person next to you.'],
    joy: ['colour-hunt', 'Pick a colour and find three things in it on the way.'],
    w: 'Using your phone while driving. If you are driving, put this away and come back when you have safely stopped.',
    l: ['if-then', 'Plan the next commute: something to listen to, a snack, a window seat.'] });
  S('argument', 'An argument', {
    ctx: 'You have just argued with someone you care about.',
    feel: 'angry-hurt hurt-conflict rage guilt',
    cue: 'Composing a long reply in your head.',
    f: ['hands-rest', 'Hands still, one sound. No replies for now.'],
    fb: ['change-room', 'Take a few minutes in another room or outside.'],
    w: 'Carrying on the argument by message, or going silent for days.',
    l: ['repair', 'When you are both calmer, open the door: \u201cI didn\u2019t like how that went. Can we try again tomorrow?\u201d'],
    script: 'I didn\u2019t like how that went. Can we try again tomorrow when we\u2019re both calmer?',
    safety: 'If an argument turns threatening or violent, leave if you can and go to Urgent help.' });
  S('doomscrolling', 'Doomscrolling', {
    ctx: 'You have been scrolling bad news or outrage for a while and feel worse.',
    feel: 'screen-time indignation unease',
    cue: 'Your thumb moving faster while your mood sinks.',
    f: ['phone-down', 'Phone face down for three minutes. Look at something far away.'],
    fb: ['green-look', 'Look out of a window, or step outside for a few minutes.'],
    joy: ['funny-recall', 'Replay the funniest thing someone said recently.'],
    w: 'One more scroll to find something reassuring.',
    l: ['if-then', 'Set one news time: \u201cIf it\u2019s 6 p.m., I\u2019ll check the news for ten minutes.\u201d'] });
  S('bad-day-no-reason', 'A day that feels bad for no clear reason', {
    ctx: 'Nothing obvious happened, but the whole day feels off.',
    feel: 'off low-mood irritable',
    cue: 'Snapping at small things, or a heaviness you can\u2019t explain.',
    f: ['needs-check', 'Check food, water, sleep, temperature and pain. Fix the easiest one. You don\u2019t need to find the cause.'],
    fb: ['hands-rest', 'Rest your hands, notice one sound, and let the day be slower.'],
    joy: ['savour-small', 'One small good thing, thirty seconds.'],
    w: 'Hunting for the reason, or deciding the whole day is ruined.',
    l: ['look-forward', 'Plan one small good thing for later today.'] });
})(TAFB.S);
