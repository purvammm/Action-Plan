// Lesson 16.1 · The trie from scratch. Outputs below come from Java 21 runs of the files in
// practice/examples/m16-l1/. ChildrenMemory.java measures allocation with
// com.sun.management.ThreadMXBean, exact and repeatable on the course's HotSpot JVM; TrieSpeed.java prints
// timings, so its output is quoted, not compared.

// The trie of "pune", "puri", "patna" and "pen": [prefix, x, y, word?, pass]
const T = [["", 320, 24, false, 4], ["p", 320, 88, false, 4], ["pa", 150, 152, false, 1], ["pe", 320, 152, false, 1], ["pu", 490, 152, false, 2],
  ["pat", 150, 216, false, 1], ["pen", 320, 216, true, 1], ["pun", 430, 216, false, 1], ["pur", 550, 216, false, 1],
  ["patn", 150, 280, false, 1], ["pune", 430, 280, true, 1], ["puri", 550, 280, true, 1], ["patna", 150, 344, true, 1]];
const TE = [[0, 1, "p"], [1, 2, "a"], [1, 3, "e"], [1, 4, "u"], [2, 5, "t"], [3, 6, "n"], [4, 7, "n"], [4, 8, "r"], [5, 9, "n"], [7, 10, "e"], [8, 11, "i"], [9, 12, "a"]];
const node = ([p, x, y, w, pass]) => `<rect class="${w ? "c-hl" : "c-box"}" x="${x - 34}" y="${y - 20}" width="68" height="40" rx="8"/><text class="t${w ? " t-b" : ""}" x="${x}" y="${y - 2}" text-anchor="middle">${p === "" ? "root" : `"${p}"`}</text><text class="t-s" x="${x}" y="${y + 14}" text-anchor="middle">pass ${pass}</text>`;
const link = ([a, b, c]) => { const [, x1, y1] = T[a], [, x2, y2] = T[b]; return `<path class="ln" d="M ${x1} ${y1 + 20} L ${x2} ${y2 - 20}"/><text class="t-s t-b" x="${(x1 + x2) / 2 + (x2 >= x1 ? 8 : -14)}" y="${(y1 + y2) / 2 + 4}">${c}</text>`; };

// Bars for the memory diagram: 2 px per byte.
const bar = (x, y, bytes, cls, label) => `<rect class="${cls}" x="${x}" y="${y}" width="${bytes * 2}" height="30" rx="4"/><text class="t-s" x="${x + bytes}" y="${y + 20}" text-anchor="middle">${label}</text>`;

export default {
  id: "m16-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m14-l1", "m09-l1", "m05-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A trie stores words letter by letter along paths that start at a root, so words that begin the same way share their first nodes. Looking up a word, or asking whether any stored word starts with some letters, takes one step per letter of the question, however many words are stored. Each node also remembers whether a word ends there, and it can count how many words pass through it.</p>`,
  analogy: {
    text: `<p>Typing a destination into a Rail Saathi ticket machine: after <b>P</b> the machine has narrowed the choices to the stations under P, after <b>PU</b> to those under PU, and every further letter only narrows the choice. It never looks again at the stations that start differently. A trie is that narrowing, built once and kept in memory.</p>`,
    limit: `<p>The machine shows you a list of station names. A trie stores one node per distinct prefix instead of one entry per name, so its memory depends on how many prefixes the names have, and with 26 child slots in every node most slots stay empty.</p>`
  },
  how: `<p><b>One node per prefix.</b> Every node stands for the letters spelled on the path from the root to it: the root is the empty prefix, its child for <code>p</code> is "p", that node's child for <code>u</code> is "pu", and so on (the first diagram). A word is stored as the path of its letters, and a flag <code>isWord</code> on the last node says that a whole word ends there. A path alone only proves a <i>prefix</i>: after storing "pune", the node "pun" exists, but no word ends at it. With an array <code>Node[] next = new Node[26]</code> the child for letter <code>c</code> is <code>next[c - 'a']</code>, one array access.</p>
<p><b>Insert.</b> Walk the letters from the root. Where the child for the next letter exists, follow it; where it is missing, create it. Never replace a child that exists, because everything below it belongs to other words. At the last letter set <code>isWord = true</code>. A word that shares a prefix with stored words therefore adds nodes only for its new letters: in <code>StationTrie.java</code>, 16 station names with 94 letters need only 64 nodes.</p>
<p><b>Search and prefix search.</b> Both walk the same way: <code>walk(s)</code> follows the letters of s and returns the node at the end, or <code>null</code> as soon as a letter has no child. Then <code>search(word)</code> is "the walk succeeded <i>and</i> <code>isWord</code> is set", and <code>startsWith(prefix)</code> is "the walk succeeded", because every node lies on the path of some stored word. Mixing the two up is the classic trie bug in both directions.</p>
<p><b>Counting words with a prefix.</b> Give every node a counter <code>pass</code>: during the insert of a <i>new</i> word, add one to it at every node on the word's path. Then <code>pass</code> is the number of stored words that have the node's prefix, and <code>countPrefix(p)</code> is the <code>pass</code> of p's node, or 0 if the walk fails. Inserting a word that is already stored must not count it again, so check <code>contains</code> first. Removing a word subtracts one along its path and unlinks a branch whose count drops to zero.</p>
<p><b>Array children or <code>HashMap</code> children: measured.</b> <code>ChildrenMemory.java</code> counts the bytes the JVM allocates while each trie is built (JDK 21, compressed references). A node with an array of 26 children costs <b>144 bytes</b>: a 24-byte object plus a 120-byte array, whether it has no child or 26. With a <code>HashMap&lt;Character, Node&gt;</code> created at the first child, a leaf costs only 24 bytes, but a node with one child costs 184 (the node plus 160 for the map, its 16-slot table and one entry), and each further child adds a 32-byte entry (the second diagram). Real word lists are dominated by nodes with one child: 284 of the 386 nodes for 71 station names, and 385 553 of 508 780 for 10⁵ random words. So per node the array trie took 144.0 bytes on both lists, the <code>HashMap</code> trie 160.7 and 160.0, and a <code>HashMap</code> in every node, created eagerly, 169.6 and 169.2. A map sized for two children, <code>new HashMap&lt;&gt;(2)</code>, was the smallest at 118.8 and 118.5, because its table has 2 slots instead of 16. Lookups favour the array: in <code>TrieSpeed.java</code> 10⁶ searches took 0.47 to 0.93 s with arrays, 0.83 to 1.0 s with default maps and 0.71 to 0.96 s with <code>HashMap(2)</code>, closer than you might expect because with half a million scattered nodes most of the time goes to cache misses. For lower-case words use the array; use a map when the alphabet is large, as for station names in Devanagari, where <code>c - 'a'</code> is 2 252 and an array of 26 throws (<code>UnicodeNames.java</code>).</p>
<p><b>What it costs.</b> Every operation is O(L) for a string of L letters, independent of how many words are stored. The trie holds one node per distinct prefix of the stored words, at most the total number of letters plus one.</p>`,
  diagrams: [
    {
      id: "trie-prefixes", title: "One node per prefix; isWord marks where a word ends",
      alt: "A trie holding pune, puri, patna and pen. The root has one child, p, with pass 4. Below p are three children: pa, pe and pu. pa leads down through pat and patn to patna, which is marked as a word. pe leads to pen, a word. pu has pass 2 and two children, pun and pur; pun leads to pune and pur to puri, both words. The edges are labelled with the letter they add. Every other node has pass 1. The prefix pun exists as a node, but no word ends there.",
      svg: `<svg viewBox="0 0 640 380" xmlns="http://www.w3.org/2000/svg">
${TE.map(link).join("")}${T.map(node).join("")}
<text class="t-s" x="300" y="332">Highlighted: isWord (a stored word ends here).</text>
<text class="t-s" x="300" y="350">"pun" is a node, so startsWith("pun") is true,</text>
<text class="t-s" x="300" y="368">but search("pun") is false.</text>
</svg>`
    },
    {
      id: "node-memory", title: "What one trie node costs on JDK 21 (measured)",
      alt: "Bars drawn to scale. A node with an array of 26 children: a 24-byte object plus a 120-byte array, 144 bytes, whatever the number of children. A node with HashMap children created at the first child: 24 bytes as a leaf; with one child, 24 bytes plus a 48-byte HashMap, an 80-byte table of 16 slots and a 32-byte entry, 184 bytes; each further child adds 32 bytes. A HashMap created with capacity 2 holding one child: 24 plus 48 plus a 24-byte table plus 32, 128 bytes.",
      svg: `<svg viewBox="0 0 640 260" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="10" y="22">Array of 26 children: 144 bytes, any number of children</text>
${bar(10, 32, 24, "c-hl", "24")}${bar(58, 32, 120, "c-box", "array of 26 references, 120")}
<text class="t t-b" x="10" y="94">HashMap children, a leaf: 24 bytes</text>
${bar(10, 104, 24, "c-hl", "24")}
<text class="t t-b" x="10" y="160">HashMap children, one child: 184 bytes (+32 per extra child)</text>
${bar(10, 170, 24, "c-hl", "24")}${bar(58, 170, 48, "c-alt", "map 48")}${bar(154, 170, 80, "c-box", "table, 16 slots: 80")}${bar(314, 170, 32, "c-mute", "entry 32")}
<text class="t-s" x="10" y="226">new HashMap&lt;&gt;(2) with one child: 24 + 48 + 24 (2 slots) + 32 = 128 bytes.</text>
<text class="t-s" x="10" y="246">Measured with ThreadMXBean in ChildrenMemory.java; 2 px per byte.</text>
</svg>`
    }
  ],
  example: {
    title: "A trie of Rail Saathi station names, and what its nodes cost",
    tabs: [
      { label: "StationTrie.java", file: "practice/examples/m16-l1/StationTrie.java",
        output: "16 names, 94 letters, 64 nodes including the root\ncontains(\"pune\") = true, startsWith(\"pune\") = true\ncontains(\"pun\") = false, startsWith(\"pun\") = true\ncontains(\"bhopal\") = true, startsWith(\"bhopal\") = true\ncontains(\"bho\") = false, startsWith(\"bho\") = true\ncontains(\"bx\") = false, startsWith(\"bx\") = false\ncountPrefix(\"pu\") = 4\ncountPrefix(\"pa\") = 4\ncountPrefix(\"bh\") = 5\ncountPrefix(\"bi\") = 3\ncountPrefix(\"b\") = 8\ncountPrefix(\"\") = 16\ncountPrefix(\"x\") = 0\ninsert(\"pune\") again: false, countPrefix(\"pu\") = 4, nodes 64\n" },
      { label: "ChildrenMemory.java", file: "practice/examples/m16-l1/ChildrenMemory.java",
        output: "one object at a time:\n  a node with its 26-slot array:       144 bytes\n  a map node without a map (a leaf):   24 bytes\n  new HashMap<>() holding one child:   160 bytes\n  new HashMap<>(2) holding one child:  104 bytes\n71 station names: 386 nodes (71 leaves, 284 with one child, 31 with more)\n  array of 26 children:         55,584 bytes,  144.0 per node\n  HashMap made when used:       62,048 bytes,  160.7 per node\n  HashMap in every node:        65,456 bytes,  169.6 per node\n  HashMap(2) when used:         45,848 bytes,  118.8 per node\n100,000 random words of 4 to 12 letters: 508,780 nodes (97,835 leaves, 385,553 with one child, 25,392 with more)\n  array of 26 children:     73,264,320 bytes,  144.0 per node\n  HashMap made when used:   81,385,104 bytes,  160.0 per node\n  HashMap in every node:    86,081,184 bytes,  169.2 per node\n  HashMap(2) when used:     60,271,288 bytes,  118.5 per node\n" }
    ],
    note: `<p>Run each with <code>java --source 21 File.java</code>. In <b>StationTrie</b>, notice the pairs where <code>contains</code> and <code>startsWith</code> differ ("pun", "bho": prefixes, not stations), that the empty prefix counts all 16 names, and that inserting "pune" a second time returns <code>false</code> and changes neither the counts nor the 64 nodes. <b>ChildrenMemory</b> counts the bytes allocated with <code>ThreadMXBean.getCurrentThreadAllocatedBytes()</code>. Its documentation calls the value an approximation, because some JVMs record allocations late; on this HotSpot JVM it is exact and repeatable: 55 584 bytes is precisely 386 × 144. The map versions also include the old tables thrown away when a map grows past 12 children, which happens only near the root. Your JVM prints the same numbers if it uses compressed references, the default for heaps under 32 GB.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>You insert "bhopal", then "bhuj", then "bhusawal" into an empty trie with array children. How many nodes does it have at the end, counting the root?</p>`,
      answer: "14", accept: ["14", "fourteen"],
      explain: `<p>"bhopal" creates 6 nodes, one per letter, so 7 with the root. "bhuj" reuses "b" and "bh" and adds "bhu" and "bhuj": 9. "bhusawal" reuses "b", "bh" and "bhu" and adds 5 nodes for s, a, w, a, l: 14. <code>NodeCount.java</code> prints <code>after bhopal: 7 nodes</code>, <code>after bhuj: 9 nodes</code> and <code>after bhusawal: 14 nodes</code>. Counting letters (18) instead of distinct prefixes is the usual slip.</p>` },
    { type: "fixbug", q: `<p>This insert keeps a <code>pass</code> counter per node. After inserting "kota", "kochi" and "kota" again, the count of stations starting with "ko" is 3 instead of 2. Write the line that fixes it, at the start of the method.</p>`,
      code: "static void insert(Node root, String w) {\n    // the missing line goes here\n    Node n = root;\n    for (int i = 0; i < w.length(); i++) {\n        int c = w.charAt(i) - 'a';\n        if (n.next[c] == null) n.next[c] = new Node();\n        n = n.next[c];\n        n.pass++;\n    }\n    n.isWord = true;\n}",
      answer: "if (contains(root, w)) return;",
      accept: ["if (contains(root, w)) return;", "if (contains(root, w)) return", "if (contains(root,w)) return;", "if(contains(root, w)) return;"],
      explain: `<p>A repeated name walks the same path and adds one to every counter again, although no new station was stored. Checking first keeps <code>pass</code> equal to the number of <i>distinct</i> names below each node. <code>DuplicateCount.java</code> prints <code>buggy: stations starting with "ko" = 3</code> and <code>fixed: stations starting with "ko" = 2</code>. (If the contract wanted a multiset, repeats would count, and the node would need a count of copies instead of a flag.)</p>` },
    { type: "choose", q: `<p>Rail Saathi wants the same search box for station names typed in Devanagari, such as भोपाल (Bhopal). Which children should the trie's nodes have?</p>`,
      options: [
        { t: "A HashMap<Character, Node> created at the first child", ok: true, why: "It stores any char as a key and costs nothing extra for leaves. UnicodeNames.java stores the name this way without trouble." },
        { t: "The same array of 26, indexed by c - 'a'", ok: false, why: "The first char is U+092D, so c - 'a' is 2 252: UnicodeNames.java stops with 'Index 2252 out of bounds for length 26'." },
        { t: "An array of 65 536 children, one per char value", ok: false, why: "It would work, but every node would cost about 256 KB with compressed references, so a few thousand nodes would need hundreds of megabytes." },
        { t: "No trie: a HashSet<String> of all names", ok: false, why: "It answers whole-name lookups, but not 'which names start with these letters?', which is what a search box needs." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m16-l1/NodeCount.java", run: true, output: "after bhopal: 7 nodes\nafter bhuj: 9 nodes\nafter bhusawal: 14 nodes\n" },
    { file: "practice/examples/m16-l1/DuplicateCount.java", run: true, output: "buggy: stations starting with \"ko\" = 3\nfixed: stations starting with \"ko\" = 2\n" },
    { file: "practice/examples/m16-l1/UnicodeNames.java", run: true, output: "length() = 5, first char = U+92D, first char - 'a' = 2252\narray of 26: Index 2252 out of bounds for length 26\nHashMap children: stored, the root has 1 child\n" },
    { file: "practice/examples/m16-l1/TrieSpeed.java", run: true }
  ],
  mistakes: [
    { mistake: `<p>Answering <code>search</code> with the path alone.</p>`, fix: `<p>A path proves only a prefix. Check <code>isWord</code> on the last node: P0208#w1 answers <code>true</code> for "pun" after inserting "pune".</p>` },
    { mistake: `<p>Creating the child even when it exists: <code>n.next[c] = new Node();</code> without the null test.</p>`, fix: `<p>The new node replaces the old one and everything below it, so earlier words that share the prefix vanish (P0208#w2 forgets "a" after inserting "ab"). Create only where the slot is <code>null</code>.</p>` },
    { mistake: `<p>Making <code>startsWith</code> require <code>isWord</code>.</p>`, fix: `<p>A prefix need not be a word; the walk alone answers the prefix question (P0208#w3 says no word starts with "pun" after inserting "pune").</p>` },
    { mistake: `<p>Counting a repeated insert again in the <code>pass</code> counters.</p>`, fix: `<p>Check <code>contains</code> before walking, or keep a separate count of copies at the word's node if the contract wants a multiset (the try-it task).</p>` },
    { mistake: `<p>Indexing with <code>c - 'a'</code> when the input can hold capitals, spaces or other scripts.</p>`, fix: `<p>Anything outside a to z gives an index outside 0 to 25 and an <code>ArrayIndexOutOfBoundsException</code>. Normalise first (lower case, trimmed), give the space its own slot as Station Autocomplete does, or use map children.</p>` }
  ],
  production: `<p>Prefix trees run wherever text is matched letter by letter: search-as-you-type boxes, spell checkers and predictive keyboards (algs4's trie chapter names T9 phone input), and routing tables, which find the longest matching prefix of an address (lesson 16.3). Real systems rarely keep one node per letter, because, as measured here, three nodes in four have a single child. <b>Compressed tries</b>, also called radix or Patricia trees, store a whole run of letters on one edge and keep nodes only where paths split or words end. Redis implements streams as radix trees, which is why its documentation describes reaching an entry as O(n) in the length of the entry's ID rather than in the number of entries: exactly the trie's "cost of the key, not of the collection".</p>
<p>The trade-offs you measured decide the design. Arrays of 26 references cost 144 bytes a node but give the fastest lookups; maps are smaller only if sized for one or two children, and they are slower; for large alphabets maps or sorted child arrays are the only option. When all you need is "is this exact name stored?", a <code>HashSet&lt;String&gt;</code> is simpler and smaller. When the list is fixed and queries are few, a sorted array answers "which names start with p?" with two binary searches (lesson 8.2). In Rail Saathi, the station search box of the P2 route planner is a trie: Station Autocomplete in this module's practice session builds it with a 27th slot for the space.</p>`,
  deeper: `<p><b>Compressed tries.</b> In a radix (Patricia) tree every edge carries a string, and a node exists only where two branches split or a word ends, so the number of nodes is at most about twice the number of words, whatever their length. Inserting may split an edge in two; lookups compare whole edge labels at once.</p>
<p><b>A pool instead of objects.</b> Competitive programmers often store the whole trie in arrays: <code>int[][] next = new int[maxNodes][26]</code>, with node 0 as the root and 0 meaning "no child", plus a <code>boolean[] isWord</code>. Each row is an <code>int[26]</code> of 16 + 104 = 120 bytes and there are no node objects; one flat <code>int[maxNodes * 26]</code> costs 104 bytes a node with no headers at all. The price is choosing <code>maxNodes</code> in advance, usually the total number of letters plus one.</p>
<p><b>Ternary search tries.</b> A TST node holds one character and three links: smaller, equal and larger characters. It costs far less memory than 26 slots, its lookups compare characters as a binary search tree does, and it still answers prefix and wildcard queries. algs4 notes that its number of nodes does not depend on the insertion order.</p>
<p><b>Unicode.</b> A Java <code>String</code> is a sequence of UTF-16 code units: भोपाल has <code>length()</code> 5 because the vowel signs ो and ा are characters of their own, and letters outside the Basic Multilingual Plane take two <code>char</code>s. Normalise text (for example with <code>java.text.Normalizer</code> to NFC) before inserting, so that the same visible name is always the same key, and iterate with <code>codePoints()</code> when code points beyond the BMP can occur.</p>`,
  interview: {
    answer: `<p>"I'd use a trie, a tree where every node stands for a prefix: the root is the empty prefix and each child adds one letter. For lower-case words each node has an array of 26 children and a boolean that marks where a whole word ends. Insert walks the letters from the root, creates a child only where it's missing, and sets the flag at the last letter. Search walks the same way and needs both the path and the flag; startsWith needs only the path, because every node lies on some stored word's path. To count words with a prefix, I keep a counter in each node and increment it along the path when a new word goes in, so the answer is the counter at the prefix's node. Every operation is O(L) for a string of length L, independent of how many words are stored, and the memory is one node per distinct prefix. On JDK 21 an array node costs 144 bytes; a HashMap child set is bigger for a node with one child, so I'd use maps only for a large alphabet such as Unicode station names. I'd test a prefix that isn't a word, a word inserted twice, and the empty prefix."</p>`,
    followups: [
      { q: "Why not just a HashSet of the words?", a: "For exact lookups a HashSet is fine: O(L) expected to hash the string. But startsWith would then have to scan every word, or I'd have to store every prefix of every word, which is quadratic in the word length. The trie answers prefix questions in O(L) with each prefix stored once." },
      { q: "How would you delete a word?", a: "Check that it's stored, then walk its path, decrement each node's counter and clear the flag at the end. Any child whose counter drops to zero is used by no other word, so I unlink it there and stop. That keeps the rule that every node lies on a stored word's path, which startsWith relies on." }
    ]
  },
  recall: {
    line: "A node is a prefix; children by letter (an array of 26 for a–z: 144 bytes a node on JDK 21); insert creates only the missing nodes and sets isWord; search = walk + isWord, startsWith = walk; pass counters give countPrefix; every operation O(L).",
    cards: [
      { front: "Which statement cues point to a trie?", back: "Many questions about prefixes of a word set: startsWith, search-as-you-type, counting words with a prefix, the shortest or longest stored prefix, wildcard letters; or a dictionary that another search walks letter by letter." },
      { front: "What does a trie node stand for, and what separates a word from a prefix?", back: "The prefix spelled on the path from the root. A stored word ends at a node whose isWord flag is set; a path without the flag only proves a prefix." },
      { front: "What do insert, search and startsWith cost in a trie, and how much memory does it use?", back: "O(L) each for a string of length L, however many words are stored. One node per distinct prefix, at most the total number of letters plus one." },
      { front: "How do you count the stored words with a given prefix in O(L)?", back: "Keep a counter in every node; when a new word is inserted, add one at each node on its path. countPrefix(p) is the counter at p's node, or 0 if the walk fails." },
      { front: "Java pitfalls in trie children?", back: "c - 'a' throws ArrayIndexOutOfBoundsException outside a to z. A default HashMap child set costs 160 bytes for one child, more than the 120-byte array, and iterates in hash order, not alphabetically." }
    ]
  },
  references: [
    { title: "Sedgewick and Wayne, Algorithms (4th edition), 5.2 Tries", url: "https://algs4.cs.princeton.edu/52trie/" },
    { title: "CP-Algorithms: Aho–Corasick algorithm (its first part builds a trie)", url: "https://cp-algorithms.com/string/aho_corasick.html" },
    { title: "Java SE 21 API: com.sun.management.ThreadMXBean (getCurrentThreadAllocatedBytes)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/jdk.management/com/sun/management/ThreadMXBean.html" }
  ],
  quick: [
    { type: "single", q: "A trie holds \"pune\" and \"punjab\". What do search(\"pun\") and startsWith(\"pun\") return?",
      options: [
        { t: "false and true", ok: true, why: "The path p, u, n exists, so the prefix is there, but no word ends at the node for \"pun\"." },
        { t: "true and true", ok: false, why: "That would need isWord on the node for \"pun\", which only an insert of \"pun\" sets." },
        { t: "false and false", ok: false, why: "Both stored words start with \"pun\", so the walk succeeds." },
        { t: "true and false", ok: false, why: "A word is always a prefix of itself, so this combination can never happen." }
      ] },
    { type: "short", q: "How many nodes, counting the root, does a trie need for the words \"tea\", \"ten\" and \"to\"?",
      answers: ["6", "six"], why: "The root, \"t\", \"te\", \"tea\", \"ten\" and \"to\": one node per distinct prefix." },
    { type: "single", q: "On JDK 21 with compressed references, which is cheaper for a trie node with exactly one child: an array of 26 children or a HashMap created at its first child?",
      options: [
        { t: "The array: 144 bytes against 184", ok: true, why: "The map costs 48 bytes, its default table of 16 slots 80, and the entry 32, on top of the 24-byte node (ChildrenMemory.java)." },
        { t: "The HashMap: it stores only the one child", ok: false, why: "Its table still has 16 slots, and the map and its entry are objects with headers of their own." },
        { t: "They cost the same", ok: false, why: "They differ by 40 bytes for one child, and the map grows by 32 bytes for every further child." },
        { t: "The HashMap, but only for leaves", ok: false, why: "A leaf without a map does cost 24 bytes against 144, but the question is about a node with one child." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "startsWith(prefix), or \"how many words start with p\", asked many times on a set of words",
      "Search-as-you-type: after every typed letter, the words that start with what has been typed",
      "A dictionary of many words checked against many queries that share their beginnings",
      "The shortest or longest stored prefix of a string: abbreviations, routing tables",
      "A search over a grid or over string splits that must stop as soon as no dictionary word continues the current path"
    ],
    not: [
      "Not when only whole-word membership matters: a HashSet<String> is simpler and smaller",
      "Not when the word list is fixed and queries are few: sort it and find the prefix range with two binary searches (8.2)",
      "Not for questions about substrings in the middle of a text: string hashing or suffix structures (M26)"
    ]
  },
  idea: "Share prefixes: store each word as a path of letters from the root, so that every word or prefix question costs one step per letter of the question.",
  invariant: "// each node = the prefix spelled from the root; isWord marks stored words; pass = number of stored words with this prefix",
  correctness: `<p><b>Claim.</b> After any sequence of inserts, the trie has exactly one node for every distinct prefix of the stored words (including the empty prefix) and no other nodes; <code>isWord</code> is set exactly at the stored words; and <code>pass</code> at each node equals the number of stored words with that prefix.</p>
<p><b>Proof by induction on the number of inserts.</b> <i>Base:</i> the empty trie is the root alone, the empty prefix, with <code>pass</code> 0 and no flag. <i>Step:</i> inserting a new word w walks the nodes of w's longest prefix that is already stored, then creates one node for each longer prefix of w. Those prefixes were not stored before (the walk stopped at the first missing child), and no existing node is replaced, so afterwards the nodes are exactly the old prefixes plus the new prefixes of w. The flag is set only at w's last node. Every node on w's path, and only those, gains one in <code>pass</code>, and they are exactly the prefixes of w, whose count of words grows by one. A word that is already stored changes nothing, because the insert returns at once.</p>
<p><b>Queries.</b> By the claim, <code>walk(s)</code> reaches a node exactly when s is a prefix of a stored word, which is <code>startsWith</code>; s is a stored word exactly when its node also has the flag, which is <code>search</code>; and the node's <code>pass</code> is <code>countPrefix(s)</code>. Removal keeps the claim by reversing an insert and unlinking each branch whose count drops to zero, since no stored word has those prefixes any more.</p>`,
  cost: `<p><b>Time.</b> Insert, search, <code>startsWith</code> and <code>countPrefix</code> each do one array access per letter, O(L) for a string of length L; the duplicate check in insert doubles the constant. None of them depends on the number n of stored words. Creating a node allocates 144 bytes, O(1).</p>
<p><b>Space.</b> One node per distinct prefix: at most the total length of all stored words plus one. Measured on JDK 21 with compressed references: 144 bytes per node with an array of 26, so 10⁶ nodes take about 144 MB; 160 to 161 bytes per node with a <code>HashMap</code> created at the first child; 169 to 170 with a map in every node; 118 to 119 with <code>new HashMap&lt;&gt;(2)</code>.</p>
<p><b>Against the alternatives.</b> A <code>HashSet&lt;String&gt;</code> answers <code>contains</code> in O(L) expected (hashing and one <code>equals</code>), but a prefix query must scan all n words, O(n·L), or store every prefix of every word, O(Σ L²) memory. A sorted array finds the block of words with a prefix with two binary searches, O(L log n), but inserting a word costs O(n).</p>`,
  template: {
    file: "practice/templates/m16-l1.java",
    varies: `<p>What varies between problems: the <b>children</b> (an array of 26 for a to z, 27 when a space is allowed, a <code>HashMap</code> or <code>TreeMap</code> for a large alphabet); what a <b>node stores</b> (the <code>isWord</code> flag, a <code>pass</code> count, the word itself, a value to sum as in Map Sum Pairs, or a short list of suggestions as in lesson 16.2); and whether <b>remove</b> is needed. The walk, the create-only-if-missing insert and the word-versus-prefix test never change.</p>`
  },
  trace: {
    widget: "trie-uf", engine: "trie",
    input: { words: ["pune", "puri", "patna", "panvel", "pen"], query: "pa" },
    intro: `<p>Build a trie from five station names, then ask for every name that starts with "pa". Before each letter, predict whether <code>insert</code> follows an existing node or adds a new one, and how many nodes each name adds. Then predict where the query's walk ends, and in which order <code>collect</code> finds the names below it. Nodes are shown by the prefix they stand for.</p>`,
    second: { input: { words: ["rewari", "rewa", "ratlam"], query: "rew" }, columns: ["node", "isEnd", "matches"],
      intro: `<p>Rewa is a prefix of Rewari, so one name ends in the middle of another's path. Without the visualiser, fill one row for each step of the query: first the walk down "rew", then each name that <code>collect</code> finds. Write <code>node</code> as its prefix (for example <code>re</code>), <code>isEnd</code> as true or false, and <code>matches</code> as the list so far.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the insert with prefix counters in order and indent it",
    lines: [
      { code: "boolean insert(String word) {", indent: 0 },
      { code: "if (contains(word)) return false;", indent: 1 },
      { code: "Node n = root;", indent: 1 },
      { code: "for (int i = 0; i < word.length(); i++) {", indent: 1 },
      { code: "int c = word.charAt(i) - 'a';", indent: 2 },
      { code: "if (n.next[c] == null) n.next[c] = new Node();", indent: 2 },
      { code: "n = n.next[c];", indent: 2 },
      { code: "n.pass++;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "n.isWord = true;", indent: 1 },
      { code: "return true;", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "n.next[c] = new Node();", indent: 2, defect: "state-leak", why: "Creating the child unconditionally replaces an existing node and everything below it, so earlier words that share the prefix disappear (P0208#w2)." },
      { code: "n.isWord = true;", indent: 2, defect: "contract", why: "Inside the loop it marks every prefix as a word: after inserting \"pune\", search(\"pun\") would answer true." },
      { code: "int c = word.charAt(i) - 'A';", indent: 2, defect: "contract", why: "The words are lower case: 'p' - 'A' is 47, outside 0 to 25, so the array access throws ArrayIndexOutOfBoundsException." }
    ]
  },
  ladder: {
    warmup: ["P0014"],
    core: ["P0208", "P0677"],
    stretch: ["RS14"],
    disguised: ["P0648"],
    deeper: [
      { title: "AtCoder ABC 287 E Karuta (longest common prefixes with pass counts)", url: "https://atcoder.jp/contests/abc287/tasks/abc287_e" },
      { title: "CSES 1731 Word Combinations (a trie walked from every position)", url: "https://cses.fi/problemset/task/1731" }
    ]
  },
  bugs: [{ ref: "P0208#w1" }, { ref: "P0208#w2" }, { ref: "P0208#w3" }, { ref: "P0208#w4" }],
  whatIf: [
    { q: "What if station names contain spaces and capital letters?", a: "Normalise first: lower-case and trim the text and collapse repeated spaces. Then give the space its own child slot (index 0 before a to z, as Station Autocomplete does, which also keeps the order of String.compareTo) or use map children." },
    { q: "What if the names come in any script, such as Devanagari or Tamil?", a: "Use HashMap or TreeMap children keyed by char (or by code point), and normalise the text to one Unicode form first. An array per node would need 65 536 slots, about 256 KB each." },
    { q: "What if you only ever ask \"is this exact name stored?\"", a: "Then no prefix structure is needed: a HashSet<String> answers in O(L) expected time with less memory and less code." },
    { q: "What if there are 10⁶ long names with few shared prefixes?", a: "The trie then needs nearly one node per letter, 144 bytes each with arrays: gigabytes. Compress single-child chains into labelled edges (a radix tree), or keep the names sorted and answer prefix queries with binary search." }
  ],
  contrast: {
    pattern: "hashing",
    text: `<p><b>A trie or a <code>HashSet&lt;String&gt;</code>?</b> Both answer "is this word stored?" in O(L). The trie also answers every prefix question in O(L), hands out words in alphabetical order when walked child by child, and lets a search stop at the first letter that no stored word continues. The hash set uses less memory per word and less code. The cue is in the question: "starts with", "after each typed letter", "shortest root", "wildcard letter" point to a trie; only whole-word lookups point to a hash set.</p>`
  }
};
