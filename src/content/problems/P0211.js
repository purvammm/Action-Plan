export default {
  id: "P0211",
  source: "LeetCode 211",
  site: "leetcode",
  num: 211,
  title: "Design Add and Search Words Data Structure",
  url: "https://leetcode.com/problems/design-add-and-search-words-data-structure/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["trie", "design", "backtracking"],
  module: "m16",

  contract: `<p>Design a class <code>WordDictionary</code>. <code>addWord(word)</code> stores a lower-case word. <code>search(pattern)</code> returns <code>true</code> if some stored word matches the pattern: it has the same length, and at every position the pattern either has the same letter or a dot <code>'.'</code>, which stands for any single letter. Otherwise it returns <code>false</code>.</p>`,
  clarify: [
    { q: "Does a dot match exactly one letter?", a: "Yes, exactly one: not zero and not several. So \"a.\" matches \"ab\" but neither \"a\" nor \"abc\"." },
    { q: "Must the pattern match a whole word, or is a prefix enough?", a: "The whole word. If only \"pune\" was added, search(\"pun\") is false, while search(\"pun.\") is true." },
    { q: "How many dots can a pattern have?", a: "At most two. That bounds the branching of a search to 26² = 676 paths." },
    { q: "How large is the input?", a: "Words have 1 to 25 letters, and there are at most 10⁴ calls in total." }
  ],
  constraints: `<p>1 ≤ <code>word.length</code> ≤ 25 · words added are lower-case English letters · search patterns are lower-case letters or <code>'.'</code>, with at most two dots · at most 10⁴ calls to <code>addWord</code> and <code>search</code> in total</p>`,
  target: `<p>A pattern without dots is a trie walk of at most 25 steps. A dot branches into up to 26 children, so two dots open at most 676 paths, each followed for the remaining letters: at most about 1.6·10⁴ node visits for one search, and in practice far fewer, because most branches die after a letter or two. Comparing the pattern with every stored word costs O(n·L), up to 10⁴ × 25 checks per search: within these limits that passes too, but it grows with the dictionary, while the trie search does not.</p>`,
  handExample: {
    input: "addWord(\"rail\"), addWord(\"rain\"), addWord(\"main\"), then search(\".ai.\"), search(\"r.il\"), search(\"..n\"). What do the three searches return?",
    answer: "true, true, false",
    accept: ["true, true, false", "true true false", "[true, true, false]"],
    explain: `<p>".ai." matches all three words, because only the middle letters are fixed. "r.il" matches "rail". "..n" has three letters and every stored word has four, so nothing matches, although "rain" and "main" end in n.</p>`
  },
  six: {
    contract: "Store words; search(p) is true if some stored word has p's length and agrees with p at every position that is not a dot.",
    constraints: "Words of at most 25 letters, at most two dots per search, at most 10⁴ calls: a trie walk that branches at dots follows at most 26² paths.",
    example: "rail, rain, main: .ai. → true, r.il → true, ..n → false.",
    brute: "Keep a list of the words and compare the pattern with each word of the same length: O(n·L) per search.",
    bottleneck: "Words that share a prefix are compared with the pattern again and again. In a trie, a letter selects one child and only a dot branches.",
    invariant: "matches(node, i) is true exactly when some stored word spells node's path followed by a string that matches pattern[i..]. It breaks if a dot returns the first child's answer, or if the end of the pattern is accepted without isWord."
  },
  hints: {
    h1: `<p>Without dots, this is <code>search</code> in a trie. At a trie node, what does a dot in the pattern allow you to do next?</p>`,
    h2: `<p>A dot can be any child of the current node. Write a recursive <code>matches(node, i)</code> that says whether the rest of the pattern, from position i, can be completed below <code>node</code>. What must it return when i reaches the end of the pattern?</p>`,
    idea: `<p>If i equals the pattern length, return <code>node.isWord</code>. If the character is a letter, go to that child (<code>false</code> if it is missing). If it is a dot, call <code>matches</code> on every non-null child with i + 1, return <code>true</code> as soon as one call does, and return <code>false</code> only after all of them have failed.</p>`
  },
  steps: [
    { label: "Store the words in a trie", html: `<p><code>addWord</code> is the trie insert from Implement Trie: walk the letters, create missing children, and set <code>isWord</code> on the last node.</p>` },
    { label: "Define the recursive question", html: `<p><code>matches(node, i)</code> asks: can the pattern from position i be completed by some stored word, starting below <code>node</code>? <code>search</code> asks it for the root and position 0.</p>` },
    { label: "A letter walks, a dot branches", html: `<p>For a letter, follow the one matching child, or fail if it is missing. For a dot, try the children in turn and stop at the first that succeeds. A failed branch must not end the loop: a later child may still match.</p>` },
    { label: "End only where a word ends", html: `<p>When the pattern is used up, the path spells a string of the right length, but it counts only if a stored word ends exactly there, so return <code>node.isWord</code>.</p>` }
  ],
  correctness: `<p><b>Claim.</b> <code>matches(node, i)</code> returns <code>true</code> exactly when some stored word is the string spelled by <code>node</code>'s path followed by a string that matches <code>pattern[i..]</code>. Proof by induction on k = L − i, the number of pattern characters left.</p>
<p><b>Base case, k = 0.</b> The empty rest is matched only by the empty string, so the question is whether a stored word equals the path itself, which is what <code>isWord</code> records.</p>
<p><b>Step for a letter c.</b> A string matches c followed by <code>pattern[i+1..]</code> exactly when it is c followed by a match of the rest. A stored word continues the path with c only if the child for c exists, so the answer is <code>false</code> without that child and, by the induction hypothesis, <code>matches(child, i + 1)</code> otherwise.</p>
<p><b>Step for a dot.</b> A dot matches any one letter, so the answer is true exactly when it is true for at least one existing child. The loop returns <code>true</code> at the first child whose call is true (correct by the hypothesis) and <code>false</code> only when all children have failed, which is exactly an "or" over the children.</p>
<p><b>Conclusion.</b> <code>search</code> calls <code>matches(root, 0)</code>, whose path is empty, so it returns whether some stored word matches the whole pattern. <code>addWord</code> keeps the trie invariant exactly as in Implement Trie.</p>`,
  complexity: `<p><b>Time:</b> <code>addWord</code> is O(L). A search without dots is O(L). Each dot multiplies the number of live paths by at most 26, so a pattern with d dots follows at most 26<sup>d</sup> paths of at most L nodes; at a dot the loop also scans the node's 26 slots. With d ≤ 2 and L ≤ 25, that is at most about 1.6·10⁴ node visits per search. The search stops at the first full match.</p>
<p><b>Space:</b> at most one trie node per letter added, 2.5·10⁵ nodes for 10⁴ words of 25 letters, at 144 bytes each with a 26-slot array (measured on JDK 21). The recursion is at most L + 1 = 26 calls deep.</p>`,
  traceNote: `<p>One row per call; for each search the last column counts the calls of <code>matches</code>, one per trie node visited. "rail" visits the root and one node per letter. ".ail" tries the root's children in letter order: the m branch dies at its third letter, because "mast" has no i there, and the r branch completes "rail", so s is never tried. "..x" opens every branch below the two dots and fails in all of them.</p>`,
  wrong: [
    {
      id: "w1", label: "A dot that returns the first child's answer", defect: "recursion",
      find: "        for (Node child : node.next)                              // a dot: try every letter\n            if (child != null && matches(child, word, i + 1)) return true;",
      replace: "        for (Node child : node.next)                              // a dot: only the first existing letter\n            if (child != null) return matches(child, word, i + 1);",
      why: `<p>Returning inside the loop turns "some child matches" into "the first child matches". If the first existing branch fails, the later ones are never tried. With "ab" and "cd" stored, <code>search(".d")</code> follows the "a" branch, finds no "d" below it and answers false. A dot is an "or" over all children: return <code>true</code> early, but <code>false</code> only after the loop.</p>`,
      test: { ops: ["WordDictionary", "addWord", "addWord", "search"], a: [[], ["ab"], ["cd"], [".d"]], e: [null, null, null, true] }
    },
    {
      id: "w2", label: "Accepting the end of the pattern anywhere", defect: "contract",
      find: "        if (i == word.length()) return node.isWord;              // the pattern is used up: a word must end here",
      replace: "        if (i == word.length()) return true;                     // any path counts",
      why: `<p>When the pattern runs out, the path has the right length, but the contract asks for a whole stored word. Returning <code>true</code> matches prefixes too: after <code>addWord("ab")</code>, <code>search("a")</code> answers true. The base case must check <code>isWord</code>.</p>`,
      test: { ops: ["WordDictionary", "addWord", "search"], a: [[], ["ab"], ["a"]], e: [null, null, false] }
    },
    {
      id: "w3", label: "A dot that does not use up its position", defect: "off-by-one",
      find: "            if (child != null && matches(child, word, i + 1)) return true;",
      replace: "            if (child != null && matches(child, word, i)) return true;      // the dot is never used up",
      why: `<p>Moving to a child consumes one letter, so the pattern position must move on as well. With <code>i</code> instead of <code>i + 1</code>, the same dot is matched again one level deeper, the pattern and the path fall out of step, and the search runs off the bottom of the trie. After <code>addWord("ab")</code>, <code>search("a.")</code> returns false instead of true.</p>`,
      test: { ops: ["WordDictionary", "addWord", "search"], a: [[], ["ab"], ["a."]], e: [null, null, true] }
    }
  ],
  variations: [
    `<p><b>Exactly one letter different:</b> Implement Magic Dictionary (LeetCode 676) asks whether a stored word differs from the query in exactly one position. The search carries a flag, "a letter has been changed": at each node it follows the query's own letter, and while the flag is clear it also tries every other child with the flag set. At the end the flag must be set and <code>isWord</code> true.</p>`,
    `<p><b>A wildcard for any number of letters:</b> if a symbol could match zero or more letters, the search would also have to skip or repeat it, which is Wildcard Matching (LeetCode 44) run over a trie. Memoise on (node, position) to keep it polynomial.</p>`,
    `<p><b>Many dots:</b> with k dots a search can branch into 26<sup>k</sup> paths. Separate tries per word length reject impossible lengths at once, and a "deepest word below" length stored in each node lets the search skip subtrees that are too shallow for the pattern.</p>`,
    `<p><b>The same search on a grid:</b> Word Search II walks a trie while a depth-first search walks the board; there the branching comes from the four neighbours of a cell instead of from dots.</p>`
  ],
  explain: `<p>"Without dots this is just search in a trie, so I store the words in a trie with 26 children per node and an end-of-word flag. For search I write a recursive helper: matches of node and i says whether the rest of the pattern from position i can be finished by a stored word below that node. If the pattern is used up, the answer is the node's word flag, because the pattern must match a whole word. If the character is a letter, I follow that one child or fail. If it's a dot, I try every existing child with i plus one and return true as soon as one succeeds; I only return false after the loop, because a dot means any letter, so it's an or over the children. By induction on the number of characters left, the helper answers exactly the question I defined. A search without dots is O(L); with two dots at most 676 paths of up to 25 letters, so around ten thousand node visits at worst. I'd test a dot whose first branch fails, a pattern that is a prefix of a word, and patterns longer and shorter than every word."</p>`,
  followups: [
    { q: "How slow can a single search get?", a: "With d dots it can follow 26^d paths of up to L letters: about 1.6·10⁴ node visits for two dots and 25 letters. With no limit on dots, a pattern made only of dots visits every node of the trie down to its length, so the worst case is the size of the trie. Per-node data such as the depth of the deepest word below helps to prune." },
    { q: "Can you search without recursion?", a: "Yes, level by level: keep the set of trie nodes that match the pattern so far. A letter maps each node to its child for that letter, a dot maps it to all its children, and empty sets stop early. At the end, check whether any node in the set has isWord. The set holds at most 26^d nodes." }
  ],
  insight: {
    trigger: "Dictionary lookups where some positions are wildcards for one letter, over many words that share prefixes.",
    technique: "A trie plus a recursive search: a letter follows one child, a dot tries every child, and the end of the pattern needs isWord.",
    invariant: "matches(node, i) is true exactly when some stored word continues node's path with a string that matches pattern[i..].",
    trap: "Returning the first child's result at a dot instead of trying them all; accepting the end of the pattern without isWord; not moving past the dot."
  },
  related: ["P0208", "P0212", "P0677", "P0044"]
};
