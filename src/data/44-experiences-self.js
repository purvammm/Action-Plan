(function (X) {
  X('embarrassment', 'self', 'Embarrassment', {
    aka: 'embarrassed, awkward, cringe, I said something stupid, sharam aa rahi hai',
    n: 'A hot face, wanting to disappear, replaying the moment.',
    t: '\u201cEveryone saw that.\u201d',
    u: 'Hide, over-apologise, or replay it all evening.',
    need: 'To let the heat fade and keep it in proportion.',
    f: ['gentle-sitcom', 'If it was a small slip, picture it as a scene in a gentle sitcom. What would the kind narrator say?'],
    fb: ['friend-view', 'If a friend did this, what would you tell them? Probably: \u201cHonestly, nobody will remember that by Friday.\u201d'],
    w: 'Replaying it all evening, or apologising again and again.',
    l: ['repair', 'If it affected someone, one light line is enough: \u201cSorry about earlier, I got my words in a tangle.\u201d'],
    en: 'high', dir: 'calm', nd: 'perspective', kin: 'humiliation shame' });
  X('humiliation', 'self', 'Humiliation', {
    aka: 'humiliated, put down in public, made a fool of, belittled in front of others',
    n: 'A crushing, exposed feeling, often with anger underneath.',
    t: '\u201cThey made me look small.\u201d',
    u: 'Withdraw completely, or retaliate.',
    need: 'Safety and dignity first. Whether to respond can come later.',
    f: ['feet-anchor', 'Feet down, one sight, one sound. You are still here, and still yourself.'],
    fb: ['kind-words', '\u201cThat was humiliating, and I didn\u2019t deserve to be treated that way.\u201d'],
    w: 'Believing their version of you, or retaliating in the moment.',
    l: ['say-need', 'Later, decide whether to name it: \u201cI wasn\u2019t okay with how you spoke to me in that meeting.\u201d'],
    en: 'high', dir: 'calm', nd: 'steady kindness expression', avoid: 'gentle-sitcom second-reading', kin: 'embarrassment disrespected' });
  X('shame', 'self', 'Shame', {
    aka: 'ashamed, I\u2019m a bad person, I\u2019m useless, worthless, I hate myself, sharminda, bekaar',
    n: 'A sinking, shrinking feeling; wanting to hide; hard to look at people.',
    t: '\u201cI\u2019m useless.\u201d',
    u: 'Hide, withdraw, or punish yourself.',
    need: 'To shrink the problem back to an action, with some kindness.',
    f: ['action-not-self', 'Say what needs changing without describing yourself: \u201cOne figure in the report needs checking.\u201d What would you check first?'],
    fb: ['kind-words', '\u201cI made a mistake. That makes me human, not useless.\u201d If you are too upset to work, pause first.'],
    w: 'Hiding the mistake, or making a long list of everything wrong with you.',
    l: ['repair', 'If someone was affected, name what happened, the fix, and what would help.'],
    en: 'low', dir: 'calm', nd: 'kindness repair', avoid: 'gentle-sitcom borrow-smile', kin: 'guilt self-disgust',
    why: 'Shame targets the whole self and tends to go with hiding; guilt about a specific act tends to go with repair (tangney2007).' });
  X('guilt', 'self', 'Guilt for a specific action', {
    aka: 'guilty, I feel bad about what I did, I hurt them, I messed up',
    n: 'A nagging discomfort tied to something you did or didn\u2019t do.',
    t: '\u201cI shouldn\u2019t have done that.\u201d',
    u: 'Avoid the person, or over-apologise.',
    need: 'To repair what you can, then let the guilt do its job and leave.',
    f: ['repair', 'Name what you did, say the fix, and ask what would help.'],
    fb: ['kind-words', '\u201cI care because I got this wrong. I can fix what\u2019s fixable.\u201d'],
    w: 'Avoiding them for days, or punishing yourself instead of repairing.',
    l: ['if-then', 'Plan the repair: \u201cIf it\u2019s lunchtime tomorrow, I\u2019ll call her and apologise.\u201d'],
    en: 'mixed', dir: 'speak', nd: 'repair', solv: 1, kin: 'shame regret' });
  X('regret', 'self', 'Regret', {
    aka: 'regret, I wish I had, I should have, missed chance, if only',
    n: 'Replaying a choice and imagining the other path.',
    t: '\u201cIf only I had\u2026\u201d',
    u: 'Replay it on a loop, or beat yourself up.',
    need: 'To take the lesson, if there is one, and let the rest rest.',
    f: ['friend-view', 'What would you tell a friend who made this choice with what they knew at the time?'],
    fb: ['values-step', 'What does the regret show you matters? Pick one tiny action that fits it now.'],
    w: 'Replaying the other path in more and more detail.',
    l: ['if-then', 'If there is something you can still do, plan when: \u201cIf it\u2019s Saturday, I\u2019ll email them.\u201d'],
    en: 'low', dir: 'unstuck', nd: 'perspective meaning', kin: 'what-if guilt' });
  X('self-disgust', 'self', 'Self-disgust', {
    aka: 'disgusted with myself, gross, I hate my body, I can\u2019t stand myself',
    n: 'A recoil from yourself, sometimes about your body or a habit.',
    t: '\u201cI\u2019m disgusting.\u201d',
    u: 'Hide, avoid mirrors, or punish yourself.',
    need: 'Gentleness, and distance from the harsh voice.',
    f: ['step-back', '\u201cI\u2019m having the thought that I\u2019m disgusting.\u201d Let it be a thought rather than a fact.'],
    fb: ['warm-hold', 'Hold something warm, or wrap yourself in a blanket. Let your body be looked after.'],
    w: 'Punishing exercise, skipping meals, or long mirror checks.',
    l: ['ask-help', 'If this is frequent, or affects eating or self-care, talk to a doctor or Tele-MANAS.'],
    en: 'low', dir: 'calm', nd: 'kindness perspective', avoid: 'gentle-sitcom borrow-smile easy-walk', safety: 'support', kin: 'shame harsh-self-talk' });
  X('harsh-self-talk', 'self', 'Harsh self-talk', {
    aka: 'inner critic, beating myself up, talking down to myself, I\u2019m so stupid',
    n: 'A running commentary of criticism, often in someone else\u2019s tone.',
    t: '\u201cYou idiot. You always do this.\u201d',
    u: 'Argue with it, or obey it.',
    need: 'To step back from the voice and hear a kinder one.',
    f: ['step-back', '\u201cI\u2019m having the thought that I\u2019m an idiot.\u201d Notice whose voice it sounds like.'],
    fb: ['friend-view', 'Answer as a good friend would, using your name: \u201cRavi, you\u2019re tired, not stupid.\u201d'],
    w: 'Repeating big affirmations you don\u2019t believe, or trying to win the argument.',
    l: ['kind-words', 'Pick one believable kind sentence for next time, and keep it in your kit.'],
    en: 'mixed', dir: 'calm', nd: 'perspective kindness', kin: 'shame inadequate' });
  X('inadequate', 'self', 'Feeling inadequate', {
    aka: 'not good enough, I\u2019m not enough, everyone is better than me, not capable',
    n: 'A heavy sense of falling short, measured against other people.',
    t: '\u201cI\u2019m just not good enough.\u201d',
    u: 'Give up, or overwork to prove yourself.',
    need: 'A realistic view of where you are, and one doable step.',
    f: ['first-move', 'Pick one task in front of you, find its first physical move, and do just that.'],
    fb: ['kind-words', '\u201cI\u2019m still learning this. That\u2019s allowed.\u201d'],
    w: 'Comparing yourself with the best person you know, in every area at once.',
    l: ['ask-help', 'Ask someone you trust for honest feedback on one specific thing.'],
    en: 'low', dir: 'unstuck', nd: 'control kindness', kin: 'impostor comparison' });
  X('impostor', 'self', 'Impostor feelings', {
    aka: 'impostor syndrome, feel like a fraud, they\u2019ll find out, I don\u2019t deserve this, I just got lucky',
    n: 'Success that feels borrowed, and dread of the moment you are found out.',
    t: '\u201cSooner or later they\u2019ll realise I don\u2019t belong here.\u201d',
    u: 'Over-prepare, avoid speaking up, or turn down opportunities.',
    need: 'A fair look at the evidence, and a way to keep going anyway.',
    f: ['facts-forecasts', 'What have you actually done to get here? What are you predicting? Keep both, labelled.'],
    fb: ['step-back', '\u201cI\u2019m having the thought that I\u2019m a fraud.\u201d A thought is not a job review.'],
    w: 'Turning down chances, or working all night so no one finds out.',
    l: ['if-then', 'Plan one small way to show up: \u201cIf it\u2019s Monday\u2019s meeting, I\u2019ll make one comment.\u201d'],
    en: 'high', dir: 'unstuck', nd: 'perspective plan', kin: 'inadequate performance' });
})(TAFB.X);
