/* Urgent help: human and emergency help comes before any exercise. */
(function (ui) {
  var U = TAFB.util, esc = U.esc;
  ui.viewHelp = function () {
    var S = TAFB.support, em = S.india[0], tm = S.india[1];
    ui.setDir('through');
    var h = '<div class="help"><h1 tabindex="-1">Urgent help</h1>';
    h += '<section class="help-now" aria-labelledby="h-danger"><h2 id="h-danger">If you are in danger or might not stay safe</h2>' +
      '<p>Call <strong>112</strong> in India. It connects to police, fire and ambulance.</p>' +
      '<p><a class="btn btn-call" href="tel:' + em.tel + '">Call 112</a></p>' +
      '<p>Use it too for possible serious physical symptoms: chest pain or pressure that doesn\u2019t go away or spreads to your arm, neck, jaw, stomach or back, or comes with sweating, feeling sick, light-headedness or breathlessness. Don\u2019t assume these are anxiety. ' + U.refs('(nhschest)') + '</p></section>';
    h += '<section aria-labelledby="h-talk"><h2 id="h-talk">To talk to someone now</h2><p><strong>' + esc(tm.name) + '</strong>: ' + esc(tm.what) + '</p>' +
      '<p><a class="btn" href="tel:' + tm.tel + '">Call ' + tm.number + '</a> <a class="btn-ghost" href="tel:' + tm.altTel + '">or ' + tm.alt + '</a></p>' +
      '<p class="small">Tele-MANAS is support and counselling, not an ambulance. For an emergency, call 112. ' + U.refs('(telemanas; erss112)') + '</p></section>';
    h += '<section aria-labelledby="h-stay"><h2 id="h-stay">Ask someone to stay with you</h2><p>Tell someone you trust, and stay around other people if you can ' + U.refs('(nhssuicidal)') + '. You could say:</p>' +
      '<p class="script">\u201cI\u2019m not okay right now and I don\u2019t want to be alone. Can you stay with me, come over, or stay on the phone for a while?\u201d <button type="button" class="link" data-act="copy" data-text="I\u2019m not okay right now and I don\u2019t want to be alone. Can you stay with me, come over, or stay on the phone for a while?">Copy</button></p>' +
      '<p class="small">If no one answers, call Tele-MANAS or 112. You don\u2019t need the perfect words.</p></section>';
    h += '<section aria-labelledby="h-else"><h2 id="h-else">Outside India</h2><p>' + U.refs(esc(S.elsewhere)) + '</p><p><a href="https://findahelpline.com/" target="_blank" rel="noopener noreferrer">findahelpline.com</a> (needs internet)</p></section>';
    h += '<section aria-labelledby="h-later"><h2 id="h-later">When it isn\u2019t an emergency, but it isn\u2019t going away</h2>' +
      '<p>Talk to a doctor or call Tele-MANAS if low mood lasts two weeks or more, if you are struggling to cope, or if self-help isn\u2019t working ' + U.refs('(nhslowmood)') + '. ' +
      'Needing help is common, and asking early is a sensible step, not a failure.</p></section>';
    h += '<section aria-labelledby="h-scope"><h2 id="h-scope">What this guide can and can\u2019t do</h2><p>It can suggest everyday steps. It can\u2019t tell how you are or whether you are safe, and it doesn\u2019t monitor anything. ' +
      'Never stay in a situation where you are being harmed just to try an exercise. Support details were checked on official Government of India pages on ' + esc(S.verified) + '.</p></section>';
    return h + '</div>';
  };
})(TAFB.ui);
