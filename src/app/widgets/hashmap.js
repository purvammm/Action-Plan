/* hashmap.js · the "Java HashMap explorer": how a key's hashCode becomes a bucket index, chains,
 * resizing at load factor 0.75 with the lo/hi split, the treeify thresholds, and the Integer cache
 * trap. Every detail follows the JDK 21 source (java/util/HashMap.java, java/lang/Integer.java):
 *
 *   hash(key) = (h = key.hashCode()) ^ (h >>> 16)        Integer.hashCode() = the value;
 *   index = (n - 1) & hash                               String.hashCode() = s[0]·31^(len−1) + … in int
 *   DEFAULT_INITIAL_CAPACITY 16, DEFAULT_LOAD_FACTOR 0.75f, threshold = (int) (n * 0.75f)
 *   putVal appends a new key at the tail of its chain; if the chain already had
 *   TREEIFY_THRESHOLD (8) nodes, treeifyBin runs, which resizes instead while
 *   table.length < MIN_TREEIFY_CAPACITY (64); ++size > threshold resizes
 *   resize doubles the table and splits each chain in order: (hash & oldCap) == 0 stays at j
 *   ("lo"), otherwise it moves to j + oldCap ("hi"); a split tree bin with
 *   UNTREEIFY_THRESHOLD (6) nodes or fewer turns back into a chain
 *   Integer.valueOf caches −128 to 127 (IntegerCache.high can be raised with
 *   -XX:AutoBoxCacheMax), so == on two boxes is true only inside that range
 *
 * Simplifications are labelled on screen: the table exists from the start (the real map makes it
 * in the first put, with the same length and threshold), tree bins are drawn as sorted lists, and
 * keys are compared with equals only. The mirror practice/widgets/hashmap/put-get.java checks the
 * model against a real java.util.HashMap after every run (iteration order; with --add-opens also
 * the table, the threshold and the tree bins by reflection), and integer-cache.java records the
 * real results of == from the JVM. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask, enc } = W;
  const { esc, rich, num, plural } = W._h;

  // ================================================================ Java's hashCode and hash
  /** Integer.hashCode() is the value; String.hashCode() is s[0]*31^(n-1) + … + s[n-1] in int arithmetic (UTF-16 units). */
  function hashCode(key) {
    if (typeof key === "number") return key | 0;
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
    return h;
  }
  const spread = h => h ^ (h >>> 16);
  const bits32 = x => (x >>> 0).toString(2).padStart(32, "0");
  const log2 = n => Math.round(Math.log2(n));
  const keyText = k => (typeof k === "string" ? `"${k}"` : String(k));
  const sameKey = (a, b) => typeof a === typeof b && a === b;
  const treeOrder = (a, b) => {
    if (a.hash !== b.hash) return a.hash < b.hash ? -1 : 1;
    const ai = typeof a.key === "number", bi = typeof b.key === "number";
    if (ai !== bi) return ai ? -1 : 1;
    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
  };

  // ================================================================ drawing
  /** Binary rows: [{ label, value, mask (low bits kept), fold (high bits folded in) }] → markup. */
  function bitRows(spec) {
    const rows = spec.rows.map(r => {
      const b = bits32(r.value);
      let cells = "";
      for (let i = 0; i < 32; i++) {
        const pos = 31 - i;
        const cls = (r.mask != null && pos < r.mask ? " is-mask" : "") + (r.fold && pos >= 16 ? " is-fold" : "") + (r.dim && pos >= 16 ? " is-dim" : "");
        cells += `<span class="hm-bit${cls}">${b[i]}</span>${i % 4 === 3 && i < 31 ? '<span class="hm-gap"></span>' : ""}`;
      }
      return `<tr${r.tone ? ` class="tone-${esc(r.tone)}"` : ""}><th scope="row"><code>${esc(r.label)}</code></th><td class="hm-dec"><code>${esc(num(r.value))}</code></td><td class="hm-bits-cell"><span class="hm-bitrow">${cells}</span></td></tr>`;
    }).join("");
    return `<div class="hm-bits"><p class="wg-strip-name">${rich(spec.caption || "")}</p><div class="wg-scroll" data-wg-scroll="bits"><table><caption class="sr-only">${rich(spec.caption || "")}</caption><thead><tr><th scope="col">expression</th><th scope="col">decimal</th><th scope="col">32 bits (bit 31 on the left)</th></tr></thead><tbody>${rows}</tbody></table></div>${spec.legend ? `<p class="wg-strip-legend">${rich(spec.legend)}</p>` : ""}</div>`;
  }
  /**
   * Buckets: { caption, n, rows: [{ index, entries: [{ key, value, tone }], tone, tag, tree }], hiddenEmpty }.
   * Every bucket is drawn while n <= 16; above that only the non-empty ones, plus a count of the rest.
   */
  function bucketTable(spec) {
    const bitsN = Math.max(1, log2(spec.n));
    const rows = spec.rows.map(r => {
      const chain = r.entries.length ? r.entries.map((e, i) => `${i ? '<span class="hm-link" aria-hidden="true"></span>' : ""}<span class="hm-entry${e.tone ? " tone-" + esc(e.tone) : ""}"><code>${esc(keyText(e.key))}</code><span class="hm-val">=${esc(e.value)}</span>${e.tag ? `<span class="hm-etag">${esc(e.tag)}</span>` : ""}</span>`).join("") : '<span class="hm-null">null</span>';
      return `<li class="hm-bucket${r.tone ? " tone-" + esc(r.tone) : ""}${r.tree ? " is-tree" : ""}"><span class="hm-idx"><b>[${r.index}]</b><code>${(r.index >>> 0).toString(2).padStart(bitsN, "0")}</code></span><span class="hm-chain">${chain}</span>${r.tag || r.tree ? `<span class="hm-btag">${esc(r.tag || "")}${r.tree ? `${r.tag ? " · " : ""}tree bin (simplified: shown as a sorted list)` : ""}</span>` : ""}</li>`;
    }).join("");
    const more = spec.hiddenEmpty ? `<li class="hm-bucket is-more">${esc(plural(spec.hiddenEmpty, "more empty bucket"))} not drawn</li>` : "";
    return `<div class="hm-table"><p class="wg-strip-name">${rich(spec.caption)} <span class="wg-strip-cap">bucket index, in decimal and in binary (the low bits the mask keeps)</span></p><ol class="hm-buckets">${rows}${more}</ol></div>`;
  }
  /** Two boxes and the Integer objects they reference. */
  function boxes(spec) {
    const obj = (label, sub, cls) => `<span class="hm-obj${cls ? " " + cls : ""}"><code>Integer ${esc(label)}</code><span>${esc(sub)}</span></span>`;
    const ref = name => `<span class="hm-ref"><code>${esc(name)}</code><span class="hm-arrow" aria-hidden="true"></span></span>`;
    const body = spec.same
      ? `<div class="hm-refs is-same"><div class="hm-refcol">${ref("a")}${ref("b")}</div>${obj(spec.v, "the shared object in IntegerCache.cache", "is-cached")}</div>`
      : `<div class="hm-refs"><div class="hm-refrow">${ref("a")}${obj(spec.v, "a new Integer")}</div><div class="hm-refrow">${ref("b")}${obj(spec.v, "another new Integer")}</div></div>`;
    const lo = -128, hi = 127, inside = spec.v >= lo && spec.v <= hi;
    const pct = Math.max(0, Math.min(100, ((spec.v - lo) / (hi - lo)) * 100));
    return `<div class="hm-cache"><p class="wg-strip-name">References <span class="wg-strip-cap">what a and b point to</span></p>${body}<div class="hm-range"><span class="hm-range-band shade-hatch"><span>IntegerCache: −128 to 127</span></span><span class="hm-range-v${inside ? "" : spec.v < lo ? " is-below" : " is-above"}" style="left:${pct.toFixed(1)}%"><span class="wg-ptr kind-${inside ? "d" : "x"}"><span class="wg-ptr-arrow" aria-hidden="true"></span>v = ${esc(num(spec.v))}${inside ? "" : " (outside)"}</span></span></div></div>`;
  }

  W.renderer("hashmap", {
    render(step, ctx) {
      const v = step.view || {};
      return `<div class="hm">${v.bits ? bitRows(v.bits) : ""}${v.boxes ? boxes(v.boxes) : ""}${v.buckets ? bucketTable(v.buckets) : ""}${v.oldBuckets ? bucketTable(v.oldBuckets) : ""}${W.parts.view({ strips: v.strips, facts: v.facts, table: v.table, list: v.list, callout: v.callout }, ctx)}${v.simplified ? `<p class="hm-simplified">${rich(v.simplified)}</p>` : ""}</div>`;
    },
    describe(step) {
      const v = step.view || {};
      const out = [];
      if (v.bits) out.push(v.bits.rows.map(r => `${r.label} = ${r.value}`).join(", "));
      if (v.boxes) out.push(v.boxes.same ? "a and b reference the same cached Integer object" : "a and b reference two different Integer objects");
      for (const b of [v.buckets, v.oldBuckets]) if (b) out.push(`${b.caption}: ` + (b.rows.filter(r => r.entries.length).map(r => `bucket ${r.index}: ${r.entries.map(e => keyText(e.key)).join(", ")}${r.tree ? " (tree bin)" : ""}`).join("; ") || "all empty"));
      const rest = W.parts.describe({ strips: v.strips, facts: v.facts, table: v.table, list: v.list, callout: v.callout });
      if (rest !== ".") out.push(rest.replace(/\.$/, ""));
      return out.join(". ") + ".";
    }
  });

  // ================================================================ put-get
  const SIMPLE = "Simplified: tree bins are shown as a sorted list (the real map keeps a red-black tree there); the table exists from the start (the real map creates it, with the same length and threshold, in the first put); keys are compared with equals only (the real map tries == first).";
  const TREEIFY = "TREEIFY_THRESHOLD = 8: adding a key to a chain that already has 8 nodes calls treeifyBin. MIN_TREEIFY_CAPACITY = 64: with fewer than 64 buckets, treeifyBin resizes instead, because a bigger table usually splits the chain. UNTREEIFY_THRESHOLD = 6: when a resize splits a tree bin, a half with 6 nodes or fewer becomes a plain chain again.";
  W.engine("hashmap", "put-get", {
    title: "Inside java.util.HashMap: hash, bucket, chain, resize",
    code: `static final int TREEIFY_THRESHOLD = 8;
static final int MIN_TREEIFY_CAPACITY = 64;
static Node[] table;
static int size, threshold;
static Set<Integer> treeBins = new TreeSet<>();

static void run(Object[] keys, int capacity) {
    table = new Node[capacity];
    threshold = (int) (capacity * 0.75f);
    for (int i = 0; i < keys.length; i++) {
        put(keys[i], i);
    }
    if (keys.length > 0) {
        get(keys[0]);
    }
}

static int hash(Object key) {
    int h = key.hashCode();
    return h ^ (h >>> 16);
}

static void put(Object key, int value) {
    int hash = hash(key);
    int index = (table.length - 1) & hash;
    Node p = table[index];
    if (p == null) {
        table[index] = new Node(hash, key, value);
    } else {
        int binCount = 0;
        while (true) {
            if (p.hash == hash && p.key.equals(key)) {
                p.value = value;
                return;
            }
            if (p.next == null) {
                p.next = new Node(hash, key, value);
                if (binCount >= TREEIFY_THRESHOLD - 1 && !treeBins.contains(index)) {
                    treeifyBin(index);
                }
                break;
            }
            p = p.next;
            binCount++;
        }
    }
    size++;
    if (size > threshold) {
        resize();
    }
}

static void treeifyBin(int index) {
    if (table.length < MIN_TREEIFY_CAPACITY) {
        resize();
    } else {
        treeBins.add(index);
    }
}

static void resize() {
    Node[] oldTab = table;
    int oldCap = oldTab.length;
    table = new Node[oldCap * 2];
    threshold = (int) (table.length * 0.75f);
    for (int j = 0; j < oldCap; j++) {
        Node loHead = null, loTail = null, hiHead = null, hiTail = null;
        for (Node e = oldTab[j], next; e != null; e = next) {
            next = e.next;
            e.next = null;
            if ((e.hash & oldCap) == 0) {
                if (loTail == null) {
                    loHead = e;
                } else {
                    loTail.next = e;
                }
                loTail = e;
            } else {
                if (hiTail == null) {
                    hiHead = e;
                } else {
                    hiTail.next = e;
                }
                hiTail = e;
            }
        }
        table[j] = loHead;
        table[j + oldCap] = hiHead;
    }
}

static Integer get(Object key) {
    int hash = hash(key);
    int index = (table.length - 1) & hash;
    for (Node p = table[index]; p != null; p = p.next) {
        if (p.hash == hash && p.key.equals(key)) {
            return p.value;
        }
    }
    return null;
}`,
    example: { keys: [5, 1, 65537, "Aa", "BB"], capacity: 4 },
    limits: { len: 20, str: 16 },
    run(input, S) {
      const keys = input.keys, capacity = input.capacity == null ? 16 : input.capacity;
      let table = new Array(capacity).fill(null), size = 0, threshold = Math.trunc(capacity * 0.75);
      const treeBins = new Set();
      const node = (hash, key, value) => ({ hash, key, value, next: null });
      const chainOf = head => { const out = []; for (let p = head; p; p = p.next) out.push(p); return out; };
      const buckets = (tab, isTable) => {
        const out = [];
        tab.forEach((head, i) => {
          if (!head) return;
          let nodes = chainOf(head);
          if (isTable && treeBins.has(i)) nodes = nodes.slice().sort(treeOrder);
          out.push([i, nodes.map(p => [p.key, p.value])]);
        });
        return { $map: out };
      };
      const withState = vars => Object.assign(vars, { table: buckets(table, true) }, treeBins.size ? { treeBins: enc.set(treeBins) } : {});
      /** Bucket rows for the view: o.focus (index), o.focusKey, o.tone, o.tags { index: text }. */
      const bucketView = (tab, caption, o) => {
        o = o || {};
        const n = tab.length;
        const rows = [];
        let hidden = 0;
        tab.forEach((head, i) => {
          const show = n <= 16 || head || (o.always || []).includes(i);
          if (!show) { hidden++; return; }
          let nodes = chainOf(head);
          const tree = o.isTable !== false && treeBins.has(i) && tab === table;
          if (tree) nodes = nodes.slice().sort(treeOrder);
          rows.push({
            index: i, tree,
            tone: (o.tones || {})[i] || (i === o.focus ? "accent" : ""),
            tag: (o.tags || {})[i] || "",
            entries: nodes.map(p => ({ key: p.key, value: p.value, tone: o.focusKey !== undefined && sameKey(p.key, o.focusKey) ? "accent" : (o.entryTones && o.entryTones.get(p)) || "", tag: (o.entryTags && o.entryTags.get(p)) || "" }))
          });
        });
        return { caption, n, rows, hiddenEmpty: hidden };
      };
      const facts = () => [["table.length", table.length], ["size", size], ["threshold", `${threshold} = (int) (${table.length} × 0.75f)`], ["load factor", "0.75"]];
      const hashBits = (key, h, n) => ({
        caption: `hash(${keyText(key)}): spread the high bits into the low ones`,
        rows: [
          { label: "h = key.hashCode()", value: h, mask: log2(n) },
          { label: "h >>> 16", value: h >>> 16, mask: log2(n), dim: true },
          { label: "h ^ (h >>> 16)", value: spread(h), mask: log2(n), tone: "accent" }
        ],
        legend: `Shaded: the low ${log2(n)} ${log2(n) === 1 ? "bit" : "bits"} that (n − 1) & hash keeps while table.length = ${n}. Without the spread step, keys that differ only in their high bits would always share a bucket.`
      });
      const indexBits = (hash, n, idx) => ({
        caption: `(table.length − 1) & hash with table.length = ${n}`,
        rows: [{ label: "hash", value: hash, mask: log2(n) }, { label: "n - 1", value: n - 1, mask: log2(n) }, { label: "index", value: idx, mask: log2(n), tone: "accent" }],
        legend: `n is a power of two, so n − 1 is ${log2(n)} ones: the AND keeps the low ${log2(n)} ${log2(n) === 1 ? "bit" : "bits"} of hash, which is hash mod n done with one instruction.`
      });
      const spreadQ = ["none: `h >>> 16` is 0", "only the low 16 bits", "only the high 16 bits"];
      const hashStep = key => {
        const h = hashCode(key);
        const right = (h >>> 16) === 0 ? spreadQ[0] : spreadQ[1];
        S.step("Hash the key", "return h ^ (h >>> 16);", { key, h, "h >>> 16": h >>> 16, "h ^ (h >>> 16)": spread(h) }, {
          ask: ask.choice(`\`${typeof key === "number" ? "Integer" : "String"}\` key ${keyText(key)}: h = \`key.hashCode()\` = ${num(h)}. Which bits does \`h ^ (h >>> 16)\` change?`, spreadQ, right,
            (h >>> 16) === 0 ? `h fits in the low 16 bits${h >= 0 ? "" : ""}, so h >>> 16 is 0 and the XOR changes nothing: hash = h.` : `h >>> 16 = ${num(h >>> 16)} is the high half of h moved down. XOR-ing it in changes some of the low 16 bits; the high 16 bits stay as they were.`),
          note: typeof key === "number" ? `Integer.hashCode() is the value itself: h = ${num(h)}. hash = ${num(spread(h))}.` : `String.hashCode() is s[0]·31^(len − 1) + … + s[len − 1] in int arithmetic (it may overflow): h = ${num(h)}. hash = ${num(spread(h))}.`,
          view: { bits: hashBits(key, h, table.length), buckets: bucketView(table, "table"), facts: facts(), simplified: SIMPLE }
        });
        return spread(h);
      };
      S.set({ invariant: "Every key sits in bucket (table.length − 1) & hash(key), in its chain in insertion order, and size counts the keys. table.length is a power of two, and size <= threshold = (int) (table.length × 0.75f) after every put." });
      S.step("Create the table", "threshold = (int) (capacity * 0.75f);", withState({ capacity, "table.length": table.length, threshold, size }), {
        note: `new HashMap<>(${capacity}) makes a table of ${capacity} ${capacity === 1 ? "bucket" : "buckets"} with threshold (int) (${capacity} × 0.75f) = ${threshold}: the table doubles once size goes above ${threshold}. (The default constructor gives 16 buckets and threshold 12.)`,
        view: { buckets: bucketView(table, "table"), facts: facts(), simplified: SIMPLE }
      });
      const storeQ = ["the bucket is empty: a new node goes there", "collision: append a node at the end of the chain", "the key is already there: replace its value"];
      const loadQ = ["resize: size is now above the threshold", "nothing: size is still <= the threshold"];
      const treeQ = ["resize the table: it has fewer than 64 buckets", "turn the chain into a red-black tree"];
      const resize = () => {
        const oldTab = table, oldCap = oldTab.length;
        table = new Array(oldCap * 2).fill(null);
        threshold = Math.trunc(table.length * 0.75);
        S.step("Resize: split every chain into lo and hi", "threshold = (int) (table.length * 0.75f);", withState({ oldCap, "table.length": table.length, threshold, oldTab: buckets(oldTab, false) }), {
          ask: ask.number(`resize() doubles the table. How many buckets does the new table have?`, table.length, `oldCap × 2 = ${oldCap} × 2 = ${table.length}; threshold becomes (int) (${table.length} × 0.75f) = ${threshold}.`),
          note: `A new table of ${table.length} buckets; threshold = ${threshold}. Each old chain j is now split by one bit, hash & oldCap = hash & ${oldCap}: the keys in a bucket agree on the low ${log2(oldCap)} bits, and only bit ${log2(oldCap)} is new in the mask.`,
          view: { buckets: bucketView(table, "new table"), oldBuckets: bucketView(oldTab, "old table", { isTable: false }), facts: facts(), simplified: SIMPLE }
        });
        for (let j = 0; j < oldCap; j++) {
          const old = chainOf(oldTab[j]);
          const lo = [], hi = [];
          for (const e of old) ((e.hash & oldCap) === 0 ? lo : hi).push(e);
          const link = list => { list.forEach((e, i) => { e.next = list[i + 1] || null; }); return list[0] || null; };
          table[j] = link(lo);
          table[j + oldCap] = link(hi);
          if (!old.length) continue;
          const tones = new Map(), tags = new Map();
          for (const e of lo) { tones.set(e, "ok"); tags.set(e, "lo"); }
          for (const e of hi) { tones.set(e, "warn"); tags.set(e, "hi"); }
          S.step("Resize: split every chain into lo and hi", "table[j + oldCap] = hiHead;", withState({ oldCap, j, chain: old.map(e => e.key), lo: lo.map(e => e.key), hi: hi.map(e => e.key) }), {
            ask: ask.number(`Old bucket ${j} holds ${old.map(e => keyText(e.key)).join(", ")}. How many of them move to bucket j + oldCap = ${j + oldCap}?`, hi.length, old.map(e => `${keyText(e.key)}: hash & ${oldCap} = ${e.hash & oldCap}`).join("; ") + `. A nonzero bit moves the key to ${j + oldCap} ("hi"); zero keeps it at ${j} ("lo"). Order inside each list is kept.`),
            note: `lo = [${lo.map(e => keyText(e.key)).join(", ")}] stays in bucket ${j}; hi = [${hi.map(e => keyText(e.key)).join(", ")}] moves to bucket ${j + oldCap}. No key is rehashed: one bit decides.`,
            view: { buckets: bucketView(table, "new table", { tones: { [j]: "ok", [j + oldCap]: "warn" }, always: [j, j + oldCap], entryTones: tones, entryTags: tags }), oldBuckets: bucketView(oldTab, "old table", { isTable: false, focus: j }), facts: facts(), simplified: SIMPLE }
          });
        }
      };
      keys.forEach((key, value) => {
        const hash = hashStep(key);
        const index = (table.length - 1) & hash;
        S.step("Pick the bucket", ["int index = (table.length - 1) & hash;", 1], withState({ key, hash, "table.length": table.length, index }), {
          ask: ask.number(`hash = ${num(hash)} and table.length = ${table.length}. Which bucket does \`(table.length - 1) & hash\` pick?`, index, `The low ${log2(table.length)} ${log2(table.length) === 1 ? "bit" : "bits"} of ${num(hash)} are ${bits32(hash).slice(32 - Math.max(1, log2(table.length)))} in binary = ${index}.${hashCode(key) !== hash && ((table.length - 1) & hashCode(key)) !== index ? ` Without the spread step it would have been bucket ${(table.length - 1) & hashCode(key)}.` : ""}`),
          note: `${keyText(key)} belongs in bucket ${index}.${hashCode(key) !== hash && ((table.length - 1) & hashCode(key)) !== index ? ` The spread step moved it: h alone would give bucket ${(table.length - 1) & hashCode(key)}.` : ""}`,
          view: { bits: indexBits(hash, table.length, index), buckets: bucketView(table, "table", { focus: index }), facts: facts(), simplified: SIMPLE }
        });
        let p = table[index];
        const storeView = (extraTags) => ({ buckets: bucketView(table, "table", { focus: index, focusKey: key, tags: extraTags }), facts: facts(), simplified: SIMPLE });
        if (!p) {
          table[index] = node(hash, key, value);
          S.step("Store the entry", "table[index] = new Node(hash, key, value);", withState({ key, value, index, size }), {
            ask: ask.choice(`put(${keyText(key)}, ${value}): what does put do at bucket ${index}?`, storeQ, storeQ[0], `Bucket ${index} is null, so the new node becomes its whole chain.`),
            note: `${keyText(key)}=${value} is the first node in bucket ${index}.`,
            view: storeView()
          });
        } else {
          let binCount = 0;
          const chainKeys = chainOf(p).map(e => keyText(e.key)).join(", ");
          for (;;) {
            if (p.hash === hash && sameKey(p.key, key)) {
              p.value = value;
              S.step("Store the entry", "p.value = value;", withState({ key, value, index, size }), {
                ask: ask.choice(`put(${keyText(key)}, ${value}): bucket ${index} holds ${chainKeys}. What does put do?`, storeQ, storeQ[2], `${keyText(key)} is already in the chain (same hash and equals is true), so only its value changes. size stays ${size}.`),
                note: `${keyText(key)} now maps to ${value}. put returns at once: no new node, so no size check and no resize.`,
                view: storeView()
              });
              return;
            }
            if (!p.next) {
              p.next = node(hash, key, value);
              const sameHash = chainOf(table[index]).some(e => e !== p.next && e.hash === hash);
              S.step("Store the entry", "p.next = new Node(hash, key, value);", withState({ key, value, index, binCount, size }), {
                ask: ask.choice(`put(${keyText(key)}, ${value}): bucket ${index} holds ${chainKeys}. What does put do?`, storeQ, storeQ[1], `${keyText(key)} is not in the chain${sameHash ? " (a key there has the same hash, but equals is false)" : " (the keys only share their low bits)"}, so a node is appended at the tail.`),
                note: `Collision: ${keyText(key)} is appended after ${binCount + 1} ${binCount ? "nodes" : "node"}. binCount = ${binCount} counts the nodes passed before the last one; treeifyBin runs when binCount >= TREEIFY_THRESHOLD − 1 = 7, that is when the chain had 8 nodes before this one.`,
                view: Object.assign(storeView(), binCount >= 6 && !treeBins.has(index) ? { callout: { tone: "info", title: "Treeify thresholds.", text: TREEIFY } } : {})
              });
              if (binCount >= 7 && !treeBins.has(index)) {
                if (table.length < 64) {
                  S.step("Treeify, or resize while the table is small", ["resize();", 2], withState({ index, "table.length": table.length }), {
                    ask: ask.choice(`Bucket ${index} now has ${binCount + 2} nodes, so treeifyBin runs. table.length = ${table.length}. What does it do?`, treeQ, treeQ[0], `${table.length} < MIN_TREEIFY_CAPACITY = 64: a long chain in a small table is better fixed by doubling the table, which may split it.`),
                    note: "treeifyBin resizes instead of building a tree. The size check after this put still runs.",
                    view: { buckets: bucketView(table, "table", { focus: index }), facts: facts(), callout: { tone: "info", title: "Treeify thresholds.", text: TREEIFY }, simplified: SIMPLE }
                  });
                  resize();
                } else {
                  treeBins.add(index);
                  S.step("Treeify, or resize while the table is small", "treeBins.add(index);", withState({ index, "table.length": table.length }), {
                    ask: ask.choice(`Bucket ${index} now has ${binCount + 2} nodes, so treeifyBin runs. table.length = ${table.length}. What does it do?`, treeQ, treeQ[1], `table.length = ${table.length} >= MIN_TREEIFY_CAPACITY = 64, so the chain becomes a tree bin: lookups in it take O(log n) instead of O(n).`),
                    note: `Bucket ${index} is now a tree bin, ordered by hash and then by compareTo. Simplified: the widget draws it as a list in that order; the real bin is a red-black tree of TreeNodes.`,
                    view: { buckets: bucketView(table, "table", { focus: index }), facts: facts(), callout: { tone: "info", title: "Treeify thresholds.", text: TREEIFY }, simplified: SIMPLE }
                  });
                }
              }
              break;
            }
            p = p.next;
            binCount++;
          }
        }
        size++;
        const grows = size > threshold;
        S.step("Count it against the threshold", "size++;", withState({ key, size, threshold, "table.length": table.length }), {
          ask: ask.choice(`A new key went in, so size is now ${size}. threshold = ${threshold}. What happens next?`, loadQ, grows ? loadQ[0] : loadQ[1], grows ? `${size} > ${threshold}: the table is more than 75% full, so put calls resize().` : `${size} <= ${threshold}: no resize yet.`),
          note: grows ? `size = ${size} > threshold = ${threshold}: resize.` : `size = ${size}, threshold = ${threshold}: ${threshold - size} more ${threshold - size === 1 ? "key" : "keys"} before the table doubles.`,
          view: { buckets: bucketView(table, "table", { focus: index }), facts: facts(), simplified: SIMPLE }
        });
        if (grows) resize();
      });
      if (keys.length) {
        const key = keys[0];
        const hash = hashStep(key);
        const index = (table.length - 1) & hash;
        S.step("Look the key up again", ["int index = (table.length - 1) & hash;", 2], withState({ key, hash, "table.length": table.length, index }), {
          ask: ask.number(`get(${keyText(key)}): hash = ${num(hash)} and table.length is now ${table.length}. Which bucket does get look in?`, index, `get recomputes the index with the current table: the low ${log2(table.length)} bits of ${num(hash)} give ${index}.`),
          note: `get looks only in bucket ${index}, and compares hash first, then equals.`,
          view: { bits: indexBits(hash, table.length, index), buckets: bucketView(table, "table", { focus: index, focusKey: key }), facts: facts(), simplified: SIMPLE }
        });
        let found = null;
        for (let p = table[index]; p; p = p.next) if (p.hash === hash && sameKey(p.key, key)) { found = p; break; }
        S.step("Look the key up again", "return p.value;", withState({ key, index, returns: found.value }), {
          ask: ask.number(`get(${keyText(key)}) walks bucket ${index}. Which value does it return?`, found.value, keys.filter(k => sameKey(k, key)).length > 1 ? `${keyText(key)} was put more than once; the last put replaced the value, so get returns ${found.value}.` : `${keyText(key)} was put with value ${found.value} (its position in keys).`),
          note: `get(${keyText(key)}) = ${found.value}.${treeBins.has(index) ? " In a tree bin the real map finds it with a tree search (getTreeNode)." : ""}`,
          view: { buckets: bucketView(table, "table", { focus: index, focusKey: key }), facts: facts(), simplified: SIMPLE }
        });
      }
    }
  });

  // ================================================================ integer-cache
  W.engine("hashmap", "integer-cache", {
    title: "The Integer cache: what == compares on boxed values",
    code: `static void compare(int[] values) {
    for (int v : values) {
        Integer a = v;
        Integer b = Integer.valueOf(v);
        boolean sameObject = a == b, sameValue = a.equals(b);
    }
}`,
    example: { values: [100, 127, 128, -128, -129, 1000] },
    limits: { len: 10, abs: 99999 },
    run(input, S) {
      const values = input.values;
      const results = [];
      const table = () => ({ caption: "results so far", head: ["v", "a == b", "a.equals(b)"], rows: results.map(r => [r.v, String(r.same), String(r.eq)]), marks: Object.fromEntries(results.map((r, i) => [i, { text: r.same ? "same object" : "two objects", tone: r.same ? "ok" : "bad" }])), emptyText: "none yet" });
      const facts = [["IntegerCache.low", "−128 (fixed)"], ["IntegerCache.high", "127 by default"]];
      S.set({ invariant: "Integer a = v; autoboxes with Integer.valueOf(v). For −128 <= v <= 127 that returns the one shared object in IntegerCache.cache, so == is true; otherwise each call makes a new Integer, so == compares two different objects and is false. equals compares the values and is always true here." });
      S.step("Box each value twice", "for (int v : values) {", { values: values.slice() }, {
        note: "a is autoboxed (the compiler writes Integer.valueOf(v)); b calls Integer.valueOf(v) directly. Both go through the same cache.",
        view: { table: table(), facts, callout: { tone: "info", title: "Where the range comes from.", text: "In the JDK 21 source, IntegerCache.low = −128 and high = 127, unless the JVM starts with -XX:AutoBoxCacheMax=<size> (or the property java.lang.Integer.IntegerCache.high), which can only raise high. The language guarantees the cache for −128 to 127 only (JLS 5.1.7)." } }
      });
      const opts = ["true: a and b are the same object", "false: a and b are two different objects"];
      for (const v of values) {
        const same = v >= -128 && v <= 127;
        results.push({ v, same, eq: true });
        S.step("Compare the boxes", "boolean sameObject = a == b, sameValue = a.equals(b);", { v, a: v, b: v, sameObject: same, sameValue: true }, {
          ask: ask.choice(`v = ${num(v)}. Is \`a == b\` true?`, opts, same ? opts[0] : opts[1], same ? `${num(v)} is between −128 and 127, so both boxes are IntegerCache.cache[v + 128] = cache[${v + 128}]: one object.` : `${num(v)} is outside −128..127, so each valueOf call returns a new Integer: == compares two references and they differ.`),
          note: same ? `a == b is true and a.equals(b) is true. The same code would print false for a value just outside the range, which is why == on Integer is a bug that tests with small numbers do not catch.` : `a == b is false, but a.equals(b) is true. Compare boxed values with equals, or unbox them (a.intValue() == b.intValue()). A Map<Integer, Integer> lookup such as map.get(x) == map.get(y) has the same trap.`,
          view: { boxes: { v, same }, table: table(), facts }
        });
      }
    }
  });
})();
