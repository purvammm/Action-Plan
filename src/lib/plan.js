/* Plan core: turns the module content into the ordered queue of 90 sessions.
   Pure function, shared by the browser app and by tools/validate.mjs.
   Rules (from the course design):
   - lessons run in order; two consecutive 30-minute lessons share one session;
   - then the module lab; then the weekly review (if the module has one);
     then the phase checkpoint (if the module has one). */
(function (root) {
  'use strict';

  function buildSessions(course) {
    var sessions = [];
    var n = 0;
    function push(s) {
      n += 1;
      s.id = 's' + (n < 10 ? '0' + n : String(n));
      s.n = n;
      sessions.push(s);
    }
    (course.modules || []).forEach(function (m) {
      var lessons = m.lessons || [];
      var i = 0;
      while (i < lessons.length) {
        var l = lessons[i];
        if (l.minutes === 30 && lessons[i + 1] && lessons[i + 1].minutes === 30) {
          push({ kind: 'lesson', module: m.id, phase: m.phase, items: [l.id, lessons[i + 1].id], minutes: 60,
            title: l.num + ' and ' + lessons[i + 1].num + ': ' + l.title + ' · ' + lessons[i + 1].title });
          i += 2;
        } else {
          push({ kind: 'lesson', module: m.id, phase: m.phase, items: [l.id], minutes: l.minutes || 60,
            title: l.num + ': ' + l.title, unpaired: l.minutes === 30 });
          i += 1;
        }
      }
      if (m.lab) push({ kind: 'lab', module: m.id, phase: m.phase, items: [m.lab.id], minutes: m.lab.minutes || 60, title: 'Lab: ' + m.lab.title });
      if (m.review) push({ kind: 'review', module: m.id, phase: m.phase, items: [m.review.id], minutes: m.review.minutes || 60, title: m.review.title });
      if (m.checkpoint) push({ kind: 'checkpoint', module: m.id, phase: m.phase, items: [m.checkpoint.id], minutes: m.checkpoint.minutes || 60, title: m.checkpoint.title });
    });
    return sessions;
  }

  var api = { buildSessions: buildSessions };
  root.PlanCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
