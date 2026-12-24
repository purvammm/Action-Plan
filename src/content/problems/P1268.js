export default {
  id: "P1268",
  source: "LeetCode 1268",
  site: "leetcode",
  num: 1268,
  title: "Search Suggestions System",
  url: "https://leetcode.com/problems/search-suggestions-system/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["trie", "sorting"],
  module: "m16",

  contract: `<p>You get an array of distinct product names and a search word, all in lower-case letters. Imagine the search word being typed one letter at a time. After each letter, list at most three product names that start with the letters typed so far: the three smallest in dictionary order, in increasing order. Return one such list per typed letter, so the answer has <code>searchWord.length()</code> lists; a list is empty when no product matches.</p>`,
  clarify: [
    { q: "Do I return a list for every letter, even after nothing matches?", a: "Yes, one list per typed letter. Once no product matches, the remaining lists are all empty." },
    { q: "Which three, when more products match?", a: "The three smallest in lexicographic (dictionary) order, listed in increasing order." },
    { q: "Is the input sorted?", a: "No, products come in any order, so the solution has to sort them or otherwise find the smallest ones." },
    { q: "Can a product name repeat?", a: "No, all names are distinct." },
    { q: "How large is the input?", a: "At most 1000 products with a total length of 2·10⁴ letters, and a search word of at most 1000 letters." }
  ],
  constraints: `<p>1 ≤ <code>products.length</code> ≤ 1000 · 1 ≤ <code>products[i].length</code> ≤ 3000 · total length of all products ≤ 2·10⁴ · the names are distinct · 1 ≤ <code>searchWord.length</code> ≤ 1000 · lower-case English letters only</p>`,
  target: `<p>The input is small. Filtering every product for every prefix costs at most 1000 × 2·10⁴ = 2·10⁷ character comparisons, plus sorting the matches each time, so even the brute force passes. The trie matters for the real use, autocomplete, where the same products answer a stream of keystrokes: after a build in O(total length) plus a sort, each typed letter costs O(1).</p>`,
  handExample: {
    input: "products = [\"bhopal\", \"bhuj\", \"bhind\", \"bilaspur\"], searchWord = \"bhu\"",
    answer: "[[bhind, bhopal, bhuj], [bhind, bhopal, bhuj], [bhuj]]",
    accept: ["[[bhind, bhopal, bhuj], [bhind, bhopal, bhuj], [bhuj]]", "[[\"bhind\",\"bhopal\",\"bhuj\"],[\"bhind\",\"bhopal\",\"bhuj\"],[\"bhuj\"]]", "bhind bhopal bhuj, bhind bhopal bhuj, bhuj"],
    explain: `<p>Sorted, the products are bhind, bhopal, bhuj, bilaspur. All four start with "b", and the three smallest are bhind, bhopal and bhuj. "bh" excludes bilaspur, which leaves the same three. Only bhuj starts with "bhu".</p>`
  },
  six: {
    contract: "For each prefix of searchWord, the up-to-three lexicographically smallest products that start with it, in increasing order; one list per typed letter, empty when nothing matches.",
    constraints: "Total product length ≤ 2·10⁴ and searchWord ≤ 1000: even the brute force passes; a trie gives O(1) per typed letter after the build.",
    example: "bhopal, bhuj, bhind, bilaspur and bhu → [bhind, bhopal, bhuj], [bhind, bhopal, bhuj], [bhuj].",
    brute: "For each prefix, test every product with startsWith, sort the matches and keep three: about 2·10⁷ character comparisons at most, plus the sorting.",
    bottleneck: "Every keystroke re-examines all products, although the matches for \"bhu\" are a subset of those for \"bh\". A trie node per prefix can hold its three answers, computed once while building.",
    invariant: "Products are inserted in sorted order, so each node's list receives that prefix's products in increasing order and keeps the first three. During the walk, node is the typed prefix's node, or null for good once the prefix leaves the trie."
  },
  hints: {
    h1: `<p>Each answer depends only on the prefix typed so far, and each prefix extends the previous one by a letter. Which structure has exactly one place for every prefix of every product?</p>`,
    h2: `<p>In a trie every node stands for a prefix. Suppose you insert the products in sorted order, and every node on a product's path remembers the first three products that pass through it. What does each node then hold?</p>`,
    idea: `<p>Sort a copy of <code>products</code>. Insert each name into a trie; at every node on its path, add the name to the node's list if the list holds fewer than three. Then walk the search word with one pointer: move to the child for each letter (a <code>null</code> pointer stays <code>null</code>) and append that node's list, or an empty list.</p>`
  },
  steps: [
    { label: "Sort a copy of the products", html: `<p><code>Arrays.sort</code> on a <code>String[]</code> uses the natural order of <code>String</code>, which for lower-case letters is dictionary order. Sorting a copy leaves the caller's array alone.</p>` },
    { label: "Insert, and let every node keep three", html: `<p>For each letter of a product, create the child if it is missing and step into it, then add the product to that node's list while the list has fewer than three entries. Products that share a prefix pass through the same nodes, in increasing order.</p>` },
    { label: "Walk the search word letter by letter", html: `<p>Keep one node pointer, starting at the root. For each typed letter, move to the matching child, unless the pointer is already <code>null</code>; then append the node's list, or a new empty list when the pointer is <code>null</code>.</p>` },
    { label: "Keep going after the trail ends", html: `<p>Once the prefix has left the trie, no longer prefix can match either, but the answer still needs one list per letter. So do not break out of the loop: append empty lists until the word ends.</p>` }
  ],
  correctness: `<p><b>Each node holds its answer.</b> Fix a prefix p that some product starts with, and its trie node. The products whose insertion passes through this node are exactly the products that start with p. They are inserted in sorted order, so they reach the node in increasing order, and the node keeps the first three to arrive (or all of them, if fewer). So its list is the up-to-three smallest products with prefix p, in increasing order: the answer for p.</p>
<p><b>Invariant of the walk.</b> After the letters <code>searchWord[0..i]</code> are processed, <code>node</code> is the trie node of that prefix if some product starts with it, and <code>null</code> otherwise.</p>
<p><b>Initialisation.</b> Before the first letter, <code>node</code> is the root, the node of the empty prefix.</p>
<p><b>Maintenance.</b> If <code>node</code> is the node of a prefix q and the next letter is c, the node of q + c is the child for c, which exists exactly when some product starts with q + c. If <code>node</code> is <code>null</code>, no product starts with q, hence none starts with q + c, and <code>null</code> stays correct.</p>
<p><b>Termination.</b> The loop appends exactly one list per letter: the current node's list, which is the answer by the first part, or an empty list when no product matches.</p>`,
  complexity: `<p><b>Time:</b> sorting n names takes O(n log n) comparisons, each costing at most the length of the shorter name, so O(T log n) character comparisons for a total length T. Inserting is one O(1) step per letter, O(T), with an O(1) size check on each list. The walk is O(m) for a search word of m letters, because it appends the nodes' own lists without copying them. In total O(T log n + m).</p>
<p><b>Space:</b> at most T + 1 nodes, each with an array of 26 children (144 bytes on JDK 21 with compressed references) and a list of up to three references, so a few megabytes for T = 2·10⁴. The answer shares the nodes' lists; a trie kept for later queries should hand out copies instead.</p>`,
  traceNote: `<p>One row per typed letter. "k" and "ka" give the same three smallest names. At "kan" the list moves on to kandla, kannur and kanpur, and after "kanp" only kanpur is left. At "kanpa" the prefix leaves the trie: the node is gone and the list is empty.</p>`,
  wrong: [
    {
      id: "w1", label: "Inserting the products unsorted", defect: "invariant",
      find: "        Arrays.sort(sorted);                               // insert in increasing order\n",
      replace: "",
      why: `<p>A node keeps the first three products that <i>arrive</i>. Only sorted insertion makes those the three smallest. Without the sort, each list follows the input order: for <code>["mumbai", "madurai"]</code> and "m", this version returns <code>[mumbai, madurai]</code> instead of <code>[madurai, mumbai]</code>, and with more than three matches it can return the wrong three, not just the wrong order.</p>`,
      test: { a: [["mumbai", "madurai"], "m"], e: [["madurai", "mumbai"]] }, stress: true
    },
    {
      id: "w2", label: "Following a child of a null node", defect: "null-pointer",
      find: "            node = node == null ? null : node.next[searchWord.charAt(i) - 'a'];",
      replace: "            node = node.next[searchWord.charAt(i) - 'a'];            // fails once node is null",
      why: `<p>The first letter that leaves the trie sets <code>node</code> to <code>null</code> and appends an empty list correctly. The next letter then reads <code>node.next</code> on <code>null</code> and throws a <code>NullPointerException</code>. For <code>["agra"]</code> and "axe", the second letter already leaves the trie, so the third crashes. Once the trail is lost it must stay lost, without touching the pointer.</p>`,
      test: { a: [["agra"], "axe"], e: [["agra"], [], []] }
    },
    {
      id: "w3", label: "Letting a fourth suggestion in", defect: "off-by-one",
      find: "                if (node.top.size() < 3) node.top.add(product);   // the first three to arrive are the smallest",
      replace: "                if (node.top.size() <= 3) node.top.add(product);  // lets a fourth one in",
      why: `<p>With <code>&lt;=</code>, a list that already holds three names accepts one more, so up to four suggestions come back. For <code>["a", "ab", "abc", "abcd"]</code> and "a", this returns all four names. The condition must be read as "room left": <code>size() &lt; 3</code>.</p>`,
      test: { a: [["a", "ab", "abc", "abcd"], "a"], e: [["a", "ab", "abc"]] }
    },
    {
      id: "w4", label: "Breaking out when the prefix leaves the trie", defect: "edge-case",
      find: "            node = node == null ? null : node.next[searchWord.charAt(i) - 'a'];\n            result.add(node == null ? new ArrayList<>() : node.top);",
      replace: "            node = node.next[searchWord.charAt(i) - 'a'];\n            if (node == null) break;                     // stops adding lists\n            result.add(node.top);",
      why: `<p>Breaking out avoids the <code>NullPointerException</code>, but it also stops producing lists, and the contract asks for one list per typed letter, empty ones included. For <code>["agra"]</code> and "agx" the answer has three lists, the last one empty; this version returns two.</p>`,
      test: { a: [["agra"], "agx"], e: [["agra"], ["agra"], []] }
    }
  ],
  variations: [
    `<p><b>A sorted array and binary search:</b> after sorting, the products with prefix p form one contiguous block, starting at the first product ≥ p (a lower bound). Check up to three products from there. That is O(n log n) for the sort and O(log n) comparisons per prefix, with no extra structure. As the prefix grows, the block's start only moves right, so a pointer can replace the binary search.</p>`,
    `<p><b>Store less, search more:</b> keep only an end-of-word flag in each node, and on each keystroke run a depth-first search from the prefix's node, children in letter order, until three words are found. It uses less memory per node and accepts new words without rebuilding lists; Station Autocomplete (RS14) is built that way.</p>`,
    `<p><b>Rank by popularity:</b> a real search box orders suggestions by how often they were chosen, ties by text. Each node then keeps its best k by (count descending, text ascending), and every completed search updates the nodes on its path.</p>`,
    `<p><b>Related trie walks:</b> Replace Words stops at the first node that ends a root; Longest Word in Dictionary keeps only words whose every prefix is also a word.</p>`
  ],
  explain: `<p>"Each answer depends only on the prefix typed so far, so I want one place per prefix, which is a trie node. I sort the products first and insert them in that order, and every node on a product's path keeps the product in its list while the list has fewer than three. Because the products arrive sorted, the first three that reach a node are the three smallest with that prefix, so each node ends up holding its own answer. Then I walk the search word with one pointer: move to the child, append its list. Once the pointer is null it stays null and I append empty lists, because the answer needs one list per letter. Building costs the sort plus one step per letter of the products, and each typed letter is O(1). The input here is small enough that filtering and sorting per prefix would pass too, but the trie is the structure an autocomplete would use. I'd test unsorted input, a product that is a prefix of another, more than three matches, and a search word that runs past every product."</p>`,
  followups: [
    { q: "How would you solve it without a trie?", a: "Sort the products. For each prefix, binary-search the first product that is ≥ the prefix, then take up to three products from that position that start with the prefix: in sorted order the matches form one contiguous block. O(n log n) for the sort and O(log n) comparisons per typed letter." },
    { q: "Products are added while users type. What changes?", a: "Inserting a product means placing it into the sorted list of every node on its path: O(L) nodes with up to three comparisons each. Removal is harder, because a node may need its fourth-best product, which it never kept; keep a few spare candidates per node, or answer with a depth-first search from the prefix's node instead of stored lists." }
  ],
  insight: {
    trigger: "Answer something for every prefix while a word is typed: suggestions, counts, the shortest matching root.",
    technique: "A trie whose nodes store their answer (here the three smallest products), built from sorted input; the query walks one node per typed letter.",
    invariant: "With sorted insertion, each node's first three products are its three smallest; the walk pointer is the typed prefix's node, or null for good once the prefix leaves the trie.",
    trap: "Forgetting to sort; reading a child of a null pointer; keeping four names; breaking out early instead of adding empty lists."
  },
  related: ["P0208", "RS14", "P0648", "P0720"]
};
