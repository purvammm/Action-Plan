(function (X) {
  X('boredom', 'low', 'Boredom', {
    aka: 'bored, nothing to do, restless and bored, uninterested, bore ho raha hai, so boring',
    n: 'Restless and under-stimulated; time drags and nothing appeals.',
    t: '\u201cThis is so tedious.\u201d',
    u: 'Snack, scroll, or pick at things.',
    need: 'Something interesting or playful, not rest.',
    f: ['colour-hunt', 'Pick a colour, find three things in it, and give the strangest one a ridiculous name.'],
    fb: ['easy-walk', 'If you can, walk somewhere slightly new for a few minutes and notice one thing you have never noticed before.'],
    w: 'Endless scrolling that leaves you flatter.',
    l: ['new-route', 'Do one ordinary thing differently today, or plan something new for the weekend.'],
    en: 'mixed', dir: 'joy', nd: 'fun energy', kin: 'fatigue apathy' });
  X('apathy', 'low', 'Apathy', {
    aka: 'don\u2019t care, can\u2019t be bothered, nothing matters, unmotivated, mann nahi lag raha, kuch karne ka mann nahi',
    n: 'Flat and unmotivated; nothing seems worth the effort.',
    t: '\u201cWhat\u2019s the point of anything?\u201d',
    u: 'Do nothing and wait to feel like it.',
    need: 'A tiny action before the motivation arrives.',
    f: ['finish-small', 'Finish one tiny thing, such as washing one cup. You don\u2019t need to feel like it first.'],
    fb: ['seated-stretch', 'Roll your shoulders, reach up, and circle your ankles.'],
    w: 'Waiting to feel motivated before doing anything.',
    l: ['look-forward', 'Plan one small thing for tomorrow. If nothing has felt worthwhile for two weeks or more, talk to a doctor or Tele-MANAS.'],
    en: 'low', dir: 'energy', nd: 'energy control', avoid: 'warm-memory', kin: 'low-mood boredom' });
  X('brain-fog', 'low', 'Brain fog', {
    aka: 'foggy, can\u2019t think, slow brain, mentally tired, can\u2019t concentrate',
    n: 'Thinking is slow and effortful, and words won\u2019t come.',
    t: '\u201cWhy can\u2019t I think straight?\u201d',
    u: 'Push harder, or give up for the day.',
    need: 'A break, water or food, and simpler tasks for now.',
    f: ['needs-check', 'Check water, food, sleep and screen time. Fix the easiest one.'],
    fb: ['phone-down', 'A three-minute screen break, eyes on something far away.'],
    w: 'Pushing through hard tasks without a break.',
    l: ['good-enough', 'Pick the simplest version of today\u2019s work. If the fog lasts for weeks, see a doctor.'],
    en: 'low', dir: 'energy', nd: 'rest fuel', kin: 'fatigue poor-sleep' });
  X('fatigue', 'low', 'Fatigue', {
    aka: 'exhausted, tired, worn out, drained, no energy, bas thak gaya, thak gayi, thakaan, so tired',
    n: 'Heavy limbs; everything takes effort and you want to lie down.',
    t: '\u201cI can\u2019t do one more thing.\u201d',
    u: 'Push through, or collapse in front of a screen.',
    need: 'Real rest, without having to earn it.',
    f: ['lie-back', 'Rest for ten minutes. You don\u2019t need to earn it.'],
    fb: ['transition', 'If you have just finished work, make a quiet doorway: change your clothes, wash your face, sit with no input.'],
    w: 'Lively plans that need energy you don\u2019t have, or late-night scrolling.',
    l: ['say-need', 'If it has been building for days, protect one evening: \u201cI\u2019m staying in tonight to rest.\u201d'],
    en: 'low', dir: 'calm', nd: 'rest', kin: 'boredom tired-wired' });
  X('numb', 'low', 'Numbness', {
    aka: 'numb, can\u2019t feel anything, blank, feel nothing',
    n: 'Little or no feeling, even about things that used to matter.',
    t: '\u201cI should feel something, but I don\u2019t.\u201d',
    u: 'Look for something intense, or switch off further.',
    need: 'Gentle contact with your senses, without forcing feelings.',
    f: ['savour-small', 'Find one small sensation: warm water on your hands, a strong taste, a soft texture. Just notice it.'],
    fb: ['seated-stretch', 'Move a little in your seat and notice what your body feels.'],
    w: 'Seeking risky or intense experiences just to feel something.',
    l: ['ask-help', 'If numbness lasts, or you feel disconnected from your life, talk to a doctor or Tele-MANAS.'],
    en: 'low', dir: 'energy', nd: 'comfort energy', avoid: 'warm-memory', safety: 'support', kin: 'emptiness detached' });
  X('emptiness', 'low', 'Emptiness', {
    aka: 'empty, hollow, void, missing something, life feels empty',
    n: 'A hollow feeling, as if something important is missing.',
    t: '\u201cThere\u2019s nothing inside me.\u201d',
    u: 'Fill it with food, screens or busyness.',
    need: 'A small sense of meaning or connection.',
    f: ['values-step', 'Name one thing that has mattered to you, and take one tiny step towards it today.'],
    fb: ['caring-voice', 'Imagine someone who is on your side seeing you now. What would they say?'],
    w: 'Filling it with whatever is nearest.',
    l: ['ask-help', 'If the emptiness lasts for weeks, talk to a doctor or Tele-MANAS.'],
    en: 'low', dir: 'connect', nd: 'meaning company', avoid: 'warm-memory', safety: 'support', kin: 'numb lonely' });
  X('detached', 'low', 'Feeling detached', {
    aka: 'unreal, spaced out, disconnected, like I\u2019m watching myself, far away',
    n: 'The world or yourself feels distant, flat or dreamlike.',
    t: '\u201cThis doesn\u2019t feel real.\u201d',
    u: 'Withdraw, or panic about the feeling itself.',
    need: 'To feel the here and now through your senses.',
    f: ['feet-anchor', 'Press your feet down, name one sight and one sound, and notice the seat holding you.'],
    fb: ['warm-hold', 'Hold something warm and notice the temperature in your hands.'],
    w: 'Lots of caffeine, skipped sleep, or scaring yourself about what it means.',
    l: ['ask-help', 'If this happens often or lasts, talk to a doctor. Get urgent help if it comes with sudden confusion or you feel unsafe.'],
    en: 'low', dir: 'calm', nd: 'steady safety', safety: 'support', kin: 'numb' });
  X('stuck', 'low', 'Feeling stuck', {
    aka: 'stuck, going nowhere, in a rut, same every day, can\u2019t move forward',
    n: 'Days blur together; you know what you want, but nothing moves.',
    t: '\u201cNothing ever changes.\u201d',
    u: 'Make huge plans, or give up on plans.',
    need: 'One small change you can feel.',
    f: ['new-route', 'Do one ordinary thing differently today: another route, another seat.'],
    fb: ['first-move', 'Pick one thing you want to move, and do only its first physical step.'],
    w: 'Waiting for a big breakthrough before doing anything.',
    l: ['if-then', 'Plan one weekly step: \u201cIf it\u2019s Saturday morning, then I\u2019ll spend 30 minutes on it.\u201d'],
    en: 'low', dir: 'unstuck', nd: 'energy control', kin: 'cant-start apathy' });
  X('cant-start', 'low', 'Difficulty getting started', {
    aka: 'procrastinating, can\u2019t start, putting it off, avoiding the task, can\u2019t get going',
    n: 'Circling the task, doing everything else, dread building.',
    t: '\u201cI\u2019ll do it when I feel ready.\u201d',
    u: 'Do something easier, or scroll.',
    need: 'A start so small it is almost silly.',
    f: ['first-move', 'Find the first physical move, such as opening the file, and do only that.'],
    fb: ['good-enough', 'Decide what a rough first draft looks like, and aim for that.'],
    w: 'Waiting to feel like it, or making the task bigger in your head.',
    l: ['if-then', '\u201cIf it\u2019s 9 a.m. tomorrow and I\u2019ve made tea, then I\u2019ll write the title.\u201d'],
    en: 'low', dir: 'unstuck', nd: 'control plan', solv: 1, kin: 'perfectionism stuck' });
  X('discouraged', 'low', 'Feeling discouraged', {
    aka: 'discouraged, losing heart, setbacks, it\u2019s not working, want to give up',
    n: 'Energy draining away after setbacks; effort feels pointless.',
    t: '\u201cWhy bother?\u201d',
    u: 'Quit, or push harder without changing anything.',
    need: 'Some encouragement and a smaller next step.',
    f: ['kind-words', '\u201cThis is a hard stretch. I can go gently and keep going.\u201d'],
    fb: ['finish-small', 'Finish one tiny related thing to feel some traction.'],
    w: 'Judging the whole effort by one bad day.',
    l: ['realistic-hope', 'Later: what has helped before, and what is still possible?'],
    en: 'low', dir: 'energy', nd: 'kindness meaning', kin: 'hopeless stuck' });
  X('hopeless', 'low', 'Feeling hopeless', {
    aka: 'hopeless, no future, nothing will get better, want to give up, no point in living',
    n: 'A heavy certainty that things won\u2019t improve.',
    t: '\u201cNothing is ever going to get better.\u201d',
    u: 'Withdraw from everything and everyone.',
    need: 'Company, support and safety. You don\u2019t have to carry this alone.',
    f: ['ask-help', 'Tell someone you trust how you are feeling, or call Tele-MANAS on 14416 (free, 24\u00d77).'],
    fb: ['kind-words', '\u201cThis feels permanent, but feelings do shift. I only need to get through this minute.\u201d'],
    w: 'Being alone with it, alcohol or drugs, or making big decisions tonight.',
    l: ['ask-company', 'Ask someone to stay with you: \u201cI\u2019m not okay and I don\u2019t want to be alone. Can you stay with me for a while?\u201d'],
    en: 'low', dir: 'connect', nd: 'safety company', avoid: 'warm-memory went-okay gentle-sitcom borrow-smile realistic-hope second-reading facts-forecasts colour-hunt', safety: 'urgent', kin: 'discouraged low-mood' });
})(TAFB.X);
