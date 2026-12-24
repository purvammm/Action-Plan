export default {
  id: "P0208",
  source: "LeetCode 208",
  site: "leetcode",
  num: 208,
  title: "Implement Trie (Prefix Tree)",
  url: "https://leetcode.com/problems/implement-trie-prefix-tree/",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["trie", "design"],
  module: "m16",

  contract: `<p>Implement a class <code>Trie</code> (a prefix tree) that stores lower-case words. <code>insert(word)</code> adds a word. <code>search(word)</code> returns <code>true</code> only if exactly that word has been inserted. <code>startsWith(prefix)</code> returns <code>true</code> if at least one inserted word begins with <code>prefix</code>; a word counts as beginning with itself.</p>`,
  clarify: [
    { q: "Is a string that so far only appears as a prefix found by search?", a: "No. After insert(\"pune\"), search(\"pun\") is false and startsWith(\"pun\") is true. Only a later insert(\"pun\") makes search(\"pun\") true." },
    { q: "Does a word start with itself?", a: "Yes. After insert(\"pune\"), startsWith(\"pune\") is true." },
    { q: "Which characters can appear?", a: "Only 'a' to 'z'. So each node can keep its children in an array of 26, indexed by c − 'a'." },
    { q: "Can a word be inserted twice?", a: "Yes. The second insert changes nothing that the queries can see." },
    { q: "How long are the strings, and how many calls are there?", a: "Words and prefixes have 1 to 2000 letters, and there are at most 3·10⁴ calls in total." }
  ],
  constraints: `<p>1 ≤ <code>word.length</code>, <code>prefix.length</code> ≤ 2000 · only lower-case English letters · at most 3·10⁴ calls to <code>insert</code>, <code>search</code> and <code>startsWith</code> in total</p>`,
  target: `<p>Each call should cost about the length L of its string: 3·10⁴ calls of up to 2000 letters are at most 6·10⁷ steps. A <code>HashSet&lt;String&gt;</code> answers <code>search</code> in O(L), but <code>startsWith</code> must compare the prefix with every stored word: with 10⁴ words of 2000 letters, one prefix query can compare up to 2·10⁷ characters, and 1.5·10⁴ such queries up to 3·10¹¹. A trie stores each shared prefix once, so every call follows a single path of at most L nodes.</p>`,
  handExample: {
    input: "insert(\"pune\"), insert(\"punjab\"), then search(\"pun\"), startsWith(\"pun\"), search(\"punjab\"), startsWith(\"pa\"). What do the four queries return?",
    answer: "false, true, true, false",
    accept: ["false, true, true, false", "false true true false", "[false, true, true, false]"],
    explain: `<p>"pun" is a prefix of both words but was never inserted itself, so <code>search</code> says false and <code>startsWith</code> says true. "punjab" was inserted, so <code>search</code> finds it. No word begins with "pa", because both words continue with "u" after the "p".</p>`
  },
  six: {
    contract: "Store lower-case words; search(w) is true only for an inserted word; startsWith(p) is true if some inserted word begins with p, including p itself.",
    constraints: "Strings of up to 2000 letters and 3·10⁴ calls: O(L) per call, with no scan over all the stored words.",
    example: "After inserting pune and punjab: search(pun) → false, startsWith(pun) → true, search(punjab) → true, startsWith(pa) → false.",
    brute: "A HashSet<String>: insert and search in O(L); startsWith tests every stored word with String.startsWith, O(n·L) per call.",
    bottleneck: "Words with a common prefix repeat it in every comparison. A tree with one edge per letter stores each shared prefix once, so a query follows one path of L nodes.",
    invariant: "A path from the root exists exactly for the prefixes of inserted words, and isWord marks the node where an inserted word ends. It breaks if search ignores isWord, or if insert replaces a child node that already exists."
  },
  hints: {
    h1: `<p>Many words share their first letters. How could you store those shared letters only once, so that checking a prefix never means comparing it with each word separately?</p>`,
    h2: `<p>Build a tree in which every edge is a letter, so each node stands for the prefix spelled on the way down to it. Besides its children, what must a node remember so that <code>search</code> can tell a whole word from a mere prefix?</p>`,
    idea: `<p>Each node has <code>Node[] next = new Node[26]</code> and a <code>boolean isWord</code>. <code>insert</code> walks the letters, creating a child only where it is missing, and sets <code>isWord</code> at the last node. A helper <code>walk(s)</code> returns the node that s leads to, or <code>null</code>. Then <code>search</code> is <code>walk(word) != null &amp;&amp; isWord</code>, and <code>startsWith</code> is <code>walk(prefix) != null</code>.</p>`
  },
  steps: [
    { label: "Design the node", html: `<p>A node holds an array of 26 children, indexed by <code>c - 'a'</code>, and a flag <code>isWord</code>. Each node stands for the prefix spelled by the letters on the path from the root, so the root is the empty prefix. Measured on JDK 21 with compressed references, one node with its array takes 144 bytes, however many children it uses.</p>` },
    { label: "Insert: follow the path, create what is missing", html: `<p>For each letter, create the child only if the slot is <code>null</code>, then step into it. Never replace a child that exists: it carries other words below it. At the end, set <code>isWord = true</code> on the node of the last letter.</p>` },
    { label: "Walk once for both queries", html: `<p><code>walk(s)</code> starts at the root and follows one letter at a time. It returns the node at the end of s, or <code>null</code> as soon as a letter has no child.</p>` },
    { label: "Tell words from prefixes", html: `<p><code>search</code> needs the path <i>and</i> <code>isWord</code> on its last node. <code>startsWith</code> needs only the path: every node exists because some inserted word passes through it, so every path spells a prefix of a word.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Between calls, for every non-empty string s: (1) the path spelling s from the root exists exactly when s is a prefix of some inserted word, and (2) the node at the end of that path has <code>isWord</code> set exactly when s itself was inserted.</p>
<p><b>Initialisation.</b> The trie is only the root: no path of a non-empty string exists and nothing has been inserted, so both parts hold.</p>
<p><b>Maintenance.</b> <code>insert(w)</code> walks the letters of w and creates a node exactly for each prefix of w whose path did not exist yet. Afterwards every prefix of w has a path, which is what (1) requires for the new word, and no other path appears. Nodes that existed are only stepped through, never replaced, so the paths and flags of earlier words survive. Setting <code>isWord</code> on w's last node makes (2) true for w and changes nothing for any other string.</p>
<p><b>Queries.</b> <code>walk(s)</code> returns the node at the end of s's path, or <code>null</code> when some letter has no child. By (1), <code>startsWith</code> answers correctly; by (2), <code>search</code> does. Both are read-only, so the invariant still holds afterwards.</p>`,
  complexity: `<p><b>Time:</b> each call does one array access per letter (an index, no hashing), so it is O(L) for a string of length L. For 3·10⁴ calls of up to 2000 letters that is at most 6·10⁷ steps.</p>
<p><b>Space:</b> one node per distinct prefix of the inserted words, so at most the total length of all inserted words. With an array of 26 children every node costs 144 bytes on JDK 21 (measured with compressed references), so 10⁶ nodes take about 144 MB. With children in a <code>HashMap&lt;Character, Node&gt;</code> created only when needed, a leaf costs 24 bytes, but a node with even one child costs about 184 bytes (the map, its 16-slot table and one entry, measured the same way). For lower-case words the array is therefore smaller and faster than default maps. A small pre-sized map (<code>new HashMap&lt;&gt;(2)</code>) can be smaller than the array node, but every step then pays for hashing and a boxed <code>Character</code>, so it is slower (lesson 16.1 measures both). Maps pay off when the alphabet is large, for example any Unicode character, where an array would need tens of thousands of slots per node.</p>`,
  traceNote: `<p>Each row is one call. <code>insert("pune")</code> creates 4 nodes, one per letter, so the trie has 5 with the root. <code>search("pun")</code> finds the path, but no word ends there, so it returns false, while <code>startsWith("pun")</code> needs only the path. <code>insert("pun")</code> creates no node at all: it only marks an existing one. <code>startsWith("pat")</code> leaves the trie at its second letter.</p>`,
  wrong: [
    {
      id: "w1", label: "search that ignores the end-of-word mark", defect: "contract",
      find: "        return node != null && node.isWord;        // the path must end at a word, not just exist",
      replace: "        return node != null;                       // any path counts as a word",
      why: `<p>A path only proves that some word <i>starts</i> with the string. Without the <code>isWord</code> check, <code>search</code> answers the <code>startsWith</code> question: after <code>insert("pune")</code>, <code>search("pun")</code> returns true although "pun" was never inserted. Part (2) of the invariant, the end-of-word flag, is the only thing that tells a word from a prefix.</p>`,
      test: { ops: ["Trie", "insert", "search"], a: [[], ["pune"], ["pun"]], e: [null, null, false] }
    },
    {
      id: "w2", label: "Creating a child even when one exists", defect: "state-leak",
      find: "            if (node.next[c] == null) node.next[c] = new Node();   // create only the missing nodes",
      replace: "            node.next[c] = new Node();                             // replaces any existing child",
      why: `<p>A new node replaces the old one together with everything below it, so each insert wipes out the earlier words that share a prefix with it. After <code>insert("a")</code> and <code>insert("ab")</code>, the node for "a" is a fresh one without <code>isWord</code>, and <code>search("a")</code> returns false. Insert must step through existing nodes and create only the missing ones.</p>`,
      test: { ops: ["Trie", "insert", "insert", "search"], a: [[], ["a"], ["ab"], ["a"]], e: [null, null, null, true] }
    },
    {
      id: "w3", label: "startsWith that demands a whole word", defect: "contract",
      find: "        return walk(prefix) != null;               // every existing path is a prefix of some word",
      replace: "        Node node = walk(prefix);\n        return node != null && node.isWord;        // copied from search",
      why: `<p>Copying <code>search</code> into <code>startsWith</code> adds a condition the contract does not have: the prefix need not be a word. After <code>insert("pune")</code>, <code>startsWith("pun")</code> must be true, but this version returns false because no word ends at "pun". The path alone answers the prefix question, by part (1) of the invariant.</p>`,
      test: { ops: ["Trie", "insert", "startsWith"], a: [[], ["pune"], ["pun"]], e: [null, null, true] }
    },
    {
      id: "w4", label: "A set of words and a scan for prefixes", defect: "too-slow",
      code: "import java.util.*;\n\nclass Trie {\n    private final Set<String> words = new HashSet<>();\n\n    public Trie() {\n    }\n\n    public void insert(String word) {\n        words.add(word);\n    }\n\n    public boolean search(String word) {\n        return words.contains(word);\n    }\n\n    public boolean startsWith(String prefix) {\n        for (String w : words) if (w.startsWith(prefix)) return true;   // looks at every word\n        return false;\n    }\n}\n",
      why: `<p>This answers every query correctly, and <code>search</code> is fast. But <code>startsWith</code> compares the prefix with each stored word, and words that share a long prefix make every comparison long. In the performance test, 10⁴ words of 2000 letters share their first 1990 letters, and most of the 1.5·10⁴ prefix queries match no word, so each of those compares its 1990 shared letters with all 10⁴ words before giving up. The trie walks one path of at most 2000 nodes per query.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>HashMap children:</b> <code>Map&lt;Character, Node&gt;</code>, created when the first child arrives, handles any alphabet: station names with spaces, digits or Devanagari letters. Each step then costs a hash lookup, and the memory trade-off in the complexity section decides which is smaller.</p>`,
    `<p><b>Counting words with a prefix:</b> keep a counter in every node and increment it on the way down during <code>insert</code> (only for words that are new). <code>countPrefix(p)</code> is then the counter at the end of p's path, O(L). Map Sum Pairs (LeetCode 677) keeps a sum of values in the same place.</p>`,
    `<p><b>Shortest matching root:</b> Replace Words (LeetCode 648) inserts the roots, then walks each word of a sentence until the first node with <code>isWord</code>, which is the shortest root that is a prefix of the word.</p>`,
    `<p><b>Wildcards:</b> Design Add and Search Words Data Structure (LeetCode 211) keeps this trie and lets a dot match any letter, so <code>search</code> becomes a depth-first search over all children at each dot.</p>`
  ],
  explain: `<p>"A hash set would answer search, but startsWith would have to compare the prefix with every stored word. So I use a trie: a tree where each edge is a letter and each node stands for the prefix spelled on the way down. Each node has an array of 26 children indexed by c minus 'a', and a boolean that says a word ends here. Insert walks the letters, creates a child only when the slot is empty, never replacing one, and sets the flag on the last node. A helper walks a string from the root and returns the node it reaches, or null if a letter is missing. search needs that node and its flag; startsWith needs only the node, because every node exists only because some word passes through it. The invariant is that paths exist exactly for prefixes of inserted words and the flag marks whole words. Every call is O(length of its string). Memory is one node per distinct prefix; an array node is 144 bytes, and a HashMap would only help for a large alphabet. I'd test a prefix that isn't a word, a word that is a prefix of another, and a query longer than any word."</p>`,
  followups: [
    { q: "How would you support delete(word)?", a: "Walk down and remember the path, clear isWord at the end, then go back up and unlink every node that has no children and no isWord, stopping at the first node that is still needed. O(L), and the invariant that every path leads to a word stays true. With prefix counters, decrement them on the way down and cut the branch where a counter reaches zero." },
    { q: "When would you choose HashMap children over an array?", a: "When the alphabet is large or not known in advance, for example Unicode station names, where an array per node would be huge. For 26 letters the array is faster, an index instead of a hash, and smaller than a default HashMap, which takes about 184 bytes with one child against 144 for the array node. A pre-sized small map can be smaller than the array, but it is still slower." }
  ],
  insight: {
    trigger: "Many questions about the prefixes of a set of strings: does any word start with p, how many do, which ones.",
    technique: "A trie: one node per distinct prefix, with Node[26] children (or a map for a large alphabet) and an end-of-word flag.",
    invariant: "A path exists exactly for the prefixes of inserted words, and isWord marks the nodes where inserted words end.",
    trap: "A search that ignores the end flag; an insert that replaces an existing child; a startsWith that demands a whole word."
  },
  related: ["P0211", "P1268", "P0677", "P0648"]
};
