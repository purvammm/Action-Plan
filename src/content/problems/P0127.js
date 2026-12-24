export default {
  id: "P0127",
  source: "LeetCode 127",
  site: "leetcode",
  num: 127,
  title: "Word Ladder",
  url: "https://leetcode.com/problems/word-ladder/",
  difficulty: "Hard",
  tier: 2,
  minutes: 30,
  patterns: ["state-bfs", "graph-traversal", "hashing"],
  module: "m18",

  contract: `<p>You get <code>beginWord</code>, <code>endWord</code> and a list <code>wordList</code>; all the words have the same length and use lower-case letters. A transformation sequence starts at <code>beginWord</code> and changes exactly one letter at each step, and every word after the first must be in <code>wordList</code> (<code>beginWord</code> itself need not be). Return the number of <b>words</b> in the shortest sequence that ends at <code>endWord</code>, or 0 if no sequence exists.</p>`,
  clarify: [
    { q: "Does the count include beginWord?", a: "Yes. It counts words, not changes: rail → mail is 2." },
    { q: "Must beginWord be in the list?", a: "No, but it may be. endWord must be in the list, otherwise no sequence can end there and the answer is 0." },
    { q: "Can a word appear twice in the sequence?", a: "A shortest sequence never repeats a word, and only its length is asked for." },
    { q: "Are the list words distinct and of the same length?", a: "Yes: up to 5000 distinct words, each as long as beginWord, which has 1 to 10 letters." },
    { q: "What if beginWord cannot reach endWord?", a: "Return 0." }
  ],
  constraints: `<p>1 ≤ <code>beginWord.length</code> ≤ 10 · <code>endWord.length == beginWord.length</code> · 1 ≤ <code>wordList.length</code> ≤ 5000 · every word has the same length and lower-case English letters · the list words are distinct · <code>beginWord != endWord</code></p>`,
  target: `<p>N = 5000 words of length L ≤ 10. Words are vertices and one-letter changes are edges, so the question is a shortest path with unit steps: breadth-first search. The real decision is how to find a word's neighbours. Comparing it with every word costs O(N·L) per word and O(N²·L) in all: about 2.5·10⁷ word comparisons at N = 5000. Trying every one-letter change costs 25·L candidates per word, each built and looked up in O(L): about 1.25·10⁶ lookups in all. The gap grows linearly with N. The course's performance tests use a 100 ms limit on 5000 four-letter words, which the one-letter changes meet with room to spare and the pairwise comparison does not.</p>`,
  handExample: {
    input: "beginWord = \"seat\", endWord = \"boat\", wordList = [\"beat\", \"bolt\", \"boat\", \"sent\"]",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>seat → beat changes the first letter and beat → boat the second, so the sequence seat, beat, boat has three words. seat and boat differ in two letters, so no sequence can be shorter. The answer counts words, not the two changes.</p>`
  },
  six: {
    contract: "The number of words in the shortest one-letter-at-a-time sequence from beginWord to endWord through list words (beginWord need not be listed); 0 if none.",
    constraints: "N ≤ 5000 words of length ≤ 10: a BFS over words, finding neighbours by trying the 25·L changes in a HashSet rather than comparing with all N words.",
    example: "cold → warm with [cord, card, ward, warm, word, worm] → 5 (cold, cord, card, ward, warm).",
    brute: "BFS that compares every polled word with every word in the list: O(N²·L), about 2.5·10⁷ word comparisons at N = 5000.",
    bottleneck: "Almost all those comparisons are with words several letters away. A word has only 25·L possible one-letter changes, and a HashSet tells in O(L) whether each one is a list word.",
    invariant: "The queue holds one layer: the words whose shortest sequence has `words` words; a word leaves the unused set when it is queued, so it is queued once. It breaks if words are marked only when polled (copies multiply), or if the answer counts changes instead of words."
  },
  hints: {
    h1: `<p>Picture every word as a point, with a line between any two words that differ in exactly one letter. What does the question ask for in that picture?</p>`,
    h2: `<p>It asks for a shortest path where every step costs the same: a breadth-first search from <code>beginWord</code>, one layer per extra word. The hard part is finding the neighbours of a word. Instead of comparing it with all 5000 words, how many words can possibly be one letter away from it, and how can you check each of them quickly?</p>`,
    idea: `<p>Put the list into a <code>HashSet&lt;String&gt;</code> of unused words and return 0 if <code>endWord</code> is not in it. Search layer by layer from <code>beginWord</code>: for each polled word, try every position and every other letter; when the new string is in the set, remove it (that marks it), return <code>words + 1</code> if it is <code>endWord</code>, and queue it otherwise.</p>`
  },
  steps: [
    { label: "Model the words as a graph", html: `<p>The vertices are <code>beginWord</code> and the list words; an edge joins two words that differ in exactly one position. The graph is <i>implicit</i>: it is never built, and a word's neighbours are generated when the word is polled.</p>` },
    { label: "Check the end, set up the unused words", html: `<p>Copy the list into a <code>HashSet&lt;String&gt; unused</code>. If <code>endWord</code> is not in it, return 0 at once. Remove <code>beginWord</code>, which may be in the list, so it is never queued a second time.</p>` },
    { label: "Find neighbours by changing one letter", html: `<p>Turn the polled word into a <code>char[]</code>. For each position, try the 25 other letters, build <code>new String(w)</code> and look it up; then put the original letter back before moving to the next position.</p>` },
    { label: "Mark when you queue", html: `<p><code>unused.remove(next)</code> returns <code>true</code> only for a list word not reached before, and removing it is the mark. Each word therefore enters the queue once, and a later layer cannot claim it with a longer sequence.</p>` },
    { label: "Count words, one layer at a time", html: `<p>Poll exactly <code>queue.size()</code> words per layer. <code>words</code> is the number of words in the sequences that end in the current layer, so finding <code>endWord</code> as a neighbour gives <code>words + 1</code>. If the queue runs dry, return 0.</p>` }
  ],
  correctness: `<p><b>The model.</b> A valid sequence is exactly a path in the graph from <code>beginWord</code> to <code>endWord</code>, and its number of words is the number of edges plus one. So the answer is dist(beginWord, endWord) + 1, or 0 if there is no path.</p>
<p><b>Invariant.</b> At the top of the loop the queue holds exactly the words at distance <code>words − 1</code> from <code>beginWord</code>, and every list word at a smaller distance or in the queue has been removed from <code>unused</code>, while every list word at a larger distance is still in it. <i>Initialisation:</i> <code>words = 1</code>, and the queue holds <code>beginWord</code>, at distance 0, which is not in <code>unused</code>.</p>
<p><b>Maintenance.</b> The layer polls every word at distance <code>words − 1</code> and tries every string one letter away from it, so it meets every neighbour. A neighbour still in <code>unused</code> has not been reached at any smaller distance, so its distance is exactly <code>words</code>; it is removed and queued once. Conversely, every word at distance <code>words</code> has a neighbour at distance <code>words − 1</code>, which this layer polls. So after the layer the queue holds exactly the words at distance <code>words</code>, and the increment restores the invariant.</p>
<p><b>Termination.</b> <code>endWord</code> is met while the layer at distance <code>words − 1</code> is expanded exactly when its distance is <code>words</code>; the method then returns <code>words + 1</code>, the right number of words. If the queue empties first, every reachable word was reached without meeting <code>endWord</code>, so 0 is right.</p>`,
  complexity: `<p><b>Time:</b> each list word is queued at most once. For each polled word the loops build 25·L candidate strings; <code>new String(w)</code> copies L characters and <code>HashSet.remove</code> hashes them, so each candidate costs O(L). In all O(N·L²·26): at N = 5000 and L = 10, 1.25·10⁶ candidates and a few times 10⁷ character operations. Building the set costs O(N·L). The pairwise version compares each of up to N polled words with all N list words at O(L) each: O(N²·L).</p>
<p><b>Space:</b> the set holds N strings, O(N·L) characters, and the queue at most N words. Each candidate string is short-lived garbage that the young-generation collector clears cheaply.</p>`,
  traceNote: `<p>One row per finished layer: "next layer" holds the words whose shortest sequence has that many words, and each word leaves "unused" the moment it is queued. When the layer [word, card] is expanded, both are one letter from ward, but word comes first and queues it, so card finds it already gone. The search ends while expanding ward: changing its last letter gives warm, the end word, so the answer is 4 + 1 = 5.</p>`,
  wrong: [
    {
      id: "w1", label: "Comparing the word with every word in the list", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int ladderLength(String beginWord, String endWord, List<String> wordList) {\n        if (!wordList.contains(endWord)) return 0;\n        Set<String> seen = new HashSet<>();\n        ArrayDeque<String> queue = new ArrayDeque<>();\n        queue.add(beginWord);\n        seen.add(beginWord);\n        int words = 1;\n        while (!queue.isEmpty()) {\n            for (int k = queue.size(); k > 0; k--) {\n                String w = queue.poll();\n                for (String candidate : wordList) {               // every word, for every word polled\n                    if (!seen.contains(candidate) && oneApart(w, candidate)) {\n                        if (candidate.equals(endWord)) return words + 1;\n                        seen.add(candidate);\n                        queue.add(candidate);\n                    }\n                }\n            }\n            words++;\n        }\n        return 0;\n    }\n\n    private boolean oneApart(String a, String b) {\n        int diff = 0;\n        for (int i = 0; i < a.length(); i++)\n            if (a.charAt(i) != b.charAt(i) && ++diff > 1) return false;\n        return diff == 1;\n    }\n}\n",
      why: `<p>The search is right; finding the neighbours is the problem. Each polled word is compared with all N list words, so when most of the 5000 words are reachable the method makes about 5000 × 5000 = 2.5·10⁷ comparisons, each with a <code>HashSet</code> check of <code>seen</code> in front of it. Trying the 25·L = 100 one-letter changes of a four-letter word makes about 5·10⁵ hash lookups in all, and the difference grows with N.</p>`,
      perf: 1
    },
    {
      id: "w2", label: "Looking words up in a List instead of a HashSet", defect: "collection-trap",
      find: "        Set<String> unused = new HashSet<>(wordList);         // list words not reached yet",
      replace: "        List<String> unused = new ArrayList<>(wordList);       // a list: contains and remove scan it",
      why: `<p>The code still compiles, because <code>List</code> also has <code>contains</code> and <code>remove(Object)</code>. But on an <code>ArrayList</code> both walk through the elements one by one, so each of the 5·10⁵ candidate lookups compares the candidate with up to 5000 words: more than 10⁹ string comparisons. A <code>HashSet</code> answers each lookup in O(L).</p>`,
      perf: 1
    },
    {
      id: "w3", label: "Marking a word only when it is polled", defect: "visited",
      code: "import java.util.*;\n\nclass Solution {\n    public int ladderLength(String beginWord, String endWord, List<String> wordList) {\n        Set<String> dict = new HashSet<>(wordList);\n        if (!dict.contains(endWord)) return 0;\n        Set<String> visited = new HashSet<>();\n        ArrayDeque<String> queue = new ArrayDeque<>();\n        queue.add(beginWord);\n        int words = 1;\n        while (!queue.isEmpty()) {\n            for (int k = queue.size(); k > 0; k--) {\n                String current = queue.poll();\n                if (current.equals(endWord)) return words;\n                visited.add(current);                              // marked only when polled\n                char[] w = current.toCharArray();\n                for (int i = 0; i < w.length; i++) {\n                    char original = w[i];\n                    for (char ch = 'a'; ch <= 'z'; ch++) {\n                        if (ch == original) continue;\n                        w[i] = ch;\n                        String next = new String(w);\n                        if (dict.contains(next) && !visited.contains(next)) queue.add(next);   // may be queued already\n                    }\n                    w[i] = original;\n                }\n            }\n            words++;\n        }\n        return 0;\n    }\n}\n",
      why: `<p>A word waiting in the queue is not marked yet, so every word of the same layer that is next to it queues it again, and every copy, once polled, queues its own neighbours again. The number of copies grows like the number of shortest sequences: in the 1024-word cube of a and b there are 10! = 3 628 800 shortest sequences from aaaaaaaaaa to bbbbbbbbbb, and about 10⁷ queue entries, each trying 250 changes. Marking a word when it is queued keeps one entry per word.</p>`,
      perf: 2
    },
    {
      id: "w4", label: "Counting the changes instead of the words", defect: "off-by-one",
      find: "if (next.equals(endWord)) return words + 1;",
      replace: "if (next.equals(endWord)) return words;          // counts the changes, not the words",
      why: `<p>The answer is the number of words, and a sequence with k changes has k + 1 words. Returning <code>words</code> gives the number of changes, one too few for every reachable end word: rail → mail returns 1 instead of 2.</p>`,
      test: { a: ["rail", "mail", ["mail"]], e: 2 }, stress: true
    }
  ],
  variations: [
    `<p><b>Word Ladder II (LeetCode 126, Hard):</b> return every shortest sequence. Run the same layered search but record, for each word, all its parents in the previous layer; then walk back from <code>endWord</code> with a DFS to list the sequences.</p>`,
    `<p><b>Open the Lock (LeetCode 752):</b> the states are four-digit strings, a move turns one wheel up or down, and some states are forbidden: the same layered BFS over implicit states, with 8 neighbours per state.</p>`,
    `<p><b>Bidirectional BFS:</b> search from both ends and always expand the smaller frontier; when a word generated from one side is in the other side's frontier, the two lengths add up. On large word sets it explores far fewer words.</p>`,
    `<p><b>Wildcard buckets:</b> map each pattern such as <code>c*ld</code> to the words that match it, built once in O(N·L) entries; a word's neighbours are the other words in its L buckets. This helps when the alphabet is large and trying every letter would be expensive.</p>`
  ],
  explain: `<p>"I'd model each word as a vertex, with an edge between words that differ in one letter; then the shortest sequence is a shortest path with unit steps, so breadth-first search from beginWord. First I put the list into a HashSet and return zero if endWord isn't in it. The interesting part is finding neighbours. Comparing a word with all five thousand others costs N squared times L overall. Instead I try every position and every other letter, twenty-five times L candidates, and look each one up in the set. I mark a word by removing it from the set at the moment I queue it, so it's queued once and no longer path can claim it later. I process the queue layer by layer and keep a count of words in the current sequences; when I generate endWord I return that count plus one, because the answer counts words, not changes. Each word is queued once and costs about 25 L squared character operations, so it's O(N L squared) time and O(N L) space. I'd test an end word that's missing from the list, a one-change ladder, a word that's two letters away with nothing in between, and a case where two middle words compete."</p>`,
  followups: [
    { q: "How would you return the sequence itself?", a: "Store parent.put(next, current) when a word is queued. When endWord is found, follow the parents back to beginWord and reverse the list. This adds O(N) space and changes nothing else." },
    { q: "How could you make it faster on big dictionaries?", a: "Bidirectional BFS: keep a frontier set from each end and always expand the smaller one; stop when a generated word is in the other frontier. With branching factor b and distance d, it explores about 2·b^(d/2) words instead of b^d." }
  ],
  insight: {
    trigger: "Fewest steps where each step changes a state slightly (one letter, one digit, one wheel), and only some states are allowed.",
    technique: "BFS over implicit states: generate a state's neighbours by trying every small change, and check them in a HashSet.",
    invariant: "The queue holds one layer, and a state leaves the unused set at the moment it is queued.",
    trap: "Comparing with every word (O(N²·L)), looking words up in a List, marking states when polled (copies multiply), and counting changes instead of words."
  },
  related: ["P0752", "P0864", "P1293", "P0994"]
};
