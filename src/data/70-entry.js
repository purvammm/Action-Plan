/* Ways in: directions, quick feelings, body and energy cues, desired feelings and local search phrases. */
TAFB.directions = [
  { id: 'calm', name: 'Calm down' },
  { id: 'joy', name: 'Feel some joy' },
  { id: 'energy', name: 'Find energy' },
  { id: 'connect', name: 'Feel less alone' },
  { id: 'unstuck', name: 'Get unstuck' },
  { id: 'speak', name: 'Speak up' },
  { id: 'through', name: 'Just get through this' }
];

/* One-tap feelings on the Now screen. Each opens the closest entry, with neighbours to refine. */
TAFB.quick = [
  { id: 'q-anxious', name: 'Anxious', e: 'unease', more: 'anticipatory performance dread panic-like waiting worst-case' },
  { id: 'q-angry', name: 'Angry', e: 'rage', more: 'irritable frustration resentment boundary disrespected angry-hurt' },
  { id: 'q-sad', name: 'Sad', e: 'low-mood', more: 'disappointment grief heartbreak missing letdown hopeless' },
  { id: 'q-lonely', name: 'Lonely', e: 'lonely', more: 'lonely-drained excluded invisible rejected homesick' },
  { id: 'q-ashamed', name: 'Ashamed', e: 'shame', more: 'guilt embarrassment humiliation harsh-self-talk inadequate' },
  { id: 'q-overwhelmed', name: 'Overwhelmed', e: 'too-many', more: 'time-pressure sensory-overload info-overload social-exhaustion trapped' },
  { id: 'q-flat', name: 'Flat', e: 'apathy', more: 'boredom numb emptiness stuck discouraged low-mood' },
  { id: 'q-tired', name: 'Tired', e: 'fatigue', more: 'tired-wired brain-fog poor-sleep social-exhaustion' },
  { id: 'q-stuck', name: 'Stuck in my head', e: 'replaying', more: 'worst-case second-guessing checking what-if perfectionism indecision' }
];

TAFB.cues = [
  { id: 'racing', name: 'Racing heart or short of breath', e: 'panic-like unease caffeine', dir: 'calm', safety: 'physical' },
  { id: 'chest', name: 'Tight or painful chest', e: 'panic-like unease', dir: 'calm', safety: 'chest' },
  { id: 'hot', name: 'Hot face, clenched jaw or fists', e: 'rage frustration embarrassment', dir: 'calm' },
  { id: 'tears', name: 'Lump in the throat, close to tears', e: 'low-mood hurt-conflict grief', dir: 'through' },
  { id: 'heavy', name: 'Heavy body, hard to get going', e: 'fatigue low-mood dread', dir: 'through' },
  { id: 'restless', name: 'Restless, can\u2019t sit still', e: 'unease boredom caffeine', dir: 'calm' },
  { id: 'wired', name: 'Tired but wired', e: 'tired-wired', dir: 'calm' },
  { id: 'foggy', name: 'Foggy, slow thinking', e: 'brain-fog poor-sleep screen-time', dir: 'energy' },
  { id: 'numb', name: 'Numb or far away', e: 'numb detached', dir: 'calm' },
  { id: 'drop', name: 'A drop in the stomach', e: 'shame rejected checking', dir: 'calm' },
  { id: 'tense', name: 'Tense shoulders and neck', e: 'too-many time-pressure unease', dir: 'calm' },
  { id: 'shaky', name: 'Shaky or jittery', e: 'caffeine missed-meal unease', dir: 'calm', safety: 'physical' },
  { id: 'hungry', name: 'Hungry or light-headed', e: 'missed-meal', dir: 'calm' },
  { id: 'pain', name: 'In pain', e: 'pain', dir: 'calm', safety: 'physical' },
  { id: 'temp', name: 'Too hot or too cold', e: 'heat', dir: 'calm' },
  { id: 'eyes', name: 'Tired eyes, too long on screens', e: 'screen-time info-overload', dir: 'energy' },
  { id: 'drained', name: 'Drained, nothing left', e: 'fatigue social-exhaustion lonely-drained', dir: 'calm' }
];

TAFB.desires = [
  { id: 'amused', name: 'Amused', dir: 'joy', acts: 'funny-recall colour-hunt gentle-sitcom share-funny doodle' },
  { id: 'interested', name: 'Interested', dir: 'joy', acts: 'curious-question new-route colour-hunt absorb' },
  { id: 'connected', name: 'Connected', dir: 'connect', acts: 'no-reply-msg small-hello share-funny ask-company caring-voice' },
  { id: 'warm', name: 'Warm', dir: 'connect', acts: 'warm-hold caring-voice warm-memory voice-comfort' },
  { id: 'hopeful', name: 'Hopeful', dir: 'unstuck', acts: 'look-forward realistic-hope if-then values-step' },
  { id: 'confident', name: 'Confident', dir: 'energy', acts: 'first-move finish-small friend-view kind-words' },
  { id: 'energised', name: 'Energised', dir: 'energy', acts: 'easy-walk rhythm seated-stretch song-peak new-route' },
  { id: 'content', name: 'Quietly content', dir: 'joy', acts: 'savour-small green-look went-okay song-peak' },
  { id: 'relief', name: 'Relief', dir: 'calm', acts: 'phone-down turn-down hands-rest absorb' },
  { id: 'steady', name: 'Steady', dir: 'calm', acts: 'feet-anchor unclench tense-release let-be' },
  { id: 'rested', name: 'Rested', dir: 'calm', acts: 'lie-back transition bed-settle' },
  { id: 'anger-safe', name: 'A safe way to express anger', dir: 'speak', acts: 'say-need pause-send listen-ask name-it' },
  { id: 'company-sad', name: 'Company while I\u2019m sad', dir: 'connect', acts: 'listen-ask parallel voice-comfort ask-company' }
];

/* Local search phrases. Matching happens on this device only and phrases are never saved.
   t = targets: e:experience, s:situation, a:activity, d:desire, help = support options. */
TAFB.phrases = [
  { p: 'mood off', t: 'e:off e:low-mood' },
  { p: 'mann nahi lag raha', t: 'e:apathy e:boredom e:low-mood' },
  { p: 'man nahi lag raha', t: 'e:apathy e:boredom e:low-mood' },
  { p: 'bas thak gaya', t: 'e:fatigue e:discouraged' },
  { p: 'thak gaya', t: 'e:fatigue' },
  { p: 'thak gayi', t: 'e:fatigue' },
  { p: 'left on read', t: 's:left-on-read e:checking' },
  { p: 'seen no reply', t: 's:left-on-read e:checking' },
  { p: 'blue ticks', t: 's:left-on-read e:checking' },
  { p: 'everyone is ahead', t: 'e:comparison s:friend-promotion' },
  { p: 'falling behind', t: 'e:comparison s:friend-promotion' },
  { p: 'cant switch off', t: 's:cant-switch-off e:tired-wired' },
  { p: 'switch off', t: 's:cant-switch-off e:tired-wired' },
  { p: 'crying at work', t: 's:crying-at-work e:low-mood' },
  { p: 'feel like crying', t: 's:crying-at-work e:low-mood e:hurt-conflict' },
  { p: 'tension', t: 'e:unease e:too-many s:family-tension' },
  { p: 'ghabrahat', t: 'e:unease e:panic-like' },
  { p: 'gussa', t: 'e:rage e:irritable' },
  { p: 'akela', t: 'e:lonely' },
  { p: 'udaas', t: 'e:low-mood' },
  { p: 'dil toot gaya', t: 'e:heartbreak' },
  { p: 'neend nahi aa rahi', t: 'e:tired-wired s:bedtime-overthinking' },
  { p: 'cant sleep', t: 'e:tired-wired s:bedtime-overthinking' },
  { p: 'overthinking', t: 'e:worst-case e:replaying s:bedtime-overthinking' },
  { p: 'chinta', t: 'e:worst-case e:unease' },
  { p: 'pareshan', t: 'e:unease e:too-many' },
  { p: 'darr', t: 'e:unease e:anticipatory' },
  { p: 'sharam', t: 'e:embarrassment e:shame' },
  { p: 'bore', t: 'e:boredom' },
  { p: 'burnt out', t: 'e:fatigue e:too-many' },
  { p: 'burnout', t: 'e:fatigue e:too-many' },
  { p: 'stressed', t: 'e:too-many e:time-pressure' },
  { p: 'anxious', t: 'e:unease e:anticipatory' },
  { p: 'sad', t: 'e:low-mood e:disappointment' },
  { p: 'angry', t: 'e:rage e:irritable e:frustration' },
  { p: 'hangry', t: 'e:missed-meal' },
  { p: 'fomo', t: 'e:excluded e:comparison' },
  { p: 'ghosted', t: 'e:rejected s:left-on-read' },
  { p: 'doomscrolling', t: 's:doomscrolling e:screen-time' },
  { p: 'shouted at', t: 'e:hurt-conflict e:disrespected e:rage' },
  { p: 'yelled at', t: 'e:hurt-conflict e:disrespected e:rage' },
  { p: 'boss', t: 's:criticised-meeting e:disrespected' },
  { p: 'criticised', t: 's:criticised-meeting e:shame' },
  { p: 'criticized', t: 's:criticised-meeting e:shame' },
  { p: 'feedback', t: 's:criticised-meeting' },
  { p: 'exam', t: 'e:performance e:anticipatory s:study-session' },
  { p: 'interview', t: 's:interview-minute s:failed-interview e:performance' },
  { p: 'presentation', t: 's:presentation e:performance' },
  { p: 'failed', t: 's:failed-interview e:disappointment e:shame' },
  { p: 'breakup', t: 'e:heartbreak' },
  { p: 'no energy', t: 'e:fatigue e:apathy' },
  { p: 'cant focus', t: 'e:brain-fog e:interruptions' },
  { p: 'useless', t: 'e:shame e:inadequate' },
  { p: 'something good', t: 'lift' },
  { p: 'cheer me up', t: 'lift' },
  { p: 'make me laugh', t: 'd:amused' },
  { p: 'suicide', t: 'help' }, { p: 'suicidal', t: 'help' }, { p: 'kill myself', t: 'help' },
  { p: 'end my life', t: 'help' }, { p: 'want to die', t: 'help' }, { p: 'self harm', t: 'help' },
  { p: 'hurt myself', t: 'help' }, { p: 'not safe', t: 'help' }, { p: 'emergency', t: 'help' },
  { p: 'marna', t: 'help' }, { p: 'jeena nahi', t: 'help' }, { p: 'chest pain', t: 'help e:panic-like' }
];

/* Support details, verified on official pages on 21 December 2026. */
TAFB.support = {
  verified: '21 December 2026',
  india: [
    { kind: 'Emergency', name: 'Emergency Response Support System', number: '112', tel: '112',
      what: 'India\u2019s single number for all emergencies: police, fire and ambulance.', ref: 'erss112' },
    { kind: 'Mental health support', name: 'Tele-MANAS (Government of India)', number: '14416', tel: '14416', alt: '1-800-891-4416', altTel: '18008914416',
      what: 'Free, confidential support from trained counsellors, 24\u00d77. They can connect you to a mental health professional or emergency care. Available in 20 languages, depending on your state.', ref: 'telemanas' }
  ],
  elsewhere: 'Outside India, call your local emergency number. Find A Helpline lists free, confidential helplines by country (findahelpline).'
};
