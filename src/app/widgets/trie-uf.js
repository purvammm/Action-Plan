/* trie-uf.js · the "Trie and union-find boards": a trie built word by word, then a prefix query
 * that collects every word below the prefix; and a union-find forest with union by size and path
 * compression. Both draw their trees with the shared part W.parts.roundTree (tree.js): the trie
 * with one round node per letter and a double ring where a word ends, every node in the place it
 * has in the finished trie (so nothing moves as words arrive); the forest with each node pointing
 * at its parent, roots on top, so a union or a path compression slides nodes up to their root.
 *
 * Each engine records the steps of the Java method in practice/widgets/trie-uf/<engine>.java
 * (tools/verify-widgets.mjs checks that they match). A trie node is recorded as the prefix it
 * stands for ("" for the root); parent and size are recorded as the int arrays they are. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask } = W;
  const { num, plural } = W._h;

  W.renderer("trie-uf", {
    render(step, ctx) {
      const v = step.view || {};
      const trees = W.parts.roundTree ? (v.trees || []).map(t => W.parts.roundTree(t, ctx)).join("") : "";
      return `<div class="tu">${trees ? `<div class="tu-trees">${trees}</div>` : ""}${W.parts.view({ strips: v.strips, facts: v.facts, table: v.table, list: v.list, callout: v.callout }, ctx)}</div>`;
    },
    describe(step) {
      const v = step.view || {};
      const out = W.parts.describeRoundTree ? (v.trees || []).map(W.parts.describeRoundTree) : [];
      if (v.extra) out.push(v.extra);
      const rest = W.parts.describe({ strips: v.strips, facts: v.facts, table: v.table, list: v.list, callout: v.callout });
      if (rest && rest !== ".") out.push(rest.replace(/\.$/, ""));
      return out.join(". ") + ".";
    }
  });

  /** at(sig, snippet, nth): the line of snippet inside the method whose first line contains sig (see tree.js). */
  function lineFinder(code) {
    const lines = code.split("\n");
    return function at(sig, snippet, nth) {
      const start = lines.findIndex(l => l.includes(sig));
      if (start < 0) throw new Error(`no line of the code contains "${sig}"`);
      if (snippet == null) return start + 1;
      const indent = lines[start].match(/^ */)[0];
      let end = lines.length - 1;
      for (let i = start + 1; i < lines.length; i++) if (lines[i] === indent + "}") { end = i; break; }
      const want = String(snippet).trim();
      let hits = [];
      for (let i = start; i <= end; i++) if (lines[i].trim() === want) hits.push(i + 1);
      if (!hits.length) for (let i = start; i <= end; i++) if (lines[i].includes(want)) hits.push(i + 1);
      if (nth == null && hits.length > 1) throw new Error(`"${want}" matches lines ${hits.join(", ")} after "${sig}": give the occurrence`);
      const k = (nth || 1) - 1;
      if (!hits[k]) throw new Error(`"${want}" occurs ${hits.length} time(s) after "${sig}"`);
      return hits[k];
    };
  }
  const q = s => `"${s}"`;
  const strs = a => "[" + a.map(q).join(", ") + "]";

  // Displayed Java of each mirror (practice/widgets/trie-uf/<engine>.java, written by .work/tsort/splice-code.mjs).
  const CODE = {
    "trie": `static class TrieNode {
    TrieNode[] next = new TrieNode[26];
    boolean isEnd;
}

static List<String> buildAndQuery(String[] words, String query) {
    TrieNode root = new TrieNode();
    for (String word : words) {
        insert(root, word);
    }
    return startsWith(root, query);
}

static void insert(TrieNode root, String word) {
    TrieNode node = root;
    for (int i = 0; i < word.length(); i++) {
        char c = word.charAt(i);
        if (node.next[c - 'a'] == null) {
            node.next[c - 'a'] = new TrieNode();
        }
        node = node.next[c - 'a'];
    }
    node.isEnd = true;
}

static List<String> startsWith(TrieNode root, String query) {
    List<String> matches = new ArrayList<>();
    TrieNode node = root;
    for (int i = 0; i < query.length(); i++) {
        char c = query.charAt(i);
        node = node.next[c - 'a'];
        if (node == null) {
            return matches;
        }
    }
    collect(node, new StringBuilder(query), matches);
    return matches;
}

static void collect(TrieNode node, StringBuilder path, List<String> matches) {
    if (node.isEnd) {
        matches.add(path.toString());
    }
    for (char c = 'a'; c <= 'z'; c++) {
        TrieNode child = node.next[c - 'a'];
        if (child != null) {
            path.append(c);
            collect(child, path, matches);
            path.deleteCharAt(path.length() - 1);
        }
    }
}`,
    "union-find": `static int[] parent;
static int[] size;
static int components;

static int connect(int n, int[][] unions) {
    parent = new int[n];
    size = new int[n];
    for (int i = 0; i < n; i++) {
        parent[i] = i;
        size[i] = 1;
    }
    components = n;
    for (int[] u : unions) {
        union(u[0], u[1]);
    }
    return components;
}

static int find(int x) {
    if (parent[x] != x) {
        parent[x] = find(parent[x]);
    }
    return parent[x];
}

static boolean union(int a, int b) {
    int rootA = find(a);
    int rootB = find(b);
    if (rootA == rootB) {
        return false;
    }
    if (size[rootA] < size[rootB]) {
        int t = rootA;
        rootA = rootB;
        rootB = t;
    }
    parent[rootB] = rootA;
    size[rootA] += size[rootB];
    components--;
    return true;
}`
  };
  // End of the displayed Java.

  // ------------------------------------------------------------ trie (LeetCode 208, prefix query)
  W.engine("trie-uf", "trie", {
    title: "A trie built word by word, then a prefix query",
    code: CODE.trie,
    example: { words: ["car", "cat", "cart", "dog"], query: "ca" },
    limits: { len: 8, str: 10 },
    chars: ["c"],
    validate: input => {
      const bad = input.words.find(w => !/^[a-z]+$/.test(w));
      if (bad !== undefined) return { field: "words", message: bad === "" ? "Every word needs at least one letter." : `"${bad}" may contain only the lowercase letters a to z.` };
      if (!/^[a-z]*$/.test(input.query)) return { field: "query", message: "query may contain only the lowercase letters a to z (or be empty, which matches every word)." };
      return null;
    },
    run(input, S) {
      const words = input.words, query = input.query;
      const at = lineFinder(CODE.trie);
      const INS = "static void insert(", SW = "static List<String> startsWith(", COL = "static void collect(", TOP = "static List<String> buildAndQuery(";
      // the finished trie first: every node keeps the place it will have at the end
      const all = new Set([""]);
      for (const w of words) for (let i = 1; i <= w.length; i++) all.add(w.slice(0, i));
      const order = [];
      (function dfs(p) { order.push(p); for (let c = 97; c <= 122; c++) { const k = p + String.fromCharCode(c); if (all.has(k)) dfs(k); } })("");
      const made = new Set([""]), ends = new Set(), matches = [];
      let k = -1;
      S.set({ invariant: "Each node stands for one prefix: the letters on the path from the root. A node is marked isEnd when a whole word ends there. Words that share a prefix share its nodes, so the trie has at most one node per distinct prefix, and a look-up costs the length of the word, not the number of words." });
      const view = (o) => {
        o = o || {};
        const path = new Set(o.path || []);
        const found = new Set(o.found || []);
        const nodes = order.map(p => {
          let state = made.has(p) ? "plain" : "hidden", tag = p === "" ? "root" : "";
          if (path.has(p)) state = "path";
          if (found.has(p)) state = "match";
          if (o.fresh === p) { state = "new"; tag = "new"; }
          if (o.cur === p) { state = o.fresh === p ? "new" : "active"; tag = o.curTag || (p === "" ? "root" : "node"); }
          if (o.hit === p) { state = "match"; tag = "found"; }
          return { id: "t:" + p, parent: p === "" ? null : "t:" + p.slice(0, -1), label: p === "" ? "" : p[p.length - 1], state, tag, ring: ends.has(p), sub: ends.has(p) ? "end" : "" };
        });
        const strips = [{ name: "words", caption: "inserted left to right", values: words.map(q), pointers: k >= 0 && k < words.length ? [{ name: "word", at: k, kind: "a" }] : [], regions: Math.min(k, words.length) > 0 ? [{ from: 0, to: Math.min(k, words.length) - 1, label: "in the trie", shade: "cross" }] : [], emptyText: "No words." }];
        if (o.query) strips.push({ name: "matches", caption: `words that start with ${q(query)}`, values: matches.map(q), emptyText: "No match yet." });
        return {
          trees: [{ name: "trie", layout: "tidy", nodes, caption: "one node per letter; a double ring marks the end of a word", ringWord: "a word ends here", legend: [["active", "node"], ["path", o.query ? "the prefix walked so far" : "this word's path"], ["new", "added for this word"], ["ring", "isEnd: a word ends here"], ["match", "a word the query found"]], emptyText: "The trie is empty." }],
          strips,
          facts: [["nodes", `${made.size} (root included)`], ["words inserted", Math.max(0, Math.min(k, words.length))], ["query", query === "" ? '"" (empty: every word)' : q(query)]],
          callout: o.callout
        };
      };
      S.step("Start with an empty root", at(TOP, "TrieNode root = new TrieNode();"), { node: "", isEnd: false }, {
        note: `The root stands for the empty prefix. ${plural(words.length, "word")} will go in, then the query ${q(query)}.`,
        view: view({ cur: "" })
      });
      const walkOpts = ["follow the existing node", "add a new node"];
      words.forEach((word, wi) => {
        k = wi;
        let addedCount = 0;
        const path = [""];
        for (let i = 0; i < word.length; i++) {
          const c = word[i], p = word.slice(0, i + 1);
          const added = !made.has(p);
          if (added) { made.add(p); addedCount++; }
          path.push(p);
          S.step("Walk down, adding missing nodes", at(INS, "node = node.next[c - 'a'];"), { word, i, c, node: p, isEnd: ends.has(p), added }, {
            ask: ask.choice(`Inserting ${q(word)}: the next letter is '${c}', below ${q(word.slice(0, i))}. Is there already a node for it?`, walkOpts, added ? walkOpts[1] : walkOpts[0], added ? `No word inserted so far starts with ${q(p)}, so node.next['${c}' − 'a'] is null and a new node is made.` : `An earlier word starts with ${q(p)} too, so the node exists and is shared.`),
            note: `${added ? "A new node" : "The existing node"} for ${q(p)}. node moves down to it${ends.has(p) ? "; it already ends a shorter word" : ""}.`,
            view: view({ path: path.slice(0, -1), cur: p, fresh: added ? p : null })
          });
        }
        ends.add(word);
        S.step("Mark the end of the word", at(INS, "node.isEnd = true;"), { word, node: word, isEnd: true }, {
          ask: ask.number(`The loop has read every letter of ${q(word)}. How many new nodes did this word add to the trie?`, addedCount, addedCount === word.length ? "None of its prefixes was in the trie, so every letter needed a node." : addedCount ? `The first ${word.length - addedCount} letters were shared with earlier words.` : "Every prefix was already there: only isEnd changes, if it was false."),
          note: `${q(word)} ends here, so isEnd = true. ${addedCount ? `${plural(addedCount, "new node")} for ${word.length} ${word.length === 1 ? "letter" : "letters"}.` : "No new node: the word was already a path in the trie."}`,
          view: view({ path: path.slice(0, -1), cur: word, curTag: "isEnd" })
        });
      });
      k = words.length;
      // the query
      const qpath = [""];
      let node = "";
      for (let i = 0; i < query.length; i++) {
        const c = query[i], p = query.slice(0, i + 1);
        const exists = made.has(p);
        node = exists ? p : null;
        S.step("Walk down the prefix", at(SW, "node = node.next[c - 'a'];"), { query, i, c, node: exists ? p : null, isEnd: exists ? ends.has(p) : null, matches: [] }, {
          ask: ask.choice(`The query reads '${c}' below ${q(query.slice(0, i))}. Is there a node for ${q(p)}?`, ["yes: keep walking", "no: no word has this prefix"], exists ? "yes: keep walking" : "no: no word has this prefix", exists ? `Some word starts with ${q(p)}.` : `No word starts with ${q(p)}, so node.next['${c}' − 'a'] is null.`),
          note: exists ? `node = the node for ${q(p)}.` : `node.next['${c}' − 'a'] is null: no word starts with ${q(p)}.`,
          view: view({ query: true, path: qpath.slice(), cur: exists ? p : null, callout: exists ? null : { tone: "info", title: "No such prefix.", text: `The walk falls off the trie at '${c}'.` } })
        });
        if (!exists) {
          S.step("Stop: no word has this prefix", at(SW, "return matches;", 1), { query, matches: [] }, {
            ask: ask.number("node is null. How many words does `startsWith` return?", 0, "It returns the empty list at once: the trie has no word with this prefix."),
            note: `startsWith(${q(query)}) returns []. It looked at ${i + 1} ${i ? "letters" : "letter"} and never touched the other words: the cost is the length of the query.`,
            view: view({ query: true, path: qpath.slice() })
          });
          return;
        }
        qpath.push(p);
      }
      const found = [];
      (function collect(p) {
        if (ends.has(p)) {
          matches.push(p);
          found.push(p);
          S.step("Collect every word below the prefix", at(COL, "matches.add(path.toString());"), { node: p, isEnd: true, matches: matches.slice() }, {
            ask: ask.text(`collect searches below ${q(query)}, trying the children from 'a' to 'z'. Which word does it find next?`, p, `A word that ends higher up comes first, then the children in alphabetical order: ${q(p)}.`),
            note: `${q(p)} ends here, so it joins matches: ${strs(matches)}.`,
            view: view({ query: true, path: qpath.slice(), found: found.slice(0, -1), hit: p })
          });
        }
        for (let c = 97; c <= 122; c++) { const kid = p + String.fromCharCode(c); if (made.has(kid)) collect(kid); }
      })(node);
      S.step("Return the matches", at(SW, "return matches;", 2), { query, matches: matches.slice() }, {
        ask: ask.number(`collect is done. How many words start with ${q(query)}?`, matches.length, matches.length ? strs(matches) + "." : "The prefix exists, but no word ends at or below it."),
        note: `startsWith(${q(query)}) returns ${strs(matches)}: alphabetical order, because collect tries the letters from 'a' to 'z'.`,
        view: view({ query: true, path: qpath.slice(), found })
      });
    }
  });

  // ------------------------------------------------------------ union-find (union by size, path compression)
  W.engine("trie-uf", "union-find", {
    title: "Union-find: union by size and path compression",
    code: CODE["union-find"],
    example: { n: 6, unions: [[0, 1], [2, 3], [1, 3], [4, 5], [0, 2], [3, 5]] },
    limits: { abs: 99, items: 10 },
    validate: input => {
      if (input.n < 1 || input.n > 10) return { field: "n", message: "n must be from 1 to 10, so that the forest stays readable." };
      for (let i = 0; i < input.unions.length; i++) {
        const [a, b] = input.unions[i];
        if (a < 0 || a >= input.n || b < 0 || b >= input.n) return { field: "unions", message: `unions[${i}] = [${a}, ${b}]: both elements must be from 0 to ${input.n - 1}.` };
      }
      return null;
    },
    run(input, S) {
      const n = input.n, unions = input.unions;
      const at = lineFinder(CODE["union-find"]);
      const CON = "static int connect(", UN = "static boolean union(";
      const parent = Array.from({ length: n }, (_, i) => i), size = new Array(n).fill(1);
      let components = n, done = 0, compressed = 0;
      S.set({ invariant: "Each set is a tree: parent[x] leads towards the set's root, and a root is its own parent. size[r] counts the elements under root r. Union hangs the smaller tree under the bigger root, so trees stay O(log n) tall, and find points every node it passes straight at the root, so later finds are almost O(1)." });
      const rootOf = x => { while (parent[x] !== x) x = parent[x]; return x; };
      const pathOf = x => { const p = [x]; while (parent[x] !== x) { x = parent[x]; p.push(x); } return p; };
      const tall = r => { let best = 0; for (let i = 0; i < n; i++) if (rootOf(i) === r) { let d = 0, x = i; while (parent[x] !== x) { x = parent[x]; d++; } best = Math.max(best, d); } return best; };
      /** o: { a, b, rootA, rootB, path: [ids], hung } */
      const view = (o) => {
        o = o || {};
        const path = new Set(o.path || []);
        const tagOf = i => [o.a === i ? "a" : "", o.b === i ? "b" : "", o.rootA === i ? "rootA" : "", o.rootB === i ? "rootB" : ""].filter(Boolean).join(", ");
        const nodes = [];
        for (let i = 0; i < n; i++) {
          const root = parent[i] === i;
          let state = path.has(i) ? "path" : "plain";
          if (o.rootA === i || o.rootB === i) state = "active";
          if (o.hung === i) state = "new";
          nodes.push({ id: "e" + i, parent: root ? null : "e" + parent[i], label: String(i), state, tag: tagOf(i), sub: root ? `size ${size[i]}` : "" });
        }
        const roots = [];
        for (let i = 0; i < n; i++) if (parent[i] === i) roots.push(i);
        const ptr = [];
        if (o.a != null) ptr.push({ name: "a", at: o.a, kind: "a" });
        if (o.b != null) ptr.push({ name: "b", at: o.b, kind: "b" });
        return {
          trees: [{ name: "forest", layout: "tidy", arrows: true, nodes, caption: "each element points at its parent; roots on top", legend: [["active", "a root being compared or linked"], ["path", "the path the last find walked"], ["new", "the root that was just hung below"]] }],
          strips: [
            { name: "parent", caption: "a root is its own parent", values: parent.slice(), pointers: ptr, regions: [], marks: roots.map(r => ({ at: r, text: "root", tone: "ok" })) },
            { name: "size", caption: "meaningful at roots only", values: size.slice(), pointers: [], regions: [] }
          ],
          facts: [["components", components, "accent"], ["unions done", `${done} of ${unions.length}`], ["tallest tree", `${Math.max(0, ...roots.map(tall))} ${Math.max(0, ...roots.map(tall)) === 1 ? "link" : "links"} deep`], ["parent links shortened by find", compressed]],
          extra: o.extra || "",
          callout: o.callout
        };
      };
      S.step("Start with n separate roots", at(CON, "components = n;"), { parent: parent.slice(), size: size.slice(), components }, {
        note: `${plural(n, "element")}, each in a set of its own: parent[i] = i and size[i] = 1.${unions.length ? "" : " There are no unions to do."}`,
        view: view({})
      });
      const find = x => { if (parent[x] !== x) { const r = find(parent[x]); if (parent[x] !== r) compressed++; parent[x] = r; } return parent[x]; };
      const findAsk = (name, x, path) => ask.number(`\`find(${name})\` with ${name} = ${x}. Which root does it return?`, path[path.length - 1], path.length > 1 ? `It follows the parent links ${path.join(" to ")}.` : `${x} is its own parent: it is a root.`);
      const findNote = (name, x, path) => path.length > 2 ? `find(${x}) walked ${path.join(", ")} and returned ${path[path.length - 1]}. Path compression pointed ${path.slice(0, -2).join(" and ")} straight at the root: the outlined cells of parent changed.` : path.length === 2 ? `find(${x}) went one link up, to the root ${path[1]}. Nothing to compress.` : `${x} is a root, so find(${x}) returns ${x} at once.`;
      unions.forEach(([a, b]) => {
        const pa = pathOf(a);
        let rootA = find(a);
        S.step("Find both roots, compressing the paths", at(UN, "int rootA = find(a);"), { a, b, rootA, parent: parent.slice() }, {
          ask: findAsk("a", a, pa), note: findNote("a", a, pa),
          view: view({ a, b, rootA, path: pa })
        });
        const pb = pathOf(b);
        let rootB = find(b);
        S.step("Find both roots, compressing the paths", at(UN, "int rootB = find(b);"), { a, b, rootA, rootB, parent: parent.slice() }, {
          ask: findAsk("b", b, pb), note: findNote("b", b, pb),
          view: view({ a, b, rootA, rootB, path: pb })
        });
        if (rootA === rootB) {
          done++;
          S.step("Skip a union inside one set", at(UN, "return false;"), { a, b, rootA, rootB, components }, {
            ask: ask.number(`rootA = rootB = ${rootA}. How many sets are there after this union?`, components, "a and b are in one set already, so union returns false and nothing changes."),
            note: `${a} and ${b} already share the root ${rootA}: no link is added.`,
            view: view({ a, b, rootA, rootB, callout: { tone: "info", title: "Already connected.", text: `${a} and ${b} are in the same set.` } })
          });
          return;
        }
        const sa = size[rootA], sb = size[rootB];
        if (size[rootA] < size[rootB]) { const t = rootA; rootA = rootB; rootB = t; }
        parent[rootB] = rootA;
        size[rootA] += size[rootB];
        components--;
        done++;
        const origA = sa < sb ? rootB : rootA, origB = sa < sb ? rootA : rootB;
        S.step("Hang the smaller tree under the bigger root", at(UN, "components--;"), { a, b, rootA, rootB, parent: parent.slice(), size: size.slice(), components }, {
          ask: ask.number(`size[${origA}] = ${sa} and size[${origB}] = ${sb}. Which root goes under the other?`, rootB, sa === sb ? `A tie: rootB (${rootB}, the root of b) goes under rootA.` : `The smaller tree's root, ${rootB}, goes under the bigger one, so no element gets deeper than it has to.`),
          note: `parent[${rootB}] = ${rootA} and size[${rootA}] = ${size[rootA]}. ${plural(components, "set")} left.${sa < sb ? " The two roots were swapped first, so that rootA is the bigger one." : ""}`,
          view: view({ a, b, rootA, rootB, hung: rootB })
        });
      });
      S.step("Return the number of sets", at(CON, "return components;"), { parent: parent.slice(), size: size.slice(), components }, {
        ask: ask.number("Every union is done. How many sets are left?", components, `Each successful union joined two sets: ${n} − ${n - components} = ${components}.`),
        note: `components = ${components}. With union by size and path compression, m operations cost O(m α(n)), where α grows so slowly that it is below 5 for any real n.`,
        view: view({})
      });
    }
  });
})();
