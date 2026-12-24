// Lesson 16.3 · Tries with search. Outputs below come from Java 21 runs of the files in
// practice/examples/m16-l3/. The routing material was checked against RFC 4632 (longest-match
// forwarding) and the Linux kernel's fib_trie documentation.

// The seven-tile flower of HexWords.java: [letter, x, y]
const HEX = [["a", 130, 150], ["r", 130, 72], ["i", 198, 111], ["n", 198, 189], ["t", 130, 228], ["s", 62, 189], ["l", 62, 111]];
const ring = [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1]];
const PATH = [5, 4, 0, 2, 3];                      // s, t, a, i, n
const seg = (a, b, cls) => { const [, x1, y1] = HEX[a], [, x2, y2] = HEX[b]; const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d; return `<path class="${cls}" d="M ${(x1 + ux * 26).toFixed(1)} ${(y1 + uy * 26).toFixed(1)} L ${(x2 - ux * 28).toFixed(1)} ${(y2 - uy * 28).toFixed(1)}"/>`; };
const tile = (i) => { const [c, x, y] = HEX[i]; const on = PATH.includes(i); return `<circle class="${on ? "c-hl" : "c-box"}" cx="${x}" cy="${y}" r="24"/><text class="t t-b" x="${x}" y="${y + 5}" text-anchor="middle">${c}</text>`; };

// The binary trie of 2 (010), 3 (011) and 5 (101): [label, x, y, onPath]
const BT = [["root", 300, 30, true], ["0", 190, 92, true], ["1", 410, 92, false], ["01", 190, 154, true], ["10", 410, 154, false], ["010 = 2", 130, 216, true], ["011 = 3", 250, 216, false], ["101 = 5", 410, 216, false]];
const BT_LINKS = [[0, 1, "0"], [0, 2, "1"], [1, 3, "1"], [2, 4, "0"], [3, 5, "0"], [3, 6, "1"], [4, 7, "1"]];
const bnode = ([l, x, y, on]) => `<rect class="${on ? "c-hl" : "c-box"}" x="${x - 40}" y="${y - 15}" width="80" height="30" rx="7"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${l}</text>`;
const blink = ([a, b, bit]) => { const [, x1, y1, on1] = BT[a], [, x2, y2, on2] = BT[b]; return `<path class="${on1 && on2 ? "ar" : "ln"}" d="M ${x1} ${y1 + 15} L ${x2} ${y2 - 17}"/><text class="t-s t-b" x="${(x1 + x2) / 2 + (x2 > x1 ? 8 : -14)}" y="${(y1 + y2) / 2 + 4}">${bit}</text>`; };

export default {
  id: "m16-l3",
  minutes: 60,
  label: "High priority",
  prereqs: ["m16-l2", "m02-l2", "m04-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A trie can do more than answer questions about one word: it can steer a whole search. While a search builds a path letter by letter, across a board of letters or along a string, the trie tells it at every step whether any stored word can still continue, so dead paths stop at once and words that share a beginning share the work. The same idea with bits instead of letters finds the largest XOR of two numbers and the most specific route for a network address.</p>`,
  analogy: {
    text: `<p>A shunter in a Rail Saathi yard has a list of the train formations he must assemble. At every junction he checks the list: if no formation on it continues with the wagon on this track, he does not go down it. He keeps going only along tracks that still lead to something on the list, and he crosses a formation off as soon as he has made it.</p>`,
    limit: `<p>The shunter's tracks are fixed and he can use a siding again later. On a letter board the "tracks" are the neighbouring tiles, and a tile may be used only once within one word, so the search marks a tile while it is on the current path and releases it on the way back.</p>`
  },
  how: `<p><b>Many words on one board (LeetCode 212).</b> Word Search for one word is backtracking: start at a cell, step to a neighbour whose letter is the next one, mark cells on the path so none is used twice, and undo the mark on the way back. For thousands of words, running that once per word repeats the same partial paths for every word that shares a prefix. Instead, put all the words in a trie and run <i>one</i> depth-first search from every cell, carrying the trie node of the letters on the path so far. At each step:</p>
<ol>
<li><b>Stop early.</b> Stop at the border, at a cell already on the path, or when the current node has no child for the cell's letter: no stored word continues this way. Check the mark before reading the letter's child; a marked cell holds no letter (P0212#w4 crashes reading the child of '#').</li>
<li><b>Report once.</b> Store each word at its last node. When the search reaches a node that holds a word, report it and set the node's word to <code>null</code>, so a second path that spells the same word reports nothing.</li>
<li><b>Choose, explore, un-choose.</b> Mark the cell, search its neighbours with the child node, then restore the cell. Forgetting the restore blocks the cell for every later path (P0212#w2).</li>
<li><b>Prune finished branches.</b> After the neighbours, if the child holds no word and has no children left, unlink it from its parent. Later searches then stop one letter earlier, and branches whose words have all been found disappear.</li>
</ol>
<p><code>HexWords.java</code> runs this on a board that is a graph rather than a grid, the seven tiles of a flower in Rail Saathi's in-train game (the first diagram): with 14 dictionary words it finds the 7 that can be traced, enters 31 tiles against 45 for one search per word, and prunes 19 finished branches. From the tile r, the neighbours l and i would spell "rl" and "ri", which start no word, so those paths end after one step. On a grid the only changes are the neighbours, the four cells next to a cell checked against the borders, and the mark, usually the cell itself overwritten with '#' and restored.</p>
<p><b>A trie of bits: the largest XOR of two numbers (LeetCode 421).</b> Write every number as 31 bits from the highest down and store those bit strings in a binary trie, two children per node. For a number x, the best partner is found by one walk: at each bit, go to the child with the <i>opposite</i> bit if it exists, because that makes this bit of x ^ y a 1, and otherwise take the only child (the second diagram). Deciding from the highest bit is what makes the greedy choice right: a 1 at bit b is worth 2<sup>b</sup>, more than all lower bits together, 2<sup>b</sup> − 1. Walking from the lowest bit first gives wrong answers: on [11, 8, 6, 1] it finds 7 instead of 14 (<code>XorBitOrder.java</code>). Inserting all n numbers and querying each costs O(31 n). <code>MaxXor.java</code> checks the trie against a brute force over 2 000 random values, and measures the price: 200 000 random values need 2 900 619 nodes, 40 bytes each with node objects, 116 MB.</p>
<p><b>Longest-prefix match: routing tables.</b> A router forwards a packet by the most specific route whose prefix matches the destination: RFC 4632 states that forwarding in the Internet is done on a longest-match basis, with 0.0.0.0/0 as the default route. Store each route's prefix bits in a binary trie, highest bit first, and mark the node where it ends. A lookup walks the address's bits and remembers the last marked node it passed; when the walk falls off or the address ends, that is the answer. In <code>RoutingTable.java</code>, 10.20.30.200 matches both 10.20.30.0/24 and 10.20.30.128/25, and the walk returns the /25 route after 25 bits. The Linux kernel's IPv4 table is such a trie with two refinements described in its documentation: path compression skips runs of bits on which no branch splits, and level compression turns full subtrees into nodes with many children, so a lookup takes few steps.</p>
<p><b>The common idea.</b> In all three, a trie node stands for everything a partial path could still become. A search may continue only while the node has a child for its next letter or bit, so the trie cuts the search tree to the paths that lead somewhere.</p>`,
  diagrams: [
    {
      id: "hex-board", title: "The trie decides which paths on the board may continue",
      alt: "Seven letter tiles in a flower: a in the middle, and around it, clockwise from the top, r, i, n, t, s and l. Each tile touches its two neighbours on the ring and the middle tile. The path s, t, a, i, n is highlighted with arrows: it spells stain. Every prefix along it, s, st, sta and stai, is a node of the dictionary's trie, and stain holds a word, so it is reported and cleared. From the tile r, the neighbours l and i would spell rl and ri, which start no word, so those paths stop after one step; only ra continues, towards rain.",
      svg: `<svg viewBox="0 0 640 270" xmlns="http://www.w3.org/2000/svg">
${[1, 2, 3, 4, 5, 6].map(i => seg(0, i, "ln")).join("")}${ring.map(([a, b]) => seg(a, b, "ln")).join("")}
${PATH.slice(1).map((v, i) => seg(PATH[i], v, "ar")).join("")}
${HEX.map((_, i) => tile(i)).join("")}
<text class="t t-b" x="270" y="40">The path s, t, a, i, n spells "stain"</text>
<text class="t-s" x="270" y="62">Its prefixes s, st, sta and stai are trie nodes, so the search</text>
<text class="t-s" x="270" y="80">continues; the node for stain holds the word: report it, clear it.</text>
<text class="t t-b" x="270" y="118">Pruning from r</text>
<text class="t-s" x="270" y="140">The neighbours l and i would spell "rl" and "ri": no trie node,</text>
<text class="t-s" x="270" y="158">so those paths stop after one step. Only "ra" continues (rain).</text>
<text class="t t-b" x="270" y="196">Marks</text>
<text class="t-s" x="270" y="218">A tile is marked while it is on the path and released on the way</text>
<text class="t-s" x="270" y="236">back, so other paths and other words can use it again.</text>
</svg>`
    },
    {
      id: "binary-trie", title: "Maximum XOR: take the opposite bit whenever it exists",
      alt: "A binary trie of the 3-bit numbers 2 (010), 3 (011) and 5 (101). The query is x = 5, 101. At the root the first bit of x is 1, the child for 0 exists, so the walk takes it and the first bit of the result is 1. Next the bit of x is 0, the child for 1 exists, so it is taken and the second result bit is 1. Last the bit of x is 1, the child for 0 exists, leading to 010, the number 2. The result is 111, that is 7 = 5 XOR 2.",
      svg: `<svg viewBox="0 0 640 290" xmlns="http://www.w3.org/2000/svg">
${BT_LINKS.map(blink).join("")}${BT.map(bnode).join("")}
<text class="t-s" x="470" y="40">x = 5 = 101</text>
<text class="t-s" x="20" y="252">bit 2 of x is 1: the 0 child exists, take it (result 1..). bit 1 is 0: take the 1 child (11.).</text>
<text class="t-s" x="20" y="270">bit 0 is 1: take the 0 child. The walk ends at 010 = 2: result 111 = 7 = 5 ^ 2, the best partner.</text>
</svg>`
    }
  ],
  example: {
    title: "A letter board, the largest XOR, and a routing table",
    tabs: [
      { label: "HexWords.java", file: "practice/examples/m16-l3/HexWords.java",
        output: "trie search finds 7: [lair, last, rain, saint, slant, stain, tan]\n  tiles entered: 31, finished branches pruned: 19, root children left: 4\none search per word finds 7: [lair, last, rain, saint, slant, stain, tan]\n  tiles entered: 45\n" },
      { label: "MaxXor.java", file: "practice/examples/m16-l3/MaxXor.java",
        output: "5 = 00101: best XOR 31 = 11111 (with 26)\n9 = 01001: best XOR 24 = 11000 (with 17)\n12 = 01100: best XOR 29 = 11101 (with 17)\n3 = 00011: best XOR 25 = 11001 (with 26)\n26 = 11010: best XOR 31 = 11111 (with 5)\n17 = 10001: best XOR 29 = 11101 (with 12)\nmaximum XOR of two codes: 31\n2000 random values: trie 2147483228, brute force 2147483228, equal: true\n200,000 random values: 2,900,619 nodes (at most 31 per value), 116,024,760 bytes allocated, 40 per node\n" },
      { label: "RoutingTable.java", file: "practice/examples/m16-l3/RoutingTable.java",
        output: "10.20.30.200 -> upi-gateway (10.20.30.128/25), 25 bits walked\n10.20.30.40 -> payments (10.20.30.0/24), 24 bits walked\n10.20.99.1 -> bookings (10.20.0.0/16), 17 bits walked\n10.99.1.1 -> rail-net (10.0.0.0/8), 9 bits walked\n8.8.8.8 -> internet (0.0.0.0/0), 6 bits walked\n" }
    ],
    note: `<p>Run each with <code>java --source 21 File.java</code>. <b>HexWords</b> compares the two strategies on the same board: both find the same 7 words, but the trie search shares the paths of words with a common start (saint and satin share s, a) and never extends a path that no word continues. It also clears each word once found and unlinks 19 branches whose words are done; the 4 root children left lead only to words that cannot be traced. <b>MaxXor</b> prints, for six small codes, the best partner found by the walk, then checks the trie against a brute force over all 1 999 000 pairs of 2 000 random values, and measures a large trie with <code>ThreadMXBean</code>. <b>RoutingTable</b> stores five routes; notice that the walk for 8.8.8.8 follows 6 bits shared with 10.0.0.0 before it falls off, and the default route answers.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>What is the largest XOR of two numbers from [5, 9, 12, 3]?</p>`,
      answer: "15", accept: ["15", "fifteen"],
      explain: `<p>In binary the numbers are 0101, 1001, 1100 and 0011. Walk the trie for 12 = 1100, taking the opposite bit whenever a stored number has it: 0 at the top (5 and 3 qualify), then 0 (only 3 is left), then 1 and 1, which 3 has. The walk ends at 3, and 12 ^ 3 = 1111 = 15, every bit set, the largest any two 4-bit numbers can give. <code>XorPredict.java</code> prints <code>15 = 12 ^ 3</code>. 5 ^ 9 = 12 and 9 ^ 3 = 10 are the usual wrong guesses.</p>` },
    { type: "fixbug", q: `<p>This binary trie stores and queries the bits from the lowest up. On [11, 8, 6, 1] it reports a largest XOR of 7, but 8 ^ 6 = 14. Fix the loop header (the same fix applies to the insert).</p>`,
      code: "int maxXor(int x) {\n    Node n = root;\n    int result = 0;\n    for (int b = 0; b < BITS; b++) {          // the line under test\n        int bit = (x >>> b) & 1;\n        if (n.child[bit ^ 1] != null) { result |= 1 << b; n = n.child[bit ^ 1]; }\n        else n = n.child[bit];\n    }\n    return result;\n}",
      answer: "for (int b = BITS - 1; b >= 0; b--) {",
      accept: ["for (int b = BITS - 1; b >= 0; b--) {", "for (int b = BITS - 1; b >= 0; b--)", "for (int b = BITS-1; b >= 0; b--) {", "for (int b = 30; b >= 0; b--) {", "for (int b = 30; b >= 0; b--)"],
      explain: `<p>The greedy choice is right only from the top: a 1 at bit b outweighs all lower bits together, so it must be secured first. From the bottom, the walk secures cheap low bits and may give up a high one. <code>XorBitOrder.java</code> prints <code>lowest bit first:  7</code> and <code>highest bit first: 14</code>.</p>` },
    { type: "choose", q: `<p>In the board search, why does the code set <code>node.word = null</code> right after reporting a word?</p>`,
      options: [
        { t: "So that another path spelling the same word does not report it again, and so that the branch can be pruned once nothing is left in it", ok: true, why: "A board can spell a word along several paths (P0212#w1 reports \"a\" twice on [[a, a]]); clearing the word also lets the unlinking step remove the finished branch." },
        { t: "To free the memory of the word's characters", ok: false, why: "The answer list still refers to the same String, so nothing is freed; the point is correctness and pruning." },
        { t: "To stop the search from using a cell twice", ok: false, why: "That is the job of the mark on the cell, which is set and undone around the search of the neighbours." },
        { t: "Because a trie node may hold only one word at a time", ok: false, why: "A node holds at most one word anyway, the one that ends there; clearing it is a choice made for this search." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m16-l3/XorPredict.java", run: true, output: "15 = 12 ^ 3\n" },
    { file: "practice/examples/m16-l3/XorBitOrder.java", run: true, output: "lowest bit first:  7\nhighest bit first: 14\n" }
  ],
  mistakes: [
    { mistake: `<p>Keeping a found word in its node.</p>`, fix: `<p>Every path that spells it reports it again: P0212#w1 answers [a, a] for the board [[a, a]] and the word "a". Clear the word when you report it (or collect into a set, which still wastes the search).</p>` },
    { mistake: `<p>Marking a cell but not restoring it after its neighbours are searched.</p>`, fix: `<p>The mark means "on the current path". Left in place, it blocks the cell for all later paths, from this start and from the others (P0212#w2 misses "ba" on [[a, b]]). Restore the letter on the way back.</p>` },
    { mistake: `<p>Reading the trie child for a cell before checking whether the cell is marked.</p>`, fix: `<p>A marked cell holds '#', and <code>'#' - 'a'</code> is −62, so the array access throws (P0212#w4). Check the border, then the mark, then the trie.</p>` },
    { mistake: `<p>Running a single-word search for every word.</p>`, fix: `<p>Words that share a prefix repeat the same partial paths; with many words this is far too slow (P0212#w3 times out on a board of a's). One search carrying a trie node does the shared work once.</p>` },
    { mistake: `<p>Building a binary trie from the lowest bit, or for negative numbers with <code>&gt;&gt;</code>.</p>`, fix: `<p>Walk from the highest bit, 30 for non-negative <code>int</code>s. For values that can be negative, use all 32 bits and the unsigned shift <code>&gt;&gt;&gt;</code>, and remember that the sign bit then counts as the highest bit.</p>` }
  ],
  production: `<p><b>Routing.</b> Every IP router answers a longest-prefix match for each packet: RFC 4632 makes longest-match forwarding the rule of the Internet. The Linux kernel keeps its IPv4 forwarding table in an LC-trie (<code>fib_trie</code>); its documentation describes nodes that skip bits on single paths (path compression), child arrays that grow for full subtrees (level compression), and a lookup that descends key segment by key segment and backtracks to find the longest matching prefix. This lesson's <code>RoutingTable.java</code> is the uncompressed version of the same idea.</p>
<p><b>Search with a dictionary.</b> Word games, spell checkers that try nearby words and tokenisers that split text into known words walk a trie in step with another search, exactly as the board search does; Rail Saathi's in-train word game is the flower board of the worked example. <b>Autocomplete</b>, the other big use, is lesson 16.2. <b>Memory</b> is the usual price: 116 MB for a binary trie of 200 000 numbers built from node objects. Production code and competitive programmers store such tries in arrays (two <code>int</code> children per node is 8 bytes instead of 40) or compress them, as the kernel does.</p>`,
  deeper: `<p><b>The largest XOR of a subarray</b> (CSES 1655 Maximum Xor Subarray). With prefix XORs p[0] = 0 and p[i + 1] = p[i] ^ a[i], the XOR of a[l..r] is p[r + 1] ^ p[l]. So the answer is the largest XOR of two prefix values: insert p[0], then for each prefix query the trie and insert it, O(31 n).</p>
<p><b>Counting and deleting.</b> Keep in every node the number of stored values below it. Then a value can be removed by decrementing along its path (Codeforces 706D, a multiset with deletions), and "how many stored y give x ^ y &lt; k" is one walk that adds whole subtrees whenever the bits of k allow (the same trick as counting below x in lesson 15.3).</p>
<p><b>Queries with a bound</b> (LeetCode 1707): "the largest x ^ y over stored y ≤ m". Sort the queries by m and the numbers ascending, and insert numbers into the trie only up to each query's bound before answering it: an offline sweep, like the sorted queries of lesson 13.4.</p>
<p><b>How big is the board search?</b> From one start cell a path of length L can branch 4 ways at the first step and at most 3 after that, so a single word search costs at most 4 · 3<sup>L−1</sup> per start; with the trie that bound is paid once for all words instead of once per word, and pruning cuts most paths after a letter or two. Removing finished branches matters most when many words are found early, as in the performance tests of Word Search II.</p>
<p><b>Path compression in routing tries.</b> A plain binary trie of 10⁶ routes would walk up to 32 levels and hold millions of single-child nodes. Skipping the bits on single paths (and keeping the full key in the leaf to verify the skipped bits) and widening full subtrees is what turns it into the kernel's LC-trie.</p>`,
  interview: {
    answer: `<p>"For many words on one board I'd put all the words in a trie and run one depth-first search from every cell, carrying the trie node for the letters on the current path. The trie prunes: I stop at the border, at a cell already on the path, or as soon as the node has no child for the cell's letter, because no word continues that way. Each word is stored at its last node; when I reach it I add it to the answer and clear it, so it's reported once. Then I mark the cell, search the four neighbours with the child node, and restore the cell on the way back; a child left with no word and no children is unlinked, so later searches stop earlier. Building the trie is linear in the total length of the words, and the search is bounded by the cells times 4 times 3 to the L minus 1, the cost of one word search paid once instead of per word. The same idea with bits gives the maximum XOR: store the numbers from the highest bit and walk towards the opposite bit whenever it exists, which is right because a high bit outweighs all lower bits; that's O(31 n). I'd test a word spelled twice and a word that needs a cell twice."</p>`,
    followups: [
      { q: "Why check the visited mark before looking up the trie child?", a: "If cells on the path are marked by overwriting them with '#', reading the trie child for '#' indexes the array at '#' - 'a', which is negative and throws. So the order is: border, mark, then the trie. With a separate boolean array the crash goes away, but checking the mark first is still the cheaper test." },
      { q: "How does a router find the route for an address?", a: "Longest-prefix match. The routes' prefixes are stored as bit strings in a binary trie; the lookup walks the address's bits from the top and remembers the last node that ends a route, which is the most specific match. Real routers compress the trie, skipping bits on single paths and widening full subtrees, so a lookup takes a few steps instead of 32." }
    ]
  },
  recall: {
    line: "Carry a trie node along every search path: continue only while the node has a child for the next letter or bit. Board search: border, mark, trie; report and clear words once; mark, explore, restore; unlink finished branches. Binary trie: highest bit first, take the opposite bit when it exists (max XOR in O(31 n)); routing: remember the last route on the walk (longest-prefix match).",
    cards: [
      { front: "Which statement cues point to a trie combined with a search?", back: "Find all dictionary words on a board or along paths; many words searched together; the maximum XOR of two numbers or of a subarray; the longest matching prefix of an address or code." },
      { front: "What does the trie node carried by the board search stand for, and when does a path stop?", back: "The prefix spelled by the letters on the current path. Stop at the border, at a cell already on the path, or when the node has no child for the cell's letter." },
      { front: "Why is the greedy walk of a binary trie correct for the maximum XOR?", back: "It decides bits from the highest down, and a 1 at bit b is worth 2^b, more than all lower bits together (2^b − 1), so taking the opposite bit whenever it exists can never be beaten." },
      { front: "What do Word Search II and Maximum XOR cost with tries?", back: "Word Search II: building O(total letters), search at most cells × 4 · 3^(L−1), paid once for all words. Maximum XOR: O(31) per insert and query, O(31 n) in total, up to 31 nodes per number." },
      { front: "Java pitfalls in a trie-guided board search?", back: "Reading next['#' - 'a'] before checking the mark (index −62), not restoring the cell, and not clearing a found word (duplicates)." }
    ]
  },
  references: [
    { title: "RFC 4632: Classless Inter-domain Routing (forwarding on a longest-match basis)", url: "https://www.rfc-editor.org/rfc/rfc4632" },
    { title: "The Linux Kernel documentation: LC-trie implementation notes (fib_trie)", url: "https://docs.kernel.org/networking/fib_trie.html" },
    { title: "Sedgewick and Wayne, Algorithms (4th edition), 5.2 Tries", url: "https://algs4.cs.princeton.edu/52trie/" }
  ],
  quick: [
    { type: "single", q: "In the board search with a trie, which check must come before reading parent.next[board[r][c] - 'a']?",
      options: [
        { t: "That (r, c) is inside the board and not marked as on the path", ok: true, why: "A cell outside the board has no letter, and a marked cell holds '#', whose index '#' - 'a' is −62." },
        { t: "That the parent holds a word", ok: false, why: "A parent can have a word and children at the same time; holding a word does not stop the search." },
        { t: "That the word list is sorted", ok: false, why: "The trie does not need sorted input; order matters only when collecting suggestions." },
        { t: "Nothing: Java arrays return null for any index", ok: false, why: "An index outside 0 to 25 throws ArrayIndexOutOfBoundsException." }
      ] },
    { type: "short", q: "How many bits does the binary trie of LeetCode 421 need per number, for values from 0 to 2³¹ − 1?",
      answers: ["31"], why: "Non-negative ints use bits 30 down to 0; the sign bit is always 0, so it adds nothing." },
    { type: "single", q: "The routes 10.0.0.0/8 and 10.20.0.0/16 are stored. Where does a router send a packet for 10.20.5.9?",
      options: [
        { t: "To 10.20.0.0/16, the longest matching prefix", ok: true, why: "Both prefixes match; forwarding takes the most specific one, which the trie walk meets last." },
        { t: "To 10.0.0.0/8, the first route that matches", ok: false, why: "Stopping at the first match is the shortest-root rule of lesson 16.2, the opposite of routing." },
        { t: "To both, split evenly", ok: false, why: "A route lookup returns one most specific route; splitting traffic is a separate policy." },
        { t: "To the default route, because neither prefix is an exact match", ok: false, why: "Routes match by prefix, not by equality; the default 0.0.0.0/0 is used only when nothing more specific matches." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Return all words from the list that can be formed on the board\" or along paths in a graph",
      "Many words or patterns searched in one backtracking pass, sharing their beginnings",
      "\"Maximum XOR of two numbers\", of a number with a set, or of a subarray (prefix XORs)",
      "\"Longest matching prefix\" of an IP address, a phone number or a code",
      "A search that should give up a path as soon as no stored word continues it"
    ],
    not: [
      "Not for one word on a board: plain backtracking (Word Search, LeetCode 79, M17) needs no trie",
      "Not for the maximum sum or product of a pair: sorting, two pointers or hashing",
      "Not for exact lookups of whole keys, including exact routes: a HashMap"
    ]
  },
  idea: "Carry a trie node along every search path, so that a path stops the moment no stored word or number can continue it; with bits from the highest down, the same walk answers maximum-XOR and longest-prefix questions greedily.",
  invariant: "// the letters (or bits) on the current path spell node's prefix; continue only while node has a child for the next one",
  correctness: `<p><b>The board search finds exactly the traceable words, each once.</b> <i>Nothing false:</i> a word is reported only at its own node, reached by following adjacent unmarked cells whose letters spell it, which is a valid tracing. <i>Nothing missed:</i> take a word w traced by a path c₁, …, c_L. The search started at c₁ follows that path step by step: each prefix of w is a trie node, so no step is pruned, and no cell of the path is marked when it is first reached along it, because marks are exactly the cells of the current path. So the search reaches w's node, unless w was already reported. Pruning only unlinks a branch whose node holds no word and has no children, which can no longer lead to an unreported word. Clearing a word after reporting it makes each word appear once.</p>
<p><b>The greedy XOR walk</b> (exchange argument on bits). Suppose at bit b the walk can take the opposite bit of x. Any stored y that agrees with the walk on the higher bits and has the opposite bit at b gives x ^ y ≥ 2<sup>b</sup> on these low bits, while any y with the same bit at b gives less than 2<sup>b</sup>, however its lower bits fall. So some best partner follows the walk's choice at every bit, and induction from the top bit down shows that the walk reaches a best partner.</p>
<p><b>Longest-prefix match.</b> The walk visits, in order of increasing length, exactly the nodes of the address's prefixes that exist in the trie. A route matches exactly when its prefix is a prefix of the address, so its node is on the walk; the last marked node passed is the longest matching route.</p>`,
  cost: `<p><b>Board search.</b> Building the trie: one step per letter of the words, O(W) for total length W. Search: from each of the m·n cells, paths of at most Lmax cells with at most 4 choices for the first step and 3 after, so at most m·n · 4 · 3<sup>Lmax−1</sup> cells entered: the bound of one Word Search, paid once for all words instead of once per word. Pruning cuts most paths after a letter or two (31 tiles against 45 on the flower board). Space: at most W + 1 trie nodes (144 bytes each with an array of 26, plus a word reference) and recursion depth Lmax + 1; marking cells in place costs nothing.</p>
<p><b>Binary trie.</b> Insert and query are 31 steps each, O(31 n) = O(n) for n numbers. Nodes: at most 31 per number; measured, 2 900 619 nodes and 116 MB for 200 000 random values with <code>Node[] child = new Node[2]</code> (a 16-byte object plus a 24-byte array). Two <code>int</code> arrays of child indexes cut that to 8 bytes a node.</p>
<p><b>Longest-prefix match.</b> At most 32 steps per lookup and per inserted route, independent of the number of routes.</p>`,
  template: {
    file: "practice/templates/m16-l3.java",
    varies: `<p>What varies is the <b>search the trie steers</b>: the neighbours (four grid cells checked against the borders, eight for Boggle rules, or adjacency lists as in the template), and the <b>mark</b> (overwrite the cell with '#' and restore it, or a <code>boolean[]</code>). For bits it is the <b>question</b> asked at each level: the opposite bit for a maximum, the same bit for a minimum, a count of values below for "how many x ^ y &lt; k", or the last marked node for a longest match. The node always stands for the partial path, and a missing child always ends it.</p>`
  },
  trace: {
    widget: "trie-uf", engine: "trie",
    input: { words: ["rail", "rain", "ran", "tea", "ten"], query: "rat" },
    intro: `<p>Build the trie of five words, then walk the prefix "rat", the letters a board path would spell. This is the pruning test of the board search: predict at which letter the walk finds no child and stops, and how many words it has looked at by then. The answer does not depend on how many words the trie holds, only on the letters of the path.</p>`,
    second: { input: { words: ["sea", "seat", "star", "stain", "tea"], query: "st"}, columns: ["node", "isEnd", "matches"],
      intro: `<p>Now a board path has spelled "st", without the visualiser. Fill one row for each step of the walk down "st" and one for each word still reachable below it, writing <code>node</code> as its prefix. These are the only words the search can still complete from here; everything else is already pruned.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the trie-guided board search in order and indent it",
    lines: [
      { code: "private void dfs(int v, Node parent, boolean[] onPath, List<String> found) {", indent: 0 },
      { code: "if (onPath[v]) return;", indent: 1 },
      { code: "Node node = parent.next[letter[v] - 'a'];", indent: 1 },
      { code: "if (node == null) return;", indent: 1 },
      { code: "if (node.word != null) { found.add(node.word); node.word = null; }", indent: 1 },
      { code: "onPath[v] = true;", indent: 1 },
      { code: "for (int u : adj[v]) dfs(u, node, onPath, found);", indent: 1 },
      { code: "onPath[v] = false;", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "if (node.word != null) found.add(node.word);", indent: 1, defect: "contract", why: "Without clearing the word, every other path that spells it reports it again (P0212#w1)." },
      { code: "for (int u : adj[v]) dfs(u, parent, onPath, found);", indent: 1, defect: "invariant", why: "The neighbours must be searched with the child node; passing parent keeps matching the same letter position, so the path and the trie fall out of step." },
      { code: "if (node.word != null) return;", indent: 1, defect: "contract", why: "Returning at a word end stops the search below it, so longer words that extend it are never found: with sea and seat stored, seat is missed." }
    ]
  },
  ladder: {
    warmup: ["P0079"],
    core: ["P0212"],
    stretch: ["P0140"],
    disguised: ["P0421"],
    deeper: [
      { title: "CSES 1655 Maximum Xor Subarray (prefix XORs in a binary trie)", url: "https://cses.fi/problemset/task/1655" },
      { title: "Codeforces 706D Vasiliy's Multiset (a binary trie with deletions)", url: "https://codeforces.com/problemset/problem/706/D" }
    ]
  },
  bugs: [{ ref: "P0212#w1" }, { ref: "P0212#w2" }, { ref: "P0212#w3" }, { ref: "P0212#w4" }],
  whatIf: [
    { q: "What if the board allows diagonal moves too (Boggle rules)?", a: "Only the neighbour list changes: eight cells instead of four, so the bound grows to 8 · 7^(L−1) per start. The trie pruning matters even more." },
    { q: "What if a cell may be reused within a word?", a: "Drop the mark: the search is then a walk on the trie and the board together, and it can be made polynomial with dynamic programming over (cell, trie node) pairs, because the path no longer has to remember which cells it used." },
    { q: "What if numbers are inserted and deleted between XOR queries?", a: "Keep a count in every node of the binary trie; insert and delete adjust the counts along the path, and the query treats a child with count 0 as missing (Codeforces 706D). Each operation stays O(31)." },
    { q: "What if the routing table changes thousands of times per second?", a: "Insert and delete in a trie are O(32) each, so their cost is not the problem. What matters is that a lookup running at the same time never sees a half-made change: build the changed path as new nodes and publish it by replacing a single link, or lock the table for writers." }
  ],
  contrast: {
    pattern: "backtracking",
    text: `<p><b>A trie-guided search or plain backtracking?</b> Both choose, explore and un-choose on the board, and for one word (Word Search, LeetCode 79) plain backtracking against that word is all you need. The cue for the trie is <i>many</i> words or patterns at once: searching them separately repeats the shared prefixes, while one search that carries a trie node does that work once and stops any path that no remaining word continues. If the statement gives a dictionary and a board, think trie plus backtracking; if it gives one target, think backtracking alone.</p>`
  }
};
