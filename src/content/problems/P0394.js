export default {
  id: "P0394",
  source: "LeetCode 394",
  site: "leetcode",
  num: 394,
  title: "Decode String",
  url: "https://leetcode.com/problems/decode-string/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["stack", "strings"],
  module: "m09",

  contract: `<p>An encoded string uses the rule <code>k[text]</code>: the text inside the brackets is repeated exactly k times, where k is a positive integer. The text inside may itself contain encoded groups, so groups can nest, and letters outside any group stand for themselves. Given a valid encoded string <code>s</code>, return the decoded string.</p>`,
  clarify: [
    { q: "Can a count have more than one digit?", a: "Yes, counts go up to 300, so a count such as 12 must be read digit by digit before its '['." },
    { q: "Can groups nest, and can several groups sit side by side?", a: "Both. \"2[a3[b]]\" nests, \"2[a]3[b]\" has two groups on one level, and letters can appear before, between and after groups." },
    { q: "Is the input always valid?", a: "Yes: the brackets match, every '[' comes right after a count, digits appear only in counts, and no count is 0." },
    { q: "How long can the answer be?", a: "At most 10⁵ characters, although s has at most 30. The cost is driven by the output, not the input." }
  ],
  constraints: `<p>1 ≤ <code>s.length</code> ≤ 30 · <code>s</code> contains lower-case English letters, digits and the brackets <code>'['</code> <code>']'</code> · <code>s</code> is a valid encoding · every count is in [1, 300] · the decoded string has at most 10⁵ characters</p>`,
  target: `<p>The input is tiny, but the output can reach 10⁵ characters, so the target is time proportional to the output length. One left-to-right pass with stacks reaches it, and so does recursion. The real difficulty is keeping track of what belongs to which bracket.</p>`,
  handExample: {
    input: "s = \"3[r2[s]]\"",
    answer: "rssrssrss",
    accept: ["rssrssrss"],
    explain: `<p>Work from the inside out. <code>2[s]</code> is "ss", so the outer group contains "rss". Three copies of "rss" give "rssrssrss".</p>`
  },
  six: {
    contract: "Expand every k[text] into text repeated k times, with nested groups expanded first; letters outside groups stay as they are.",
    constraints: "s has at most 30 characters but the output up to 10⁵: the cost is O(output); counts up to 300 have several digits.",
    example: "\"2[a3[b]]c\" → \"abbbabbbc\".",
    brute: "Repeatedly find an innermost group (a '[' whose ']' comes before any other '['), replace it by its expansion, and start again. Correct, but every step rescans and rebuilds the whole string.",
    bottleneck: "The rescans, and the need to remember what came before each '[' until its ']' arrives: the most recent open bracket closes first, which is a stack.",
    invariant: "current is the decoded text since the innermost open '['; the stacks hold, for each open bracket, the text before it and its count. It breaks if k is not reset after a '['."
  },
  hints: {
    h1: `<p>When you meet a <code>'['</code>, you cannot finish that group until its <code>']'</code>. What do you need to remember about the text you were building before the <code>'['</code>?</p>`,
    h2: `<p>Keep two stacks: the counts of the open brackets, and the text decoded before each of them. At a <code>']'</code>, pop both. What is the decoded text of the level you return to?</p>`,
    idea: `<p>Scan once. A digit extends the count: <code>k = k * 10 + d</code>. A <code>'['</code> pushes <code>k</code> and the current builder, starts a new empty builder and resets <code>k</code> to 0. A <code>']'</code> pops the saved builder and the count and appends the current text repeated that many times; the saved builder becomes current. A letter is appended to current. At the end, current holds the answer.</p>`
  },
  steps: [
    { label: "Read the counts", html: `<p>For a digit, <code>k = k * 10 + (c - '0')</code>. Counts go up to 300, so the digits of one count arrive one at a time.</p>` },
    { label: "Open a bracket: save and restart", html: `<p>At <code>'['</code>, push <code>k</code> onto <code>counts</code> and the current builder onto <code>outer</code>. Start a fresh <code>StringBuilder</code> for the inside, and set <code>k = 0</code> so the next count starts from scratch.</p>` },
    { label: "Close a bracket: repeat and attach", html: `<p>At <code>']'</code>, pop the text that came before this bracket and append <code>current.toString().repeat(counts.pop())</code> to it. That combined builder becomes <code>current</code>: you are back on the outer level.</p>` },
    { label: "Letters, and the end", html: `<p>A letter is appended to <code>current</code>. Because the input is valid, every bracket is closed by the end, so <code>current</code> holds the whole decoded string.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After reading <code>s[0..i)</code>, suppose brackets b₁ (outermost) to b<sub>m</sub> (innermost) are open. Then <code>counts</code> holds their counts k₁ to k<sub>m</sub> and <code>outer</code> holds texts T₁ to T<sub>m</sub>, with the innermost on top. T₁ is the decoded text before b₁ on the top level, and each later T<sub>j</sub> is the decoded text inside b<sub>j−1</sub> before b<sub>j</sub>. <code>current</code> is the decoded text inside b<sub>m</sub> read so far (when m = 0, the decoded form of all of <code>s[0..i)</code>), and <code>k</code> is the value of the digits read since the last bracket or letter.</p>
<p><b>Initialisation.</b> Nothing has been read: no bracket is open, both stacks are empty, <code>current</code> is empty and <code>k = 0</code>.</p>
<p><b>Maintenance.</b> A letter belongs to the innermost level, so appending it to <code>current</code> keeps the invariant. A digit extends the count being read. A <code>'['</code> opens b<sub>m+1</sub>: the text before it on the current level is <code>current</code>, so pushing it gives T<sub>m+1</sub>; the count just read is k<sub>m+1</sub>; the new level starts empty and the next count starts at 0. A <code>']'</code> closes b<sub>m</sub>: its whole content decodes to <code>current</code>, so the group decodes to <code>current</code> repeated k<sub>m</sub> times, and that text follows T<sub>m</sub> on the level of b<sub>m−1</sub>. The new <code>current</code> is therefore T<sub>m</sub> followed by the repetition, and both stacks shrink by one.</p>
<p><b>Termination.</b> The input is valid, so after the last character no bracket is open, and by the invariant <code>current</code> is the decoded form of all of <code>s</code>.</p>`,
  complexity: `<p><b>Time:</b> each character of <code>s</code> is read once. The work at a <code>']'</code> is proportional to the text it produces, and that text is copied again when an enclosing bracket closes. So the total is at most the nesting depth times the output length. A group needs at least three characters (<code>1[</code> and <code>]</code>), so 30 characters allow a depth of at most 9, and with counts of 2 or more the inner texts are much shorter than the outer ones. In practice the cost is O(|s| + |output|) with a small constant.</p>
<p><b>Space:</b> the stacks hold one entry per open bracket, at most 9. The builders together hold at most the output, O(|output|). <code>ArrayDeque.push</code> and <code>pop</code> are amortised O(1); <code>Stack</code> would work but is synchronised and older, which is why the course uses <code>ArrayDeque</code>.</p>`,
  traceNote: `<p>Watch the stacks at the brackets. At each <code>'['</code> the count and the text so far are pushed and <code>current</code> starts empty; at each <code>']'</code> the saved text receives <code>current</code> repeated and becomes <code>current</code> again. <code>k</code> drops back to 0 after every <code>'['</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Reading only the last digit of a count", defect: "edge-case",
      find: "                k = k * 10 + (c - '0');                      // counts can have several digits",
      replace: "                k = c - '0';                                 // keeps only the last digit",
      why: `<p>A count can have up to three digits. Assigning <code>k = c - '0'</code> forgets the earlier digits, so "10[z]" is read as a count of 0 and decodes to nothing. Each digit must extend the count: <code>k = k * 10 + digit</code>.</p>`,
      test: { a: ["10[z]"], e: "zzzzzzzzzz" }
    },
    {
      id: "w2", label: "Not resetting the count after '['", defect: "state-leak",
      find: "                k = 0;                                       // the next count starts from scratch\n",
      replace: "",
      why: `<p>After its count is pushed, <code>k</code> still holds the old value, and the next count's digits are added to it. In "1[a]2[b]" the second count becomes 12, so b is repeated 12 times. State that belongs to one bracket must be cleared when it has been saved.</p>`,
      test: { a: ["1[a]2[b]"], e: "abb" }, stress: true
    },
    {
      id: "w3", label: "Dropping the text before the bracket", defect: "invariant",
      find: "                StringBuilder before = outer.pop();          // close the bracket: repeat, then attach\n                before.append(current.toString().repeat(counts.pop()));\n                current = before;",
      replace: "                outer.pop();                                 // the saved text is thrown away\n                current = new StringBuilder(current.toString().repeat(counts.pop()));",
      why: `<p>At a <code>']'</code> the expansion belongs after the text that came before its <code>'['</code> on the same level. Replacing <code>current</code> by the expansion alone loses that text: "a2[b]" gives "bb". The invariant says the level you return to is the saved text followed by the repetition.</p>`,
      test: { a: ["a2[b]"], e: "abb" }
    }
  ],
  variations: [
    `<p><b>Recursion instead of explicit stacks:</b> a helper reads letters and groups from a shared index until it meets <code>']'</code> or the end, and calls itself for the inside of each group. The call stack does the job of the two stacks; the version used to check this page's tests works that way.</p>`,
    `<p><b>Simplify Path (LeetCode 71):</b> a stack of directory names: <code>..</code> pops, <code>.</code> and empty parts are skipped, and the stack is joined with <code>/</code> at the end.</p>`,
    `<p><b>Basic Calculator (LeetCode 224):</b> the same shape of saving state at <code>(</code> and combining at <code>)</code>, with the running result and the sign pushed instead of a text and a count.</p>`,
    `<p><b>Decoded String at Index (LeetCode 880):</b> the output may be astronomically long, so compute only lengths (a group's length is k times its content's) and walk back down with modulo to find one character.</p>`
  ],
  explain: `<p>"I noticed the brackets nest, so I can't finish a group until I see its closing bracket, and I have to remember what I was building before it. The most recent open bracket closes first, so that's a stack. I keep two ArrayDeques, one for the repeat counts and one for the text decoded before each open bracket, and a StringBuilder for the current level. Digits build the count as k times ten plus the digit, because counts go up to 300. At an opening bracket I push the count and the current text, start a fresh builder, and reset k. At a closing bracket I pop the saved text and append the current text repeated count times, and that becomes current. Letters just go into current. The invariant is that current is the decoded text since the innermost open bracket and the stacks hold everything outside it. The time is proportional to the output, at most ten to the five characters. I'd test a two-digit count, two groups side by side so k must reset, and letters before a group."</p>`,
  followups: [
    { q: "How would you write it recursively?", a: "A helper reads from a shared index: it appends letters; for a number it reads the count, skips '[', calls itself for the inside, skips ']' and appends the result count times; it returns at ']' or at the end. The recursion depth is the nesting depth, at most 9 here." },
    { q: "What if the decoded string could be far too long to build and you only need the character at position p?", a: "Work with lengths instead of text: a group's length is k times its content's length. Walk back through the structure, replacing p by p modulo the content length at each group, until p lands on a letter (LeetCode 880)." }
  ],
  insight: {
    trigger: "Nested structure in a string (brackets, parentheses, folders) where an inner part must be finished before the outer part can use it.",
    technique: "A stack of saved states: push at the opener, pop and combine at the closer; ArrayDeque for the stacks and StringBuilder for the text.",
    invariant: "current is the decoded text since the innermost open bracket; the stacks hold the text before and the count of every open bracket, innermost on top.",
    trap: "Reading only one digit of a count, or not resetting the count after '['."
  },
  related: ["P0071", "P0020", "P0224", "P0227", "P0880"]
};
