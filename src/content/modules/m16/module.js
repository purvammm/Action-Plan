// Module 16 · Tries: module-level content. The lessons live in m16-l1.js … m16-l3.js next to this
// file. Lab outputs were recorded with Java 21.0.13 on the harness file the build writes to
// labs/m16/RS14/ (RS14.java, generated here with the build's own HarnessCore; RS14 has no stress test)
// and on labs/m16/TrieMemory.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 RS14.java
DSA Mastery in Java · RS14 Station Autocomplete · suite s0gytfjj
Java 21.0.13.1 · 15 tests

FAIL  #1   visible      2.5 ms  four stations, three suggestions
      input:    ["StationIndex","suggest","suggest","suggest","addStation","suggest"]
                [[["pune","pune junction","punalur","puri"]],["pu"],["pune"],["pune "],["pune"],["x"]]
      expected: [null,["punalur","pune","pune junction"],["pune","pune junction"],["pune junction"],false,[]]
      actual:   [null,[],[],[],false,[]]
...
PASS  #11  hidden       0.1 ms  prefixes that no station has
...
FAIL  #14  perf        60.2 ms  5000 names, then 5000 additions and 10^4 suggestions with short prefixes
FAIL  #15  perf        44.3 ms  10^4 names that all start with s, then 2*10^4 suggestions that match every name

14 of 15 tests did not pass.
Paste this line into the course page:
RESULT RS14 s0gytfjj 1/15 000000000010000 0e7c5dr`;
const GOOD_RUN = `$ java --source 21 RS14.java
DSA Mastery in Java · RS14 Station Autocomplete · suite s0gytfjj
Java 21.0.13.1 · 15 tests

PASS  #1   visible      2.9 ms  four stations, three suggestions
PASS  #2   visible      0.2 ms  a space sorts before every letter
PASS  #3   visible      0.1 ms  repeated names are stored once
PASS  #4   visible      0.2 ms  an empty index and the empty prefix
PASS  #5   hidden       0.1 ms  five matches, the three smallest
PASS  #6   hidden       0.1 ms  a name comes before its extensions
PASS  #7   hidden       0.1 ms  the prefix is a whole name
PASS  #8   hidden       0.2 ms  added stations change the suggestions
PASS  #9   hidden       0.1 ms  names with two spaces
PASS  #10  hidden       0.2 ms  one-letter names, a space and both ends of the alphabet
PASS  #11  hidden       0.1 ms  prefixes that no station has
PASS  #12  hidden       0.1 ms  a name of 30 characters
PASS  #13  hidden       0.2 ms  a longer mixed sequence
PASS  #14  perf        74.0 ms  5000 names, then 5000 additions and 10^4 suggestions with short prefixes
PASS  #15  perf        78.8 ms  10^4 names that all start with s, then 2*10^4 suggestions that match every name

All tests passed.
Paste this line into the course page:
RESULT RS14 s0gytfjj 15/15 111111111111111 0f8xeh9`;
const MEMORY_RUN = `$ java --source 21 TrieMemory.java
20,000 station names, 259,464 characters
trie, 27-slot arrays:   127,544 nodes, about  19.5 MB, built in   29 ms, 100,000 suggestions in   39 ms
trie, TreeMap children: 127,544 nodes, about  13.4 MB, built in   32 ms, 100,000 suggestions in   62 ms
TreeSet<String>:         20,000 names, about   0.8 MB, built in    7 ms, 100,000 suggestions in   39 ms
the three give the same suggestions: true (300000 300000 300000)`;
const SLOW_RUN = `$ java --source 21 RS14.java
...
PASS  #13  hidden       0.2 ms  a longer mixed sequence
TLE   #14  perf      2000.5 ms  5000 names, then 5000 additions and 10^4 suggestions with short prefixes
      stopped after 2000 ms (time limit)
TLE   #15  perf      2000.3 ms  10^4 names that all start with s, then 2*10^4 suggestions that match every name
      stopped after 2000 ms (time limit)

2 of 15 tests did not pass.
Paste this line into the course page:
RESULT RS14 s0gytfjj 13/15 111111111111100 179wf1f`;
const SLOW_CODE = `public List<String> suggest(String prefix) {          // the slow version: every name, every call
    List<String> matches = new ArrayList<>();
    for (String name : names) if (name.startsWith(prefix)) matches.add(name);
    Collections.sort(matches);
    return new ArrayList<>(matches.subList(0, Math.min(3, matches.size())));
}`;

export default {
  id: "m16",

  intro: `<p>A trie is a tree of prefixes: every node stands for the letters on the path from the root, so words that start the same way share their first nodes and any question about a word or a prefix costs one step per letter, however many words are stored. It builds on the tree recursion of module 14, on the search trees of module 15 (a trie is the ordered structure for strings that compares one character per level) and on the bits of lesson 2.2, and it is a Tier 2 pattern that interviews use for autocomplete, dictionaries and word games.</p>
<p>Lesson 16.1 builds the trie from scratch: insert, search and prefix search, counting the words with a prefix, and what a node really costs in Java, measured: 144 bytes with an array of 26 children against 184 for a <code>HashMap</code> node with one child. Lesson 16.2 solves prefix-driven problems with one move, walking to the prefix's node and exploring below it only as far as needed: search suggestions, replacing words by their roots, wildcard search with depth-first search, and words built one letter at a time. Lesson 16.3 lets a trie steer a search: Word Search II with pruning, a binary trie for the maximum XOR of two numbers, and longest-prefix matching, which is how routers forward packets.</p>
<p>The module ends with one practice session of two problems: <a href="#/problem/P0211">Design Add and Search Words Data Structure</a>, wildcard search, and <a href="#/problem/RS14">Station Autocomplete</a>, the Rail Saathi search box that becomes a feature of the P2 route planner. The lab runs Station Autocomplete end to end on your machine, then weighs three designs for the search box, two tries and a <code>TreeSet</code>, by memory and speed, and lets the performance tests catch the slow design.</p>`,

  objectives: [
    "Implement a trie with insert, search, startsWith and prefix counts in Java 21, and state why a path alone proves only a prefix.",
    "Choose between array and map children from measured memory and speed (144 bytes a node with 26 slots, 184 with a HashMap and one child), and from the alphabet and the order the problem needs.",
    "Solve prefix-driven problems by walking to the prefix's node and exploring below it: suggestions in sorted order, the shortest root, wildcard patterns, and words built one letter at a time.",
    "Steer a backtracking search over a board with a trie, with early stops, each word reported once, cells restored and finished branches pruned, and derive its cost.",
    "Use a binary trie for the maximum XOR of two numbers and for longest-prefix matching, and justify the highest-bit-first greedy choice.",
    "Say where tries run in real systems (search boxes, URL routers, IP forwarding tables, Redis streams) and when a sorted set or a hash set is the better choice."
  ],

  quiz: [
    { type: "single", q: "A trie holds \"bhopal\" and \"bhuj\". What do search(\"bh\") and startsWith(\"bh\") return?",
      options: [
        { t: "false and true", ok: true, why: "The node for \"bh\" exists because both names pass through it, but no stored word ends there." },
        { t: "true and true", ok: false, why: "search needs the isWord flag on the node, which only inserting \"bh\" itself would set." },
        { t: "false and false", ok: false, why: "Both stored words start with \"bh\", so the walk succeeds." },
        { t: "true and false", ok: false, why: "A stored word is always a prefix of itself, so this pair can never occur." }
      ] },
    { type: "short", q: "How many nodes, counting the root, does a trie need for \"rewa\", \"rewari\" and \"ratlam\"?",
      answers: ["12", "twelve"], why: "One node per distinct prefix: r, re, rew, rewa, rewar, rewari, then ra, rat, ratl, ratla, ratlam, and the root. \"rewa\" adds nothing because its path is part of rewari's, and ratlam shares only r. Counting letters (16) is the usual slip." },
    { type: "single", q: "On JDK 21 with compressed references, which trie node is the smallest for a node with exactly one child?",
      options: [
        { t: "A node with new HashMap<>(2) children: 128 bytes", ok: true, why: "24 for the node, 48 for the map, 24 for a two-slot table and 32 for the entry (ChildrenMemory.java)." },
        { t: "A node with an array of 26 children: 144 bytes", ok: false, why: "The array costs 120 bytes however many children are used; it is smaller than a default HashMap but not than one sized for two." },
        { t: "A node with a default HashMap: 184 bytes", ok: false, why: "The default table has 16 slots (80 bytes), which makes it the largest of the three for one child." },
        { t: "They all cost the same, because Java objects are the same size", ok: false, why: "Each object's size depends on its fields; the measurements differ by up to 56 bytes per node." }
      ] },
    { type: "multi", q: "Which of these statements point to a trie?",
      options: [
        { t: "\"After each typed letter, show up to three station names with that prefix\"", ok: true, why: "Search-as-you-type is the classic prefix question." },
        { t: "\"Find the maximum XOR of any two numbers in the array\"", ok: true, why: "A binary trie over the bits answers it in O(31 n)." },
        { t: "\"Return all dictionary words that can be traced on the board\"", ok: true, why: "A trie of the words steers one search for all of them." },
        { t: "\"Is this exact PNR among the bookings made so far?\"", ok: false, why: "Whole-key membership: a HashSet is simpler and smaller." },
        { t: "\"Does the word occur anywhere inside this long text?\"", ok: false, why: "That is a substring question: string hashing, KMP or Aho–Corasick (M26)." }
      ] },
    { type: "order", q: "Put the steps of one call of the trie-guided board search (Word Search II) in order.",
      items: [
        "Return if the cell is outside the board or already on the path",
        "Look up the child for the cell's letter, and return if it is missing",
        "If the child holds a word, report it and clear it",
        "Mark the cell as on the path",
        "Search the four neighbours with the child node",
        "Restore the cell",
        "Unlink the child if it now has no word and no children"
      ],
      why: "Border and mark come before the trie, because a marked cell holds no letter; reporting and clearing make each word appear once; mark, explore and restore are backtracking; unlinking prunes finished branches for later searches." },
    { type: "short", q: "The roots are \"jun\", \"jn\" and \"ter\". What does Replace Words turn \"junction terminus\" into?",
      answers: ["jun ter"], why: "\"junction\" starts with \"jun\" (not with \"jn\"), and \"terminus\" with \"ter\". Each word walks the trie and stops at its first word end." },
    { type: "single", q: "A WordDictionary search pattern has 3 dots and length 12. What bounds the number of trie nodes one search can enter?",
      options: [
        { t: "About 26³ × 12", ok: true, why: "Each dot multiplies the number of live paths by at most 26, and each path has at most 12 nodes." },
        { t: "About 3 × 26 × 12", ok: false, why: "The dots multiply, they do not add: each branch of the first dot branches again at the second." },
        { t: "12, because the pattern has 12 characters", ok: false, why: "That holds only for a pattern without dots." },
        { t: "The number of stored words", ok: false, why: "The search can stop long before visiting every word, and with few dots it visits far fewer." }
      ] },
    { type: "single", q: "Station suggestions come out as mathura, madurai, mau, manmad. What is the most likely cause?",
      options: [
        { t: "The trie's children are a HashMap, and the search iterates it in bucket order", ok: true, why: "HashMapOrder.java prints exactly this order; an array of children or a TreeMap gives madurai, manmad, mathura, mau." },
        { t: "The names were inserted unsorted", ok: false, why: "A depth-first collect visits children in their stored order, whatever the insertion order; only precomputed per-node lists depend on sorted insertion." },
        { t: "The search takes a node's name after its children", ok: false, why: "That would put longer names before their prefixes (maur before mau), not shuffle names with different third letters." },
        { t: "String.compareTo sorts by length first", ok: false, why: "compareTo is lexicographic: it compares characters from the left and uses length only when one string is a prefix of the other." }
      ] },
    { type: "match", q: "Match each problem with the exploration it needs below the trie node.",
      pairs: [
        ["Search Suggestions System (1268)", "Collect in a-to-z order, a node's word first, and stop at three"],
        ["Replace Words (648)", "Walk the word and stop at the first word end"],
        ["Design Add and Search Words (211)", "At a dot, try every child; at the end, require a word end"],
        ["Longest Word in Dictionary (720)", "Descend only into children that are word ends"],
        ["Maximum XOR of Two Numbers (421)", "Walk the bits from the top, taking the opposite bit when it exists"]
      ],
      why: "The walk to the prefix's node is shared; what differs is how much of the subtree each question explores and in which order." },
    { type: "single", q: "Why is it correct to take the opposite bit whenever possible when walking a binary trie for the maximum XOR?",
      options: [
        { t: "The walk starts at the highest bit, and a 1 at bit b is worth more than all lower bits together", ok: true, why: "2^b > 2^b − 1, so securing bit b can never be outweighed by anything decided later." },
        { t: "XOR is commutative", ok: false, why: "True, but it does not explain why a greedy bit-by-bit choice is optimal." },
        { t: "Any order of bits works, because every bit is checked", ok: false, why: "From the lowest bit first, [11, 8, 6, 1] gives 7 instead of 14 (XorBitOrder.java)." },
        { t: "The trie stores the numbers sorted", ok: false, why: "Being sorted is not the reason; the reason is the weight of the higher bits." }
      ] },
    { type: "short", q: "What is the maximum XOR of two numbers from [1, 2, 4]?",
      answers: ["6"], why: "1 ^ 2 = 3, 1 ^ 4 = 5 and 2 ^ 4 = 6. The walk for 4 = 100 takes 0 at the top bit (1 and 2 have it), then 1 (only 2 has it): 110 = 6." },
    { type: "single", q: "A router holds 0.0.0.0/0, 10.0.0.0/8 and 10.20.0.0/16. Which route does a packet for 10.20.7.1 take, and how does a binary trie find it?",
      options: [
        { t: "10.20.0.0/16: the walk down the address bits remembers the last node that ends a route", ok: true, why: "All three prefixes match; forwarding uses the longest match (RFC 4632), and it is the last route the walk passes." },
        { t: "0.0.0.0/0: the default route matches everything", ok: false, why: "The default is used only when no more specific route matches." },
        { t: "10.0.0.0/8: the first matching route on the walk", ok: false, why: "Stopping at the first match is the shortest-root rule of lesson 16.2; routing wants the most specific one." },
        { t: "None of them: no route equals the address exactly", ok: false, why: "Routes match by prefix, not by equality." }
      ] },
    { type: "single", q: "In the lab, a TreeSet<String> answered the same suggestions as the tries with far less memory. When is the trie still the better choice?",
      options: [
        { t: "When nodes must carry extra data or steer a search: prefix counts, ranked lists per prefix, wildcards, board pruning", ok: true, why: "A sorted set only finds the block of names with a prefix; per-prefix data and letter-by-letter searches need the prefix nodes themselves." },
        { t: "Never: the TreeSet is smaller and as fast, so the trie is always worse", ok: false, why: "For plain suggestions on one list the set is often the better choice, but it cannot count, rank or prune per prefix." },
        { t: "Only when the names are all the same length", ok: false, why: "Name length affects both structures similarly; it is not the deciding cue." },
        { t: "When names must be stored once", ok: false, why: "A TreeSet stores each name once as well." }
      ] }
  ],

  lab: {
    title: "Station Autocomplete end to end, then weigh three designs for the search box",
    problem: "RS14",
    files: ["labs/m16/TrieMemory.java"],
    goal: `<p>Run the course harness for <a href="#/problem/RS14">Station Autocomplete</a>, the Rail Saathi problem of this module's practice session, from the empty stub to a verified RESULT line. Then investigate the design: measure the memory and the speed of three ways to back the search box on 20 000 generated station names (a trie with 27-slot arrays, a trie with <code>TreeMap</code> children and a <code>TreeSet&lt;String&gt;</code>), and finally plant the slow design, filtering and sorting every name on every call, and watch the performance tests stop it. Do this lab after the practice session, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>RS14.java</code> with the button on this page, and <code>TrieMemory.java</code> from the starter files, into one empty folder. The download contains your saved draft of RS14 if you have one, otherwise the empty stub; the stub version is also in the repository under <code>labs/m16/RS14/</code>, and <code>TrieMemory.java</code> is in <code>labs/m16/</code>. RS14 has no brute force, so there is no stress test in this lab.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, before any code of yours is in it:</p><pre><code class="language-bash">java --source 21 RS14.java</code></pre><p>14 of the 15 tests fail. Test 11 passes, because the stub returns empty lists and every prefix in that test starts no station: another reminder that a passing test proves little on its own.</p>`,
      `<p>Before running your code, write down the expected answers of the four visible tests. With pune, pune junction, punalur and puri: <code>suggest("pu")</code> gives [punalur, pune, pune junction], <code>"pune"</code> gives [pune, pune junction], <code>"pune "</code> (with a space) gives [pune junction], <code>addStation("pune")</code> is false and <code>"x"</code> gives []. With kota junction, kotagiri and kota: <code>"kota"</code> gives [kota, kota junction, kotagiri], because the space sorts before every letter. Repeated names are stored once, and the empty prefix matches every name.</p>`,
      `<p>Replace the stub's <code>class StationIndex</code> with your solution from the practice session (keep the class name, the constructor and the two methods). Run the harness, compare with the expected output, and paste the RESULT line into the "Run it locally" box on the RS14 page:</p><pre><code class="language-bash">java --source 21 RS14.java</code></pre>`,
      `<p>Investigation, prediction first. <code>TrieMemory.java</code> generates 20 000 station names with spaces (about 13 characters each), builds the three structures, measures how much the used heap grows after garbage collection for each, and times 100 000 suggestions for short prefixes. Before running it, write down which design you expect to use the least memory, roughly how many megabytes the array trie needs (count about six new nodes per name at about 150 bytes each), and which design answers fastest. Then run it:</p><pre><code class="language-bash">java --source 21 TrieMemory.java</code></pre>`,
      `<p>Explain the numbers. Why is the <code>TreeSet</code> so small? (It adds one 40-byte entry per name and shares the <code>String</code> objects, while the trie adds 127 544 nodes.) Why are its suggestions about as fast? (A <code>tailSet</code> from the first name not smaller than the prefix, then up to three steps, O(L log n).) Then write two sentences on what the trie still offers that the set does not: think of per-prefix counts, ranked suggestion lists stored in nodes, one step per keystroke from the previous node, wildcards and board searches.</p>`,
      `<p>Plant the slow design and let the performance tests find it. Keep a copy of your solution, then make <code>suggest</code> scan and sort every stored name, as below (keep a <code>List&lt;String&gt; names</code> field filled by <code>addStation</code>). Run the harness, then restore your solution.</p><pre><code class="language-java">${esc(SLOW_CODE)}</code></pre><pre><code class="language-bash">java --source 21 RS14.java</code></pre>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times and megabytes will differ; the RESULT lines, the node and name counts and the last line of <code>TrieMemory</code> must not). Step 2, the stub (cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the investigation (three runs gave 19.5 to 19.7 MB, 13.4 MB and 0.8 MB, and 39 to 40 ms, 60 to 75 ms and 39 to 50 ms for the suggestions):</p>
${term(MEMORY_RUN)}
<p>Step 7, the slow design (the first 13 tests still pass):</p>
${term(SLOW_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT RS14 s0gytfjj 15/15 111111111111111 0f8xeh9</code>; pasting it on the RS14 page records the attempt as passed locally. <code>TrieMemory.java</code> must report 20 000 names with 259 464 characters, 127 544 nodes for both tries, and <code>the three give the same suggestions: true (300000 300000 300000)</code>; the memory should come out near 20 MB for the array trie, near 13 MB for the map trie and under 1 MB for the set. The slow design must be stopped by both performance tests, with the RESULT line <code>RESULT RS14 s0gytfjj 13/15 111111111111100 179wf1f</code>: correct on every small test, too slow at scale.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "Every test with a space throws ArrayIndexOutOfBoundsException: Index -65 out of bounds for length 26, and the RESULT line reads RESULT RS14 s0gytfjj 3/15 000110010000000 0ah80f7", fix: "Your children are an array of 26 indexed by ch - 'a', and ' ' - 'a' is -65. Give the space its own slot: 27 children, index 0 for the space and ch - 'a' + 1 for the letters." },
      { problem: "Tests 2, 6, 10 and 13 to 15 fail with suggestions in the wrong order, and the RESULT line reads RESULT RS14 s0gytfjj 9/15 101110111011000 0gu7ugl", fix: "Your space child is visited after z (for example at index 26), so \"kota junction\" comes after \"kotagiri\". String.compareTo puts the space (code 32) before every letter: put it at index 0, and take a node's own name before its children." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>TrieMemory.java</code>: replacing its name generator with a real station list is a quick way to check a design decision against your own data.</p>`,
    reflection: "The TreeSet used about 0.8 MB against about 19.6 MB for the array trie, and answered as fast. For Rail Saathi's search box in the P2 route planner, which would you ship, and which future feature (ranking by popularity, typo tolerance, Hindi names) would change your answer?"
  },

  summary: `<p><b>The trie (16.1).</b> A node is the prefix spelled from the root; children by letter (an array of 26, or 27 with the space); <code>isWord</code> marks stored words; a <code>pass</code> counter per node counts the words with that prefix. Insert creates only missing nodes; search = walk + <code>isWord</code>; startsWith = walk. Every operation O(L). Measured on JDK 21: 144 bytes a node with an array, 184 with a default <code>HashMap</code> and one child, 128 with <code>new HashMap&lt;&gt;(2)</code>; arrays are faster to search. Maps for large alphabets; arrays for a to z.</p>
<p><b>Prefix-driven problems (16.2).</b> Walk to the prefix's node, then explore only as needed. A node's word first and children from a to z give sorted order: suggestions stop at three, and every typed letter gets a list, empty after the walk falls off. Replace Words stops at the first word end. A dot tries every child and the end needs <code>isWord</code>: up to 26<sup>d</sup> · L. Buildable words descend only through word ends. <code>HashMap</code> children lose the order.</p>
<p><b>Tries with search (16.3).</b> Carry a trie node along every search path and stop when it has no child. Board search: border, mark, trie; report and clear each word once; mark, explore, restore; unlink finished branches; bounded by cells × 4 · 3<sup>L−1</sup>, paid once for all words. Binary trie from the highest bit: take the opposite bit for the maximum XOR, O(31 n), up to 31 nodes per number (116 MB for 200 000 values with node objects). Routing: remember the last route on the walk, the longest-prefix match.</p>
<p><b>Practice and lab.</b> Design Add and Search Words, then Station Autocomplete; the lab runs Station Autocomplete and weighs two tries against a <code>TreeSet</code>: for plain suggestions on one list the set was 25 times smaller and as fast, while the trie is the structure that can carry per-prefix data and steer searches.</p>`,

  cheatsheet: `<p><b>Choosing the technique</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Technique</th><th>Invariant</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>insert, search, startsWith; count words with a prefix</td><td>Trie with isWord and pass counts</td><td>Node = prefix; isWord = stored word</td><td>O(L)</td></tr>
<tr><td>Suggestions after each typed letter</td><td>Walk, then collect a-to-z, word first, stop at k</td><td>Preorder a-to-z = sorted order</td><td>O(L) + O(26 · k · L)</td></tr>
<tr><td>Shortest stored root of a word</td><td>Walk and stop at the first word end</td><td>Prefixes met in increasing length</td><td>O(L)</td></tr>
<tr><td>'.' matches any one letter</td><td>Recursive DFS: a dot tries every child</td><td>matches(node, i) for the rest of the pattern</td><td>O(26^d · L)</td></tr>
<tr><td>Words built one letter at a time</td><td>DFS only through word ends</td><td>Every node on the path is a word</td><td>O(nodes)</td></tr>
<tr><td>All dictionary words on a board</td><td>One DFS per cell carrying a trie node, pruning</td><td>Path letters spell node's prefix</td><td>≤ cells · 4 · 3^(L−1)</td></tr>
<tr><td>Maximum XOR of two numbers</td><td>Binary trie, highest bit first, opposite bit</td><td>Higher bits outweigh lower ones</td><td>O(31 n)</td></tr>
<tr><td>Longest matching prefix (routing)</td><td>Binary trie, remember the last route</td><td>Matches met in increasing length</td><td>O(32)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>// insert and walk (array children)
for (char ch : w.toCharArray()) { int c = ch - 'a'; if (n.next[c] == null) n.next[c] = new Node(); n = n.next[c]; n.pass++; }
n.isWord = true;

// collect the first k words below a node, in sorted order
if (out.size() == k) return;
if (node.isWord) out.add(path.toString());
for (char c = 'a'; c &lt;= 'z'; c++) if (node.next[c - 'a'] != null) { path.append(c); collect(node.next[c - 'a'], path, k, out); path.deleteCharAt(path.length() - 1); }

// wildcard: a dot tries every child
if (i == p.length()) return node.isWord;
if (p.charAt(i) != '.') { Node ch = node.next[p.charAt(i) - 'a']; return ch != null &amp;&amp; matches(ch, p, i + 1); }
for (Node ch : node.next) if (ch != null &amp;&amp; matches(ch, p, i + 1)) return true;
return false;

// maximum XOR with a binary trie
for (int b = 30; b &gt;= 0; b--) { int bit = (x &gt;&gt;&gt; b) &amp; 1;
    if (n.child[bit ^ 1] != null) { res |= 1 &lt;&lt; b; n = n.child[bit ^ 1]; } else n = n.child[bit]; }</code></pre>
<p><b>Traps</b></p>
<ul>
<li>search without <code>isWord</code>; startsWith with <code>isWord</code>; replacing an existing child; counting a repeated word twice.</li>
<li><code>c - 'a'</code> on spaces, capitals or other scripts; <code>HashMap</code> children when order matters.</li>
<li>Suggestions: sort before building per-node lists; one list per typed letter; stop at <code>size() == 3</code>; never read a child of <code>null</code>.</li>
<li>Wildcards: return <code>true</code> only on success, <code>false</code> after the loop; the dot consumes its position.</li>
<li>Board search: check the mark before the trie; clear found words; restore cells; prune branches.</li>
<li>Binary trie: highest bit first; 31 bits for non-negative ints, 32 with <code>&gt;&gt;&gt;</code> otherwise; 40 bytes a node with objects.</li>
</ul>`,

  references: [
    { title: "Sedgewick and Wayne, Algorithms (4th edition), 5.2 Tries", url: "https://algs4.cs.princeton.edu/52trie/" },
    { title: "CP-Algorithms: Aho–Corasick algorithm (trie construction and its use for many patterns)", url: "https://cp-algorithms.com/string/aho_corasick.html" },
    { title: "The Linux Kernel documentation: LC-trie implementation notes (fib_trie)", url: "https://docs.kernel.org/networking/fib_trie.html" },
    { title: "RFC 4632: Classless Inter-domain Routing (CIDR)", url: "https://www.rfc-editor.org/rfc/rfc4632" }
  ]
};
