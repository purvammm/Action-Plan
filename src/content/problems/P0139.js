export default {
  id: "P0139",
  source: "LeetCode 139",
  site: "leetcode",
  num: 139,
  title: "Word Break",
  url: "https://leetcode.com/problems/word-break/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["dp-1d", "hashing"],
  module: "m22",
  seenInGuide: true,

  contract: `<p>Given a string <code>s</code> and a list of distinct words <code>wordDict</code>, return <code>true</code> if <code>s</code> can be cut into pieces so that every piece is a word from the list, and <code>false</code> otherwise. A word may be used any number of times, and every letter of <code>s</code> must belong to exactly one piece.</p>`,
  clarify: [
    { q: "Can the same word be used more than once?", a: "Yes, as often as needed. \"seatseat\" splits with the single word \"seat\"." },
    { q: "Must the pieces cover the whole string?", a: "Yes. No letter may be left over or skipped, and the pieces keep their order." },
    { q: "What do the strings contain?", a: "Lower-case English letters only. s has 1 to 300 letters; there are up to 1000 distinct words of 1 to 20 letters each." },
    { q: "Is it enough to say yes or no?", a: "Yes, only true or false. Listing every split is Word Break II, whose output can be exponentially long." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 300 · 1 ≤ <code>wordDict.length</code> ≤ 1000 · 1 ≤ <code>wordDict[i].length</code> ≤ 20 · lower-case letters only · all words distinct</p>`,
  target: `<p>A string of 300 letters has 299 gaps and so 2²⁹⁹ ways to cut it: trying them is hopeless. Whether a prefix can be split depends only on its length, so there are just 301 states, and for each one only the last word matters, which is at most 20 letters long. That is about 300 × 20 = 6000 dictionary lookups, each on a piece of at most 20 letters.</p>`,
  handExample: {
    input: "s = \"seatsandbags\", wordDict = [\"sea\", \"seat\", \"seats\", \"and\", \"sand\", \"bag\"]",
    answer: "false",
    accept: ["false", "no"],
    explain: `<p>The prefixes "seat", "seats", "seatsand" and "seatsandbag" can all be split (for example "seats" + "and" + "bag"), but the whole string cannot: its last piece would have to end in the final s, and no word ends in s except "seats", which is not a suffix of the string. One leftover letter is enough to make the answer false.</p>`
  },
  six: {
    contract: "Can s be cut into dictionary words, each piece a whole word, words reusable, every letter used once?",
    constraints: "s ≤ 300 letters, words ≤ 20 letters, ≤ 1000 words: 301 prefix states × ≤ 20 candidate last words.",
    example: "\"seatsandbags\" with sea, seat, seats, and, sand, bag → false (the final s is left over).",
    brute: "Recursion: try every dictionary word as the first piece and recurse on the rest. Exponential, and it repeats the same failing suffixes.",
    bottleneck: "Whether the rest of the string can be split depends only on where it starts: 301 possibilities, recomputed exponentially often.",
    invariant: "canSplit[j] is final for every j < i, and canSplit[i] is true exactly when some j has canSplit[j] and s[j..i) is a word. It breaks if canSplit[j] is not checked, or if one greedy first word is committed to."
  },
  hints: {
    h1: `<p>Instead of asking about the whole string at once, ask about its prefixes. If you knew which shorter prefixes can be split, how would you decide for a longer one?</p>`,
    h2: `<p>Let canSplit[i] mean "the first i letters can be split". A split of the first i letters ends with some word <code>s[j..i)</code>, and what comes before it must be a split of the first j letters. canSplit[0] is true: the empty prefix needs no words.</p>`,
    idea: `<p>Put the words in a <code>HashSet</code> and note the longest word length L. For i from 1 to n, set canSplit[i] to true if some j in [i − L, i) has <code>canSplit[j]</code> and <code>words.contains(s.substring(j, i))</code>. Return canSplit[n].</p>`
  },
  steps: [
    { label: "The state, in words", html: `<p>canSplit[i] is true when the prefix <code>s[0..i)</code>, the first i letters, can be cut into dictionary words. The question is canSplit[n] for the whole string.</p>` },
    { label: "The transition", html: `<p>Any split of the first i letters has a last word, <code>s[j..i)</code> for some j &lt; i, and the letters before it form a split of the first j letters. So canSplit[i] is true exactly when some j has <code>canSplit[j]</code> <i>and</i> <code>s[j..i)</code> in the dictionary. Both conditions matter: a last word that fits is useless if the prefix before it cannot be split. Only j ≥ i − L can work, where L ≤ 20 is the longest word.</p>` },
    { label: "The base case", html: `<p>canSplit[0] = true: the empty prefix is split into zero words. It is what lets the first word count: canSplit[i] for a prefix that is a single word comes from j = 0.</p>` },
    { label: "The evaluation order and where the answer is", html: `<p>canSplit[i] reads only smaller indices, so fill i = 1, 2, …, n in increasing order, and stop the inner loop at the first j that works. The answer is canSplit[n], the whole string.</p>` },
    { label: "Reduce the space", html: `<p>The table is n + 1 booleans, about 300 bytes; the real memory is the <code>HashSet</code> of up to 1000 words. Since j never goes back more than L positions, a ring of L + 1 booleans would do, but at this size the plain array is clearer. Use a <code>HashSet</code>, not <code>wordDict.contains</code>: a list scans all 1000 words on every lookup.</p>` },
    { label: "Reconstruct one split", html: `<p>Store <code>start[i]</code>, the j that made canSplit[i] true. From i = n, output the word <code>s[start[i]..i)</code> and jump to <code>start[i]</code> until you reach 0; reverse the words. To list <i>every</i> split (Word Break II), backtrack from the end and only follow pieces whose start has canSplit true, so that no branch is a dead end.</p>` }
  ],
  correctness: `<p><b>Claim.</b> For every i, canSplit[i] is true exactly when the prefix of length i can be split into dictionary words. Proof by induction on i.</p>
<p><b>Base.</b> The empty prefix is split by the empty sequence of words, and canSplit[0] = true.</p>
<p><b>Step.</b> Suppose the claim holds for all j &lt; i. If the prefix of length i has a split, let its last word be <code>s[j..i)</code>; it has at most L letters, so j ≥ i − L, and the words before it split the prefix of length j, so canSplit[j] is true by the hypothesis. The loop tries this j and sets canSplit[i]. Conversely, if the loop sets canSplit[i] at some j, then the prefix of length j has a split (hypothesis) and appending the word <code>s[j..i)</code> gives a split of the prefix of length i. Stopping at the first j that works is safe because canSplit[i] only needs one witness.</p>
<p><b>Conclusion.</b> canSplit[n] answers the question for the whole string.</p>`,
  complexity: `<p><b>Time.</b> Building the set costs O(total letters in the dictionary), at most 1000 × 20 = 2·10⁴ characters. Then for each of the n positions the inner loop tries at most L ≤ 20 starts; each try builds <code>s.substring(j, i)</code>, a new String of at most L letters (O(L) to copy), and <code>HashSet.contains</code> hashes and compares it in O(L). In total O(n · L²), about 300 × 20 × 20 = 1.2·10⁵ character operations.</p>
<p><b>Space.</b> O(n) booleans plus the set, O(total dictionary letters). A trie of the words would avoid building substrings: from each j with canSplit[j], walk the trie along <code>s</code> and mark every position where a word ends, O(n · L) in total.</p>`,
  traceNote: `<p>Each row is one prefix. canSplit becomes true at i = 5 ("train", from j = 0), at i = 6 ("trains") and at i = 9. There the inner loop, scanning j downwards from 8, first meets j = 6: "top" after the splittable prefix "trains". "stop" after "train" would have worked too; one witness is enough. The prefixes in between, such as "trainst", are false: no word ends there with a splittable prefix before it.</p>`,
  wrong: [
    {
      id: "w1", label: "Always taking the longest word that fits", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean wordBreak(String s, List<String> wordDict) {\n        Set<String> words = new HashSet<>(wordDict);\n        int i = 0;\n        while (i < s.length()) {\n            int next = -1;\n            for (int j = s.length(); j > i; j--) {        // the longest word that starts at i\n                if (words.contains(s.substring(i, j))) { next = j; break; }\n            }\n            if (next < 0) return false;                   // no word starts here: give up\n            i = next;\n        }\n        return true;\n    }\n}\n",
      why: `<p>Committing to one first word is a greedy choice, and nothing proves that the longest one is safe. For "abcd" with ab, abc and cd it takes "abc" and is stuck at "d", although "ab" + "cd" works. The shortest word first fails the same way on other inputs. The DP keeps every possibility open by recording, for every prefix, whether <i>some</i> split exists.</p>`,
      test: { a: ["abcd", ["ab", "abc", "cd"]], e: true }, stress: true
    },
    {
      id: "w2", label: "Checking only the last word", defect: "invariant",
      find: "if (canSplit[j] && words.contains(s.substring(j, i))) {",
      replace: "if (words.contains(s.substring(j, i))) {            // the prefix before j is never checked",
      why: `<p>A word that ends at i only helps if the letters before it can also be split. Without <code>canSplit[j]</code>, "ab" with the single word "b" returns true: the last piece "b" is a word, but the "a" in front of it is not. The state is about the <i>whole</i> prefix, and the transition must use the state.</p>`,
      test: { a: ["ab", ["b"]], e: false }
    },
    {
      id: "w3", label: "Plain recursion over the first word", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean wordBreak(String s, List<String> wordDict) {\n        return canSplitFrom(s, 0, new HashSet<>(wordDict));\n    }\n\n    private boolean canSplitFrom(String s, int start, Set<String> words) {   // can s[start..] be split?\n        if (start == s.length()) return true;\n        for (int end = start + 1; end <= s.length(); end++)\n            if (words.contains(s.substring(start, end)) && canSplitFrom(s, end, words)) return true;\n        return false;\n    }\n}\n",
      why: `<p>The recursion is correct, and when a split exists it often finds one quickly. When none exists it must fail everywhere: for 299 letters a followed by a b, with the words a, aa, …, up to 20 a's, every way of cutting the a's is tried before each attempt dies at the b, and that number is astronomical. The answer of a call depends only on <code>start</code>; remembering it (memoisation) makes the recursion O(n · L) calls, the same as the table.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Word Break II (LeetCode 140):</b> list every sentence. Backtrack over the last word as above, guided by canSplit so that no branch is a dead end; the output itself can be exponential, so no algorithm is polynomial in the worst case.</p>`,
    `<p><b>Decode Ways (LeetCode 91):</b> the same "last piece" DP, but the pieces are one or two digits, and the table counts splits instead of asking whether one exists: OR becomes +.</p>`,
    `<p><b>Fewest words:</b> replace OR by a minimum, <code>fewest[i] = 1 + min fewest[j]</code>, exactly the shape of Coin Change. Palindrome Partitioning II (LeetCode 132) asks for the fewest pieces that are palindromes, with the same transition.</p>`,
    `<p><b>Concatenated Words (LeetCode 472):</b> run this DP for every word against the set of the others, shortest words first; a trie keeps it fast when the list is long.</p>`
  ],
  explain: `<p>"I first ruled out a greedy: taking the longest matching word fails on a-b-c-d with ab, abc and cd, because abc leaves a d. So I use a DP over prefixes. The state is canSplit of i, whether the first i letters can be cut into words. For the transition I look at the last word: it's s from j to i, and the prefix before it must also split, so canSplit of i is true if some j has canSplit of j and that piece in the dictionary. The base case is canSplit of zero, the empty prefix, which is true. I fill i from one to n, and the answer is canSplit of n. I put the words in a HashSet and only try pieces up to the longest word length, at most twenty, so it's about n times twenty lookups, each on a short substring, roughly O(n L squared) character work, and O(n) extra space. I'd test a dead end for the greedy, a prefix that splits but leaves a letter, a reused word, and a single letter."</p>`,
  followups: [
    { q: "How would you return one valid split?", a: "Record, for each i, the start j of the last word that made canSplit[i] true. Walk back from n through those starts, collecting the words, and reverse them." },
    { q: "What if the string had 10⁵ letters and the dictionary 10⁵ words?", a: "The DP stays O(n · L) states and transitions, but building substrings becomes the cost. Put the words in a trie and, from each reachable position, walk the trie forward along s, marking every position where a word ends: O(n · L) character steps and no substrings." }
  ],
  insight: {
    trigger: "Can a string (or sequence) be cut into pieces that all come from a given set, with pieces reusable?",
    technique: "Prefix DP: canSplit[i] = some j with canSplit[j] and s[j..i) in a HashSet, trying only the last L positions.",
    invariant: "canSplit[j] is final for every j < i, and canSplit[0] = true for the empty prefix.",
    trap: "Committing to the longest (or shortest) first word, testing only the last word without canSplit[j], and plain recursion that re-explores failing suffixes."
  },
  related: ["P0140", "P0091", "P0131", "P0322"]
};
