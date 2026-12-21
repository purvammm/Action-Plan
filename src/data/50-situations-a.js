/* Situations: what happened. f first move, fb fallback, joy something enjoyable now (optional),
   l later step, script words to start a conversation, vars same event with different feelings. */
TAFB.situations = [];
TAFB.S = function (id, t, o) { o.id = id; o.t = t; TAFB.situations.push(o); };
(function (S) {
  S('criticised-meeting', 'Criticised just before a meeting', {
    ctx: 'Someone criticised your work five minutes before a meeting.', pl: 'w',
    feel: 'rage shame anticipatory disrespected',
    cue: 'A hot face, a clenched jaw, and your thumb already on Reply.',
    f: ['pause-send', 'Take your thumb off Send. Rest your hands on the desk. Decide what you want clarified.'],
    fb: ['hands-rest', 'Hands still, one sound, and walk into the meeting without replying.'],
    w: 'Replying in the heat of it, or walking in having decided you are useless.',
    l: ['ask-clarify', 'After the meeting, separate useful criticism from a boundary issue. Is there one example you can learn from? Separately, was the way it was said okay with you?'],
    script: 'I want to understand the feedback. Can we go through one example after the meeting?',
    vars: [
      { e: 'rage', label: 'Furious, wanting to reply', f: ['pause-send', 'Thumb off Send, hands on the desk, and decide what you want clarified.'], why: 'Calming down before replying cools anger more than letting it out.' },
      { e: 'shame', label: 'Ashamed, thinking \u201cI\u2019m useless\u201d', f: ['action-not-self', 'Say what needs changing without describing yourself: \u201cOne figure in the report needs checking.\u201d What would you check first?'], why: 'Shame aims at the whole self; naming the specific fix brings it back to size. If you are too upset to work, pause first.' },
      { e: 'anticipatory', label: 'Anxious about the meeting', f: ['facts-forecasts', 'What was actually said? What are you predicting for the meeting? Find one other believable outcome.'], why: 'Separating the comment from your forecast stops it snowballing.' },
      { e: 'disrespected', label: 'Stung by how it was said', f: ['hands-rest', 'Hands still, one sound. Decide later whether the tone needs addressing.'], why: 'The content and the tone are two separate issues, and you can handle each on its own.' }
    ] });
  S('interview-minute', 'One minute before an interview', {
    ctx: 'You have about a minute before an interview. You are nervous but want to keep your energy.', pl: 'w', time: '1m',
    feel: 'performance anticipatory impostor',
    cue: 'A fast heart, a dry mouth, and your first answer going blank.',
    f: ['first-move', 'Leave the nerves alone for a moment. Say the first sentence of your introduction once, slowly. Silent version: say it in your head, word by word.'],
    fb: ['look-forward', 'Pick one project you are glad to talk about and picture saying its first line.'],
    joy: ['borrow-smile', 'Picture a friend\u2019s easy smile and let your face copy it slightly as you walk in.'],
    w: 'Trying to force the nerves away, or cramming new answers.',
    l: ['friend-view', 'Afterwards, look back as a friend would: what went fine, and one thing to practise.'] });
  S('bus-flat', 'Flat on the bus, wanting some delight', {
    ctx: 'You are a passenger on a bus or train, feeling flat, and you would like a little delight.', pl: 't', time: '3m',
    feel: 'boredom low-mood commute',
    cue: 'Staring at your phone without really reading it.',
    f: ['colour-hunt', 'Pick a colour. Find three things in that colour. Give the strangest one a ridiculous name. This is play.'],
    fb: ['funny-recall', 'If looking around is uncomfortable, recall the funniest line a friend said recently.'],
    joy: ['song-peak', 'Play the best ten seconds of a song in your head. No headphones needed.'],
    w: 'Scrolling for the whole journey and arriving flatter.',
    l: ['look-forward', 'Plan one small thing for when you get off: a snack, a short walk, a call.'] });
  S('lonely-night', 'Lonely at night, and no reply', {
    ctx: 'It is late. You are lonely, and the one person you want to hear from hasn\u2019t replied.', pl: 'b',
    feel: 'lonely checking lonely-drained',
    cue: 'Picking up the phone again and again.',
    f: ['voice-comfort', 'Put on one familiar, comforting voice if that feels good. When it ends, set the phone aside.'],
    fb: ['warm-hold', 'Hold something warm, or pull the covers close. Let yourself be looked after.'],
    w: 'Messaging the same person again, or scrolling until 2 a.m.',
    l: ['ask-company', 'For a different, trusted friend: \u201cHave a few minutes to talk tomorrow? I\u2019d love some company.\u201d Don\u2019t contact anyone who has asked for space or who doesn\u2019t feel safe.'],
    script: 'Have a few minutes to talk tomorrow? I\u2019d love some company.' });
  S('exhausted-after-work', 'Exhausted after work', {
    ctx: 'You have just got home, exhausted. A lively song sounds irritating.', pl: 'h',
    feel: 'fatigue boredom grief',
    cue: 'Dropping onto the sofa with the phone already in your hand.',
    f: ['transition', 'Before anything else, change your clothes or wash your face with warm water, then sit for a few minutes with no input.'],
    fb: ['lie-back', 'Rest for ten minutes. Nothing is required.'],
    w: 'A lively plan that needs energy you don\u2019t have, or scrolling until bedtime.',
    l: ['say-need', 'If evenings keep going like this, protect one: \u201cI\u2019m staying in tonight to rest.\u201d'],
    vars: [
      { e: 'fatigue', label: 'Exhausted', f: ['transition', 'A quiet doorway first: change, sit, then choose.'], why: 'When you are depleted, a lively suggestion can grate. Rest comes before anything else.' },
      { e: 'boredom', label: 'Bored rather than tired', f: ['curious-question', 'Set yourself a playful challenge: one curious question about something in the room, then look up one answer.'], why: 'Boredom is under-stimulation, so rest won\u2019t help, but something interesting might.' },
      { e: 'grief', label: 'Grieving', f: ['allow-grief', 'Let yourself miss them. Then choose comfort or a short, welcome distraction. No silver lining needed.'], why: 'Grief needs room and comfort, not a lesson or forced gratitude.' }
    ] });
  S('failed-interview', 'A failed interview', {
    ctx: 'You have just heard you didn\u2019t get the job, or you walked out sure it went badly.',
    feel: 'disappointment shame rejected',
    cue: 'Replaying answers on the way home.',
    f: ['name-it', 'Name it: \u201cThis is disappointment. I wanted that job.\u201d Wanting it wasn\u2019t a mistake.'],
    fb: ['kind-words', '\u201cThis really stings. One interview is one interview.\u201d'],
    joy: ['savour-small', 'Give yourself one small pleasure now: a drink you like, a short walk, a song.'],
    w: 'Replaying every answer tonight, or deciding you are unemployable.',
    l: ['friend-view', 'Tomorrow, look back as a friend would: what went fine, and what one thing would you practise? If it is useful, ask for feedback.'],
    script: 'Thank you for letting me know. Would you be willing to share one thing I could improve?' });
  S('friend-promotion', 'Watching friends get ahead', {
    ctx: 'You see a friend\u2019s promotion post and think \u201cI\u2019m falling behind.\u201d', pl: 'h', loop: 'promotion',
    feel: 'comparison envy happy-sad',
    cue: 'A sinking feeling, and your thumb scrolling for more.',
    f: ['phone-down', 'Put the phone face down for three minutes and look at something far away.'],
    fb: ['song-peak', 'Play the best ten seconds of a favourite song in your head. Which instrument comes in first?'],
    joy: ['savour-small', 'Go ahead with your evening plan, and give its first minute your full attention.'],
    w: 'Scrolling for more comparisons, or abandoning the evening.',
    l: ['if-then', 'Pick one career step for tomorrow: \u201cIf it\u2019s 9 a.m., I\u2019ll update one section of my CV.\u201d'],
    vars: [
      { e: 'comparison', label: 'Feeling behind', f: ['phone-down', 'Out of the scroll first.'], why: 'Comparing upward tends to lower mood, and more scrolling brings more comparisons.' },
      { e: 'envy', label: 'Envious', f: ['name-it', '\u201cThis is envy. I want that too.\u201d Then ask what the want is pointing to.'], why: 'Envy can show you what you want; naming it turns it into information.' },
      { e: 'happy-sad', label: 'Happy for them, sad for me', f: ['name-it', 'Name both feelings. Send your congratulations when you are ready.'], why: 'Two feelings can be true at once, and you don\u2019t have to choose.' }
    ] });
  S('bad-news-public', 'Bad news in public', {
    ctx: 'You get bad news by message while you are out, at work or on a train.', pl: 't',
    feel: 'grief panic-like unease',
    cue: 'Tears coming, your face hot, nowhere private.',
    f: ['feet-anchor', 'Press your feet down, name one sight and one sound. You don\u2019t have to react fully here.'],
    fb: ['change-room', 'If you can, find a quieter spot: a bathroom, a stairwell, the end of the platform.'],
    w: 'Forcing yourself to carry on as if nothing happened.',
    l: ['ask-company', 'Tell one person who can help: \u201cI\u2019ve just had bad news. Could you call me when you can?\u201d'],
    script: 'I\u2019ve just had some bad news. Could you call me when you can?' });
  S('waiting-results', 'Waiting for results', {
    ctx: 'You are waiting for medical, exam or job results.',
    feel: 'waiting worst-case checking',
    cue: 'Refreshing your email for the tenth time.',
    f: ['absorb', 'Pick something absorbing with an end, and choose one time today to check for news.'],
    fb: ['worry-later', 'Give the what-ifs a slot later today: \u201cLater, at six.\u201d'],
    joy: ['look-forward', 'Plan something small and nice for the day the results come, whatever they say.'],
    w: 'Refreshing every few minutes, or searching for worst cases online.',
    l: ['if-then', 'Plan your first step for each outcome, then stop planning.'] });
  S('wake-dread', 'Waking up with dread', {
    ctx: 'You wake up and the day already feels heavy.', pl: 'b',
    feel: 'dread low-mood anticipatory',
    cue: 'Reaching for the phone before you are properly awake.',
    f: ['feet-anchor', 'Sit up and put your feet on the floor. One sight, one sound. Only the next few minutes count.'],
    fb: ['first-move', 'Find the first physical move of the day, such as putting on socks, and do only that.'],
    joy: ['savour-small', 'Make the first drink of the day the small good thing: thirty seconds of attention.'],
    w: 'Scrolling in bed, or picturing the whole day at once.',
    l: ['if-then', 'Plan one step for whatever you dread: \u201cIf it\u2019s 10 a.m., I\u2019ll open the email.\u201d'] });
})(TAFB.S);
