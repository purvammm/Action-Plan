(function (X) {
  X('irritable', 'anger', 'Irritability', {
    aka: 'irritated, snappy, short-tempered, cranky, everything annoys me, chidchida, chidchidapan',
    n: 'A short fuse. Small sounds and requests feel like too much.',
    t: '\u201cWhy can\u2019t everyone just leave me alone?\u201d',
    u: 'Snap, sigh loudly, or push people away.',
    need: 'Less input, and possibly food, rest or a break.',
    f: ['needs-check', 'Check hunger, sleep, heat and noise first. Irritability often rides on an ordinary need.'],
    fb: ['turn-down', 'Lower one input: volume, brightness, or step away from the noise for a minute.'],
    w: 'Pushing through while hungry or tired, or taking it out on whoever is nearest.',
    l: ['say-need', 'If something specific is grating, say it calmly later: \u201cI need a quiet half hour after work.\u201d'],
    en: 'high', dir: 'calm', nd: 'space fuel rest', kin: 'frustration missed-meal' });
  X('frustration', 'anger', 'Frustration', {
    aka: 'frustrated, blocked, nothing is working, stuck on this, fed up',
    n: 'Tension, a hot face, the urge to slam something or quit.',
    t: '\u201cThis should be working by now.\u201d',
    u: 'Force it, give up, or blame someone.',
    need: 'A short pause, then a different angle on the block.',
    f: ['change-room', 'Step away from the thing that won\u2019t work for two minutes. Come back to a different seat or view.'],
    fb: ['gentle-sitcom', 'If it is a small annoyance, picture the scene in a gentle sitcom. What would the narrator say?'],
    w: 'Trying the same thing harder and faster.',
    l: ['ask-help', 'Ask for a fresh pair of eyes: \u201cCould you look at this for two minutes? I\u2019ve got stuck.\u201d'],
    en: 'high', dir: 'unstuck', nd: 'space perspective', solv: 1, kin: 'irritable rage' });
  X('rage', 'anger', 'Rage', {
    aka: 'furious, livid, so angry, seeing red, boiling, gussa, bahut gussa, very angry, fuming',
    n: 'Heat, a clenched jaw and fists, racing thoughts, the urge to hit back.',
    t: '\u201cThey can\u2019t get away with this.\u201d',
    u: 'Shout, send something cutting, or hit something.',
    need: 'To cool down before any reply, and to stay safe.',
    f: ['pause-send', 'Take your thumb off Send. Rest your hands. Decide what you want clarified.'],
    fb: ['change-room', 'Leave the room for a few minutes if you can, and walk slowly rather than fast.'],
    w: 'Venting by hitting things, a hard run while replaying it, or replying right now.',
    l: ['say-need', 'When you are calmer, decide whether this was a boundary issue. If it was, say it in one sentence.'],
    en: 'high', dir: 'calm', nd: 'steady control safety', avoid: 'easy-walk rhythm gentle-sitcom second-reading facts-forecasts new-route', kin: 'frustration indignation',
    why: 'Calming activities reduced anger on average, while arousing ones such as hitting a bag or jogging did not (kjaervik2024).' });
  X('resentment', 'anger', 'Resentment', {
    aka: 'bitter, holding a grudge, it keeps bothering me, unfair for so long, keeping score',
    n: 'An old irritation that flares each time you see them or think of it.',
    t: '\u201cThey always get away with it, and I\u2019m always the one who gives.\u201d',
    u: 'Replay it, keep score, or go cold on them.',
    need: 'To decide whether to raise it, change it, or put it down for now.',
    f: ['name-it', 'Name it precisely: \u201cThis is resentment about always doing the dishes.\u201d A specific name can make it smaller.'],
    fb: ['values-step', 'What matters to you here, such as fairness or rest? Pick one tiny action that protects it.'],
    w: 'Silent score-keeping, or one huge confrontation about everything at once.',
    l: ['say-need', 'Raise one specific thing: \u201cI\u2019d like us to split the cooking. Can we talk about it on Sunday?\u201d'],
    en: 'mixed', dir: 'speak', nd: 'expression control', solv: 1, kin: 'boundary' });
  X('indignation', 'anger', 'Indignation', {
    aka: 'outraged, that\u2019s unfair, injustice, how dare they, offended',
    n: 'A hot sense of wrongness, often about something done to others or to you.',
    t: '\u201cThat is simply not right.\u201d',
    u: 'Argue online, rant, or keep reading about it.',
    need: 'To turn the energy into something useful, or to step away from it.',
    f: ['phone-down', 'If it came from a screen, put the phone face down for three minutes and look at something far away.'],
    fb: ['values-step', 'Which value is this touching: fairness, safety, honesty? Pick one tiny action that serves it.'],
    w: 'Reading more and more about it, or arguing with strangers.',
    l: ['if-then', 'Pick one useful step, such as a donation, a letter or a conversation, and plan when you will do it.'],
    en: 'high', dir: 'speak', nd: 'meaning expression', kin: 'rage' });
  X('boundary', 'anger', 'A crossed boundary', {
    aka: 'they crossed a line, not okay with that, overstepped, ignored my no, disrespected my boundary',
    n: 'A jolt of \u201cno\u201d, often followed by doubt about whether you are allowed to mind.',
    t: '\u201cAm I overreacting? But that wasn\u2019t okay.\u201d',
    u: 'Swallow it, or explode later.',
    need: 'Permission to take it seriously, and words for it.',
    f: ['name-it', 'Name it: \u201cThat crossed a line for me.\u201d You don\u2019t need to argue the case with yourself first.'],
    fb: ['kind-words', '\u201cIt makes sense that this bothered me. I\u2019m allowed to have limits.\u201d'],
    w: 'Talking yourself out of it, or explaining away something that really wasn\u2019t okay.',
    l: ['say-need', 'Say it in one sentence when you are ready: \u201cI\u2019m not okay with my messages being read. Please ask first.\u201d'],
    en: 'high', dir: 'speak', nd: 'expression control', solv: 1, avoid: 'second-reading gentle-sitcom', kin: 'disrespected resentment' });
  X('disrespected', 'anger', 'Feeling disrespected', {
    aka: 'they ignored me, talked over me, belittled, condescending, insulted, looked down on',
    n: 'A hot face or a cold drop, replaying the tone or the look.',
    t: '\u201cThey think I don\u2019t matter.\u201d',
    u: 'Hit back, or go quiet and stew.',
    need: 'To steady yourself, then decide whether it needs saying.',
    f: ['hands-rest', 'Rest your hands, notice one sound, and give yourself a moment before you respond.'],
    fb: ['second-reading', 'Keep what is true, and check one other reading: \u201cThey were rushed and rude\u201d rather than \u201cI don\u2019t matter.\u201d'],
    w: 'Deciding what it says about your worth, or answering in the heat of it.',
    l: ['say-need', 'If it keeps happening: \u201cI\u2019d like to finish my point. Can I have a minute?\u201d'],
    en: 'high', dir: 'speak', nd: 'steady expression', kin: 'humiliation boundary' });
  X('powerless', 'anger', 'Feeling powerless', {
    aka: 'helpless, nothing I can do, out of my control, can\u2019t change it',
    n: 'Frustration sinking into flatness; you keep pushing against something that won\u2019t move.',
    t: '\u201cNothing I do makes any difference.\u201d',
    u: 'Give up completely, or fight everything at once.',
    need: 'To find the small part you can influence, and to rest around the rest.',
    f: ['finish-small', 'Finish one tiny thing that is in your control, like a reply or a cup, to feel your hands on something.'],
    fb: ['let-be', 'Make room for the frustration for a minute instead of fighting it.'],
    w: 'Spending all your energy on the part you can\u2019t change.',
    l: ['ask-help', 'Ask who else has influence here: \u201cWho could help me change this, even a little?\u201d'],
    en: 'mixed', dir: 'unstuck', nd: 'control', kin: 'trapped' });
})(TAFB.X);
