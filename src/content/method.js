// method.js · the "When stuck" page (#/stuck): the method on one page, section by section, and
// the research behind its rules. The numbers in `research` were checked on 24 December 2026
// against each paper's full text or its official abstract (see `basis`); the list of what was
// checked where is in practice/banks/reference/README.md. The time ladder, the hint levels, the
// six questions and their stages come from taxonomy.js, so this page always matches the app.
import { timeLadder as T, hintLevels, sixQuestions, stages, defects } from "./taxonomy.js";
import { modules } from "./outline.js";

const LESSONS = new Map(modules.flatMap(m => (m.lessons || []).map(l => [l.id, Object.assign({ mid: m.id }, l)])));
const lesson = (id, text) => {
  const l = LESSONS.get(id);
  if (!l) throw new Error(`method.js: no lesson ${id} in the outline`);
  return `<a href="#/learn/${l.mid}/${id}">${text || "lesson " + l.num}</a>`;
};
const lc = t => t.charAt(0).toLowerCase() + t.slice(1);
const stageLabel = id => (stages.find(s => s.id === id) || {}).label || id;
const defectLabel = id => (defects.find(d => d.id === id) || {}).label || id;
const defectLink = id => `<a href="#/practice/defect/${id}">${defectLabel(id)}</a>`;

// The retry schedule by outcome. It must match RULES in src/app/plan/retries.js, which
// practice/banks/reference/verify.mjs checks.
export const RETRY_RULES = {
  clean: [["idea", 14]],
  hinted: [["idea", 3], ["code", 14]],
  read: [["idea", 1], ["idea", 3], ["code", 7], ["code", 30]],
  failed: [["idea", 1], ["idea", 3], ["code", 7], ["code", 30]],
  lesson: [["idea", 3]]
};
const plan = rule => RETRY_RULES[rule].map(([kind, d]) => `${kind === "code" ? "code retry" : "idea retry"} at +${d}`).join(", ");

// The constraints table: the same rows as lesson 3.2 and the "Constraints to complexity" sheet.
export const CONSTRAINT_ROWS = [
  ["10", "O(n!)", "10! = 3 628 800", "try every order"],
  ["20", "O(2ⁿ · n)", "2²⁰ · 20 ≈ 2·10⁷", "try every subset, bitmask DP"],
  ["500", "O(n³)", "500³ = 1.25·10⁸", "three nested loops, interval DP, Floyd–Warshall"],
  ["5 000", "O(n²)", "5 000² = 2.5·10⁷", "every pair, two-dimensional DP"],
  ["about 10⁶", "O(n log n) or O(n)", "10⁶ · 20 = 2·10⁷", "sorting, heaps, binary search, hashing, two pointers, prefix sums, BFS"],
  ["larger", "O(log n) or O(1)", "log₂ 10¹⁸ ≈ 60", "usually one value up to 10⁹ or 10¹⁸, with binary search on the answer, fast exponentiation or a formula; O(√n) still fits for values up to about 10¹²"]
];
export const constraintsTable = `<table>
<thead><tr><th>n up to</th><th>What fits in about 10⁸ steps</th></tr></thead>
<tbody>
${CONSTRAINT_ROWS.map(r => `<tr><td>${r[0]}</td><td><b>${r[1]}</b> (${r[2]}): ${r[3]}</td></tr>`).join("\n")}
</tbody>
</table>`;

const rules = `<p>The method in ten lines. Each rule has its reason further down the page, and the research behind it is listed at the end.</p>
<ol>
<li><b>Ask the six questions before you write code:</b> the contract, the constraints, one example by hand, the brute force and its cost, the bottleneck, and the invariant with the input that would break it.</li>
<li><b>Solve one example by hand first.</b> The problem page asks you to type its expected output before the hints and the solution unlock. Most early "stuck" moments are a misread statement.</li>
<li><b>Always state a brute force and its cost.</b> Code it only when the constraints allow it or when you need it as a test oracle.</li>
<li><b>Follow the time ladder.</b> Hint 1 at ${T.hint1} minutes, hint 2 at ${T.hint2}, the key idea at ${T.idea}, the full solution at ${T.solution}. Weekday attempts stop at ${T.weekdayStop} minutes, and no problem gets more than ${T.cap}.</li>
<li><b>When you take a hint, name the stage you are stuck in.</b> The page asks with one tap, and the answer tells you what to do next.</li>
<li><b>Read a solution one piece at a time.</b> Stop at the first idea you did not have, close it, and carry on yourself.</li>
<li><b>Retyping a solution you have just read is not practice.</b> What counts is writing it again on another day, from an empty file.</li>
<li><b>Log every independent attempt honestly:</b> minutes, hint level, outcome, defect category, stuck stage and an insight card. The log schedules your retries.</li>
<li><b>A pattern is yours only after a delayed retry passes without hints</b> and you solve an unseen variant in time. Solving it once today proves less than it feels.</li>
<li><b>Timed work is done without AI assistants and without other tabs.</b> An interview or an online assessment will not allow them, and practising without them is the only way to know what you can do.</li>
</ol>`;

const ladder = `<p>Struggle helps while it produces something new: an example, an observation, a better representation, a failed idea you can name. An hour of staring produces none of these. The ladder gives each attempt a fixed shape, so you never sit stuck for long and never give up too early.</p>
<p><b>Minutes 0 to ${T.hint1}: on your own.</b></p>
<ul>
<li><b>Minutes 0–5.</b> Questions 1 and 2: restate the contract, copy the constraints and name the target complexity. Move on when you can say the target, for example "O(n log n), so no loop over all pairs".</li>
<li><b>Minutes 5–12.</b> Questions 3 and 4: one example by hand (type its output to unlock the hints), an edge case, then the brute force and its cost. Move on when the brute force is stated in one sentence.</li>
<li><b>Minutes 12–${T.hint1}.</b> Questions 5 and 6: the bottleneck, what you could store to avoid the repeated work, the pattern signals below, and the invariant. Move on when you have a candidate technique, or at minute ${T.hint1}.</li>
</ul>
<p><b>From minute ${T.hint1}: the ladder.</b></p>
<ul>
<li><b>Minute ${T.hint1}: hint 1, a direction.</b> Say which stage you are stuck in, then carry on until you see how to continue, or until minute ${T.hint2}.</li>
<li><b>Minute ${T.hint2}: hint 2, the key invariant or state.</b> Carry on until you can write the loop invariant, or until minute ${T.idea}.</li>
<li><b>Minute ${T.idea}: the key idea, in words.</b> It is enough to code from: close it and write the code yourself, until it passes the example or the clock reaches ${T.solution}.</li>
<li><b>Minute ${T.solution}: the full solution.</b> Read it with the protocol below. A weekday attempt stops here: if your code works, run your edge cases; if it does not, study the solution. Then log the attempt.</li>
<li><b>Minute ${T.cap}: the hard cap</b> for any problem, Saturday included. Past it, the solution protocol and a retry on a later day teach more than another hour.</li>
</ul>
<p><b>The checkpoint rule.</b> Every 8 to 10 minutes, ask: "Did I produce something new?" After one empty checkpoint, change the approach: draw it differently, shrink the input, look at the last decision. After two empty checkpoints in a row, take the next hint now, whatever the clock says. Asking early is allowed; the page logs it as the hint level you reached.</p>
<p><b>Other modes.</b> An OA simulation gives no hints at all, and in OA simulations and mock interviews the clock cannot be paused and paste is blocked. Weekly sessions, checkpoints and retries hide the pattern labels until you submit. A lesson's guided first problem starts with hint 1 and the first solution step shown; from Phase 3 it is an unguided warm-up with a 15-minute cap and one hint at 10 minutes. A code retry offers no hints on the clock, but you can ask, and asking is logged.</p>
<p><b>Hint levels.</b> The level you reached decides the outcome you log, and the outcome decides your retries.</p>
<ul>
${hintLevels.map(h => `<li><b>H${h.level} · ${h.label}.</b> Log ${h.level === 0 ? "a clean solve, if it works within the time" : h.level === 4 ? "\"Read the solution\" (or \"Failed\", if the cap came first)" : "\"Solved with hints\", if it works"}.</li>`).join("\n")}
</ul>
<p>A problem you have solved before is review, even at H0, so tick "seen before" on its page. A pattern counts as mastered only after a clean solve of a problem you had not seen, and the tick keeps that test honest.</p>`;

const six = `<p>Answer each question in a line or two before you code. The problem page gives you a box for each, labelled with its problem-solving stage, and saves your answers with the attempt.</p>
<ol>
${sixQuestions.map(q => `<li><b>${q.label}</b> (stage: ${stageLabel(q.stage).toLowerCase()}). ${q.prompt}</li>`).join("\n")}
</ol>
<p><b>Which stage am I stuck in?</b> When a hint arrives, the page asks this. Each answer points to a different next step.</p>
${[["Before you code", stages.slice(0, 4)], ["While you code", stages.slice(4)]].map(([title, list]) => `<p><b>${title}</b></p>
<ul>
${list.map(s => `<li><b>${s.label}.</b> <i>${s.question}</i> If you are stuck here, ${lc({
  reinterpret: "Reread the statement, redo the hand example and ask the clarifying questions again (empty input, duplicates, negatives, ties).",
  related: "Read the cue words against the pattern signals below, and name the closest problem you have solved.",
  search: "Say the brute force, then ask what you could keep so that its repeated work is done once: a running total, a map of the values already met, the data sorted first, a heap, a stack of items still waiting for an answer, or a table of answers to smaller cases.",
  evaluate: "Compare the cost with the constraints table, and try to break the idea with a three- to five-element input before you code it.",
  implement: "Write the invariant as a comment above the loop, then code one subgoal at a time from the lesson's template.",
  verify: "Choose your tests before you run them (the edge-case checklist), then find the first wrong state with the debugging checklist below."
}[s.id] || "")}</li>`).join("\n")}
</ul>`).join("\n")}
<p><b>Brute force first?</b> Always say it; only sometimes write it. Describing the slowest correct method shows that you have understood the contract, and if you cannot describe one, the gap is in understanding, so return to question 1. Then compare its cost with the target: an O(n²) brute force against an O(n) target means one whole loop has to disappear, and the work the brute force repeats usually shows what to store instead. Write it out when the constraints let it pass, when a checkpoint has gone by with nothing new, or when a stress test needs an oracle (${lesson("m01-l3")}).</p>
<p><b>No brute force comes to mind?</b> Try these in order.</p>
<ol>
<li><b>Describe what one answer looks like.</b> A pair of indices, a subarray, a subset, an order of stations? Count the candidates: about n² pairs and subarrays, 2ⁿ subsets, n! orders. "Try every candidate and check it" is a brute force.</li>
<li><b>Ask how you would test a candidate answer.</b> Verifying an answer is often easier than finding one, and producing every candidate and verifying each is already a correct, if slow, algorithm.</li>
<li><b>Shrink the problem.</b> Solve n = 1, 2 and 3 by hand, then k = 1, then all values positive, then an already sorted input, and watch what changes as it grows.</li>
<li><b>Change the representation.</b> Draw the array as bars, the list as boxes and arrows, the intervals on a timeline, the moves as a graph. Recode the values: 0 becomes −1 for "equal numbers of 0s and 1s", "remove from both ends" becomes "keep the middle".</li>
<li><b>Think about what is left out, or about the final decision.</b> Which elements are not chosen? What happened last: the final ticket sold, the final station visited? Asking about the final decision is how most DP designs begin (${lesson("m22-l1")}).</li>
</ol>
<p>If none of the five helps, take hint 1. You are not giving up: after this work the hint will make sense, and it will stay with you.</p>`;

const after = `<p>Reading a solution feels like learning, because recognising an answer is far easier than producing one. These steps turn the reading into something you can still do next week.</p>
<ol>
<li><b>Read in pieces.</b> Stop at the first idea you had not found, close the solution, and try to finish alone; open the next piece only when you are stuck again. The problem page reveals its solution one subgoal at a time for this reason. A video is a poor substitute, because it runs through the whole answer unless you stop it.</li>
<li><b>Find where your attempt first went wrong.</b> Be specific about the first point at which your plan or your code went off course, such as "I treated it as a sliding window, but the values can be negative." This goes in the debrief.</li>
<li><b>Explain every line to yourself.</b> Go through the solution line by line and answer two questions about each: why is this here, and what would go wrong without it? Then state the invariant and the complexity in your own words.</li>
<li><b>Leave a gap, then use a blank editor.</b> Put everything away for ten minutes or more, then rebuild the solution in an empty file. Wherever you get stuck is the part you have not yet understood: reopen just that part, put it away again, and carry on.</li>
<li><b>Run it.</b> Download the harness and run it with <code>java --source 21</code>; paste the RESULT line into the page. Re-typed code that passes is still a solution you read, so log the attempt as "Read the solution".</li>
<li><b>Write the insight card</b> (the format is below) and pick the defect category that explains the miss.</li>
<li><b>Save the debrief.</b> Minutes, hint level, outcome, defect, stuck stage and the card. Saving schedules the retries in the next section.</li>
<li><b>Do the retries when they are due,</b> from the statement and a blank editor, with no notes. Even a failed retry helps: it shows precisely which part to study again.</li>
<li><b>Check transfer.</b> A pattern counts as yours only after you solve an unseen variant of it without hints, on a later day.</li>
</ol>
<p>Step 8 does the most work. Recalling a solution builds memory that lasts longer than reading it again, although reading feels like the more productive choice at the time (see the research below).</p>`;

const retries = `<p>A retry is a short test of one problem on a later day, from the statement alone. There are two kinds.</p>
<ul>
<li><b>Idea retry</b> (about 3 minutes, in the review block at the start of a session): read the statement, then say the pattern, the invariant or DP state, and the complexity. Compare with your insight card. It passes when all three match without looking.</li>
<li><b>Code retry</b> (about 12 to 15 minutes, in the Saturday retry-and-repair session): a blank editor, then the harness. It is a clean pass when the RESULT line shows every test passing and you used no hints, notes or earlier code. Hints are there if you ask, and asking is logged.</li>
</ul>
<p><b>The schedule.</b> Only independent attempts schedule retries: practice sessions, weekly sessions, OA simulations, mocks and checkpoints.</p>
<table>
<thead><tr><th>Outcome of the attempt</th><th>Retries it schedules (days after the attempt)</th></tr></thead>
<tbody>
<tr><td>Clean solve: no hints, within the time</td><td>${plan("clean")}</td></tr>
<tr><td>Solved with hints</td><td>${plan("hinted")}</td></tr>
<tr><td>Read the solution, or failed</td><td>${plan("read")}</td></tr>
<tr><td>A lesson's guided first problem</td><td>${plan("lesson")}</td></tr>
</tbody>
</table>
<ul>
<li><b>A failed retry restarts the problem's schedule as "failed"</b>, from that day. A new independent attempt replaces the problem's pending retries.</li>
<li><b>A problem is mastered</b> when the last retry of its schedule passes without hints. A hinted pass of that last retry adds one more retry of the same kind 14 days later.</li>
<li><b>A pattern is mastered</b> when three of its problems are mastered and you have solved an unseen variant without hints within the target time. The pattern atlas shows each pattern as learned, practised, retained or mastered.</li>
<li><b>The backlog.</b> When more code retries are due than one Saturday can hold, the app shows the backlog in order of tier and age (Tier 1 and 2 and the oldest first) and works it down in later weeks.</li>
<li><b>The repeated-defect rule.</b> When the same defect category appears twice in your log, spend the next repair slot on it: one tracing drill and one find-the-bug item from that category on the Practice page, then an unseen problem that needs the same care.</li>
</ul>
<p>The gaps widen (1, 3, 7, 14 and 30 days) because the longer you need to remember something, the longer the best interval between reviews. The weekly sessions mix patterns and hide their names, because choosing the technique is the skill an interview tests, and mixed practice is what trains it.</p>`;

const SIGNALS = [
  ["Have I seen this value, or its complement, before? Count occurrences, find duplicates, group anagrams.", "a <code>HashMap</code> or <code>HashSet</code>, or an <code>int[26]</code> of counts", "m05-l3"],
  ["A sorted array; a pair or triple with a target sum; compare or swap from both ends.", "two pointers from opposite ends", "m06-l1"],
  ["Rearrange in place: move zeros, keep the first k, three colours.", "read and write pointers, or partition pointers", "m06-l2"],
  ["Longest or shortest contiguous stretch under a rule that only gets worse as it grows (values never negative, \"at most k distinct\").", "a variable sliding window", "m06-l4"],
  ["Something about every window of exactly k elements.", "a fixed-size window", "m06-l3"],
  ["Count subarrays with sum exactly k, where values can be negative or zero; equal numbers of 0s and 1s; a sum divisible by k.", "prefix sums with a map from prefix to count or first index", "m05-l4"],
  ["Many range additions, read once at the end.", "a difference array", "m05-l4"],
  ["Sorted input and O(log n); the first or last position of a value.", "binary search on an index", "m08-l2"],
  ["The smallest speed, capacity or time such that a yes/no check passes, and larger always passes.", "binary search on the answer", "m08-l4"],
  ["The next greater or smaller element; spans; the largest rectangle.", "a monotonic stack", "m11-l3"],
  ["Matching brackets, undo, nested structure such as <code>3[ab]</code>.", "a stack", "m11-l2"],
  ["The maximum or minimum of every window.", "a monotonic deque", "m11-l5"],
  ["The k largest, k most frequent or k closest; always take the smallest next; merge k sorted lists.", "a heap, <code>PriorityQueue</code>", "m12-l3"],
  ["Merge overlapping bookings; rooms or platforms needed at once; remove the fewest to avoid overlap.", "sort by start to merge, sort by end to choose, or keep a heap of end times", "m13-l1"],
  ["The middle of a list, a cycle, the k-th node from the end, reorder in place.", "fast and slow pointers, and a dummy head", "m10-l3"],
  ["Height, balance, diameter, path sums, the lowest common ancestor.", "a tree DFS that returns a value", "m14-l4"],
  ["Level by level; the nodes seen from the right; the minimum depth.", "tree BFS, one level per loop", "m14-l3"],
  ["A BST: validate it, the k-th smallest, values in a range.", "an in-order walk, which visits the values in sorted order, or bounds passed down", "m15-l1"],
  ["Prefix queries, autocomplete, many words to find in a grid.", "a trie", "m16-l1"],
  ["All subsets, permutations or combinations; \"return all\"; n ≤ 20.", "backtracking", "m17-l1"],
  ["Islands, flood fill, connected groups in a grid or a network.", "DFS or BFS with a visited mark", "m18-l2"],
  ["The fewest steps or minutes until everything is reached; several starting points.", "BFS, multi-source when there are several starts", "m18-l3"],
  ["The fewest steps when the state is more than a position (keys held, stops left).", "BFS over expanded states", "m18-l5"],
  ["Dependencies, the order of tasks, \"can every course be finished?\"", "topological sort", "m20-l1"],
  ["Groups that merge over time; a redundant connection; \"are a and b connected?\" asked many times.", "union-find", "m19-l1"],
  ["The cheapest route with non-negative fares or times.", "Dijkstra; with weights of only 0 and 1, 0-1 BFS", "m20-l3"],
  ["Connect every station at the least total cost.", "a minimum spanning tree", "m20-l5"],
  ["The number of ways, the least cost or the greatest value, built from choices whose subproblems repeat.", "dynamic programming", "m22-l1"],
  ["Two strings compared position by position: edit distance, the longest common subsequence.", "two-string DP", "m23-l1"],
  ["A local choice looks as if it must be right.", "greedy, once an exchange argument holds and a small example of three to five elements fails to break it", "m21-l1"],
  ["O(1) get and put with eviction of the least recently used.", "a <code>HashMap</code> plus a doubly linked list", "m10-l5"]
];
const SIGNAL_GROUPS = [["Arrays and strings: counting, pointers and windows", 0, 5], ["Arrays: sums and binary search", 5, 9], ["Stacks, queues, heaps, intervals and lists", 9, 15], ["Trees, tries and search", 15, 20], ["Graphs", 20, 27], ["DP, greedy and design", 27, 31]];
if (SIGNAL_GROUPS[SIGNAL_GROUPS.length - 1][2] !== SIGNALS.length) throw new Error("method.js: the signal groups must cover every row");
const signals = `<p>Each line is a cue in the statement or the constraints, then what to try. Check the look-alikes at the end before you commit. The pattern atlas and each lesson's "When to use it" part list more.</p>
${SIGNAL_GROUPS.map(([title, a, b]) => `<p><b>${title}</b></p>
<ul>
${SIGNALS.slice(a, b).map(([cue, tryIt, lid]) => `<li>${cue} <b>Try:</b> ${tryIt} (${lesson(lid)}).</li>`).join("\n")}
</ul>`).join("\n")}
<p><b>Look-alikes that cost the most time.</b></p>
<ul>
<li><b>Window or prefix sums?</b> A sliding window needs a rule that only gets worse as the window grows, which fails once values can be negative. "Sum exactly k with negatives" needs prefix sums with a map (${lesson("m06-l6")}).</li>
<li><b>BFS or Dijkstra?</b> When every step costs the same, BFS already finds the shortest path, in O(V + E). Dijkstra is for different non-negative weights (${lesson("m20-l3")}).</li>
<li><b>Greedy or DP?</b> If a three- to five-element example breaks the greedy choice, or you cannot write the exchange argument, use DP (${lesson("m21-l1")}).</li>
<li><b>Backtracking or DP?</b> "Return every arrangement" needs backtracking; "how many" or "the best one" with repeated subproblems needs memoisation or DP (${lesson("m17-l4")}).</li>
</ul>`;

const constraints = `<p>Java manages very roughly 10⁸ simple steps in a second, and a judge allows about a second, so the largest n in the constraints tells you the target before you design anything (${lesson("m03-l2")}). The rows are rounded, so read them as ranges: at the edge of a row, the cost of one step decides.</p>
${constraintsTable}
<ul>
<li><b>Read every bound.</b> With n and q both up to 10⁵, a scan per query costs 10¹⁰, so each query needs O(log n) or O(1) after some preparation. "The sum of n over all test cases is at most 2·10⁵" means the budget is for the sum.</li>
<li><b>Values decide the types.</b> An <code>int</code> holds up to 2 147 483 647. A sum of 2·10⁵ values of 10⁹, the product of two values up to 10⁹, and the number of pairs among 10⁵ elements all need a <code>long</code>.</li>
<li><b>Small n is a cue:</b> n ≤ 20 suggests subsets or a bitmask, and n ≤ 500 allows O(n³). A limit such as 100 proves little, since the expected solution may be linear anyway.</li>
</ul>
<p>The printable version, with value ranges and memory, is the <a href="#/reference/constraints">constraints cheat sheet</a>.</p>`;

const SYMPTOMS = [
  ["Wrong on the example you traced by hand", "Contract misread, or the invariant broken in the first iterations", ["contract", "invariant"]],
  ["Right on small tests, wrong on large ones", "An <code>int</code> overflowed, or a boxed <code>Integer</code> above 127 was compared with <code>==</code>", ["overflow", "collection-trap"]],
  ["Wrong only for empty, single-element or all-equal input", "An edge case or a loop bound", ["edge-case", "off-by-one"]],
  ["<code>ArrayIndexOutOfBoundsException</code>", "An off-by-one bound, or a negative index from <code>%</code>", ["off-by-one", "modulo"]],
  ["<code>NullPointerException</code>", "A null node dereferenced, or <code>next</code> lost before it was saved", ["null-pointer"]],
  ["<code>StackOverflowError</code>", "A missing base case, or a recursion deeper than the default stack", ["recursion"]],
  ["<code>ConcurrentModificationException</code>", "A list or map changed while a for-each loop walks it", ["collection-trap"]],
  ["A BFS or DFS that visits nodes twice, loops or runs out of memory", "Visited marked at the wrong time, or part of the state left out", ["visited"]],
  ["Answers from earlier test cases leak into later ones", "State not reset, or a list shared by reference", ["state-leak"]],
  ["Time limit exceeded", "A complexity too high for the constraints, a hidden O(n) call in a loop, or slow input and output", ["too-slow", "io"]],
  ["Right answers in the wrong format", "Output order, separators or a missing newline", ["io", "contract"]]
];
const debugging = `<p>When a test fails, find the <b>first wrong state</b>: the earliest point where a variable holds a value it should not. The mistake lives in the step that created that value, which can be far from where the program crashed or printed the wrong answer.</p>
<ol>
<li><b>Get the smallest failing input.</b> Shrink the failing case until removing anything more makes it pass. A stress test gives you a small one directly, with the seed to reproduce it: <code>java --source 21 StressP0560.java 7 400</code>.</li>
<li><b>Write the expected values first.</b> For that input, write what each loop variable should hold after each iteration, before you run anything.</li>
<li><b>Trace the actual values.</b> Print them, or step through the visualiser. The first line where expected and actual differ is the first wrong state.</li>
<li><b>Name the defect category</b> from the lists below. Most bugs belong to a handful of categories, and naming one tells you where else to look.</li>
<li><b>Change as little as possible</b> to correct that value. Rerun the failing input, then the edge-case checklist, then the stress test.</li>
<li><b>Log it:</b> the input, expected and observed output, the first wrong state, the cause, the repair and a separating test (an input the wrong version fails and the fixed one passes). For a bug worth keeping, build a <a href="#/bugs/new">lesson from my bug</a>.</li>
</ol>
${[["Wrong answers", SYMPTOMS.filter(r => !/<code>|Time limit|visits nodes/.test(r[0]))], ["Exceptions, loops and time limits", SYMPTOMS.filter(r => /<code>|Time limit|visits nodes/.test(r[0]))]].map(([title, rows]) => `<p><b>${title}</b></p>
<ul>
${rows.map(([sym, c, ids]) => `<li><b>${sym}.</b> Usually: ${c[0].toLowerCase() + c.slice(1)}. Category: ${ids.map(defectLink).join("; ")}.</li>`).join("\n")}
</ul>`).join("\n")}
<p>Each category opens its tracing drills and find-the-bug items. The full list, with the check for each, is the <a href="#/reference/defects">defect taxonomy cheat sheet</a>; the Java traps behind several of them are proved in the <a href="#/toolbox">Java toolbox</a>.</p>`;

const insight = `<p>Write one insight card for every miss, in your own words, in the debrief. Idea retries compare your answer with it, and the card joins your flashcards.</p>
<ul>
<li><b>Trigger:</b> the words in the statement or the constraints that should have pointed you to the idea, such as "count pairs", "values can be negative" or "n ≤ 20".</li>
<li><b>Technique:</b> the pattern, and the one decision that makes it work here.</li>
<li><b>Invariant:</b> the fact that stays true after every step, as the comment you would put above the loop, or the DP state in words.</li>
<li><b>Trap:</b> the mistake you made or nearly made, specific enough to catch next time.</li>
</ul>
<p>An example, from the Rail Saathi problem <a href="#/problem/RS04">Return Journeys</a>:</p>
<pre><code class="language-text">Trigger:    count pairs i &lt; j where booking j is the reverse of booking i
Technique:  one pass with a HashMap from a journey key to a count; look up the partner, then insert
Invariant:  the map holds exactly the bookings before the current one
Trap:       inserting before looking up pairs a booking with itself; the count can reach about 5·10⁹, so long</code></pre>
<p>A weak card says "use a HashMap". A useful card names the trigger, because recognising the trigger in a new statement is the skill you are training.</p>`;

const aloud = `<p>Interviewers score what they hear. Say each step of the interview protocol out loud, in this order (${lesson("m01-l4")}):</p>
<ol>
<li><b>Clarify:</b> "Let me restate it: given … return … Can the list be empty? Can fares repeat? Is there always exactly one answer?"</li>
<li><b>Examples:</b> "Let me work a small case by hand: … gives …"</li>
<li><b>Brute force:</b> "The straightforward way tries every …, which costs O(…); for n up to … it will not finish in time."</li>
<li><b>Improve:</b> "The repeated work is …, so I will keep … The invariant is …" Then ask: "Shall I code this?"</li>
<li><b>Code:</b> narrate decisions, not keystrokes: "This map holds the bookings seen so far."</li>
<li><b>Test aloud:</b> "Let me trace the example line by line … Now the edge cases: an empty list, a single element, every value the same, and the largest values."</li>
<li><b>Complexity:</b> "Time O(…), extra space O(…), because …"</li>
</ol>
<p><b>Taking a hint.</b> Repeat it in your own words, say what it changes, and carry on: "So the window can only shrink from the left; then I only need the count of each letter inside it."</p>
<p><b>Recovering from a mistake.</b> Say it plainly and fix it: "That fails when the list has one element; I will check that first." A bug found while testing aloud counts in your favour.</p>
<p><b>Practise under mild observation.</b> Being watched lowers performance, so rehearse with a friend, record a two-minute explanation after each debrief, and start every mock with a 5-minute warm-up problem. Each problem page ends its solution with a 60 to 90 second explain-aloud script and a two-minute timer, and the <a href="#/mocks">mock interviews</a> score communication on the rubric.</p>`;

export default {
  stuck: [
    { id: "rules", title: "The rules", html: rules },
    { id: "ladder", title: "The time ladder and hint levels", html: ladder },
    { id: "six", title: "The six questions and their stages", html: six },
    { id: "after", title: "After you read a solution", html: after },
    { id: "retries", title: "The retry rules", html: retries },
    { id: "signals", title: "Pattern signals", html: signals },
    { id: "constraints", title: "The constraints table", html: constraints },
    { id: "debugging", title: "A debugging checklist", html: debugging },
    { id: "insight", title: "The insight-card format", html: insight },
    { id: "aloud", title: "Saying it aloud", html: aloud }
  ],

  // basis: "full text" (numbers checked in the paper itself) or "abstract" (only the official
  // abstract could be opened, so the finding quotes no numbers).
  research: [
    { id: "testing", claim: "Retry from a blank editor instead of rereading.",
      finding: "Students read a short prose passage, then either took a recall test or read it again. Five minutes later the rereaders remembered more (81% against 75%), but a week later the tested students recalled 56% against 42%. In a second experiment, students who read the passage once and took three recall tests recalled 61% after a week, against 40% for those who only read it, although the readers had been through it about 14 times on average and the testers 3.4 times. Rereading also made students more confident that they would remember.",
      source: "Roediger & Karpicke (2006), Psychological Science 17(3), 249–255 · checked on 24 December 2026",
      url: "https://doi.org/10.1111/j.1467-9280.2006.01693.x", doi: "10.1111/j.1467-9280.2006.01693.x", checked: "2026-12-24", basis: "full text" },
    { id: "techniques", claim: "Test yourself and space your practice; do not rely on rereading or highlighting.",
      finding: "Of ten study techniques reviewed, two earned the top rating, high utility: practice testing and distributed practice (spreading study out over time). Three were rated moderate: elaborative interrogation, self-explanation and interleaved practice. Five were rated low: summarisation, highlighting, the keyword mnemonic, imagery for text, and rereading.",
      source: "Dunlosky, Rawson, Marsh, Nathan & Willingham (2013), Psychological Science in the Public Interest 14(1), 4–58 · checked on 24 December 2026",
      url: "https://doi.org/10.1177/1529100612453266", doi: "10.1177/1529100612453266", checked: "2026-12-24", basis: "full text" },
    { id: "spacing", claim: "Retries come back at growing gaps.",
      finding: "1,354 people learned a set of facts, reviewed them after a gap of up to 3.5 months, and took a final test up to a year later. The best gap grew with the test delay but shrank as a share of it: about 20 to 40% of a one-week delay, about 5 to 10% of a one-year delay. Compared with no gap, the best gap raised final recall by 64%.",
      source: "Cepeda, Vul, Rohrer, Wixted & Pashler (2008), Psychological Science 19(11), 1095–1102 · checked on 24 December 2026",
      url: "https://doi.org/10.1111/j.1467-9280.2008.02209.x", doi: "10.1111/j.1467-9280.2008.02209.x", checked: "2026-12-24", basis: "full text" },
    { id: "interleaving", claim: "Weekly sessions mix patterns and hide their names.",
      finding: "140 grade 7 students practised several kinds of maths problems for nine weeks, some kinds in blocks and some mixed. On an unannounced test two weeks later they scored 72% on the material practised mixed against 38% on the material practised in blocks (d = 1.05), even though the kinds of problems looked different from each other. Mixing makes you choose the method from the problem itself.",
      source: "Rohrer, Dedrick & Burgess (2014), Psychonomic Bulletin & Review 21(5), 1323–1330 · checked on 24 December 2026",
      url: "https://doi.org/10.3758/s13423-014-0588-3", doi: "10.3758/s13423-014-0588-3", checked: "2026-12-24", basis: "full text" },
    { id: "interleaving-trial", claim: "Mixed practice works in ordinary classes, not only in the laboratory.",
      finding: "In a preregistered randomised trial, 54 seventh-grade maths classes (787 students, 15 teachers) did interleaved or blocked assignments for four months. On an unannounced test a month later the interleaved group scored 61% against 38% (d = 0.83, 95% confidence interval 0.68 to 0.97), and the classes of every one of the 15 teachers showed a benefit.",
      source: "Rohrer, Dedrick, Hartwig & Cheung (2020), Journal of Educational Psychology 112(1), 40–52 · checked on 24 December 2026",
      url: "https://doi.org/10.1037/edu0000367", doi: "10.1037/edu0000367", checked: "2026-12-24", basis: "full text" },
    { id: "tracing", claim: "Trace and explain code before you write it.",
      finding: "In an end-of-semester exam taken by 38 students, skill at tracing loops and at explaining code in plain English together accounted for 46% of the variance in code-writing scores; tracing loops alone accounted for 39%. The authors suggest a hierarchy in which tracing and explaining sit between knowing the language constructs and writing code.",
      source: "Lopez, Whalley, Robbins & Lister (2008), Proceedings of ICER 2008, 101–112 · checked on 24 December 2026",
      url: "https://doi.org/10.1145/1404520.1404531", doi: "10.1145/1404520.1404531", checked: "2026-12-24", basis: "full text" },
    { id: "stages", claim: "Name the stage you are stuck in.",
      finding: "In two 2-week web-development camps with 48 high-school students, explicit teaching of six problem-solving stages (reinterpret the prompt, search for analogous problems, search for solutions, evaluate a potential solution, implement it, evaluate the implementation), with prompts to track which stage one was in, made the guided students more productive and more independent than a control group, with more programming self-efficacy, metacognitive awareness and growth mindset. The six questions on each problem page carry these stages.",
      source: "Loksa, Ko, Jernigan, Oleson, Mendez & Burnett (2016), CHI 2016, 1449–1461 · checked on 24 December 2026",
      url: "https://doi.org/10.1145/2858036.2858252", doi: "10.1145/2858036.2858252", checked: "2026-12-24", basis: "full text" },
    { id: "parsons", claim: "Parsons problems and fill-the-blank templates are the quick step; a blank editor is the real test.",
      finding: "Students who practised on two-dimensional Parsons problems with distractors finished in significantly less time than students who fixed the same code or wrote it, and the groups did not differ significantly in what they learned or in what they remembered a week later. So the course uses them as the partly completed step after a worked example, and keeps blank-editor retries for testing what you can do.",
      source: "Ericson, Margulieux & Rick (2017), Koli Calling 2017, 20–29 · official abstract checked on 24 December 2026",
      url: "https://doi.org/10.1145/3141880.3141895", doi: "10.1145/3141880.3141895", checked: "2026-12-24", basis: "abstract" },
    { id: "generation", claim: "Commit to an answer before every reveal.",
      finding: "A meta-analysis of 445 effect sizes from 86 studies found that information people generate themselves is remembered better than information they only read, by about 0.40 standard deviations, with large differences between conditions. Predicting the output, naming the pattern or writing the invariant before the reveal is generation.",
      source: "Bertsch, Pesta, Wiscott & McDaniel (2007), Memory & Cognition 35(2), 201–210 · official abstract checked on 24 December 2026",
      url: "https://doi.org/10.3758/BF03193441", doi: "10.3758/BF03193441", checked: "2026-12-24", basis: "abstract" },
    { id: "watched", claim: "Warm up first, and practise while someone watches.",
      finding: "In a randomised trial, 48 computer-science students solved a longest-substring-without-repeats task on a whiteboard, either watched by an interviewer or alone. 61.5% of the watched students failed it against 36.3% of those working in private, the median score fell from 3 passed test cases to 1, and stress and cognitive load were both significantly greater under observation.",
      source: "Behroozi, Shirolkar, Barik & Parnin (2020), ESEC/FSE 2020, 481–492 · checked on 24 December 2026",
      url: "https://doi.org/10.1145/3368089.3409712", doi: "10.1145/3368089.3409712", checked: "2026-12-24", basis: "full text" },
    { id: "prompt", claim: "Work one example by hand before the editor opens.",
      finding: "In a controlled experiment, students whose automated assessment tool first scaffolded their reading of the problem prompt understood the prompt better, and finished the programming task more often, than the control group. Misreading the prompt is an early error that blocks everything after it, which is why the hand-example gate comes first.",
      source: "Prather, Pettit, Becker, Denny, Loksa, Peters, Albrecht & Masci (2019), SIGCSE 2019, 531–537 · official abstract checked on 24 December 2026",
      url: "https://doi.org/10.1145/3287324.3287374", doi: "10.1145/3287324.3287374", checked: "2026-12-24", basis: "abstract" },
    { id: "ai", claim: "Practise without AI assistants.",
      finding: "In 21 observed lab sessions with interviews and eye tracking, novice programmers solved a task with generative AI tools available, and 20 of the 21 completed it. Those already doing well used the tools to go faster on code they had planned; those who struggled kept their earlier metacognitive difficulties, met new ones, and often finished believing they had done better than they had.",
      source: "Prather, Reeves, Leinonen, MacNeil, Randrianasolo, Becker, Kimmel, Wright & Briggs (2024), ICER 2024, 469–486 · checked on 24 December 2026",
      url: "https://doi.org/10.1145/3632620.3671116", doi: "10.1145/3632620.3671116", checked: "2026-12-24", basis: "full text" },
    { id: "visualisation", claim: "The visualisers ask you to predict before every step.",
      finding: "A meta-study of 24 experiments on algorithm visualisation found mixed results: 11 found a significant effect. What learners did with a visualisation mattered more than what it showed. Of the 14 experiments that compared more and less active ways of using one, 10 (71%) found a significant difference.",
      source: "Hundhausen, Douglas & Stasko (2002), Journal of Visual Languages and Computing 13(3), 259–290 · checked on 24 December 2026",
      url: "https://doi.org/10.1006/jvlc.2002.0237", doi: "10.1006/jvlc.2002.0237", checked: "2026-12-24", basis: "full text" },
    { id: "engagement", claim: "A visualiser teaches only when you act on it.",
      finding: "An ITiCSE working group argued that a visualisation teaches little, however well it is made, unless the learner has to do something active with it, and proposed a classification of the ways learners can engage with one, with a framework for testing their effects. The course's visualisers therefore ask for a prediction before each step, let you change the input and log every answer.",
      source: "Naps, Rößling, Almstrum, Dann, Fleischer, Hundhausen, Korhonen, Malmi, McNally, Rodger & Velázquez-Iturbide (2002), ITiCSE working group report, 131–152 · official abstract checked on 24 December 2026",
      url: "https://doi.org/10.1145/960568.782998", doi: "10.1145/960568.782998", checked: "2026-12-24", basis: "abstract" }
  ]
};
