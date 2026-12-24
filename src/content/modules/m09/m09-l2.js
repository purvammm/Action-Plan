// Lesson 9.2 · Counting and signatures. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m09-l2/ (tools/run-examples.mjs checks them).
const SLOTS = [["a", 1], ["b–h", 0], ["i", 2], ["j–q", 0], ["r", 1], ["s", 1], ["t", 1], ["u–z", 0]];
const cells = (y, after) => SLOTS.map(([label, v], i) => `<rect class="${v ? "c-hl" : "c-box"}" x="${20 + i * 74}" y="${y}" width="68" height="36" rx="6"/><text class="t" x="${54 + i * 74}" y="${y + 24}" text-anchor="middle">${after ? 0 : v}</text>`).join("");
const WORDS = [["Satna", "a2n1s1t1", "c-hl"], ["Itarsi", "a1i2r1s1t1", "c-mute"], ["Surat", "a1r1s1t1u1", "c-alt"], ["Sanat", "a2n1s1t1", "c-hl"], ["Itrasi", "a1i2r1s1t1", "c-mute"]];

export default {
  id: "m09-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m09-l1", "m05-l3"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Many string questions care only about how often each letter appears, not where. Count the letters in an array of 26 slots, one per letter, and compare the counts instead of the strings. When you must group strings that belong together, turn each one into a signature: a short key that is equal exactly for strings in the same group. The signature then works as a hash-map key.</p>`,
  analogy: {
    text: `<p>Two cash drawers at a booking counter. To check that they hold the same notes, you do not compare the order in which the notes went in: you count the ₹10, ₹20, ₹50, ₹100, ₹200 and ₹500 notes in each drawer. If every count matches, the drawers hold exactly the same notes, whatever the order.</p>`,
    limit: `<p>Counting is cheap because there are only six kinds of note, known in advance. When the "notes" are any Unicode character or whole words, the fixed tally sheet becomes a hash map, which costs more per update and more memory.</p>`
  },
  how: `<p><b>Count instead of compare.</b> Two strings are anagrams when they use the same letters the same number of times, in any order. For lower-case English letters, keep <code>int[] count = new int[26]</code> indexed by <code>c - 'a'</code>. Walk both strings with one index: add 1 for the letter of s, subtract 1 for the letter of t. At the end, the strings are anagrams exactly when every slot is 0 (diagram). Check the lengths first: strings of different lengths can never be anagrams, and the shared index assumes equal lengths. An array beats a <code>HashMap&lt;Character, Integer&gt;</code> here: no boxing, no hashing, and 26 ints that stay in the CPU cache. Use a map only when the alphabet is open, for example any Unicode character or whole words.</p>
<p><b>Count first, then decide.</b> Many questions need one pass to count and a second pass to read the counts back. Can a note be written with the letters of a magazine (Ransom Note, 383)? Count the magazine, then subtract the note's letters and fail as soon as a count goes below 0. Which is the first character that occurs once (387)? Count everything, then scan again for the first index whose count is 1. The longest palindrome you can build from some letters (409)? Use every pair, plus one odd letter in the middle. Each is O(n) with 26 counters.</p>
<p><b>Signatures for grouping.</b> A signature is a function <code>key(x)</code> with <code>key(x).equals(key(y))</code> exactly when x and y belong to the same group. Both directions matter: anagrams must share a key, and words that are not anagrams must not. For anagram classes there are two good keys. The letters sorted (<code>"Satna"</code> → <code>"aanst"</code>) cost O(L log L) per word. The counts written out cost O(L + 26): each letter that occurs, then its count, so <code>"Satna"</code> → <code>"a2n1s1t1"</code>; the letters separate the counts, so different counts can never give the same key. Then <code>groups.computeIfAbsent(key, k -&gt; new ArrayList&lt;&gt;()).add(word)</code> builds the groups in one pass (lesson 5.3).</p>
<p><b>Keys that look right and are not.</b> The <code>int[]</code> of counts itself: arrays inherit <code>equals</code> and <code>hashCode</code> from <code>Object</code>, so two equal arrays are two different keys (<code>ArrayKeys.java</code> records a map of size 2 for "rail" and "lair"). The counts joined without a separator: b = 1, c = 11 and b = 11, c = 1 both become <code>"0111"</code> followed by zeros (<code>JoinedCounts.java</code>). The sum of the letter codes: "ad" and "bc" both sum to 197. Other equivalences need other signatures: the pattern of first occurrences for isomorphic strings ("noon" and "deed" both give 0, 1, 1, 0), or a 26-bit mask when only the <i>set</i> of letters matters.</p>
<p><b>The longest common prefix.</b> Compare the strings column by column: take character i of the first string and check it in every other string; stop at the first mismatch or when any string ends. The prefix found so far is shared by all strings, so the first failing column ends it. For the Bengaluru stations in the worked example the scan stops at column 10, where <code>'C'</code>, <code>'C'</code> and <code>'E'</code> differ. The cost is at most n · (prefix length + 1) character comparisons, never more than the total length. When many prefix questions arrive against a fixed list, a trie (M16) answers each one in O(prefix length).</p>
<p><b>Run-length compression in place.</b> String Compression (443) writes each run as its character followed by the run's length when it is longer than 1, inside the same <code>char[]</code>. Use a read index and a write index (lessons 5.1 and 6.2): read a whole run, write its character, then write the <i>digits</i> of its length, so 12 becomes <code>'1'</code>, <code>'2'</code>. Writing never overtakes reading, because a run of k ≥ 2 characters needs only 1 + (number of digits of k) ≤ k places; the seat map <code>BBBBFFWWWWWWWWWWWWB</code> shrinks from 19 chars to <code>B4F2W12B</code>.</p>`,
  diagrams: [
    {
      id: "count-array", title: "One array of 26 counts: +1 for s, −1 for t",
      alt: "The 26 slots for the letters a to z, drawn with the slots that stay 0 grouped as b to h, j to q and u to z. After the letters of s = itarsi are added, the slots for a, r, s and t hold 1 and the slot for i holds 2; the other 21 slots hold 0. After the letters of t = itrasi are subtracted, every slot holds 0, so the two names are anagrams.",
      svg: `<svg viewBox="0 0 620 230" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="22">after +1 for each letter of s = "itarsi"</text>
<g>${cells(32, false)}</g>
<text class="t-s" x="20" y="100">after −1 for each letter of t = "itrasi"</text>
<g>${cells(110, true)}</g>
<g>${SLOTS.map(([label], i) => `<text class="t-s" x="${54 + i * 74}" y="166" text-anchor="middle">${label}</text>`).join("")}</g>
<text class="t-s" x="20" y="190">a slot per letter; ranges such as b–h stand for slots that stay 0</text>
<text class="t t-b" x="20" y="218">every slot is 0, so "itarsi" and "itrasi" are anagrams</text>
</svg>`
    },
    {
      id: "signature-groups", title: "A signature sends anagrams to the same group",
      alt: "Five typed station names on the left: Satna, Itarsi, Surat, Sanat and Itrasi. Each gets a count signature: Satna and Sanat give a2n1s1t1, Itarsi and Itrasi give a1i2r1s1t1, and Surat gives a1r1s1t1u1. On the right are three groups: Satna and Sanat; Itarsi and Itrasi; Surat alone.",
      svg: `<svg viewBox="0 0 620 272" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="22">typed name</text><text class="t-s" x="190" y="22">signature (letter, count)</text><text class="t-s" x="460" y="22">group</text>
<g>${WORDS.map(([w, k, cls], i) => `<rect class="c-box" x="20" y="${34 + i * 42}" width="110" height="32" rx="6"/><text class="t" x="75" y="${55 + i * 42}" text-anchor="middle">${w}</text><path class="ar" d="M 132 ${50 + i * 42} L 186 ${50 + i * 42}"/><rect class="${cls}" x="190" y="${34 + i * 42}" width="150" height="32" rx="6"/><text class="t-s" x="265" y="${55 + i * 42}" text-anchor="middle">${k}</text>`).join("")}</g>
<path class="ar" d="M 342 50 L 456 70"/><path class="ar" d="M 342 176 L 456 74"/>
<path class="ar" d="M 342 92 L 456 136"/><path class="ar" d="M 342 218 L 456 140"/>
<path class="ar" d="M 342 134 L 456 200"/>
<rect class="c-hl" x="460" y="54" width="150" height="32" rx="6"/><text class="t-s" x="535" y="75" text-anchor="middle">Satna, Sanat</text>
<rect class="c-mute" x="460" y="120" width="150" height="32" rx="6"/><text class="t-s" x="535" y="141" text-anchor="middle">Itarsi, Itrasi</text>
<rect class="c-alt" x="460" y="184" width="150" height="32" rx="6"/><text class="t-s" x="535" y="205" text-anchor="middle">Surat</text>
<text class="t-s" x="20" y="262">equal signatures, same group; different signatures, different groups</text>
</svg>`
    }
  ],
  example: {
    title: "A typo-tolerant station index, a search prefix and a compressed seat map",
    tabs: [
      { label: "Signatures.java", file: "practice/examples/m09-l2/Signatures.java",
        output: "isAnagram(Itarsi, Itrasi) = true\nisAnagram(Anand, Nanda) = true\nisAnagram(Surat, Sural) = false\nisAnagram(Ajmer, Ajmeer) = false\na2n1s1t1     sorted aanst   [Satna, Sanat]\na1i2r1s1t1   sorted aiirst  [Itarsi, Itrasi]\na1r1s1t1u1   sorted arstu   [Surat]\na2l1m1r1t1   sorted aalmrt  [Ratlam, Ratlma]\na2g1r1       sorted aagr    [Agra]\n" },
      { label: "PrefixAndRuns.java", file: "practice/examples/m09-l2/PrefixAndRuns.java",
        output: "common prefix: \"Bengaluru \"\ncommon prefix: \"Se\"\ncommon prefix: \"\"\ncommon prefix: \"Thane\"\n19 berths -> 8 chars: B4F2W12B\n" }
    ],
    note: `<p>Run them with <code>java --source 21 Signatures.java</code> and <code>java --source 21 PrefixAndRuns.java</code>. In <b>Signatures</b>, swapped-letter typos such as "Itrasi" and "Ratlma" land in the group of the real station, because only the counts enter the key; "Sural" changes a letter and "Ajmeer" adds one, so neither matches. A <code>LinkedHashMap</code> keeps the groups in first-seen order so the output is stable; a plain <code>HashMap</code> is enough when order does not matter. In <b>PrefixAndRuns</b>, notice the two edge cases: names with nothing in common give the empty prefix, and a single name is its own prefix.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p><code>a</code> and <code>b</code> are the 26 letter counts of "rail" and "lair", so they hold the same numbers. After <code>map.put(a, "rail"); map.put(b, "lair");</code> on a <code>HashMap&lt;int[], String&gt;</code>, what is <code>map.size()</code>?</p>`,
      answer: "2", accept: ["2", "two"],
      explain: `<p>Arrays do not override <code>equals</code> and <code>hashCode</code>, so the map compares the two arrays by identity: they are different objects, hence two keys. <code>ArrayKeys.java</code> prints <code>int[] keys: 2, Arrays.toString keys: 1, a.equals(b) false, Arrays.equals(a, b) true</code>. Turn the counts into a <code>String</code> (or a <code>List</code>) before using them as a key.</p>` },
    { type: "choose", q: `<p>You must group 10⁴ lower-case words into anagram classes with a <code>HashMap&lt;String, List&lt;String&gt;&gt;</code>. Which key is correct?</p>`,
      options: [
        { t: "The sum of the letter codes, as a string", ok: false, why: "Different multisets can have the same sum: \"ad\" and \"bc\" both sum to 197, so unrelated words share a group (P0049#w2)." },
        { t: "The 26 counts appended one after another with no separator", ok: false, why: "Counts with several digits run together: b = 1, c = 11 and b = 11, c = 1 give the same text (P0049#w3, JoinedCounts.java)." },
        { t: "The word's letters sorted, as a new String", ok: true, why: "Anagrams sort to the same string and different multisets sort to different strings; String compares by content. It costs O(L log L) per word; the letter-and-count key is O(L + 26)." },
        { t: "The char[] of the letters, sorted", ok: false, why: "A char[] key is compared by identity, so every word gets its own group (P0049#w1)." }
      ] },
    { type: "fixbug", q: `<p>This in-place compression returns <code>"W&lt;"</code> for a run of twelve W's instead of <code>"W12"</code>. Fix the line that writes the run length.</p>`,
      code: "chars[write++] = c;\nint run = read - start;\nif (run > 1) {\n    chars[write++] = (char) ('0' + run);\n}",
      answer: "for (char d : Integer.toString(run).toCharArray()) chars[write++] = d;",
      accept: ["for (char d : Integer.toString(run).toCharArray()) chars[write++] = d;", "for (char d : String.valueOf(run).toCharArray()) chars[write++] = d;", "for (char d : Integer.toString(run).toCharArray()) chars[write++] = d", "for (char d : String.valueOf(run).toCharArray()) chars[write++] = d"],
      explain: `<p><code>'0' + run</code> is only a digit while run ≤ 9; for 12 it is code 60, the character <code>'&lt;'</code>. A length must be written one digit per char. <code>CompressBug.java</code> prints <code>buggy: W&lt;, fixed: W12</code>. Runs of 10 or more are exactly the test that the examples in a statement tend to skip.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m09-l2/ArrayKeys.java", run: true, output: "int[] keys: 2, Arrays.toString keys: 1, a.equals(b) false, Arrays.equals(a, b) true\n" },
    { file: "practice/examples/m09-l2/CompressBug.java", run: true, output: "buggy: W<, fixed: W12\n" },
    { file: "practice/examples/m09-l2/JoinedCounts.java", run: true, output: "no separator: same key true; with '#': same key false\n" }
  ],
  mistakes: [
    { mistake: `<p>Skipping the length check and looping over s only.</p>`, fix: `<p>Letters of t beyond s's length are never counted, so "a" and "ab" pass (P0242#w1). Return false when the lengths differ, before the loop.</p>` },
    { mistake: `<p>Checking that every letter occurs in both strings, with a set, instead of checking how often.</p>`, fix: `<p>"aab" and "abb" use the same set of letters but different counts (P0242#w2). Anagrams need equal counts, so keep counts, not presence.</p>` },
    { mistake: `<p>Comparing two count arrays with <code>==</code> or <code>a.equals(b)</code>, or using an array as a map key.</p>`, fix: `<p>Both compare references. Use <code>Arrays.equals(a, b)</code> to compare, and a <code>String</code> or <code>List</code> built from the counts as a key (P0242#w3, P0049#w1).</p>` },
    { mistake: `<p>Building a count key without separators, or summing letter codes.</p>`, fix: `<p>Neither is one-to-one: multi-digit counts run together, and many multisets share a sum. Write each count after its letter (or after a <code>'#'</code>), and test the key in both directions: same group, same key; different group, different key.</p>` },
    { mistake: `<p>Indexing <code>count[c - 'a']</code> when the input may hold capitals, digits or spaces.</p>`, fix: `<p><code>' ' - 'a'</code> is −65, an <code>ArrayIndexOutOfBoundsException</code>. Read the constraint line: normalise with <code>Character.toLowerCase</code> and skip non-letters, or use <code>int[128]</code> for ASCII.</p>` }
  ],
  production: `<p>Counting and signatures are how systems decide that two records are "the same" without comparing them pairwise. Search engines and spell checkers normalise words into canonical keys (lower case, accents removed) before indexing them, and anagram dictionaries are built exactly like the worked example. Databases ship a sound-based signature for names: Oracle, MySQL and SQL Server all have a <code>SOUNDEX</code> function, which maps names that sound alike to the same four-character code: a rough first filter for passenger names typed in different spellings. Deduplication pipelines hash a normalised form of each record (trimmed, lower-cased, NFC-normalised) and group equal hashes. Run-length encoding compresses data with long runs: fax images, some bitmap formats, and sorted columns in columnar storage formats such as Apache Parquet. Character frequency counts are the first step of Huffman coding, which DEFLATE (zip, gzip, PNG) uses. In Rail Saathi, the typo-tolerant station index of the worked example is one key per signature in a hash map, built once and queried on every keystroke.</p>`,
  deeper: `<p><b>Beyond 26 letters.</b> <code>int[128]</code> covers ASCII; <code>int[65536]</code> covers every <code>char</code> but is 256 KB, fine once and wasteful inside a loop over many short strings. For real Unicode text, count code points with a <code>HashMap&lt;Integer, Integer&gt;</code> over <code>s.codePoints()</code>, after normalising both strings to NFC (lesson 9.1), and remove a key when its count reaches 0 if you compare maps.</p>
<p><b>Sorting a char[] is sometimes counting.</b> In the JDK 21 source, <code>Arrays.sort(char[])</code> switches to a counting sort over all 65 536 char values when the range is longer than 1 750 elements, and uses Dual-Pivot Quicksort (insertion sort for tiny ranges) otherwise. So the sorted-letters signature costs O(L log L) for short words and O(L + 65 536) for very long ones.</p>
<p><b>Hashing a multiset in O(1) per update.</b> Give every letter a random 64-bit weight and use the sum of the weights of a word's letters as its signature. Adding or removing one letter changes the sum by one weight, so a sliding window can keep the signature up to date in O(1), and two different multisets collide only if random numbers cancel exactly, which is very unlikely. This is the idea behind Zobrist hashing in game engines and one of the randomised techniques of M26. The plain sum of letter codes fails because the codes are small and structured, not random.</p>
<p><b>Signatures beyond anagrams.</b> Isomorphic strings (205) and word patterns (290) share the signature "index of each element's first occurrence". "Same set of letters" uses a 26-bit mask (lesson 2.2), and Maximum Product of Word Lengths (318) compares masks with <code>(m1 &amp; m2) == 0</code>. The general rule: decide what the equivalence ignores, and keep everything else in the key.</p>`,
  interview: {
    answer: `<p>"Only the letter counts matter here, not the order, so I'll count. The strings are lower-case English letters, so a 26-slot int array is enough, indexed by c minus 'a'. First I check the lengths, because different lengths can't be anagrams. Then I walk both strings with one index, adding one for s's letter and subtracting one for t's. The invariant is that each slot holds s's count minus t's count for that letter so far, so at the end they're anagrams exactly when every slot is zero. That's O(n) time and constant space, and faster in practice than a HashMap because nothing is boxed. If the question were to group many words, I'd give each word a signature that's equal exactly for anagrams, here the letters with their counts written out, like a2n1s1t1, and group with computeIfAbsent. I'd never use the int array itself as a key, because arrays compare by identity. I'd test different lengths, the same letters with different counts, a single letter, and a run of more than nine copies of one letter."</p>`,
    followups: [
      { q: "What if the input can contain any Unicode characters?", a: "Twenty-six slots no longer cover the alphabet. I'd normalise both strings to NFC and count code points in a HashMap<Integer, Integer> from s.codePoints(), then compare the maps. The algorithm stays O(n) expected; only the counter changes." },
      { q: "Why not just sort both strings and compare them?", a: "It's correct and short, but O(n log n) instead of O(n), and it allocates two char arrays. For one short pair I'd accept either; for a long string or many words, counting is the better choice." }
    ]
  },
  recall: {
    line: "Only frequencies matter: count into int[26] (+1 for s, −1 for t, all zero = anagrams); group with a signature that is equal exactly for one class, written as a String.",
    cards: [
      { front: "Which statement cues point to counting letters with an int[26]?", back: "\"Anagram\", \"rearrange the letters\", \"same characters\", \"can be built from\", \"first unique\", together with \"lower-case English letters only\"." },
      { front: "Invariant of the one-pass anagram check?", back: "After i steps, count[c] = copies of c in s[0..i) minus copies in t[0..i). After a length check, the strings are anagrams exactly when every count ends at 0." },
      { front: "What makes a key a correct signature for grouping?", back: "key(x) equals key(y) exactly when x and y are in the same group: test both directions. Letters with their counts (a2n1s1t1) or sorted letters work; sums, unseparated counts and arrays do not." },
      { front: "Cost of grouping n words of length up to L by a count key versus a sorted key?", back: "Count key: O(n(L + 26)) expected. Sorted key: O(n · L log L). Both plus hashing each key once." },
      { front: "Java trap: an int[] or char[] as a HashMap key?", back: "Arrays use Object's equals and hashCode (identity), so equal contents give different keys. Use Arrays.toString, a String built from the counts, or a List." }
    ]
  },
  references: [
    { title: "Java SE 21 API: Arrays (equals, sort, toString)", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html" },
    { title: "Java SE 21 API: Map.computeIfAbsent", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Map.html#computeIfAbsent(K,java.util.function.Function)" }
  ],
  quick: [
    { type: "single", q: "Which key is equal exactly for words that are anagrams of each other?",
      options: [
        { t: "Each letter that occurs followed by its count, letters in alphabetical order (\"a2n1s1t1\")", ok: true, why: "Equal counts give the same text, and the text can be read back into the counts, so different counts give different text." },
        { t: "The set of letters, as a sorted string without repeats", ok: false, why: "\"aab\" and \"abb\" have the same set but different counts." },
        { t: "The word's length followed by its first and last letters", ok: false, why: "Many non-anagrams share length and end letters, and anagrams rarely share their ends." }
      ] },
    { type: "short", q: "String Compression writes each run as its character, then its length if the run is longer than 1. How many chars does \"aaabbbbbbbbbbbbc\" (3 a's, 12 b's, 1 c) compress to?",
      answers: ["6", "six"], why: "a3 is 2 chars, b12 is 3 chars (the length 12 takes two), and c is 1: \"a3b12c\", 6 chars." },
    { type: "single", q: "Why check s.length() != t.length() before the one-pass anagram loop?",
      options: [
        { t: "The loop uses one index for both strings, so letters of a longer t would never be counted", ok: true, why: "\"a\" and \"ab\" would leave every slot at 0 and pass. Different lengths can never be anagrams, so return false at once." },
        { t: "It makes the method faster but does not change any answer", ok: false, why: "Without it, some non-anagrams are reported as anagrams (P0242#w1)." },
        { t: "Java throws an exception when two strings of different lengths are compared", ok: false, why: "Comparing chars throws nothing; at worst charAt throws when the index passes the shorter string, which is a different bug." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Anagram\", \"rearrange the letters\", \"permutation of\", \"uses the same characters\"",
      "Group strings that are equivalent under a rule: anagrams, the same pattern, the same set of letters",
      "The constraints say \"lower-case English letters only\", so 26 counters cover the alphabet",
      "\"First unique\", \"most frequent\", \"can be built from\": a count pass, then a decision pass"
    ],
    not: [
      "Not when the order of the characters matters (subsequences, positions): counts forget the order",
      "Not when the anagram must be a substring of a longer string: keep the counts in a sliding window (lesson 6.3)",
      "Not when the alphabet is open and sparse (any Unicode, whole words): use a HashMap keyed by code point or word"
    ]
  },
  idea: "When only how often each character occurs matters, replace each string by its counts in an int[26], and compare or hash those counts as a key that is equal exactly for strings in the same group.",
  invariant: "// after i steps: count[c] == (copies of c in s[0..i)) - (copies of c in t[0..i)); anagrams iff every count is 0 at the end",
  correctness: `<p><b>The anagram check</b> (loop invariant). <i>Initialisation:</i> before any step every slot is 0, and both prefixes are empty. <i>Maintenance:</i> step i adds 1 to the slot of <code>s[i]</code> and subtracts 1 from the slot of <code>t[i]</code>, which is exactly the change in "copies in s minus copies in t" when both prefixes grow by one character. <i>Termination:</i> after n steps, slot c holds (copies of c in s) − (copies of c in t). Two strings of equal length are anagrams exactly when every letter has the same count in both, that is, when every slot is 0. The length check handles the rest: strings of different lengths have different total counts, so they are never anagrams.</p>
<p><b>The count key is a correct signature.</b> If x and y are anagrams, their 26 counts are equal, and the key is built from the counts alone, so the keys are equal. Conversely, the key can be read back uniquely: a letter, then the digits of its count up to the next letter. So equal keys mean equal counts, which means anagrams. The map groups exactly the words whose keys are <code>equals</code>, so each group is one anagram class.</p>
<p><b>Compression in place.</b> Invariant: <code>chars[0..write)</code> is the compressed form of <code>chars[0..read)</code>, and write ≤ read. A run of length k uses k input chars and 1 output char if k = 1, or 1 + d(k) if k ≥ 2, where d(k), the number of digits, is at most k − 1. So the output never grows faster than the input, writing never overwrites an unread char, and when read reaches the end, <code>chars[0..write)</code> is the whole answer.</p>`,
  cost: `<p><b>Anagram check:</b> n iterations with two array updates each, then 26 checks: O(n + 26) = O(n) time. The array is 26 ints (104 bytes plus a header): O(1) space. A <code>HashMap&lt;Character, Integer&gt;</code> is also O(n) expected, but every update hashes and boxes.</p>
<p><b>Signatures:</b> the count key costs O(L + 26) per word; the sorted key costs a <code>toCharArray</code> copy, a sort, O(L log L), and a new <code>String</code>. Grouping n words with <code>computeIfAbsent</code> adds one <code>String.hashCode</code> per key, O(key length) the first time and cached afterwards: O(n(L + 26)) expected in total, plus the map and lists, O(total length) space.</p>
<p><b>Longest common prefix:</b> at most n · (p + 1) character comparisons, where p is the prefix length: O(total length). <b>Compression:</b> every char is read once and written at most once, O(n) time; <code>Integer.toString(run)</code> makes one tiny string per run, so the extra space is O(1) besides it.</p>`,
  template: {
    file: "practice/templates/m09-l2.java",
    varies: `<p>What varies between problems: the <b>alphabet</b> (26 lower-case letters, <code>int[128]</code> for ASCII, or a <code>HashMap</code> keyed by code point); <b>what you count</b> (two strings against each other with +1 and −1, or one budget that the other spends, failing below zero, as in Ransom Note); the <b>signature</b> (letters with counts, sorted letters, first-occurrence indices for isomorphic strings, a bitmask of the letter set); and whether a <b>second pass</b> reads the counts back (first unique character).</p>`
  },
  trace: {
    widget: "hashmap", engine: "put-get",
    input: { keys: ["aanst", "aiirst", "arstu", "aanst", "aiirst"], capacity: 4 },
    intro: `<p>These keys are the sorted-letter signatures of five typed station names: Satna, Itarsi, Surat, Sanat and Itrasi. Each <code>put</code> stores the name's position as its value. Predict, for every put, whether the bucket is empty (a new group), holds a different signature (a collision: a new node, still a separate group), or already holds this signature (the name joins an existing group, so only the value changes). In a real grouping the value would be the group's list and that last case would append to it. Watch "aanst" and "arstu": they share a bucket without sharing a group.</p>`,
    second: { input: { keys: ["akot", "aagr", "akot", "aerw", "aagr", "ipru", "aerw", "ooty"], capacity: 4 },
      columns: ["key", "size", "threshold"],
      intro: `<p>Now fill the table for a second list without the visualiser: the signatures of Kota, Agra, Toka, Rewa, Agar, Puri, Ware and Ooty, put into a map with 4 buckets. The table has one row for each put that adds a <i>new</i> signature (a new group): write the signature, <code>size</code> after it is counted, and the <code>threshold</code> it is compared with. Decide yourself which puts add a group, and remember what a resize does to the threshold. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the grouping by count signature in order and indent it",
    lines: [
      { code: "Map<String, List<String>> groups = new HashMap<>();", indent: 0 },
      { code: "for (String w : words) {", indent: 0 },
      { code: "int[] count = new int[26];", indent: 1 },
      { code: "for (char c : w.toCharArray()) count[c - 'a']++;", indent: 1 },
      { code: "StringBuilder key = new StringBuilder();", indent: 1 },
      { code: "for (int x : count) key.append(x).append('#');", indent: 1 },
      { code: "groups.computeIfAbsent(key.toString(), k -> new ArrayList<>()).add(w);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return new ArrayList<>(groups.values());", indent: 0 }
    ],
    distractors: [
      { code: "for (int x : count) key.append(x);", indent: 1, defect: "invariant", why: "Without a separator, multi-digit counts run together and two different classes can share a key (P0049#w3)." },
      { code: "Map<int[], List<String>> groups = new HashMap<>();", indent: 0, defect: "collection-trap", why: "An array key is compared by identity, so equal counts never meet in one group (P0049#w1)." },
      { code: "for (char c : w.toCharArray()) count[c]++;", indent: 1, defect: "off-by-one", why: "A letter's code is 97 to 122, past the end of a 26-slot array: the index needs the offset c - 'a'." },
      { code: "groups.put(key.toString(), new ArrayList<>(List.of(w)));", indent: 1, defect: "state-leak", why: "put replaces the group each time, so only the last word of each class survives." }
    ]
  },
  ladder: {
    warmup: ["P0383", "P0387"],
    core: ["P0242", "P0049", "P0014", "P0443"],
    stretch: ["P0451", "P0438"],
    disguised: ["P0205"],
    deeper: [
      { title: "Codeforces 141A Amusing Joke (letter counts of three strings)", url: "https://codeforces.com/problemset/problem/141/A" },
      { title: "CSES 1755 Palindrome Reorder", url: "https://cses.fi/problemset/task/1755" }
    ]
  },
  bugs: [{ ref: "P0242#w2" }, { ref: "P0242#w3" }, { ref: "P0049#w1" }, { ref: "P0049#w3" }],
  whatIf: [
    { q: "What if the strings may contain any Unicode characters?", a: "26 slots no longer cover the alphabet. Normalise both strings to NFC, count code points in a HashMap<Integer, Integer> over s.codePoints(), and compare the maps. Still O(n) expected." },
    { q: "What if you must find every substring of s that is an anagram of p?", a: "Every candidate has length |p|, so keep the 26 counts of a fixed window and update two slots per step (lesson 6.3, Find All Anagrams). Recounting each window costs O(|s| · |p|), the too-slow version of 438." },
    { q: "What if the equivalence ignores case and spaces, so that \"Dormitory\" matches \"dirty room\"?", a: "Normalise before counting: skip characters that are not letters and lower-case the rest. The signature keeps exactly what the equivalence does not ignore." },
    { q: "What if there are 10⁷ words to group and the map of String keys does not fit in memory?", a: "Sort the words by signature and group neighbours, O(n log n) and no map; or use a 64-bit hash of the counts as the key and accept a tiny collision risk, checking real anagrams inside each bucket if you need certainty." }
  ],
  contrast: {
    pattern: "sliding-window",
    text: `<p><b>Count whole strings, or count a window?</b> If the question compares two whole strings, or groups whole words, count each string once and compare or hash the counts. If it asks for anagrams of p <i>inside</i> a longer s, every candidate is a substring of length |p|: slide a fixed window and update the counts as one letter enters and one leaves (lesson 6.3, LeetCode 438). The cue is the word "substring" next to "anagram": recounting every window from scratch is the O(|s| · |p|) version that times out.</p>`
  }
};
