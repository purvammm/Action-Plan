export default {
  id: "P0020",
  source: "LeetCode 20",
  site: "leetcode",
  num: 20,
  title: "Valid Parentheses",
  url: "https://leetcode.com/problems/valid-parentheses/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["stack"],
  module: "m11",
  seenInGuide: true,

  contract: `<p>You get a string <code>s</code> made only of the six characters <code>( ) [ ] { }</code>. Return <code>true</code> if the brackets are properly matched: every closing bracket closes an earlier opening bracket of the same kind, the most recently opened bracket is always the first to be closed, and no opening bracket is left unclosed. Otherwise return <code>false</code>.</p>`,
  clarify: [
    { q: "Can the string contain anything other than the six bracket characters?", a: "No. If it could (letters in an expression, say), we would simply skip those characters." },
    { q: "Is \"([)]\" valid? Each kind is opened and closed once.", a: "No. The square bracket was opened after the round one, so it must be closed first. Matching counts is not enough; the order matters." },
    { q: "Can the string start with a closing bracket?", a: "Yes, and then it is invalid at once: that bracket closes nothing." },
    { q: "Can the string be empty?", a: "No, the length is at least 1. An empty string would count as valid, since nothing is left open." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 10⁴ · <code>s</code> contains only <code>( ) [ ] { }</code></p>`,
  target: `<p>n = 10⁴ allows anything up to O(n²) on paper, but the natural method is a single O(n) pass. A method that repeatedly deletes adjacent pairs like <code>()</code> is O(n²) in the worst case: a deeply nested string of 10⁴ characters needs about 5000 rounds over a string of up to 10⁴ characters, around 10⁸ character steps, which still fits at this size but would not at 10⁶. Aim for O(n) time and O(n) space.</p>`,
  handExample: {
    input: "s = \"{[(])}\"",
    answer: "false",
    accept: ["false"],
    explain: `<p>Read from the left. After <code>{[(</code> the innermost open bracket is <code>(</code>, so the next closing bracket must be <code>)</code>. It is <code>]</code>, which closes the wrong bracket, so the string is invalid at index 3, even though every kind is opened and closed exactly once.</p>`
  },
  six: {
    contract: "Brackets of three kinds must match by kind and close in reverse order of opening, with nothing left open; return true or false.",
    constraints: "n ≤ 10⁴ characters, only brackets: one O(n) pass with O(n) extra space.",
    example: "\"([]{})\" → true; \"([)]\" → false (crossed); \"(\" → false (left open).",
    brute: "Delete adjacent matching pairs \"()\", \"[]\", \"{}\" until none is left; valid if the string ends empty. Each round is O(n) and up to n/2 rounds: O(n²).",
    bottleneck: "Each round rescans the whole string to find the innermost pair. A left-to-right scan always knows the innermost open bracket, if it keeps the open brackets on a stack.",
    invariant: "The stack holds, innermost on top, the closing brackets still owed. It breaks if you count each kind separately (\"([)]\"), pop an empty stack (\")\"), or forget that brackets may still be open at the end (\"(\")."
  },
  hints: {
    h1: `<p>When a closing bracket arrives, which earlier opening bracket must it close? Think about what "the most recently opened is closed first" means for the data structure you need.</p>`,
    h2: `<p>Scan from the left and keep the brackets that are still open on a stack, innermost on top. A closing bracket is fine only if the top is its partner. What are the three ways the string can fail?</p>`,
    idea: `<p>For an opening bracket, push the closing bracket it needs. For a closing bracket, the stack must be non-empty and its top must equal this character; pop it, or return <code>false</code>. After the loop, the string is valid exactly when the stack is empty.</p>`
  },
  steps: [
    { label: "Push what each opener needs", html: `<p>For <code>(</code>, <code>[</code> and <code>{</code>, push <code>)</code>, <code>]</code> and <code>}</code> respectively onto an <code>ArrayDeque&lt;Character&gt;</code>. Storing the expected closer, rather than the opener, makes the later check a single comparison.</p>` },
    { label: "Check each closer against the top", html: `<p>For a closing bracket, fail if the stack is empty (it closes nothing) or if the popped character differs from it (it closes the wrong bracket). <code>c</code> is a <code>char</code>, so the <code>Character</code> from the stack is unboxed and compared by value.</p>` },
    { label: "Nothing may be left open", html: `<p>After the loop, return <code>expected.isEmpty()</code>. A string such as <code>"(("</code> never triggers a mismatch, so this final check is what rejects it.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After reading <code>s[0..i)</code> without returning, the stack holds, from top to bottom, the closers needed by the brackets that are still open, innermost first, and every closing bracket so far was paired with the innermost bracket open at its moment.</p>
<p><b>Maintenance.</b> An opening bracket becomes the new innermost open bracket, and its closer goes on top. A closing bracket that equals the top closes the innermost bracket, which is exactly what the ordering rule demands; popping leaves the next one on top.</p>
<p><b>If it returns false, the string is invalid.</b> Either a closer met an empty stack, so it has no opening partner at all; or it differed from the top, but in any valid string the innermost open bracket must be closed before anything opened earlier, so the next closer must match it; or the scan ended with brackets still open.</p>
<p><b>If it returns true, the string is valid.</b> Pair each closer with the opener whose closer it popped. The pairs have matching kinds, every opener was popped because the stack ended empty, and a bracket is only popped after every bracket opened later has already been popped, so the pairs nest properly.</p>`,
  complexity: `<p><b>Time:</b> each character is handled once; it is pushed at most once and popped at most once, and <code>ArrayDeque.push</code>, <code>pop</code> and <code>isEmpty</code> are O(1) (push is amortised, because the backing array doubles when full). Total O(n).</p>
<p><b>Space:</b> O(n) in the worst case, when every bracket is an opener. The stack stores references to <code>Character</code> objects; Java caches the values 0 to 127, so the three closers are shared objects and no new ones are created. A <code>char[]</code> with a top index would avoid boxing entirely.</p>`,
  traceNote: `<p>Each row is one character. The last column is the stack of closers still owed, top first. The two pops after <code>]</code> and <code>}</code> each leave <code>)</code> on top again, because the round bracket opened first is the outermost one and is closed last.</p>`,
  wrong: [
    {
      id: "w1", label: "Counting each kind separately", defect: "wrong-technique",
      code: "class Solution {\n    public boolean isValid(String s) {\n        int round = 0, square = 0, curly = 0;\n        for (char c : s.toCharArray()) {\n            switch (c) {\n                case '(' -> round++;\n                case ')' -> round--;\n                case '[' -> square++;\n                case ']' -> square--;\n                case '{' -> curly++;\n                default -> curly--;\n            }\n            if (round < 0 || square < 0 || curly < 0) return false;   // a closer with nothing open\n        }\n        return round == 0 && square == 0 && curly == 0;\n    }\n}\n",
      why: `<p>Three counters check that each kind is balanced, and that is all they can check. In <code>"([)]"</code> every counter goes up and back to 0 without becoming negative, so this version says <code>true</code>, but the square bracket is closed after the round one that was opened before it. With several kinds, the order of opening matters, and a counter forgets it; a stack remembers it.</p>`,
      test: { a: ["([)]"], e: false }, stress: true
    },
    {
      id: "w2", label: "Forgetting the brackets still open", defect: "edge-case",
      find: "        return expected.isEmpty();                              // every opened bracket was closed",
      replace: "        return true;                                            // forgets brackets still open",
      why: `<p>Every check inside the loop is about closing brackets, so a string with no closing brackets at all, such as <code>"("</code>, passes the loop untouched. Returning <code>true</code> after the loop accepts it. The stack must be empty at the end, because each entry left on it is an opened bracket that was never closed.</p>`,
      test: { a: ["("], e: false }
    },
    {
      id: "w3", label: "Popping without checking for an empty stack", defect: "edge-case",
      find: "                    if (expected.isEmpty() || expected.pop() != c) return false;",
      replace: "                    if (expected.pop() != c) return false;           // pops without checking",
      why: `<p>A closing bracket can arrive when nothing is open, for example at the very start of <code>"]"</code>. <code>ArrayDeque.pop()</code> on an empty deque throws <code>NoSuchElementException</code>, so this version crashes instead of returning <code>false</code>. Using <code>poll()</code> instead is no better here: it returns <code>null</code>, and comparing that <code>null</code> with a <code>char</code> unboxes it and throws a <code>NullPointerException</code>. Check <code>isEmpty()</code> first; <code>||</code> stops before the pop.</p>`,
      test: { a: ["]"], e: false }
    }
  ],
  variations: [
    `<p><b>Only one kind of bracket:</b> a single counter is enough: add 1 for <code>(</code>, subtract 1 for <code>)</code>, fail if it goes below 0, and require 0 at the end. The stack is needed only because several kinds can cross.</p>`,
    `<p><b>Minimum Remove to Make Valid Parentheses (LeetCode 1249):</b> push the <i>indices</i> of unmatched <code>(</code>, mark every <code>)</code> that finds the stack empty, and at the end also mark the indices still on the stack; build the answer without the marked characters.</p>`,
    `<p><b>Longest Valid Parentheses (LeetCode 32):</b> push indices with a base index of −1 on the stack. When a <code>)</code> empties the stack, push its index as the new base; otherwise the current valid run has length <code>i − stack.peek()</code>.</p>`,
    `<p><b>Matching tags:</b> checking that HTML or XML tags are nested properly is the same algorithm with tag names instead of characters: push each opening tag's name and compare it with each closing tag.</p>`
  ],
  explain: `<p>"First I checked whether counting works, and it doesn't: in round, square, round-close, square-close every kind is balanced, but the brackets cross. The rule is that the most recently opened bracket must be closed first, which is exactly what a stack gives me. I scan left to right. For an opening bracket I push the closing bracket it needs. For a closing bracket I need the stack to be non-empty and its top to be this exact character; then I pop, otherwise I return false straight away. At the end I return whether the stack is empty, because anything left on it was opened and never closed. The invariant is that the stack holds the closers still owed, innermost on top. Each character is pushed and popped at most once, so it's O(n) time and O(n) space in the worst case, when everything is an opener. I'd test a crossed string, a string that starts with a closer, and one that only opens."</p>`,
  followups: [
    { q: "What if the string could also contain letters and digits, as in an expression?", a: "Ignore every character that is not a bracket; the stack logic does not change. It is still O(n) time and O(depth) space." },
    { q: "Could you do it in O(1) extra space?", a: "With only one kind of bracket, yes: a counter. With several kinds you need to remember the order of the open kinds, which can take Θ(n) information, so some O(n) memory is unavoidable in general. If you may modify the input, you can reuse the char array itself as the stack." }
  ],
  insight: {
    trigger: "Pairs that must nest: brackets, tags, matching start and end events; the most recently opened must be closed first.",
    technique: "A stack of the closers still owed: push on open; on close, check the top and pop; valid only if the stack ends empty.",
    invariant: "The stack holds the closers still needed by the open brackets, innermost on top.",
    trap: "Counting each kind separately (misses \"([)]\"), popping an empty stack, and forgetting the final isEmpty check."
  },
  related: ["P0022", "P1047", "P0394", "P0071"]
};
