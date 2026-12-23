export default {
  id: "P0049",
  source: "LeetCode 49",
  site: "leetcode",
  num: 49,
  title: "Group Anagrams",
  url: "https://leetcode.com/problems/group-anagrams/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["hashing", "strings"],
  module: "m05",

  contract: `<p>You get an array <code>strs</code> of lowercase words. Split the words into groups so that two words share a group exactly when they are anagrams: the same letters, each used the same number of times, in any order. Every word goes into exactly one group, repeated words included. Return the groups in any order, with the words inside each group in any order.</p>`,
  clarify: [
    { q: "Does the order of the groups, or of the words inside a group, matter?", a: "No. Any order is accepted, so the tests compare the groups as sets." },
    { q: "Can a word be empty?", a: "Yes. The empty string is an anagram only of other empty strings, so all empty words form one group." },
    { q: "What if the same word appears twice?", a: "Both copies go into the same group; nothing is removed." },
    { q: "Which characters can appear?", a: "Only lowercase English letters, so a signature can also be built from 26 letter counts." }
  ],
  constraints: `<p>1 ≤ <code>strs.length</code> ≤ 10⁴ · 0 ≤ <code>strs[i].length</code> ≤ 100 · lowercase English letters only</p>`,
  target: `<p>n = 10⁴ words of up to k = 100 letters. Comparing each word with every group is O(n²·k) when the groups are all different, billions of steps. One signature per word plus a hash map is O(n·k log k) with sorting, or O(n·k) with letter counts: a few million steps.</p>`,
  handExample: {
    input: "strs = [\"rail\", \"pots\", \"liar\", \"stop\"]",
    answer: "[[\"rail\", \"liar\"], [\"pots\", \"stop\"]]",
    accept: ["[[\"rail\", \"liar\"], [\"pots\", \"stop\"]]", "[[rail, liar], [pots, stop]]", "[[\"pots\", \"stop\"], [\"rail\", \"liar\"]]", "[[pots, stop], [rail, liar]]"],
    explain: `<p>"rail" and "liar" both sort to "ailr"; "pots" and "stop" both sort to "opst". The groups may come in any order; here they are listed in the order their first word appears.</p>`
  },
  six: {
    contract: "Group the words that are anagrams of each other; groups and words in any order; every word in exactly one group.",
    constraints: "n ≤ 10⁴ words of length ≤ 100, lowercase: O(n·k log k) or O(n·k) with a hash map.",
    example: "[rail, pots, liar, stop] → [[rail, liar], [pots, stop]].",
    brute: "Compare each word with the first word of every group so far (an anagram check is O(k)): O(n²·k) when every word is in its own group.",
    bottleneck: "The brute force compares a word with every group. A signature that is equal exactly for anagrams lets a hash map find the right group in one lookup.",
    invariant: "Two words get the same key if and only if they are anagrams, and the map holds, for each key seen so far, all the words with that key. A sum of letter codes breaks the 'only if': ad and bc collide."
  },
  hints: {
    h1: `<p>What could you compute from a word that is the same for all of its anagrams and different for every other word?</p>`,
    h2: `<p>Sorting a word's letters gives such a signature: anagrams sort to the same string and non-anagrams do not. If the signature is a map key, what should the value be?</p>`,
    idea: `<p>A <code>Map&lt;String, List&lt;String&gt;&gt;</code> from sorted letters to words. For each word, sort a copy of its letters into a <code>String</code> key and call <code>groups.computeIfAbsent(key, k -&gt; new ArrayList&lt;&gt;()).add(word)</code>. Return <code>new ArrayList&lt;&gt;(groups.values())</code>.</p>`
  },
  steps: [
    { label: "Choose a signature", html: `<p>Sort the word's letters: <code>toCharArray()</code>, <code>Arrays.sort</code>, <code>new String(letters)</code>. Anagrams contain the same letters the same number of times, so they sort to the same string, and words with different letter counts sort to different strings.</p>` },
    { label: "Key the map with a String", html: `<p>Use the sorted <code>String</code> as the key, not the <code>char[]</code>: arrays inherit <code>equals</code> and <code>hashCode</code> from <code>Object</code>, which compare identity, so two equal arrays would be two different keys.</p>` },
    { label: "Add each word to its group", html: `<p><code>computeIfAbsent(key, k -&gt; new ArrayList&lt;&gt;())</code> creates the list the first time a signature appears and returns the existing list afterwards; append the word to it.</p>` },
    { label: "Return the groups", html: `<p>Return <code>new ArrayList&lt;&gt;(groups.values())</code>. The order is whatever the map gives, which the contract allows.</p>` }
  ],
  correctness: `<p><b>The signature.</b> sorted(a) = sorted(b) exactly when a and b are anagrams. If they are anagrams, each letter occurs equally often in both, and sorting writes those letters in one fixed order, so the strings are equal. Conversely, equal sorted strings contain each letter equally often, so the words are anagrams.</p>
<p><b>Invariant.</b> After the first i words, <code>groups</code> maps each signature of those words to the list of exactly the words among them that have it, in input order.</p>
<p><b>Initialisation.</b> Before any word, the map is empty.</p>
<p><b>Maintenance.</b> Word i is appended to the list of its own signature (created if it is new) and to no other list, so the invariant holds for i + 1.</p>
<p><b>Termination.</b> Every word is in exactly one list, and by the signature claim two words share a list exactly when they are anagrams, so the lists are the required groups.</p>`,
  complexity: `<p><b>Time.</b> For each of the n words: <code>toCharArray</code> copies k letters, O(k); <code>Arrays.sort</code> on the <code>char[]</code> is O(k log k); <code>new String</code> copies k letters; <code>computeIfAbsent</code> computes the key's hash in O(k) (a new string has no cached hash yet) and then does an O(1) expected lookup. Total O(n·k log k); a 26-count signature brings it down to O(n·k).</p>
<p><b>Space.</b> The keys and the lists hold every word once, O(n·k) characters, plus O(n) for the map's entries.</p>`,
  traceNote: `<p>Each row shows the key computed for the word and the map after it is added. "stop", "pots" and "tops" all sort to "opst", so they share one list.</p>`,
  wrong: [
    {
      id: "w1", label: "The char array as the key", defect: "collection-trap",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<String>> groupAnagrams(String[] strs) {\n        Map<char[], List<String>> groups = new HashMap<>();\n        for (String word : strs) {\n            char[] letters = word.toCharArray();\n            Arrays.sort(letters);\n            groups.computeIfAbsent(letters, k -> new ArrayList<>()).add(word);   // arrays compare by identity\n        }\n        return new ArrayList<>(groups.values());\n    }\n}\n",
      why: `<p>Arrays do not override <code>equals</code> and <code>hashCode</code>, so a <code>HashMap</code> compares <code>char[]</code> keys by identity. Every word builds a new array, so every word lands in its own group even when the contents match. Turn the array into a <code>String</code> (or use <code>Arrays.toString</code>) before using it as a key.</p>`,
      test: { a: [["ab", "ba"]], e: [["ab", "ba"]] }
    },
    {
      id: "w2", label: "The sum of the letter codes as the key", defect: "wrong-technique",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<String>> groupAnagrams(String[] strs) {\n        Map<Integer, List<String>> groups = new HashMap<>();\n        for (String word : strs) {\n            int key = 0;\n            for (char c : word.toCharArray()) key += c;    // equal for anagrams, but not only for them\n            groups.computeIfAbsent(key, k -> new ArrayList<>()).add(word);\n        }\n        return new ArrayList<>(groups.values());\n    }\n}\n",
      why: `<p>A sum is the same for all anagrams, but many non-anagrams share it too: 'a' + 'd' = 97 + 100 = 'b' + 'c' = 98 + 99. A key used for grouping must be equal <i>exactly</i> when the items belong together; a checksum only says "maybe".</p>`,
      test: { a: [["ad", "bc"]], e: [["ad"], ["bc"]] }, stress: true
    },
    {
      id: "w3", label: "Letter counts joined without a separator", defect: "invariant",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<String>> groupAnagrams(String[] strs) {\n        Map<String, List<String>> groups = new HashMap<>();\n        for (String word : strs) {\n            int[] count = new int[26];\n            for (char c : word.toCharArray()) count[c - 'a']++;\n            StringBuilder key = new StringBuilder();\n            for (int x : count) key.append(x);             // 1 then 11 reads the same as 11 then 1\n            groups.computeIfAbsent(key.toString(), k -> new ArrayList<>()).add(word);\n        }\n        return new ArrayList<>(groups.values());\n    }\n}\n",
      why: `<p>The 26 counts are the right signature, but written one after another they are ambiguous once a count has two digits: one a and eleven b give "1", "11", …, which reads the same as eleven a and one b. Put a separator between the counts (<code>'#'</code>) so the key decodes in only one way.</p>`,
      test: { a: [["abbbbbbbbbbb", "aaaaaaaaaaab"]], e: [["abbbbbbbbbbb"], ["aaaaaaaaaaab"]] }
    },
    {
      id: "w4", label: "Checking each word against every group", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<String>> groupAnagrams(String[] strs) {\n        List<List<String>> groups = new ArrayList<>();\n        for (String word : strs) {\n            List<String> home = null;\n            for (List<String> g : groups) {\n                if (isAnagram(g.get(0), word)) { home = g; break; }   // one check per existing group\n            }\n            if (home == null) { home = new ArrayList<>(); groups.add(home); }\n            home.add(word);\n        }\n        return groups;\n    }\n\n    private boolean isAnagram(String a, String b) {\n        if (a.length() != b.length()) return false;\n        int[] count = new int[26];\n        for (int i = 0; i < a.length(); i++) { count[a.charAt(i) - 'a']++; count[b.charAt(i) - 'a']--; }\n        for (int x : count) if (x != 0) return false;\n        return true;\n    }\n}\n",
      why: `<p>Each word is checked against every group created so far. When the words are all different, word i makes i checks of O(k) each: about n²/2 · k = 5·10⁹ steps for 10⁴ words of 100 letters. The signature map replaces all those checks with one lookup.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>A count signature:</b> 26 letter counts with a separator (for example <code>#1#0#2…</code>). It costs O(k) per word instead of O(k log k), and the separator matters, as wrong version w3 shows.</p>`,
    `<p><b>Valid Anagram (LeetCode 242):</b> a single pair of words; compare their 26 letter counts.</p>`,
    `<p><b>Find All Anagrams in a String (LeetCode 438):</b> the count signature of a sliding window of fixed length, updated in O(1) per step instead of rebuilt.</p>`,
    `<p><b>Find Resultant Array After Removing Anagrams (LeetCode 2273):</b> compare each word only with the previous word that was kept, using the same signature.</p>`
  ],
  explain: `<p>"I first asked what all anagrams of a word have in common: the same letters with the same counts. Sorting the letters turns that into a string, so anagrams, and only anagrams, get the same key. I use a HashMap from that sorted string to a list of words; for each word I sort a copy of its letters and add the word with computeIfAbsent. The key has to be a String: a char array as a key compares by identity, so every word would end up alone. The invariant is that the map holds, for every signature seen so far, exactly the words with that signature. That's O(n k log k) time for n words of length k, ten thousand sorts of at most a hundred letters, and O(n k) space; a key made of twenty-six counts would make it O(n k). I'd test an empty word, a word that appears twice, and ad with bc, which a sum-of-letters key would wrongly merge."</p>`,
  followups: [
    { q: "Can you avoid sorting every word?", a: "Count the 26 letters and build the key from the counts with a separator such as '#'. That is O(k) per word. Without the separator, counts like 1 and 11 read the same as 11 and 1." },
    { q: "What if the words could contain any Unicode characters?", a: "A 26-count array no longer works, but sorting still gives a correct key. Sort the code points (word.codePoints().sorted()) rather than the chars, so that characters stored as surrogate pairs stay together." }
  ],
  insight: {
    trigger: "Group items that are equal up to reordering: anagrams, the same multiset, the same pattern.",
    technique: "A canonical signature per item (sorted letters or letter counts) as a HashMap key, with a list per key.",
    invariant: "Two items share a key exactly when they belong in the same group.",
    trap: "A char[] key (identity equals), a sum key (collisions), and count keys without a separator."
  },
  related: ["P0242", "P0438", "P0001"]
};
