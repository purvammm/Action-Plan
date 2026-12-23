export default {
  id: "P0344",
  source: "LeetCode 344",
  site: "leetcode",
  num: 344,
  title: "Reverse String",
  url: "https://leetcode.com/problems/reverse-string/",
  difficulty: "Easy",
  tier: 1,
  minutes: 10,
  patterns: ["two-pointers", "strings", "java"],
  module: "m02",

  contract: `<p>You get the characters of a string as an array <code>char[] s</code>. Reverse it <b>in place</b>: after the call, position <code>i</code> must hold the character that was at position <code>n − 1 − i</code>. The method returns nothing; the caller reads the same array afterwards. Use O(1) extra memory.</p>`,
  clarify: [
    { q: "Do I return the reversed array?", a: "No. The method is void. The caller keeps its own reference to s and reads that array after the call, so the change must happen inside it." },
    { q: "May I allocate a second array?", a: "No: the contract asks for O(1) extra memory, so a copy of size n is not allowed." },
    { q: "Which characters can appear?", a: "Printable ASCII, codes 32 to 126. Every character is one char, so there are no surrogate pairs that must stay together." },
    { q: "Can the array be empty?", a: "No, it has at least one character. A single character is already its own reverse." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 10⁵ · every <code>s[i]</code> is a printable ASCII character</p>`,
  target: `<p>With n ≤ 10⁵, any O(n) method is instant; time is not what this problem tests. The binding constraint is space: the reversal must happen inside the given array with O(1) extra memory. Swapping characters from both ends needs ⌊n / 2⌋ swaps and two indices.</p>`,
  handExample: {
    input: "s = [\"d\", \"e\", \"l\", \"h\", \"i\"]",
    answer: "[\"i\", \"h\", \"l\", \"e\", \"d\"]",
    accept: ["[\"i\", \"h\", \"l\", \"e\", \"d\"]", "[i, h, l, e, d]", "ihled", "i, h, l, e, d", "i h l e d"],
    explain: `<p>"delhi" read backwards is "ihled". The length is odd, so the middle character <code>l</code> stays where it is; the other four trade places in two swaps.</p>`
  },
  six: {
    contract: "Reverse the char array in place so that s[i] ends up holding the old s[n − 1 − i]; return nothing; O(1) extra memory.",
    constraints: "n ≤ 10⁵ printable ASCII characters: O(n) time is easy; the rule that binds is O(1) extra space.",
    example: "[d, e, l, h, i] → [i, h, l, e, d].",
    brute: "Copy the characters in reverse order into a second array and copy them back: O(n) time, but O(n) extra space.",
    bottleneck: "The copy is unnecessary: the two characters that must trade places, s[i] and s[n − 1 − i], are known in advance, so swap them directly.",
    invariant: "Outside s[left..right] every character is final, and the middle is untouched. It breaks if the loop runs past the middle (pairs are swapped back) or if a swap loses s[left] for lack of a temporary."
  },
  hints: {
    h1: `<p>Where must the first character end up, and which character takes its place? Can both moves happen in one step?</p>`,
    h2: `<p>Keep two indices: <code>left</code> at the start and <code>right</code> at the end. Everything outside <code>s[left..right]</code> is already in its final place.</p>`,
    idea: `<p>While <code>left &lt; right</code>: swap <code>s[left]</code> and <code>s[right]</code> through a temporary variable, then move <code>left</code> forward and <code>right</code> back. Stop when they meet in the middle, after ⌊n / 2⌋ swaps.</p>`
  },
  steps: [
    { label: "Pair up the ends", html: `<p>Start with <code>left = 0</code> and <code>right = s.length − 1</code>. These two positions must trade characters.</p>` },
    { label: "Swap through a temporary", html: `<p><code>char tmp = s[left]; s[left] = s[right]; s[right] = tmp;</code>. The temporary keeps the old <code>s[left]</code>, which the second line overwrites.</p>` },
    { label: "Move inward and stop at the middle", html: `<p>Then <code>left++</code> and <code>right--</code>, and continue while <code>left &lt; right</code>. For an odd length the middle character is never touched, which is right, because it maps to itself.</p>` },
    { label: "Change the array, not the variable", html: `<p>The caller and the method share one array. Writing into <code>s[i]</code> changes that shared array. Assigning <code>s = somethingElse</code> inside the method changes only the method's own copy of the reference, and the caller never sees it.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Before each iteration, <code>left + right = n − 1</code>; every position <code>i &lt; left</code> and every position <code>i &gt; right</code> already holds the original character from position <code>n − 1 − i</code>; and <code>s[left..right]</code> still holds its original characters.</p>
<p><b>Initialisation.</b> With <code>left = 0</code> and <code>right = n − 1</code>, both outer parts are empty and the middle is the whole, untouched array.</p>
<p><b>Maintenance.</b> The swap moves the original <code>s[right]</code>, which is the original character from position <code>n − 1 − left</code>, to position <code>left</code>, and the original <code>s[left]</code> to position <code>right</code>. Both positions are now final. Moving both indices inward keeps <code>left + right = n − 1</code> and shrinks the untouched middle by two.</p>
<p><b>Termination.</b> The loop stops when <code>left ≥ right</code>. If <code>left == right</code> (odd n), that position is its own mirror, since <code>n − 1 − left = left</code>, so its original character is already correct. If <code>left &gt; right</code> (even n), the middle is empty. Every position holds its mirrored character, after exactly ⌊n / 2⌋ swaps.</p>`,
  complexity: `<p><b>Time.</b> ⌊n / 2⌋ iterations, each with two reads, two writes and two index updates: O(n), and every character is written exactly once (except the middle one, which is not written at all).</p>
<p><b>Space.</b> One <code>char</code> temporary and two <code>int</code> indices: O(1).</p>
<p><b>The alternatives.</b> A reversed copy costs a second <code>char[]</code> of n elements. Building the reversed text with <code>String +=</code> is worse: every <code>+=</code> creates a new <code>String</code> and copies everything so far, so n appends copy about n²/2 characters, which is 5·10⁹ for n = 10⁵. <code>StringBuilder.reverse()</code> is O(n) but still works on a copy.</p>`,
  traceNote: `<p>Each row is one swap. Characters outside the two indices are final: after the first row <code>s</code> and <code>d</code> have traded places, then <code>t</code> and <code>e</code>, and so on. "stressed" has even length, so all four pairs are swapped, no character is left in the middle, and the last row spells "desserts".</p>`,
  wrong: [
    {
      id: "w1", label: "Swapping all the way to the end", defect: "off-by-one",
      code: "class Solution {\n    public void reverseString(char[] s) {\n        int n = s.length;\n        for (int i = 0; i < n; i++) {           // should stop at the middle: i < n / 2\n            char tmp = s[i];\n            s[i] = s[n - 1 - i];\n            s[n - 1 - i] = tmp;\n        }\n    }\n}\n",
      why: `<p>Each pair must be swapped once. This loop visits every index, so after the middle it meets the same pairs again from the other side and swaps them back. On <code>["a", "b"]</code> the first iteration gives <code>["b", "a"]</code> and the second restores <code>["a", "b"]</code>. The bound has to be <code>i &lt; n / 2</code>, or <code>left &lt; right</code> with two indices.</p>`,
      test: { a: [["a", "b"]], e: ["b", "a"] }
    },
    {
      id: "w2", label: "Swapping without a temporary", defect: "update-order",
      find: "            char tmp = s[left];                      // save before overwriting\n            s[left] = s[right];\n            s[right] = tmp;\n",
      replace: "            s[left] = s[right];                      // the old s[left] is lost here\n            s[right] = s[left];\n",
      why: `<p>The first assignment overwrites <code>s[left]</code> before its value has been saved, so the second assignment copies the new value back. On <code>["a", "b"]</code> the result is <code>["b", "b"]</code>. Before every overwrite, ask which value you still need; here it is the old <code>s[left]</code>, so it goes into a temporary first.</p>`,
      test: { a: [["a", "b"]], e: ["b", "a"] }, stress: true
    },
    {
      id: "w3", label: "Reversing into a new array and reassigning the parameter", defect: "state-leak",
      code: "class Solution {\n    public void reverseString(char[] s) {\n        char[] reversed = new char[s.length];\n        for (int i = 0; i < s.length; i++) reversed[i] = s[s.length - 1 - i];\n        s = reversed;                            // changes only the local variable s\n    }\n}\n",
      why: `<p>Java passes the reference to the array by value. Inside the method, <code>s = reversed</code> points the local variable at the new array, but the caller still holds a reference to the original, which was never changed. On <code>["a", "b"]</code> the caller still sees <code>["a", "b"]</code>. To change what the caller sees, write into the elements of the array it gave you. (The copy also breaks the O(1) space rule.)</p>`,
      test: { a: [["a", "b"]], e: ["b", "a"] }
    }
  ],
  variations: [
    `<p><b>Reverse String II (LeetCode 541).</b> Reverse the first k characters of every block of 2k: the same swap loop, run on the range from <code>i</code> to <code>min(i + k, n) − 1</code> for each block start <code>i</code>.</p>`,
    `<p><b>Reverse Words in a String III (LeetCode 557).</b> Reverse each word separately: find each word's range in a <code>char[]</code> from <code>toCharArray()</code> and run the same two-pointer reversal inside it.</p>`,
    `<p><b>A String instead of a char[].</b> A Java <code>String</code> is immutable, so it cannot be reversed in place. Reverse its <code>toCharArray()</code> and build a new <code>String</code>, or call <code>new StringBuilder(str).reverse().toString()</code>; both take O(n) time and O(n) space.</p>`,
    `<p><b>Rotate Array (LeetCode 189).</b> Rotating right by k is three reversals: the whole array, then the first k elements, then the rest.</p>`
  ],
  explain: `<p>"The method gets a char array and must reverse it in place, with constant extra memory, and it returns nothing, so the caller reads the same array afterwards. Position i must end up with the character from position n minus 1 minus i. I'll use two pointers, left at the start and right at the end. While left is less than right, I swap the two characters through a temporary, because the first assignment would otherwise destroy the value I still need, and then I move both pointers inward. The invariant is that everything outside left to right is already final and the middle is untouched. I stop at the middle; going further would swap every pair back. For an odd length the middle character stays where it is. That's n over 2 swaps, O(n) time, O(1) space. I'd test one character, two characters, odd and even lengths, and a palindrome. One Java point: assigning a new array to s inside the method wouldn't change the caller's array; I have to write into the elements."</p>`,
  followups: [
    { q: "What changes if the input is a String instead of a char[]?", a: "A String is immutable, so it cannot be reversed in place. Use toCharArray(), reverse that array, and build a new String from it, or call new StringBuilder(s).reverse().toString(). Both are O(n) time and O(n) space." },
    { q: "Why not build the result with String +=?", a: "Each += creates a new String and copies everything built so far, so n appends copy about n²/2 characters: O(n²) time. A StringBuilder appends in amortised O(1) because it grows its buffer by doubling." }
  ],
  insight: {
    trigger: "Reverse or mirror an array or string in place.",
    technique: "Two pointers from both ends, swapping through a temporary until they meet.",
    invariant: "Everything outside s[left..right] is final; the middle is still original.",
    trap: "Looping past the middle (every pair is swapped back), and reassigning the parameter instead of changing the array."
  },
  related: ["P0189", "P0027", "P0392"]
};
