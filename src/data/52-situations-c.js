(function (S) {
  S('left-on-read', 'Left on read', {
    ctx: 'Your message shows as read, and no reply has come.', loop: 'leftonread',
    feel: 'checking rejected unease',
    cue: 'A small drop each time you check and there is nothing.',
    f: ['phone-down', 'Phone face down, out of reach, for three minutes.'],
    fb: ['second-reading', 'Keep the worry, and add one other reading: \u201cThey might be busy, or not sure what to say.\u201d'],
    joy: ['tiny-game', 'Play a tiny alphabet game in your head while the phone is face down.'],
    w: 'Checking every minute, or sending follow-up after follow-up.',
    l: ['if-then', 'Pick one time to check: \u201cIf it\u2019s 8 p.m., I\u2019ll look once.\u201d If it matters, ask directly tomorrow.'],
    script: 'Hey, no rush. Just checking you saw my message about Saturday.' });
  S('crying-at-work', 'Feeling like crying at work', {
    ctx: 'You feel tears coming at your desk or in a meeting.', pl: 'w',
    feel: 'low-mood hurt-conflict fatigue shame',
    cue: 'A lump in your throat and a stinging behind the eyes.',
    f: ['change-room', 'Step out to a bathroom, stairwell or outside for a few minutes. Tears are allowed there.'],
    fb: ['feet-anchor', 'If you can\u2019t leave: press your feet down, look at one still object, and slow down.'],
    w: 'Fighting the tears hard, or telling yourself off for having them.',
    l: ['listen-ask', 'Later, talk to someone you trust: \u201cCan I tell you about today? I just need someone to listen.\u201d'] });
  S('mistake-affected-others', 'A mistake that affected others', {
    ctx: 'You made a mistake at work or at home, and someone else was affected.',
    feel: 'guilt shame embarrassment',
    cue: 'The urge to hide it, or a wave of \u201cI\u2019m useless\u201d.',
    f: ['action-not-self', 'Name the action, not yourself: \u201cI sent the wrong file.\u201d What is the first fix?'],
    fb: ['kind-words', '\u201cI made a mistake. I can repair what\u2019s repairable.\u201d'],
    w: 'Hiding it, or apologising again and again without fixing anything.',
    l: ['repair', 'Repair it: what happened, the fix, and what would help.'],
    script: 'I sent the wrong file this morning. I\u2019ve sent the right one now, and I\u2019ll double-check before sending in future. Is there anything else you need from me?' });
  S('cant-switch-off', 'Can\u2019t switch off after work', {
    ctx: 'Work is over, but your mind is still in it.', pl: 'h',
    feel: 'tired-wired replaying time-pressure',
    cue: 'Checking email on the sofa \u201cjust once\u201d.',
    f: ['worry-later', 'Write tomorrow\u2019s first task in one line, then say: \u201cWork, tomorrow at nine.\u201d'],
    fb: ['transition', 'Make a quiet doorway: change your clothes, wash your hands with warm water, sit for a few minutes.'],
    joy: ['absorb', 'Something absorbing with an end: one episode, one chapter, one game.'],
    w: 'Checking email on the sofa.',
    l: ['if-then', 'Plan a shutdown routine: \u201cIf it\u2019s 6 p.m., I\u2019ll write tomorrow\u2019s first task and close the laptop.\u201d'] });
  S('after-party', 'After a big social event', {
    ctx: 'You have come home from a party, wedding or big gathering feeling drained or flat.', pl: 'h',
    feel: 'social-exhaustion letdown replaying',
    cue: 'Replaying conversations on the way home.',
    f: ['lie-back', 'Rest for ten minutes. Nothing required.'],
    fb: ['turn-down', 'Dim the lights and turn the sound down.'],
    w: 'Replaying every conversation for things you said wrong.',
    l: ['say-need', 'Protect tomorrow: \u201cI\u2019m having a quiet day tomorrow.\u201d'] });
  S('line-crossed', 'Someone crossed a line', {
    ctx: 'Someone said or did something that wasn\u2019t okay with you.',
    feel: 'boundary disrespected rage',
    cue: 'A jolt of \u201cno\u201d, then doubting whether you are allowed to mind.',
    f: ['name-it', 'Name it: \u201cThat crossed a line for me.\u201d There is no need to argue yourself out of it.'],
    fb: ['pause-send', 'If you want to reply right now, take your thumb off Send and decide what you need.'],
    w: 'Telling yourself it doesn\u2019t matter, or explaining it away.',
    l: ['say-need', 'Say it in one sentence: \u201cI\u2019m not okay with ___. I need ___.\u201d'],
    script: 'I wasn\u2019t okay with that. Next time, please ask me first.',
    safety: 'If you feel unsafe with this person, skip the conversation: leave and get help.' });
  S('deadline-crunch', 'A deadline crunch', {
    ctx: 'Too many deadlines at once, and not enough hours.', pl: 'w',
    feel: 'time-pressure too-many perfectionism',
    cue: 'Opening five tasks and finishing none.',
    f: ['first-move', 'Pick the most important task and do its first physical move.'],
    fb: ['good-enough', 'Decide what good enough looks like for each task, and aim there.'],
    w: 'Switching every few minutes, skipping meals, or working all night.',
    l: ['ask-help', 'Ask about priorities instead of silently doing everything.'],
    script: 'I can get A done by Friday or B by Friday, but not both well. Which matters more?' });
  S('new-city', 'Alone in a new city', {
    ctx: 'You have moved for work or study, and the evenings feel empty.', pl: 'h',
    feel: 'homesick lonely missing',
    cue: 'Another evening in your room with home on the screen.',
    f: ['warm-hold', 'Make something warm and familiar: a drink, or a dish from home.'],
    fb: ['parallel', 'Spend an hour near people without needing to talk: a caf\u00e9, a library, a park.'],
    w: 'Staying in every evening, watching home from a distance.',
    l: ['values-step', 'Pick one regular thing here: a class, a running group, a caf\u00e9 you go back to.'] });
  S('anniversary', 'An anniversary of a loss', {
    ctx: 'It is the birthday or anniversary of someone who died, or of another loss.',
    feel: 'grief missing nostalgia',
    cue: 'The date on your phone, and a heaviness before you remember why.',
    f: ['allow-grief', 'Say their name. Let the sadness be its size. Comfort or a short, welcome distraction are both fine.'],
    fb: ['voice-comfort', 'Put on something familiar and comforting.'],
    w: 'Being expected to be fine, or being told to look on the bright side.',
    l: ['ask-company', 'Let someone know: \u201cIt\u2019s the anniversary today. Could you check in on me later?\u201d'],
    script: 'It\u2019s the anniversary today. Could you check in on me later?' });
  S('presentation', 'Before a presentation', {
    ctx: 'You are about to present to a group.', pl: 'w',
    feel: 'performance anticipatory impostor',
    cue: 'Re-reading your slides for the fifth time.',
    f: ['first-move', 'Say your first sentence once, slowly, in your head or under your breath.'],
    fb: ['unclench', 'Jaw, shoulders, hands. Then find one friendly face in the room.'],
    joy: ['look-forward', 'Pick the part you are most glad to share.'],
    w: 'Rewriting the slides at the last minute.',
    l: ['friend-view', 'Afterwards: what went fine, and one thing to practise.'] });
})(TAFB.S);
