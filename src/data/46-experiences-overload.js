(function (X) {
  X('time-pressure', 'overload', 'Time pressure', {
    aka: 'running late, deadline, not enough time, rushing, behind schedule',
    n: 'Racing thoughts, a tight chest, jumping between tasks.',
    t: '\u201cI\u2019ll never get it all done.\u201d',
    u: 'Do everything at once, or freeze.',
    need: 'One clear next task, with the rest parked.',
    f: ['first-move', 'Pick the one task that matters most now and find its first physical move.'],
    fb: ['unclench', 'Ten seconds: jaw, shoulders, hands. Then back to the one task.'],
    w: 'Switching tasks every minute, or skipping food and water.',
    l: ['ask-help', 'If it really is too much: \u201cI can do A by Friday or B by Friday. Which matters more?\u201d'],
    en: 'high', dir: 'unstuck', nd: 'control plan', solv: 1, kin: 'too-many' });
  X('too-many', 'overload', 'Too many demands', {
    aka: 'overwhelmed, too much to do, everyone needs something, stretched thin, overloaded, stressed, burnt out',
    n: 'Everything feels urgent, and you can\u2019t see where to start.',
    t: '\u201cI can\u2019t cope with all of this.\u201d',
    u: 'Say yes to everything, or shut down.',
    need: 'To get it out of your head and choose one thing.',
    f: ['turn-down', 'Lower one input: close tabs, or silence notifications for a few minutes.'],
    fb: ['first-move', 'Pick one task and do only its first physical move.'],
    w: 'Taking on one more thing to keep the peace.',
    l: ['say-need', '\u201cI can\u2019t take that on this week. I could look at it next Tuesday.\u201d'],
    en: 'high', dir: 'calm', nd: 'space control', solv: 1, kin: 'time-pressure info-overload' });
  X('sensory-overload', 'overload', 'Sensory overload', {
    aka: 'too loud, too bright, crowded, overstimulated, too much noise, everything is too much',
    n: 'Sounds and lights feel sharp; you want to cover your ears or escape.',
    t: '\u201cI need everything to stop.\u201d',
    u: 'Escape, snap, or shut down.',
    need: 'Less input, as quickly as possible.',
    f: ['turn-down', 'Turn one input down, or turn away from the busiest part of the room and cover one ear.'],
    fb: ['change-room', 'Step somewhere quieter: a corridor, a stairwell, outside.'],
    w: 'Staying in the noise to be polite, or high-volume headphones to drown it out.',
    l: ['exit-plan', 'Next time, plan a quiet break or an exit time in advance.'],
    en: 'high', dir: 'calm', nd: 'space', kin: 'noise' });
  X('info-overload', 'overload', 'Information overload', {
    aka: 'too many tabs, too much information, news overload, can\u2019t take it all in, notifications everywhere',
    n: 'Tabs, messages and news piling up; your head feels full.',
    t: '\u201cI need to keep up with all of it.\u201d',
    u: 'Read more, open more tabs, check more feeds.',
    need: 'Fewer inputs and one thing at a time.',
    f: ['turn-down', 'Close or bookmark all tabs but one, and silence notifications for twenty minutes.'],
    fb: ['phone-down', 'Phone face down for three minutes, eyes on something far away.'],
    w: 'Reading more to feel in control.',
    l: ['if-then', 'Set news or email times: \u201cIf it\u2019s 12:30, then I\u2019ll check the news once.\u201d'],
    en: 'high', dir: 'calm', nd: 'space', kin: 'too-many screen-time' });
  X('social-exhaustion', 'overload', 'Social exhaustion', {
    aka: 'peopled out, drained by people, need to be alone, socially tired, introvert hangover',
    n: 'Talking feels like effort; even nice people feel like too much.',
    t: '\u201cI just need everyone to stop talking to me.\u201d',
    u: 'Snap, hide, or keep smiling until you crash.',
    need: 'Quiet time alone, without guilt.',
    f: ['change-room', 'Step away somewhere quiet for a few minutes: the bathroom, a balcony, outside.'],
    fb: ['exit-plan', 'Choose when you\u2019ll leave, and tell one person.'],
    w: 'Forcing yourself to stay longer than you can manage.',
    l: ['say-need', 'Tell people what helps: \u201cI love seeing you. I just need a quiet evening after big weekends.\u201d'],
    en: 'low', dir: 'calm', nd: 'space rest', kin: 'lonely letdown' });
  X('interruptions', 'overload', 'Constant interruptions', {
    aka: 'keep getting interrupted, can\u2019t focus, people keep asking, no time to think',
    n: 'You start, get pulled away, and lose the thread again and again.',
    t: '\u201cI can\u2019t get anything done.\u201d',
    u: 'Give up on focus, or snap at whoever interrupts next.',
    need: 'A short protected stretch, and a way to say \u201cnot now\u201d.',
    f: ['turn-down', 'Silence notifications for twenty-five minutes and close everything but one task.'],
    fb: ['say-need', '\u201cI\u2019m in the middle of something. Can I come to you at three?\u201d'],
    w: 'Answering everything instantly.',
    l: ['if-then', 'Plan a focus block: \u201cIf it\u2019s 10 a.m., then my notifications are off until 11.\u201d'],
    en: 'high', dir: 'unstuck', nd: 'space control', solv: 1, kin: 'info-overload' });
  X('trapped', 'overload', 'Feeling trapped', {
    aka: 'trapped, stuck here, no way out, can\u2019t leave, cornered',
    n: 'A closed-in feeling about a place, a role or a situation.',
    t: '\u201cThere\u2019s no way out of this.\u201d',
    u: 'Escape suddenly, or shut down.',
    need: 'To find an exit, even a small or temporary one, and to know it exists.',
    f: ['exit-plan', 'Choose a time or a signal to leave, or step out for five minutes.'],
    fb: ['feet-anchor', 'Feet down, one sight, one sound. In this minute, you can get through.'],
    w: 'Deciding nothing can ever change.',
    l: ['ask-help', 'If you feel trapped somewhere that isn\u2019t safe, use Urgent help or contact someone you trust today.'],
    en: 'high', dir: 'through', nd: 'control space safety', safety: 'support', kin: 'powerless' });
})(TAFB.X);
