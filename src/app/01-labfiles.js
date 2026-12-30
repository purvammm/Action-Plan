/* 01-labfiles.js — lab files in the embedded data.
 *
 * The build stores each uv.lock as its head plus indices into one shared, deduplicated list of [[package]] blocks,
 * GA.data.lockblocks, because the same blocks repeat across the labs' lock files (tools/build.py: pack_lockfiles):
 *   {path, lock: {head, blocks: [i, ...]}}   ->   text = head + blocks.map((i) => lockblocks[i]).join('\n')
 * install() gives every such entry in GA.data.labfiles a `text` property that rebuilds the exact text on first read,
 * so every reader of lab files (the lab page's file list and zip, the checkpoint session's downloads, anything added
 * later) sees the original file. The build checks that the rebuilt text is byte-identical to the file in labs/, and
 * tests/unit/labfiles.test.py checks this function against the same files.
 *
 *   GA.lockfiles.rebuild(entry, blocks) -> string     pure (no DOM), also used by the unit test
 *   GA.lockfiles.install(data)                        adds the lazy `text` properties; runs at start-up
 */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});

  function rebuild(entry, blocks) {
    const lock = entry && entry.lock;
    if (!lock) return entry ? entry.text : undefined;
    const ids = lock.blocks || [];
    const parts = new Array(ids.length);
    for (let k = 0; k < ids.length; k++) {
      const b = blocks[ids[k]];
      if (typeof b !== 'string') throw new Error(`${entry.path}: lock block ${ids[k]} is missing from this build`);
      parts[k] = b;
    }
    return (lock.head || '') + parts.join('\n');
  }

  function install(data) {
    const blocks = (data && data.lockblocks) || [];
    for (const files of Object.values((data && data.labfiles) || {})) {
      for (const f of files || []) {
        if (!f || !f.lock || Object.prototype.hasOwnProperty.call(f, 'text')) continue;
        let text = null;
        Object.defineProperty(f, 'text', {
          enumerable: true, configurable: true,
          get() { if (text === null) text = rebuild(f, blocks); return text; },
        });
      }
    }
  }

  GA.lockfiles = { rebuild, install };
  if (GA.data) install(GA.data);
})();
