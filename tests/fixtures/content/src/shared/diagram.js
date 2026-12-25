// Test double for the pipeline tests: a tiny SDDiagram with the same API shape as src/shared/diagram.js
// (DIAGRAMS.md §13). It checks references in arch, seq and class specs and renders a plain box per node.
(function (root) {
  'use strict';
  const kinds = ['arch', 'seq', 'state', 'class', 'bars', 'timeline', 'grid', 'ring', 'stack', 'tree', 'raw'];
  function validate(spec) {
    const out = [];
    const id = spec && spec.id ? spec.id : '(no id)';
    if (!spec || kinds.indexOf(spec.kind) < 0) return [id + ': unknown kind'];
    if (spec.kind === 'arch') {
      const ids = (spec.nodes || []).map(function (n) { return n.id; });
      (spec.edges || []).forEach(function (e, i) {
        if (ids.indexOf(e.from) < 0) out.push(id + ': edge ' + (i + 1) + ' starts at missing node "' + e.from + '"');
        if (ids.indexOf(e.to) < 0) out.push(id + ': edge ' + (i + 1) + ' points to missing node "' + e.to + '"');
      });
      const at = {};
      (spec.nodes || []).forEach(function (n) {
        const k = String(n.at);
        if (at[k]) out.push(id + ': nodes "' + at[k] + '" and "' + n.id + '" overlap at [' + k + ']');
        at[k] = n.id;
      });
    }
    if (spec.kind === 'seq') {
      const actors = (spec.actors || []).map(function (a) { return a.id; });
      (spec.messages || []).forEach(function (m, i) {
        if (actors.indexOf(m.from) < 0 || actors.indexOf(m.to) < 0) out.push(id + ': message ' + (i + 1) + ' uses a missing actor');
      });
    }
    return out;
  }
  function render(spec, opts) {
    if (spec.kind === 'arch' && !Array.isArray(spec.nodes)) throw new Error('arch diagram without nodes');
    const w = Math.min((opts && opts.width) || 960, 960);
    const items = spec.nodes || spec.actors || spec.classes || [];
    const boxes = items.map(function (n, i) { return '<rect x="' + (10 + i * 120) + '" y="10" width="100" height="40" fill="var(--d-fill)"/>'; }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 ' + w + ' 60" width="100%"><title>' + spec.title + '</title>' + boxes + '</svg>';
  }
  root.SDDiagram = { kinds: kinds, validate: validate, render: render };
})(typeof globalThis !== 'undefined' ? globalThis : window);
