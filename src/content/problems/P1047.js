export default {
  id: "P1047",
  source: "LeetCode 1047",
  site: "leetcode",
  num: 1047,
  title: "Remove All Adjacent Duplicates In String",
  url: "https://leetcode.com/problems/remove-all-adjacent-duplicates-in-string/",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["stack", "complexity"],
  module: "m03",

  contract: `<p>You get a string <code>s</code> of lowercase English letters. One removal deletes two neighbouring letters that are equal. Keep making removals until no two neighbouring letters are equal, then return what is left (it may be the empty string). The order in which you remove pairs does not change the final string.</p>`,
  clarify: [
    { q: "Does the order of the removals matter?", a: "No. Every order ends at the same string, so you may pick the most convenient order: always cancel at the right end of what you have kept." },
    { q: "Do three equal letters in a row all disappear?", a: "No. A removal takes exactly two letters, so \"aaa\" becomes \"a\" and \"aaaa\" becomes the empty string." },
    { q: "Can the answer be empty?", a: "Yes. Return the empty string, not null." },
    { q: "Which characters can appear?", a: "Only the lowercase letters a to z, and the string has at least one letter." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 10⁵ · <code>s</code> contains only lowercase English letters</p>`,
  target: `<p>With n up to 10⁵, a method that rescans the string after every removal can need up to n/2 rounds of O(n) work, about 5·10⁹ steps: too slow. Aim for O(n), a single pass in which every letter is handled a constant number of times. The answer can be n letters long, so O(n) space for the output cannot be avoided.</p>`,
  handExample: {
    input: "s = \"mississippi\"",
    answer: "m",
    accept: ["m", "\"m\""],
    explain: `<p>Keep the survivors on a stack: <code>m</code>, <code>mi</code>, <code>mis</code>, then the second <code>s</code> cancels (<code>mi</code>), the next <code>i</code> cancels (<code>m</code>), <code>ms</code>, the <code>s</code> cancels (<code>m</code>), <code>mi</code>, <code>mip</code>, the second <code>p</code> cancels (<code>mi</code>) and the last <code>i</code> cancels. Only <code>m</code> is left.</p>`
  },
  six: {
    contract: "Delete pairs of equal neighbouring letters until none remain; return what is left, possibly empty. The result does not depend on the order of the removals.",
    constraints: "n ≤ 10⁵ lowercase letters, so O(n) is the target; rescanning after each removal is O(n²).",
    example: "mississippi → m (each removal exposes the next pair, so the letters cancel in cascades).",
    brute: "Find the first pair of equal neighbours, delete it, rescan from the start, and repeat: up to n/2 deletions, each with an O(n) scan, so O(n²) time and O(n) space.",
    bottleneck: "After a deletion the brute force rescans letters it has already checked. Only the two letters on either side of the gap can newly become neighbours.",
    invariant: "What has been kept is already fully reduced, so the next letter can only cancel with the last kept letter (the top of the stack). It breaks if you compare with the previous letter of the input instead (abba)."
  },
  hints: {
    h1: `<p>When a pair disappears, which two letters become neighbours? Do you ever need to look further back than that?</p>`,
    h2: `<p>Keep the letters that have survived so far, already fully reduced. When the next letter arrives, the only pair it can form is with the last letter you kept.</p>`,
    idea: `<p>Use a <code>StringBuilder</code> as a stack. For each letter: if it equals the last kept letter, remove that letter with <code>setLength(length − 1)</code> (pop); otherwise append it (push). The builder's contents at the end are the answer.</p>`
  },
  steps: [
    { label: "Keep the survivors", html: `<p>Scan <code>s</code> once from left to right. Keep the letters that have survived so far in a <code>StringBuilder</code> called <code>kept</code>; its last letter is the top of a stack.</p>` },
    { label: "Pop or push the next letter", html: `<p>For the next letter <code>c</code>: if <code>kept</code> is not empty and its last letter equals <code>c</code>, the two cancel, so shorten <code>kept</code> by one with <code>kept.setLength(last)</code>. Otherwise append <code>c</code>. A cascade such as <code>abccba</code> unfolds over several letters, one pop per letter.</p>` },
    { label: "Return what is left", html: `<p>After the last letter, <code>kept</code> has no two equal neighbours. Return <code>kept.toString()</code>, which may be the empty string.</p>` },
    { label: "Count the total work", html: `<p>Every letter is appended once and removed at most once, so the whole scan makes at most 2n stack operations. The appends are cheap on average because the builder's buffer doubles when it fills (the amortised argument in the complexity section).</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After reading <code>s[0..i)</code>, the string <code>kept</code> (1) has no two equal neighbours and (2) can be reached from <code>s[0..i)</code> by a sequence of removals.</p>
<p><b>Initialisation.</b> Before the first letter, <code>kept</code> is empty: it has no neighbours at all and is reached by zero removals.</p>
<p><b>Maintenance.</b> Read <code>c = s[i]</code>; then <code>s[0..i]</code> can be reduced to <code>kept + c</code>. Because <code>kept</code> has no equal neighbours, the only pair that <code>kept + c</code> can contain is its last two letters. If the last kept letter equals <code>c</code>, removing that pair leaves <code>kept</code> without its last letter: one more removal, and a prefix of a string without equal neighbours has none either. Otherwise <code>kept + c</code> already has no equal neighbours. Both parts of the invariant hold for <code>i + 1</code>.</p>
<p><b>Termination.</b> After the last letter, <code>kept</code> can be reached from <code>s</code> by removals and no further removal is possible. The final string is unique whatever the order of removals (the problem guarantees it), so <code>kept</code> is the answer.</p>`,
  complexity: `<p><b>Time.</b> The loop runs n times. In each iteration <code>charAt</code> and <code>setLength</code> (shrinking only moves the length, nothing is copied) are O(1). <code>append</code> is O(1) amortised: when the buffer is full, Java allocates about twice the capacity (old × 2 + 2) and copies the letters. <i>Aggregate method:</i> a copy happens only when the length passes the capacity, at sizes 16, 34, 70, …, and each size is about half of the next, so all the copies together move fewer letters than the final capacity, which is at most about 2n. <i>Potential method:</i> take Φ = 2 × max(0, length − capacity / 2), which starts at 0 and is never negative. An ordinary append costs 1 and raises Φ by at most 2; a pop costs 1 and never raises Φ; an append into a full buffer of m letters costs m + 1 for the copy but drops Φ from m to 0. Every operation therefore costs at most 3 amortised, and with <code>toString()</code> (one O(n) copy) the total is O(n).</p>
<p><b>Space.</b> The builder holds at most n letters and the returned <code>String</code> is a copy, so O(n), all of it for the output. The rescanning brute force is O(n²) time, because each of up to n/2 deletions is followed by a scan of up to n letters.</p>`,
  traceNote: `<p>Read the <code>top before</code> column: a pop happens only when the incoming letter equals the last kept letter. When <code>xx</code> cancels, the two <code>z</code> letters become neighbours, and the next row pops the <code>z</code> that was kept earlier.</p>`,
  wrong: [
    {
      id: "w1", label: "Replaying the removals literally", defect: "too-slow",
      code: "class Solution {\n    public String removeDuplicates(String s) {\n        String before;\n        do {                                          // remove every visible pair, then look again\n            before = s;\n            for (char c = 'a'; c <= 'z'; c++) s = s.replace(\"\" + c + c, \"\");\n        } while (!s.equals(before));\n        return s;\n    }\n}\n",
      why: `<p>Each round scans the whole string 26 times but may remove only one pair. On a word followed by its reverse, only the innermost pair is visible at a time, so the loop runs n/2 rounds of O(26n) work: O(n²). The stack never looks at a letter again once it has been pushed or popped.</p>`,
      perf: 1
    },
    {
      id: "w2", label: "Reading an ArrayDeque stack in iteration order", defect: "collection-trap",
      code: "import java.util.*;\n\nclass Solution {\n    public String removeDuplicates(String s) {\n        ArrayDeque<Character> stack = new ArrayDeque<>();\n        for (char c : s.toCharArray()) {\n            if (!stack.isEmpty() && stack.peek() == c) stack.pop();\n            else stack.push(c);\n        }\n        StringBuilder sb = new StringBuilder();\n        for (char c : stack) sb.append(c);            // iterates from the top of the stack down\n        return sb.toString();\n    }\n}\n",
      why: `<p><code>push</code> adds at the front of an <code>ArrayDeque</code>, and its iterator also starts at the front, so the loop reads the stack from the top down and the survivors come out reversed. (<code>java.util.Stack</code> iterates from the bottom, so swapping <code>Stack</code> for <code>ArrayDeque</code> silently changes the order.) Walk it with <code>descendingIterator()</code>, or use the <code>StringBuilder</code> itself as the stack.</p>`,
      test: { a: ["ab"], e: "ab" }
    },
    {
      id: "w3", label: "Comparing with the previous input letter", defect: "invariant",
      code: "class Solution {\n    public String removeDuplicates(String s) {\n        StringBuilder kept = new StringBuilder();\n        for (int i = 0; i < s.length(); i++) {\n            if (i + 1 < s.length() && s.charAt(i) == s.charAt(i + 1)) {\n                i++;                                  // skip both letters of the pair\n            } else {\n                kept.append(s.charAt(i));\n            }\n        }\n        return kept.toString();\n    }\n}\n",
      why: `<p>This removes pairs that are neighbours in the <i>input</i>, but every removal creates new neighbours: after <code>bb</code> goes, the two <code>a</code> letters of <code>abba</code> meet. The comparison must be with the last letter that <i>survived</i> (the top of the stack), not with the next letter of <code>s</code>.</p>`,
      test: { a: ["abba"], e: "" }, stress: true
    }
  ],
  variations: [
    `<p><b>Remove All Adjacent Duplicates in String II (LeetCode 1209):</b> k equal neighbours vanish together. The stack holds (letter, count) pairs; an incoming letter that matches the top increases its count, and the entry is popped when the count reaches k.</p>`,
    `<p><b>Backspace String Compare (LeetCode 844):</b> each <code>#</code> pops the stack. For O(1) extra space, walk both strings from the end with two pointers and skip the characters that a later <code>#</code> deletes.</p>`,
    `<p><b>Make The String Great (LeetCode 1544):</b> the same stack, but a pair cancels when it is one letter in two different cases, such as <code>a</code> and <code>A</code>.</p>`,
    `<p><b>Removing Stars From a String (LeetCode 2390):</b> each <code>*</code> deletes the nearest kept letter to its left, which is exactly a pop.</p>`
  ],
  explain: `<p>"First I asked whether I really need to replay the removals. Replaying them means rescanning after every deletion, and that's quadratic for a hundred thousand letters. The observation that saves me is that when a pair disappears, only the letters on either side of the gap can become neighbours. So I scan once and keep the survivors in a StringBuilder that I use as a stack. If the next letter equals the last kept letter, they cancel and I pop; otherwise I push. The invariant is that what I've kept is already fully reduced, so the only new pair can be the top with the incoming letter. Every letter is pushed once and popped at most once, so the scan is O(n), and the appends are amortised O(1) because the builder doubles its buffer when it fills. Space is O(n) for the result. I'd test abba, which collapses to the empty string, aaa, which leaves one letter, and a string with no pairs at all."</p>`,
  followups: [
    { q: "What if k equal neighbours had to vanish together instead of two?", a: "Keep a stack of (letter, run length). A matching letter increases the top's count and the entry is popped when the count reaches k; any other letter pushes (letter, 1). It is still O(n) time and O(n) space." },
    { q: "Why is StringBuilder.append O(1) if it sometimes copies the whole buffer?", a: "It is O(1) amortised, not in the worst case. The buffer roughly doubles when it fills, so a copy of m letters only happens after about m/2 cheap appends since the last copy. Over n appends the copies add up to less than 2n letters." }
  ],
  insight: {
    trigger: "Neighbouring pairs cancel and cancelling exposes new pairs (letters, brackets, backspaces, collisions).",
    technique: "One pass with a stack of survivors; a StringBuilder works as the stack.",
    invariant: "What is kept is fully reduced, so only the incoming letter and the top can cancel.",
    trap: "Replaying the removals rescans the string (O(n²)); iterating an ArrayDeque stack runs from the top, which reverses the output."
  },
  related: ["P0020", "P0394", "P0739"]
};
