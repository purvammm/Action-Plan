export default {
  id: "P0022",
  source: "LeetCode 22",
  site: "leetcode",
  num: 22,
  title: "Generate Parentheses",
  url: "https://leetcode.com/problems/generate-parentheses/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["backtracking", "strings"],
  module: "m17",

  contract: `<p>Given n, return every well-formed string made of n opening brackets <code>(</code> and n closing brackets <code>)</code>. A string is well-formed when every <code>)</code> closes an earlier <code>(</code> that is still open: reading from the left, no prefix has more closing than opening brackets, and the two counts are equal at the end. Each string appears once, in any order.</p>`,
  clarify: [
    { q: "What exactly counts as well-formed?", a: "Every ')' must close an earlier '(' that is still open. Equivalently, no prefix has more ')' than '(', and the totals are equal. \")(\" fails at its first character." },
    { q: "Does the order of the answer matter?", a: "No, any order is accepted, as long as each string appears once." },
    { q: "How many strings are there?", a: "The Catalan numbers: 1, 2, 5, 14, 42, 132, 429 and 1430 for n = 1 to 8." },
    { q: "What is the range of n?", a: "1 ≤ n ≤ 8." }
  ],
  constraints: `<p>1 ≤ n ≤ 8</p>`,
  target: `<p>The answer has at most 1430 strings of 16 characters, about 2.3·10⁴ characters. Generating all 2¹⁶ = 65 536 bracket strings for n = 8 and filtering them costs about 10⁶ character checks, which also passes at this size. Backtracking does better in a way that matters as n grows: it only ever builds valid prefixes, so its work is proportional to the output instead of to 4ⁿ.</p>`,
  handExample: {
    input: "n = 3. List the well-formed strings in dictionary order, with ( before ).",
    answer: "((())), (()()), (())(), ()(()), ()()()",
    accept: ["((())), (()()), (())(), ()(()), ()()()", "[((())), (()()), (())(), ()(()), ()()()]", "[\"((()))\",\"(()())\",\"(())()\",\"()(())\",\"()()()\"]"],
    explain: `<p>Group the strings by where the first <code>(</code> is closed. Closed at the end, it wraps two pairs, which can be <code>(())</code> or <code>()()</code>: that gives <code>((()))</code> and <code>(()())</code>. Closed after one pair inside: <code>(())()</code>. Closed at once, it is followed by two pairs: <code>()(())</code> and <code>()()()</code>. Five strings, the Catalan number for n = 3.</p>`
  },
  six: {
    contract: "All well-formed strings of n pairs of brackets, each once, in any order.",
    constraints: "n ≤ 8: at most 1430 strings of 16 characters; the goal is work proportional to the output.",
    example: "n = 3 → ((())), (()()), (())(), ()(()), ()()().",
    brute: "Generate all 2²ⁿ bracket strings and keep the balanced ones: 65 536 strings for n = 8, each checked in O(n).",
    bottleneck: "Most of those strings go wrong early, for example with a ')' in the first place, and the brute force still builds all their endings. Checking two counters while building never creates an invalid prefix.",
    invariant: "close ≤ open ≤ n holds for the prefix in every call, and every such prefix can be completed. It breaks with close < n instead of close < open, or if the appended bracket is not removed after the recursive call."
  },
  hints: {
    h1: `<p>Build the string one character at a time. At any moment, when may you add <code>(</code>, and when may you add <code>)</code>?</p>`,
    h2: `<p>Count the opening and closing brackets so far. <code>(</code> is allowed while open &lt; n; <code>)</code> is allowed only while close &lt; open, so that it has an open bracket to close. Can every prefix that obeys both rules still be finished?</p>`,
    idea: `<p><code>backtrack(sb, open, close)</code>: if <code>sb</code> has 2n characters, record it. If open &lt; n, append <code>(</code>, recurse with open + 1, delete it. If close &lt; open, append <code>)</code>, recurse with close + 1, delete it.</p>`
  },
  steps: [
    { label: "Choose one bracket at a time", html: `<p>Each call decides the next character, so the decision tree has at most two children per node: one for <code>(</code> and one for <code>)</code>. A <code>StringBuilder</code> holds the prefix; append to choose, <code>deleteCharAt</code> to un-choose.</p>` },
    { label: "Allow ( while some remain", html: `<p>An opening bracket is allowed while fewer than n have been used. It can always be closed later.</p>` },
    { label: "Allow ) only when it closes something", html: `<p>A closing bracket is allowed only while close &lt; open: there must be an opening bracket that is still unmatched. This rule is what keeps every prefix valid.</p>` },
    { label: "Record at length 2n", html: `<p>When the prefix has 2n characters, both counts equal n, so the string is complete and valid: record <code>sb.toString()</code>, which copies it, and return.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> In every call the prefix has open opening and close closing brackets with close ≤ open ≤ n. It holds for the empty prefix, the <code>(</code> branch is taken only when open &lt; n, and the <code>)</code> branch only when close &lt; open. The <code>deleteCharAt</code> after each branch restores the prefix, so the next branch starts from the same state.</p>
<p><b>Only well-formed strings are recorded.</b> At length 2n, open + close = 2n with close ≤ open ≤ n, so open = close = n. The invariant held for every prefix along the way, so no prefix had more <code>)</code> than <code>(</code>: the string is well-formed.</p>
<p><b>Every well-formed string is recorded once.</b> Every prefix of a well-formed string satisfies close ≤ open ≤ n, so at each step its next character is allowed and the search follows that branch. Two different strings first differ at some position, where they take different branches, so each is produced by exactly one path.</p>
<p><b>No wasted work.</b> Every prefix with close ≤ open ≤ n can be completed, for example by n − open opening brackets and then n − close closing ones, so every call lies on the path of at least one answer.</p>`,
  complexity: `<p><b>Time:</b> the calls are exactly the valid prefixes. Each of them lies on the path of some answer, and each answer has 2n + 1 prefixes, so there are at most (2n + 1)·C(n) calls, where C(n) is the n-th Catalan number, about 4ⁿ / (n^1.5 √π). Recording an answer costs O(n) for <code>toString</code>. In total O(n·C(n)): for n = 8, 1430 answers of 16 characters.</p>
<p><b>Space:</b> the recursion is 2n + 1 calls deep and the builder holds at most 2n characters: O(n) beyond the output. <code>append</code> and <code>deleteCharAt</code> at the end of a <code>StringBuilder</code> are O(1).</p>`,
  traceNote: `<p>One row per call, that is, per valid prefix, with the brackets still allowed. The search always tries <code>(</code> before <code>)</code>, so <code>((()))</code> is recorded first. A prefix with three opening brackets can only continue with <code>)</code>, and a prefix whose counts are equal, such as <code>()</code>, can only continue with <code>(</code>. There are 22 valid prefixes for n = 3, and five of them are complete strings.</p>`,
  wrong: [
    {
      id: "w1", label: "Allowing ) while close < n", defect: "invariant",
      find: "        if (close < open) {                          // a ')' has an unmatched '(' to close",
      replace: "        if (close < n) {                             // any ')' while fewer than n are used",
      why: `<p>Limiting each bracket to n copies gives strings with the right counts, but not well-formed ones: a <code>)</code> may come before the <code>(</code> it should close. For n = 1 this version returns <code>()</code> and <code>)(</code>. The closing rule has to compare with the open count, so that every prefix stays valid.</p>`,
      test: { a: [1], e: ["()"] }, stress: true
    },
    {
      id: "w2", label: "Not removing the bracket after the ( branch", defect: "state-leak",
      find: "            sb.deleteCharAt(sb.length() - 1);        // un-choose\n",
      replace: "",
      why: `<p>The builder is shared by all calls. Without the deletion, the <code>(</code> branch leaves its bracket behind, and the <code>)</code> branch then appends to a prefix that is one character too long. The counters no longer describe the builder's contents. For n = 2 this records <code>(()(</code>, which is not well-formed, and misses <code>()()</code>.</p>`,
      test: { a: [2], e: ["(())", "()()"] }
    },
    {
      id: "w3", label: "Recording as soon as every ( is placed", defect: "recursion",
      find: "        if (sb.length() == 2 * n) {                  // n pairs placed: a complete string",
      replace: "        if (open == n) {                             // all ( are placed",
      why: `<p>Placing all n opening brackets does not finish the string: the closing brackets still have to follow. This base case fires too early and records prefixes such as <code>(</code> for n = 1. The string is complete only when both counts reach n, that is, at length 2n.</p>`,
      test: { a: [1], e: ["()"] }
    }
  ],
  variations: [
    `<p><b>Checking instead of generating:</b> Valid Parentheses tests whether one string is well-formed, with a counter for one kind of bracket or a stack for several kinds. The generator never needs that test, because it never builds an invalid prefix.</p>`,
    `<p><b>Repairing a string:</b> Remove Invalid Parentheses deletes the fewest brackets to make a string valid. Counting the unmatched <code>(</code> and <code>)</code> first tells the backtracking search exactly how many of each it must remove.</p>`,
    `<p><b>One character at a time, more choices:</b> Letter Combinations of a Phone Number grows a string the same way, where each digit offers three or four letters and there is no validity rule.</p>`,
    `<p><b>Building from smaller answers:</b> every well-formed string is <code>(</code> a <code>)</code> b, where a has i pairs and b has n − 1 − i pairs. Combining the lists for smaller n gives the strings without backtracking, and it also gives the count C(n) = Σ C(i)·C(n − 1 − i).</p>`
  ],
  explain: `<p>"I build the string one character at a time and only ever keep valid prefixes. I track two counts, opening and closing brackets so far. I may add an opening bracket while fewer than n are used, and a closing bracket only while there are fewer closing than opening brackets, so it always has something to close. When the string reaches length 2n, both counts are n, so it is well-formed and I record it. I use one StringBuilder: append to choose, recurse, deleteCharAt to un-choose. Every prefix that satisfies close at most open at most n can still be finished, so the search never wastes a call, and every well-formed string is reached by exactly one path. The number of answers is the Catalan number, 1430 for n equal to eight, and the work is about n times that. I'd test n equal to one, two and three, and check that every result is balanced and distinct."</p>`,
  followups: [
    { q: "How many strings are there for a given n?", a: "The n-th Catalan number, (2n choose n) / (n + 1): 5 for n = 3 and 1430 for n = 8. Splitting on the bracket that closes the first '(' gives the recurrence C(n) = Σ C(i)·C(n − 1 − i): i pairs inside it, n − 1 − i after it." },
    { q: "Can you generate them without recursion?", a: "Yes. Either build the lists bottom-up with that split, as '(' + a + ')' + b for every a with i pairs and b with n − 1 − i pairs, or simulate the search with an explicit ArrayDeque of (prefix, open, close) states." }
  ],
  insight: {
    trigger: "Generate every string or structure that must stay valid while it grows: balanced brackets, legal move sequences.",
    technique: "Backtracking with counters that encode the validity rule: add a character only if the prefix stays valid.",
    invariant: "close ≤ open ≤ n for every prefix, and every such prefix can still be completed.",
    trap: "close < n instead of close < open; forgetting deleteCharAt; recording before the string is complete."
  },
  related: ["P0020", "P0017", "P0301", "P0032"]
};
