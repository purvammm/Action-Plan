(function (X) {
  X('lonely', 'belong', 'Loneliness', {
    aka: 'lonely, alone, no one to talk to, isolated, akela, akelapan, nobody cares',
    n: 'An empty ache; the phone feels quiet, and everyone else seems to have someone.',
    t: '\u201cNo one would notice if I disappeared.\u201d',
    u: 'Withdraw, or scroll through other people\u2019s lives.',
    need: 'A little real connection, or comfort that doesn\u2019t depend on a reply.',
    f: ['no-reply-msg', 'Send something light to someone safe, then put the phone down. Sending it is the whole task.'],
    fb: ['voice-comfort', 'Put on one familiar, comforting voice, then set the phone aside.'],
    w: 'Scrolling other people\u2019s highlights, or waiting by the phone.',
    l: ['ask-company', '\u201cHave a few minutes to talk tomorrow? I\u2019d love some company.\u201d Then plan something regular, such as a weekly call or class.'],
    en: 'low', dir: 'connect', nd: 'company comfort', kin: 'social-exhaustion lonely-drained' });
  X('invisible', 'belong', 'Feeling invisible in a group', {
    aka: 'ignored in the group, no one listens to me, left out of the conversation, talked over',
    n: 'Standing at the edge, your comments sliding past, a smile you have to hold.',
    t: '\u201cI don\u2019t matter here.\u201d',
    u: 'Go quiet, leave early, or try too hard.',
    need: 'One small point of connection, or permission to step out.',
    f: ['small-hello', 'Turn to one person and ask one small question: \u201cHow do you know everyone?\u201d'],
    fb: ['change-room', 'Step out for a few minutes: get a drink, go to a window, then decide whether to stay.'],
    w: 'Deciding it says something final about you.',
    l: ['exit-plan', 'Next time, plan an exit time and one person to talk to.'],
    en: 'mixed', dir: 'connect', nd: 'company', kin: 'excluded lonely' });
  X('rejected', 'belong', 'Rejection', {
    aka: 'rejected, turned down, they said no, not chosen, ghosted',
    n: 'A sharp sting, then replaying what you said or did.',
    t: '\u201cThere\u2019s something wrong with me.\u201d',
    u: 'Hide, attack yourself, or chase them for an explanation.',
    need: 'Kindness towards yourself, and someone who listens well.',
    f: ['kind-words', '\u201cThis really stings, and it makes sense that it does.\u201d'],
    fb: ['listen-ask', 'If someone safe is around: \u201cCan I tell you about something? I just need you to listen.\u201d'],
    w: 'Reading it as a verdict on your whole self.',
    l: ['friend-view', 'Later, look back as a friend would: what does this tell you, and what doesn\u2019t it?'],
    en: 'mixed', dir: 'connect', nd: 'kindness company', kin: 'excluded heartbreak',
    why: 'Being listened to attentively lowered loneliness straight after people shared a rejection (itzchakov2023).' });
  X('excluded', 'belong', 'Being left out', {
    aka: 'left out, not invited, excluded, they went without me, saw photos without me, fomo',
    n: 'A drop when you see the photos or hear about plans you weren\u2019t part of.',
    t: '\u201cThey don\u2019t want me around.\u201d',
    u: 'Keep looking at the photos, or cut them off.',
    need: 'To stop the sting spreading, then find out what actually happened.',
    f: ['phone-down', 'Put the photos away, face down, for three minutes. Look at something far away.'],
    fb: ['second-reading', 'Keep the hurt, and check one other reading: maybe it was a small, last-minute plan.'],
    w: 'Studying every photo, or deciding they all dislike you.',
    l: ['ask-company', 'Make the next plan yourself: \u201cWant to get food on Thursday?\u201d'],
    en: 'mixed', dir: 'connect', nd: 'company perspective', kin: 'invisible rejected' });
  X('jealousy', 'belong', 'Jealousy', {
    aka: 'jealous, afraid of losing them, threatened by someone, insecure in my relationship',
    n: 'A tight, watchful feeling about someone you care about and a possible rival.',
    t: '\u201cThey\u2019ll choose them over me.\u201d',
    u: 'Check their phone or profile, quiz them, or pull away first.',
    need: 'Steadiness, and honest information rather than guesses.',
    f: ['facts-forecasts', 'What actually happened? What are you predicting? Find one other believable explanation.'],
    fb: ['phone-down', 'Put the phone down for three minutes instead of checking their profile.'],
    w: 'Checking, snooping or accusing.',
    l: ['say-need', 'If it keeps coming up, say it calmly: \u201cI\u2019ve been feeling insecure lately. Can we talk about it?\u201d'],
    en: 'high', dir: 'calm', nd: 'steady clarity', kin: 'envy distrust' });
  X('envy', 'belong', 'Envy', {
    aka: 'envious, I want what they have, why not me, salty',
    n: 'A pinch when someone has the thing you want: the job, the house, the ease.',
    t: '\u201cWhy them and not me?\u201d',
    u: 'Belittle them, or belittle yourself.',
    need: 'To notice what the envy says you want, without the comparison.',
    f: ['name-it', 'Name it: \u201cThis is envy. I want what they have.\u201d It is information about what you want.'],
    fb: ['phone-down', 'If it came from a feed, put the phone down for three minutes.'],
    w: 'Scrolling for more comparisons, or deciding you are a failure.',
    l: ['if-then', 'Turn the want into one step: \u201cIf it\u2019s Saturday morning, then I\u2019ll spend 30 minutes on my portfolio.\u201d'],
    en: 'mixed', dir: 'unstuck', nd: 'meaning plan', kin: 'jealousy comparison' });
  X('comparison', 'belong', 'Social comparison (\u201ceveryone is ahead\u201d)', {
    aka: 'everyone is ahead, falling behind, behind in life, comparing myself, others are doing better, peers are ahead',
    n: 'A sinking feeling after someone\u2019s news, and a quick mental tally of your own life.',
    t: '\u201cI\u2019m falling behind.\u201d',
    u: 'Keep scrolling for more, or abandon your plans for the evening.',
    need: 'To step out of the scroll, enjoy something now, and take one step on your own path.',
    f: ['phone-down', 'Put the phone face down for three minutes and look at something far away.'],
    fb: ['song-peak', 'Play the best ten seconds of a song you love in your head. Which instrument comes in first?'],
    w: 'Comparing your behind-the-scenes with other people\u2019s highlights, one post after another.',
    l: ['if-then', 'Pick one step for tomorrow: \u201cIf it\u2019s 9 a.m., then I\u2019ll update one section of my CV.\u201d'],
    en: 'mixed', dir: 'joy', nd: 'space fun plan', kin: 'envy happy-sad', loop: 'promotion',
    why: 'Comparing upward mostly lowers how people rate themselves and how they feel (gerber2018).' });
  X('distrust', 'belong', 'Distrust', {
    aka: 'can\u2019t trust them, suspicious, feel lied to, something\u2019s off with them',
    n: 'Watchfulness, reading between the lines, holding back.',
    t: '\u201cThey\u2019re not being straight with me.\u201d',
    u: 'Investigate, test them, or shut down.',
    need: 'Clear information, and a way to protect yourself without spiralling.',
    f: ['facts-forecasts', 'What do you actually know? What are you guessing? Keep both, but label them.'],
    fb: ['feet-anchor', 'Feet down, one sight, one sound. You don\u2019t have to solve this in the next minute.'],
    w: 'Checking up on them in secret, or ignoring real warning signs.',
    l: ['ask-clarify', 'Ask one direct question: \u201cI\u2019m confused about what happened on Friday. Can you walk me through it?\u201d'],
    en: 'high', dir: 'calm', nd: 'clarity safety', solv: 1, kin: 'jealousy' });
  X('hurt-conflict', 'belong', 'Hurt after conflict', {
    aka: 'after an argument, we fought, they said something hurtful, upset after a fight, jhagda',
    n: 'Replaying the words, a heavy chest, maybe tears or a hot face.',
    t: '\u201cHow could they say that?\u201d',
    u: 'Send a long message now, or go silent for days.',
    need: 'To settle first, then decide what the relationship needs.',
    f: ['hands-rest', 'Let your hands rest, notice one sound, and wait before replying.'],
    fb: ['listen-ask', 'Talk to someone outside the argument: \u201cI don\u2019t need advice, I just need to say it out loud.\u201d'],
    w: 'Replying while upset, or replaying the worst line on repeat.',
    l: ['repair', 'When you are calmer, open the door: \u201cI didn\u2019t like how that went. Can we try again tomorrow?\u201d'],
    en: 'mixed', dir: 'calm', nd: 'steady repair', kin: 'angry-hurt' });
})(TAFB.X);
