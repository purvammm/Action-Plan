// Lesson 16.2 · Prefix-driven problems. Outputs below come from Java 21 runs of the files in
// practice/examples/m16-l2/.

// The trie below "ma" for maur, mau, mahe, mandi: [label, x, y, class, order]
const MA = [["root", 300, 24, "c-box"], ["m", 300, 84, "c-box"], ["ma", 300, 144, "c-alt"], ["mo", 520, 144, "c-mute"],
  ["mah", 140, 204, "c-box"], ["man", 300, 204, "c-box"], ["mau", 460, 204, "c-hl", "3"],
  ["mahe", 140, 264, "c-hl", "1"], ["mand", 300, 264, "c-box"], ["maur", 460, 264, "c-hl", "4"], ["mandi", 300, 324, "c-hl", "2"]];
const MA_LINKS = [[0, 1, "m"], [1, 2, "a"], [1, 3, "o"], [2, 4, "h"], [2, 5, "n"], [2, 6, "u"], [4, 7, "e"], [5, 8, "d"], [6, 9, "r"], [8, 10, "i"]];
const mbox = ([label, x, y, cls, order]) => `<rect class="${cls}" x="${x - 36}" y="${y - 16}" width="72" height="32" rx="8"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${label === "root" ? "root" : `"${label}"`}</text>${order ? `<circle class="c-alt" cx="${x + 46}" cy="${y - 12}" r="11"/><text class="t-s t-b" x="${x + 46}" y="${y - 8}" text-anchor="middle">${order}</text>` : ""}`;
const mlink = ([a, b, c]) => { const [, x1, y1] = MA[a], [, x2, y2] = MA[b]; return `<path class="ln" d="M ${x1} ${y1 + 16} L ${x2} ${y2 - 16}"/><text class="t-s t-b" x="${(x1 + x2) / 2 + (x2 > x1 ? 8 : x2 < x1 ? -16 : 6)}" y="${(y1 + y2) / 2 + 4}">${c}</text>`; };

export default {
  id: "m16-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m16-l1", "m04-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many string questions are really questions about prefixes: which names start with what the passenger has typed, which stored abbreviation begins this word, which names fit a pattern with unknown letters. A trie answers all of them with the same two moves. First walk to the node of the prefix, one step per letter. Then explore below that node, but only as far as the question needs.</p>`,
  analogy: {
    text: `<p>An enquiry clerk at a Rail Saathi station keeps a card for every station on the network, filed by name. To suggest three stations for "ma", he opens the drawer at "ma" and reads the first three cards. To shorten a word on the announcement board, he flips forward letter by letter and stops at the first card that matches. For a passenger who remembers only some letters, he has to look behind every possible letter where a gap is.</p>`,
    limit: `<p>The clerk's drawer is sorted once and for all. A trie only gives the cards in alphabetical order if you visit each node's children from a to z and take a node's own word before the longer ones; a hash map of children shuffles them.</p>`
  },
  how: `<p><b>The common move.</b> Walk from the root along the letters of a prefix. If a letter has no child, no stored word has that prefix and the walk stops. Otherwise you reach the prefix's node, and everything stored below it starts with the prefix. What happens next depends on the question.</p>
<p><b>Collect in order: search suggestions (LeetCode 1268).</b> Below a node, a depth-first search that takes the node's own word first and then visits the children from a to z meets the words in increasing order (the first diagram): a word comes before every word that extends it, and at the first letter where two words differ, the smaller letter's branch is visited first. To suggest three names, stop as soon as three are collected. There are two ways to use this for a search box. <i>On demand:</i> after each typed letter, collect from the prefix's node; the cost is a few steps per suggestion, however many names lie below. <i>Precomputed:</i> insert the names in sorted order and let every node on a name's path keep the first three names that pass through it; each keystroke then costs one more step down from the previous node plus reading a list. Either way, the box needs an answer for every typed letter: once the walk has left the trie, every longer prefix has no match either, but each still gets its own empty list. With a fixed list you need no trie at all: sort it, find the first name at least as large as the prefix by binary search, and check the next three.</p>
<p><b>Stop at the first word end: replacing words by their roots (LeetCode 648).</b> Store the roots. For each word of a sentence, walk its letters and stop at the first node marked as a word: that is the shortest root that starts the word. If the walk falls off first, no root starts the word and it stays as it is. In <code>PrefixQueries.java</code> the roots "pl", "plat", "ex", "exp", "dep", "arr" and "jn" turn "platform two express departs arriving junction late" into "pl two ex dep arr junction late" for a platform display.</p>
<p><b>Branch at a wildcard: search with dots (LeetCode 211).</b> In a pattern such as "p.n.", a letter follows one child, but a dot may be any letter, so the search tries every child that exists. Write it as a recursive question: <code>matches(node, i)</code> asks whether some stored word below <code>node</code> matches the pattern from position i. When i reaches the end, the answer is <code>node.isWord</code>, because the word must end exactly there. At a dot, return <code>true</code> as soon as one child succeeds, and <code>false</code> only after all have failed (the second diagram). Each dot multiplies the number of live paths by at most 26: d dots and length L cost at most 26<sup>d</sup> · L steps.</p>
<p><b>Descend only through word ends: the longest word built one letter at a time (LeetCode 720).</b> A word can be built one letter at a time when every one of its prefixes is itself a word, which in the trie means every node on its path is marked. So search from the root and enter only children marked as words; the deepest node reached is the answer, and visiting children from a to z keeps the smallest word among the longest. <code>PrefixQueries.java</code> finds "arakkonam" (Arakkonam Junction): a, ar, ara, …, arakkona are all in the game's list, while "bhopal" fails at "bho".</p>
<p><b>Order needs the right children.</b> An array of 26 gives the a-to-z order for free, and so does a <code>TreeMap&lt;Character, Node&gt;</code>. A <code>HashMap</code> does not: in <code>HashMapOrder.java</code> the names below "ma" come out as mathura, madurai, mau, manmad, the order of the hash table's buckets, while the sorted order is madurai, manmad, mathura, mau.</p>`,
  diagrams: [
    {
      id: "collect-order", title: "Walk to the prefix's node, then collect below it in order",
      alt: "A trie of maur, mau, mahe, mandi and moga. The walk follows m, then a, to the node for the prefix ma, which is highlighted. Below it the children are h, n and u, visited in that order. The collect order is marked with numbers: 1 mahe, 2 mandi, 3 mau and 4 maur. mau comes before maur because a word is taken before the words that extend it. The branch for mo is greyed out: it does not start with ma.",
      svg: `<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
${MA_LINKS.map(mlink).join("")}${MA.map(mbox).join("")}
<text class="t-s" x="380" y="320">Numbers: the order in which collect finds them,</text>
<text class="t-s" x="380" y="338">which is sorted order. Stop at three for</text>
<text class="t-s" x="380" y="356">suggestions: mahe, mandi, mau.</text>
</svg>`
    },
    {
      id: "wildcard", title: "A letter follows one child; a dot tries every child",
      alt: "The pattern p dot n dot, matched against a trie of pune, puri, pali, patna, panvel, pen and pent. The letter p follows one edge. The first dot tries the three children a, e and u. Below a, the letter n is needed: pa has the child n (pan), but the next dot below pan leads only to panv, which is not a word end, so that branch fails. Below e, pen has a child t: pent ends there, a match. Below u, pun has the child e: pune, a match. Every branch that reaches the end of the pattern must end at a node marked as a word.",
      svg: `<svg viewBox="0 0 640 260" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="24">Pattern "p.n."</text>
<rect class="c-box" x="290" y="10" width="60" height="28" rx="7"/><text class="t" x="320" y="29" text-anchor="middle">"p"</text>
<path class="ln" d="M 320 38 L 160 76"/><path class="ln" d="M 320 38 L 320 76"/><path class="ln" d="M 320 38 L 480 76"/>
<text class="t-s" x="150" y="60">dot: try a</text><text class="t-s" x="326" y="62">e</text><text class="t-s" x="410" y="60">u</text>
<rect class="c-box" x="130" y="76" width="60" height="28" rx="7"/><text class="t" x="160" y="95" text-anchor="middle">"pa"</text>
<rect class="c-box" x="290" y="76" width="60" height="28" rx="7"/><text class="t" x="320" y="95" text-anchor="middle">"pe"</text>
<rect class="c-box" x="450" y="76" width="60" height="28" rx="7"/><text class="t" x="480" y="95" text-anchor="middle">"pu"</text>
<path class="ln" d="M 160 104 L 160 136"/><path class="ln" d="M 320 104 L 320 136"/><path class="ln" d="M 480 104 L 480 136"/>
<text class="t-s" x="166" y="124">n</text><text class="t-s" x="326" y="124">n</text><text class="t-s" x="486" y="124">n</text>
<rect class="c-box" x="125" y="136" width="70" height="28" rx="7"/><text class="t" x="160" y="155" text-anchor="middle">"pan"</text>
<rect class="c-box" x="285" y="136" width="70" height="28" rx="7"/><text class="t" x="320" y="155" text-anchor="middle">"pen"</text>
<rect class="c-box" x="445" y="136" width="70" height="28" rx="7"/><text class="t" x="480" y="155" text-anchor="middle">"pun"</text>
<path class="ln" d="M 160 164 L 160 196"/><path class="ln" d="M 320 164 L 320 196"/><path class="ln" d="M 480 164 L 480 196"/>
<text class="t-s" x="166" y="184">dot: v</text><text class="t-s" x="326" y="184">dot: t</text><text class="t-s" x="486" y="184">dot: e</text>
<rect class="c-mute" x="120" y="196" width="80" height="28" rx="7"/><text class="t" x="160" y="215" text-anchor="middle">"panv"</text>
<rect class="c-hl" x="280" y="196" width="80" height="28" rx="7"/><text class="t t-b" x="320" y="215" text-anchor="middle">"pent"</text>
<rect class="c-hl" x="440" y="196" width="80" height="28" rx="7"/><text class="t t-b" x="480" y="215" text-anchor="middle">"pune"</text>
<text class="t-s" x="20" y="250">"panv" is not a word end, so that branch fails. "pent" and "pune" end words: the pattern matches.</text>
</svg>`
    }
  ],
  example: {
    title: "Abbreviations, wildcards and a word built letter by letter",
    tabs: [
      { label: "PrefixQueries.java", file: "practice/examples/m16-l2/PrefixQueries.java",
        output: "display: pl two ex dep arr junction late\n\"p.n.\" matches [pent, pune] (11 nodes entered)\n\"pa...\" matches [patna] (11 nodes entered)\n\"..n\" matches [pen] (8 nodes entered)\n\"p..i\" matches [pali, puri] (13 nodes entered)\n\".....\" matches [patna] (19 nodes entered)\nlongest name built one letter at a time: arakkonam\n" },
      { label: "HashMapOrder.java", file: "practice/examples/m16-l2/HashMapOrder.java",
        output: "HashMap children: [mathura, madurai, mau, manmad]\nTreeMap children: [madurai, manmad, mathura, mau]\nsorted:           [madurai, manmad, mathura, mau]\n" }
    ],
    note: `<p>Run each with <code>java --source 21 File.java</code>. In <b>PrefixQueries</b>, "platform" stops at "pl" although "plat" is also a root, because the first word end on the way down is the shortest root; "junction" keeps its full form because the root "jn" does not start it. The wildcard search collects every match here, so you can see how the dots fan out: "....." enters 19 nodes, more than any pattern with fixed letters. The longest buildable name is found by a search that never enters a node that is not a word end. <b>HashMapOrder</b> runs the same depth-first collect over <code>HashMap</code> and <code>TreeMap</code> children: only the tree map, like an array, gives sorted order.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>A trie holds kottayam, kota, kotdwar, kotkapura and kozhikode. The collect search of this lesson (a node's word first, children from a to z, stop at three) starts at the node for "kot". Which three names does it return, in order?</p>`,
      answer: "[kota, kotdwar, kotkapura]", accept: ["[kota, kotdwar, kotkapura]", "kota, kotdwar, kotkapura", "kota kotdwar kotkapura"],
      explain: `<p>"kot" is not itself a name, so the search goes straight to its children, which exist for a (kota), d (kotdwar), k (kotkapura) and t (kottayam), and visits them in that order; it stops after the third name. kozhikode is not below "kot" at all. <code>FirstThree.java</code> prints <code>[kota, kotdwar, kotkapura]</code>. A common slip is to rank by length and put kota and kotdwar ahead of everything only because they are short.</p>` },
    { type: "fixbug", q: `<p>This root walk should return the <i>shortest</i> stored root that starts the word, but with the roots pl, plat, ex and exp it turns "platform" into "plat" and "express" into "exp". Write the line that fixes it, inside the <code>if (n.isWord)</code> block.</p>`,
      code: "static String root(Node trie, String word) {\n    Node n = trie;\n    String found = word;\n    for (int i = 0; i < word.length(); i++) {\n        n = n.next[word.charAt(i) - 'a'];\n        if (n == null) break;\n        if (n.isWord) {\n            found = word.substring(0, i + 1);\n            // the missing line\n        }\n    }\n    return found;\n}",
      answer: "return found;",
      accept: ["return found;", "return found", "return word.substring(0, i + 1);", "return word.substring(0, i + 1)", "break;", "break"],
      explain: `<p>Without stopping, the loop keeps walking and overwrites <code>found</code> at every later word end, so it returns the <i>longest</i> root. The first word end met on the way down belongs to the shortest prefix, so return at once (or break). <code>RootBug.java</code> prints <code>buggy: plat exp</code> and <code>fixed: pl ex</code>.</p>` },
    { type: "choose", q: `<p>Your station trie uses <code>HashMap&lt;Character, Node&gt;</code> children, and suggestions are collected with a depth-first search over <code>next.entrySet()</code>. The names below the prefix are correct. What goes wrong?</p>`,
      options: [
        { t: "They come out in the order of the hash table's buckets, not alphabetically", ok: true, why: "HashMapOrder.java collects mathura, madurai, mau, manmad, while the sorted order is madurai, manmad, mathura, mau. Use an array of children or a TreeMap, or sort each node's keys before visiting them." },
        { t: "Nothing: a HashMap of Characters iterates in character order", ok: false, why: "A HashMap promises no order at all, and for characters its order depends on the table size and the insertion history." },
        { t: "The search throws ConcurrentModificationException", ok: false, why: "Only a change to the map during the iteration would throw; collecting reads the trie without changing it." },
        { t: "It is correct, only slower than an array", ok: false, why: "It is slower, but it is also wrong whenever the contract asks for the smallest names first." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m16-l2/FirstThree.java", run: true, output: "[kota, kotdwar, kotkapura]\n" },
    { file: "practice/examples/m16-l2/RootBug.java", run: true, output: "buggy: plat exp\nfixed: pl ex\n" }
  ],
  mistakes: [
    { mistake: `<p>Letting each node keep "the first three names that arrive" without sorting the names first.</p>`, fix: `<p>A node's list is then in input order, not the three smallest. Sort before inserting (P1268#w1 suggests mumbai before madurai), or collect on demand in a-to-z order.</p>` },
    { mistake: `<p>Stopping the loop over typed letters as soon as the prefix leaves the trie.</p>`, fix: `<p>The contract wants one list per typed letter, empty ones included (P1268#w4 returns two lists for a three-letter word). Keep going and append empty lists; just never read a child of a <code>null</code> node (P1268#w2 throws <code>NullPointerException</code>).</p>` },
    { mistake: `<p>At a dot, returning the first child's answer from inside the loop.</p>`, fix: `<p><code>return matches(child, p, i + 1);</code> inside the loop gives up after one branch. Return <code>true</code> only when a branch succeeds and <code>false</code> after the loop (P0211#w1 misses "cd" for ".d").</p>` },
    { mistake: `<p>Ending a pattern search with <code>return true</code> instead of <code>return node.isWord</code>.</p>`, fix: `<p>A path of the right length may be only a prefix of a stored word: P0211#w2 says "a" matches after adding "ab". The last node must be a word end.</p>` },
    { mistake: `<p>Collecting a node's word after its children, or capping the list with <code>size() &gt; 3</code>.</p>`, fix: `<p>A name is smaller than every name that extends it, so take it first (Station Autocomplete's w2 lists "mau junction" before "mau"). Stop when the list is full, <code>size() == 3</code>, not one later (its w3 returns four names).</p>` }
  ],
  production: `<p><b>Autocomplete.</b> Search boxes answer within the time between two keystrokes, so they precompute. Elasticsearch's completion suggester, for example, is documented as using in-memory structures that are costly to build but fast to look up, made for exactly this search-as-you-type case. Real suggestions are ranked by popularity rather than alphabetically, so a node keeps its best few entries by score and the ranking is refreshed as counts change; the walk to the prefix's node stays the same. Each keystroke reuses the previous node: typing one more letter is one more step, which is why tries beat re-running a query on every key.</p>
<p><b>Routing by prefix.</b> Web frameworks route URLs with prefix trees: the Go router httprouter describes its structure as a compact prefix tree (a radix tree), because URL paths such as <code>/search/</code> and <code>/support/</code> share long prefixes. Matching a request walks the tree along the path, the same move as a trie lookup. Wildcard segments such as <code>/user/:name</code> are this lesson's dot: one segment that may match anything. In Rail Saathi, the station search box (Station Autocomplete in the practice session) and the shortened platform announcements are prefix queries on tries.</p>`,
  deeper: `<p><b>Ranking by popularity.</b> Give every name a count. Each node keeps the k best names of its subtree by (count descending, name ascending); when a count changes, update the lists on that name's path, at most L nodes, each a small sorted list. Reads stay O(L + k). The precomputed lists cost k references per node, so for k = 3 and 10⁶ nodes at least 12 MB more (three 4-byte references per node, before the list objects themselves).</p>
<p><b>Precomputed lists or on-demand collection?</b> Precomputed lists make every keystroke O(1) after the walk but must be rebuilt or patched when names are added or removed. On-demand collection stores nothing extra; when every node lies on the path of a stored name, finding k names enters at most k paths below the prefix's node, so its cost does not grow with the number of names, only with k and the name length.</p>
<p><b>Wildcards that match any number of letters.</b> If '*' may stand for zero or more letters, a pattern no longer fixes the path length, and the search must also try skipping or repeating the star: that is the dynamic programme of Wildcard Matching (LeetCode 44, M23). With many single-letter dots, separate tries per word length reject wrong lengths immediately.</p>
<p><b>Many patterns in one text.</b> To find every occurrence of many stored words inside a long text, add failure links to the trie of the words: the Aho–Corasick automaton (CP-Algorithms) reads the text once and reports all matches. Its first step is exactly the trie of lesson 16.1.</p>`,
  interview: {
    answer: `<p>"These are all prefix questions, so I'd put the words in a trie and use one move: walk to the node of the prefix, one step per letter, and then explore below it only as far as the question needs. For suggestions I do a depth-first search from that node that takes the node's own word first and visits children from a to z; that meets the words in sorted order, so I stop after three. Over a session I keep the node pointer, so each typed letter is one more step, and once the walk falls off the trie every later prefix gets an empty list. For the shortest root of a word I walk its letters and stop at the first node marked as a word. For a pattern with dots, a letter follows one child and a dot tries every child, returning true as soon as one branch works and requiring a word end when the pattern runs out. The walk is O(L); collecting k suggestions visits at most k paths below the node; a pattern with d dots is up to 26 to the d times L. I'd test a prefix that falls off, a word that is a prefix of another, a pattern of only dots, and children stored in a HashMap, which loses the order."</p>`,
    followups: [
      { q: "The product list is fixed. Do you still need a trie for suggestions?", a: "No. Sorted, the names with a prefix form one contiguous block that starts at the first name not smaller than the prefix, which binary search finds. The suggestions are the next three names that still start with the prefix: O(L log n) per keystroke and no extra memory. The trie pays off when names keep arriving or when each keystroke should reuse the previous step." },
      { q: "How would you rank suggestions by popularity instead?", a: "Keep a count per name and, in every node, the best three names of its subtree by count and then by name. When a name's count changes, update the lists along its path, at most its length in nodes. A query is still the walk plus reading one list." }
    ]
  },
  recall: {
    line: "Walk to the prefix's node (stop when it falls off), then explore only as needed: collect in a-to-z order with the node's word first (suggestions, stop at k); stop at the first word end (shortest root); branch on every child at a dot, needing a word end when the pattern runs out; descend only through word ends (buildable words).",
    cards: [
      { front: "Which statement cues point to a prefix-driven trie search?", back: "Suggestions after each typed letter; replacing words by the shortest stored prefix; patterns with a single-letter wildcard; words built one letter at a time; prefix questions on a list that keeps growing." },
      { front: "Why does a depth-first search below a node meet the words in sorted order?", back: "It takes a node's own word before the words that extend it, and visits children from a to z, so at the first differing letter the smaller branch comes first: exactly String.compareTo order for lower-case words." },
      { front: "What does a wildcard search with d dots cost, and what is its base case?", back: "At most 26^d · L steps for a pattern of length L. When the pattern is used up, return node.isWord: the path must end at a stored word." },
      { front: "How do you find the shortest stored root of a word?", back: "Walk the word's letters from the root and return at the first node marked as a word; if the walk falls off first, no root starts the word." },
      { front: "Java pitfall when collecting suggestions from HashMap children?", back: "HashMap iterates in bucket order, not alphabetically (mathura, madurai, mau, manmad). Use an array of children, a TreeMap, or sort the keys at each node." }
    ]
  },
  references: [
    { title: "Sedgewick and Wayne, Algorithms (4th edition), 5.2 Tries: prefix and wildcard matching", url: "https://algs4.cs.princeton.edu/52trie/" },
    { title: "Elasticsearch reference: the completion suggester", url: "https://www.elastic.co/guide/en/elasticsearch/reference/current/search-suggesters.html" },
    { title: "Java SE 21 API: TreeMap (ordered children)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html" }
  ],
  quick: [
    { type: "single", q: "Typing \"pux\" into a box backed by a trie of pune and puri: what should a suggestions function in the style of LeetCode 1268 return?",
      options: [
        { t: "Three lists: [pune, puri], [pune, puri], []", ok: true, why: "One list per typed letter. After \"x\" the walk leaves the trie, so that prefix gets an empty list." },
        { t: "Two lists, because the walk stops at \"x\"", ok: false, why: "The contract wants a list for every typed letter, so the empty one must be there too (P1268#w4)." },
        { t: "A NullPointerException is the expected result", ok: false, why: "That is the bug of reading a child of a null node (P1268#w2); the walk must stay null instead." },
        { t: "Three lists: [pune, puri], [pune, puri], [pune, puri]", ok: false, why: "No stored name starts with \"pux\", so the last list must be empty." }
      ] },
    { type: "short", q: "The roots are \"bh\", \"bho\" and \"bhopal\". What does Replace Words turn \"bhopalpur\" into?",
      answers: ["bh"], why: "The walk meets its first word end at \"bh\", the shortest root that starts the word, and stops there." },
    { type: "single", q: "A pattern for LeetCode 211 has 2 dots and 10 letters in total. Roughly how many trie nodes can one search enter at most?",
      options: [
        { t: "About 26² × 10 = 6 760", ok: true, why: "Each dot multiplies the number of live paths by at most 26, and each path is at most 10 nodes long." },
        { t: "About 26 × 10 = 260", ok: false, why: "That counts one dot; with two, the branches of the first dot each branch again." },
        { t: "About 26¹⁰", ok: false, why: "Letters follow one child; only the dots branch." },
        { t: "Exactly 10", ok: false, why: "That holds for a pattern without dots, which follows a single path." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"After each character typed, return the (three, k) smallest words with that prefix\"",
      "\"Replace each word by the shortest root that starts it\", or the longest stored prefix of a string",
      "Patterns in which '.' or '?' stands for exactly one unknown letter",
      "\"Words that can be built one character at a time by other words in the list\"",
      "Prefix questions on a word list that keeps growing between queries"
    ],
    not: [
      "Not for a fixed list with few queries: sort it and use binary search for the block of words with the prefix",
      "Not when the wildcard can match any number of letters ('*'): that is dynamic programming on two strings (M23)",
      "Not for finding stored words anywhere inside a long text: the Aho–Corasick automaton or string hashing (M26)"
    ]
  },
  idea: "Walk to the node of the prefix in O(L), then do only the exploration the question needs below it: the first k words in letter order, the first word end, every child at a wildcard, or only children that are word ends.",
  invariant: "// below a node: its own word first, then the children from 'a' to 'z', visits the words in increasing order",
  correctness: `<p><b>Collecting in order.</b> Take two different words u and v below a node, with u &lt; v in <code>String.compareTo</code> order. Either u is a prefix of v, so u's node is an ancestor of v's node and the search takes u's word before it descends towards v; or they first differ at some position, where u has the smaller letter, and the search finishes the whole branch of that smaller letter, u included, before it enters v's branch. So every pair comes out in the right order, the whole sequence is sorted, and the first k words collected are the k smallest. (For lower-case letters, a-to-z order is <code>compareTo</code> order; Station Autocomplete adds the space, which sorts first.)</p>
<p><b>The shortest root.</b> Walking a word's letters visits the nodes of its prefixes in order of increasing length. The first one marked as a word is therefore the shortest stored root that starts the word, and if the walk falls off first, no longer prefix is in the trie either.</p>
<p><b>Wildcards</b> (induction on the remaining length). Claim: <code>matches(node, i)</code> is true exactly when some stored word below <code>node</code> matches the pattern from position i. At the end of the pattern the only candidate is the node's own prefix, which matches when it is a word: <code>node.isWord</code>. For a letter, a match must continue through that letter's child; for a dot, through some child; by the induction hypothesis each recursive call answers its part exactly, and the loop returns true as soon as any part succeeds.</p>
<p><b>Buildable words.</b> A word can be built one letter at a time exactly when every node on its path is a word end, so the search that enters only marked children visits exactly the buildable words. It records a word only when it is strictly longer than the best so far, and visiting children from a to z meets the smaller of two equally long words first.</p>`,
  cost: `<p><b>The walk.</b> O(L) for a prefix of length L, one array access per letter. Over a typing session the walks share their work: each new letter is one step from the previous node.</p>
<p><b>Collecting k words.</b> When every node lies on the path of a stored word (no deletions), each child the search enters leads to a word, so it enters at most k paths of at most Lmax nodes below the prefix's node and scans 26 slots in each: O(26 · k · Lmax), independent of how many words share the prefix. Precomputed lists instead cost O(1) per keystroke after the walk, plus sorting the words once, O(T log n) character comparisons for total length T, and k references per node.</p>
<p><b>Shortest roots.</b> Each word walks at most up to its shortest root or its own length, so a sentence costs O(its total length). <b>Wildcards:</b> at most 26<sup>d</sup> · L node visits for d dots; with no dots, O(L). <b>Buildable words:</b> one depth-first search over at most all nodes, O(number of nodes × 26), with recursion depth at most the longest word. Each <code>StringBuilder.append</code> and <code>deleteCharAt</code> at the end is O(1) amortised; <code>toString()</code> copies the word, O(L), once per collected word.</p>`,
  template: {
    file: "practice/templates/m16-l2.java",
    varies: `<p>What varies is the <b>exploration below the prefix's node</b>: collect the first k in letter order (suggestions), stop at the first word end (shortest root), branch on every child at a wildcard, or descend only through word ends (buildable words). What the <b>node stores</b> varies too: a flag, the word itself, a list of the best k for precomputed suggestions, a count for ranking. The walk and the a-to-z, word-first visiting order stay the same.</p>`
  },
  trace: {
    widget: "trie-uf", engine: "trie",
    input: { words: ["maur", "mau", "mahe", "mandi", "moga"], query: "ma" },
    intro: `<p>Five station names, then the prefix "ma". The building part is lesson 16.1; concentrate on the query. Predict where the walk ends, and then the order in which <code>collect</code> finds the names. Two rules decide it: a name is taken before the names that extend it (mau before maur), and the children of every node are tried from a to z. The first three it finds are exactly the three alphabetically smallest names with the prefix.</p>`,
    second: { input: { words: ["bhuj", "bhusawal", "bhopal", "bina", "bhind"], query: "bh" }, columns: ["node", "isEnd", "matches"],
      intro: `<p>Now a second set of names, without the visualiser: the query is "bh". Fill one row for each step of the walk down "bh" and one for each name that <code>collect</code> finds, writing <code>node</code> as its prefix. Which name would a box that shows three suggestions leave out?</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the first-k collect in order and indent it",
    lines: [
      { code: "static void collect(Node node, StringBuilder path, int k, List<String> out) {", indent: 0 },
      { code: "if (out.size() == k) return;", indent: 1 },
      { code: "if (node.isWord) out.add(path.toString());", indent: 1 },
      { code: "for (char c = 'a'; c <= 'z'; c++) {", indent: 1 },
      { code: "Node child = node.next[c - 'a'];", indent: 2 },
      { code: "if (child == null) continue;", indent: 2 },
      { code: "path.append(c);", indent: 2 },
      { code: "collect(child, path, k, out);", indent: 2 },
      { code: "path.deleteCharAt(path.length() - 1);", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "if (out.size() > k) return;", indent: 1, defect: "off-by-one", why: "The search only stops once the list holds k + 1 names, so a fourth suggestion slips in (Station Autocomplete's w3)." },
      { code: "path.setLength(0);", indent: 2, defect: "state-leak", why: "It wipes the whole prefix instead of removing the one letter just added, so every later name is built from the wrong letters." },
      { code: "for (char c = 'z'; c >= 'a'; c--) {", indent: 1, defect: "contract", why: "Visiting the children from z to a returns the largest names first, the opposite of the contract." }
    ]
  },
  ladder: {
    warmup: ["P0648"],
    core: ["P1268", "P0211"],
    stretch: ["RS14"],
    disguised: ["P0720"],
    deeper: [
      { title: "AtCoder ABC 353 E Yet Another Sigma Problem (sum of common prefixes with pass counts)", url: "https://atcoder.jp/contests/abc353/tasks/abc353_e" },
      { title: "CSES 1731 Word Combinations (walk the trie of words from every position)", url: "https://cses.fi/problemset/task/1731" }
    ]
  },
  bugs: [{ ref: "P1268#w1" }, { ref: "P1268#w4" }, { ref: "P0211#w1" }, { ref: "P0211#w2" }],
  whatIf: [
    { q: "What if suggestions must be ranked by how often each station is searched?", a: "Alphabetical DFS no longer gives the answer. Keep a count per name and, in each node, the best k names of its subtree by count and then name; when a count changes, update the lists on that name's path, at most L nodes." },
    { q: "What if the wildcard can match any number of letters?", a: "The pattern no longer fixes the depth, so the search must also try skipping or repeating the star, and the branching explodes. Use the two-string dynamic programme of Wildcard Matching (LeetCode 44, M23)." },
    { q: "What if names are also deleted all day?", a: "Precomputed lists must then be repaired from the children on every path that changes, so on-demand collection is simpler. Keep pass counts so that the search skips branches whose names have all been deleted." },
    { q: "What if the passenger may mistype one letter?", a: "Search with a budget of one change: at each letter, follow the matching child for free, or spend the budget on any other child (Implement Magic Dictionary, LeetCode 676). Each unit of budget multiplies the work by up to 26 · L." }
  ],
  contrast: {
    pattern: "binary-search",
    text: `<p><b>A trie, or a sorted array with binary search?</b> In a sorted array, the words with prefix p form one contiguous block that starts at the lower bound of p (lesson 8.2), so the first three suggestions are the next three words, checked with <code>startsWith</code>. That costs O(L log n) per query and no extra memory, and it is the better choice for a fixed list. A trie pays memory to walk in O(L), to reuse the previous step on each new keystroke, and to accept new words in O(L) instead of the O(n) shift of an array insert. The cue is change: a list that grows while queries arrive, or one query per keystroke, points to the trie.</p>`
  }
};
