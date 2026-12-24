// Lesson 1.2 · Reading and tracing code. A method lesson: trace tables, predicting output,
// the Java memory model needed for tracing (frames, heap objects, references, aliasing), and the
// learner's own LeetCode 34 midpoint bug as the first "lesson from my bug".
const BUG_ROWS = [
  { state: "left 0, right 3", lo: 0, hi: 3, mid: 1, bad: false, note: "mid = left = 1; 3 &lt; 7, so left = 2" },
  { state: "left 2, right 3", lo: 2, hi: 3, mid: 0, bad: true, note: "mid = left = 0: outside [2, 3]" },
  { state: "left 1, right 3", lo: 1, hi: 3, mid: 1, bad: false, note: "grew back; mid = 1, then left = 2" },
  { state: "left 2, right 3", lo: 2, hi: 3, mid: -1, bad: false, note: "same state as row 2: no end" }
];
const NUMS = [1, 3, 5, 7];

export default {
  id: "m01-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m01-l1"],

  simple: `<p>Tracing means running code by hand, one step at a time, and writing down every variable after each step. It shows what the code really does, which is often not what you meant it to do. To trace Java correctly you need a simple picture of memory: each method call has its own frame of variables, arrays and objects live elsewhere, and an array variable holds only a reference, an arrow to the array.</p>`,

  analogy: {
    text: `<p>A reference is like a PNR number. Copying the PNR onto a second slip does not create a second booking: change the booking through either slip and there is still one booking, now changed. Writing a different PNR on your slip does not cancel the old booking; it only changes which booking your slip names.</p>`,
    limit: `<p>A PNR is a number you can read and compare. A Java reference is opaque: you cannot do arithmetic with it, and <code>==</code> on two references only tells you whether they name the same object, not whether two objects hold the same values.</p>`
  },

  how: `<p><b>Trace tables.</b> A trace table has one column for each variable that changes and one row for each step, usually one iteration of a loop. Write the values <i>after</i> the step, and include the final check of the loop condition, because off-by-one bugs live in the first and the last iteration. Trace the smallest input that reaches every branch: four elements are usually enough.</p>
<p><b>Predict, then run.</b> Before you run code, write down what you expect it to print. When the real output differs, the difference is information: it points at the exact place where your picture of the code is wrong. Every visualiser in this course asks for your prediction before it shows a step, for the same reason.</p>
<p>Tracing is not a beginner's chore. In an exam taken by 38 students after one semester of programming, scores on tracing loops correlated with scores on writing code (r = 0.63, explaining 39% of the variation), and tracing loops together with explaining code in plain English accounted for 46% of the variation in writing scores (Lopez et al., 2008). A correlation does not prove that practising tracing improves writing, but the two skills clearly travel together.</p>
<p><b>A model of Java execution, enough for tracing.</b></p>
<ul>
<li>Every method call gets a <i>stack frame</i>: a block of memory holding its parameters and local variables. When the method returns, its frame is gone.</li>
<li>Arrays and objects live on the <i>heap</i>. They are created with <code>new</code> or an array literal such as <code>{3, 1, 2}</code>, and they stay as long as something refers to them.</li>
<li>A variable of a primitive type (<code>int</code>, <code>long</code>, <code>boolean</code>, <code>char</code>, <code>double</code>) holds the value itself. A variable of any other type (an array, a <code>String</code>, an <code>ArrayList</code>, a class of your own) holds a <i>reference</i> to an object on the heap, or <code>null</code>, a reference to nothing.</li>
<li><code>int[] b = a;</code> copies the reference. Now <code>a</code> and <code>b</code> are <i>aliases</i>: two names for one array, so a write through either is seen through both. <code>a.clone()</code> or <code>Arrays.copyOf(a, a.length)</code> makes a second array.</li>
<li>Java passes every argument by value: the method receives a copy of what the caller's variable holds. For an <code>int</code> that is the number, so the method cannot change the caller's variable. For an array it is the reference, so <code>s[0] = 9</code> inside the method changes the caller's array, while <code>s = new int[3]</code> only points the method's own variable somewhere else.</li>
<li><code>==</code> on two references asks "the same object?"; <code>Arrays.equals(a, b)</code> asks "the same values?".</li>
</ul>
<p>This is a simplified model. The JVM may optimise, for example by never placing a short-lived object on the heap, but your program always behaves as if the model were true, so it is safe for tracing. The in-place problems you will meet, starting with this lesson's first problem, depend on it: the judge reads the array that your method changed.</p>
<p><b>Trace before you write.</b> Before you code a loop, trace your plan on the hand example: what should each variable hold after each iteration? If you cannot fill that table from your plan, the plan is not finished. After you code, trace the code on the same example. The first row where the two tables differ is the <i>first wrong state</i>, and the bug is in the step just before it.</p>
<p><b>The first lesson from your own bug.</b> In the 90-day guide your solution to LeetCode 34 (find the first and last position of a target in a sorted array) ran out of time. The search for the first position contained this line:</p>
<pre><code>int mid = left = (right - left) / 2;</code></pre>
<p>Read it the way Java does. An assignment is an expression whose value is the value assigned, and chained assignments run from right to left, so the line means <code>left = (right - left) / 2; int mid = left;</code>. It stores half the <i>width</i> of the interval, an offset, in <code>left</code> and in <code>mid</code>. The midpoint is that offset <i>added to</i> <code>left</code>. Replayed on <code>nums = [1, 3, 5, 7]</code> with target 7 (the third tab of the worked example):</p>
<ol>
<li>(left, right) = (0, 3): the line gives mid = left = 1, so it already moves left from 0 to 1 before any comparison. Here that is harmless, because nums[0] = 1 is smaller than 7. Since 3 &lt; 7, left = mid + 1 = 2. Nothing looks wrong yet.</li>
<li>(2, 3): the line gives (3 − 2) / 2 = 0, so mid = 0, outside the interval [2, 3], and left falls back from 2 to 0. <b>This is the first wrong state:</b> the interval grew instead of shrinking.</li>
<li>Since 1 &lt; 7, left = 1. From (1, 3) the line gives mid = left = 1, then left = 2: the state (2, 3) again. The loop repeats (2, 3) → (1, 3) → (2, 3) for ever and never looks at index 3, where the 7 is.</li>
</ol>
<p>The same line fails differently on other inputs. With target 1, the first iteration moves left from 0 to 1 before any comparison has ruled out index 0, so the search skips the answer and returns −1 instead of 0. With target 3 it returns the right answer, 1, by luck. That is why one passing test proves little, and why each bug in this course comes with a <i>separating test</i>: an input that the buggy version fails and the fixed version passes. Here, target 7 (it never stops) and target 1 (wrong answer) both separate; target 3 does not.</p>
<p>The fix adds the offset to the left end: <code>int mid = left + (right - left) / 2;</code>. Because 0 ≤ (right − left) / 2 ≤ right − left, the midpoint always lies inside [left, right], and every branch then moves left up or right down, so the interval shrinks on every iteration. Writing it as an offset rather than <code>(left + right) / 2</code> also avoids <code>int</code> overflow when both ends are large (lesson 2.1).</p>
<p>Step through it with predictions in the built-in lesson <a href="#/bugs/lc34-midpoint">The binary search that could run forever</a>; the same line is wrong version w1 on the <a href="#/problem/P0034">LeetCode 34 problem page</a>. Every "lesson from my bug" has the same parts: the buggy line, the input, the expected and the observed output, the first wrong state, the cause, the fix and a separating test. When your defect log shows a bug worth keeping, build the next one at <a href="#/bugs/new">New lesson from a bug</a>.</p>`,

  diagrams: [
    {
      id: "frames-heap", title: "Frames on the stack, arrays on the heap, while cancelLast(seats) runs",
      alt: "On the left, the stack holds two frames. The top frame, cancelLast, has one variable s. The frame below, main, has variables seats, alias, copy and free; free holds the number 5 itself. On the right, the heap holds two int arrays of length 3. The variables s, seats and alias all point to the first array, which holds 9, 1, 0, because they are copies of one reference. The variable copy points to the second array, made by seats.clone(), which holds 9, 7, 2.",
      svg: `<svg viewBox="0 0 640 262" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="20" y="22">Stack: one frame per call</text>
<text class="t t-b" x="360" y="22">Heap: arrays and objects</text>
<rect class="c-alt" x="20" y="34" width="230" height="52" rx="8"/>
<text class="t-s" x="32" y="52">cancelLast(int[] s), running</text>
<text class="t t-m" x="32" y="76">s</text><rect class="c-box" x="150" y="61" width="50" height="20" rx="4"/>
<rect class="c-box" x="20" y="98" width="230" height="156" rx="8"/>
<text class="t-s" x="32" y="116">main</text>
<text class="t t-m" x="32" y="142">seats</text><rect class="c-box" x="150" y="128" width="50" height="20" rx="4"/>
<text class="t t-m" x="32" y="174">alias</text><rect class="c-box" x="150" y="160" width="50" height="20" rx="4"/>
<text class="t t-m" x="32" y="206">copy</text><rect class="c-box" x="150" y="192" width="50" height="20" rx="4"/>
<text class="t t-m" x="32" y="238">free</text><rect class="c-box" x="150" y="224" width="50" height="20" rx="4"/><text class="t t-m" x="175" y="239" text-anchor="middle">5</text>
<circle class="c-hl" cx="175" cy="71" r="4"/><circle class="c-hl" cx="175" cy="138" r="4"/><circle class="c-hl" cx="175" cy="170" r="4"/><circle class="c-hl" cx="175" cy="202" r="4"/>
<path class="ar" d="M 179 71 L 354 74"/><path class="ar" d="M 179 138 L 354 82"/><path class="ar" d="M 179 170 L 354 90"/><path class="ar" d="M 179 202 L 354 194"/>
<text class="t-s" x="360" y="54">int[3], shared by s, seats and alias</text>
${[9, 1, 0].map((v, i) => `<rect class="c-hl" x="${360 + i * 52}" y="62" width="48" height="36" rx="6"/><text class="t" x="${384 + i * 52}" y="85" text-anchor="middle">${v}</text><text class="t-s" x="${384 + i * 52}" y="114" text-anchor="middle">${i}</text>`).join("")}
<text class="t-s" x="360" y="166">int[3], made by seats.clone()</text>
${[9, 7, 2].map((v, i) => `<rect class="c-box" x="${360 + i * 52}" y="174" width="48" height="36" rx="6"/><text class="t" x="${384 + i * 52}" y="197" text-anchor="middle">${v}</text><text class="t-s" x="${384 + i * 52}" y="226" text-anchor="middle">${i}</text>`).join("")}
</svg>`
    },
    {
      id: "midpoint-bug", title: "Your midpoint line replayed on [1, 3, 5, 7] with target 7",
      alt: "Four rows show the search interval over the array 1, 3, 5, 7 (indices 0 to 3). Row 1: left 0, right 3, the whole array is in the interval; the line sets mid and left to 1; 3 is less than 7, so left becomes 2. Row 2: left 2, right 3; the line sets mid and left to 0, a cell outside the interval, marked as the first wrong state. Row 3: left 1, right 3; the interval has grown back; mid becomes 1 and then left becomes 2. Row 4: left 2, right 3, the same state as row 2, so the loop repeats for ever and never reaches index 3, where the 7 is.",
      svg: `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg">
${BUG_ROWS.map((r, k) => {
  const y = 14 + k * 54;
  const cells = NUMS.map((v, j) => {
    const cls = j === r.mid ? (r.bad ? "c-bad" : "c-alt") : (j >= r.lo && j <= r.hi ? "c-hl" : "c-mute");
    return `<rect class="${cls}" x="${176 + j * 54}" y="${y}" width="48" height="34" rx="6"/><text class="t" x="${200 + j * 54}" y="${y + 22}" text-anchor="middle">${v}</text>`;
  }).join("");
  return `<text class="t-s t-b" x="10" y="${y + 14}">row ${k + 1}</text><text class="t-s" x="10" y="${y + 30}">${r.state}</text>${cells}<text class="t-s${r.bad ? " t-b" : ""}" x="402" y="${y + 22}">${r.note}</text>`;
}).join("")}
${NUMS.map((v, j) => `<text class="t-s" x="${200 + j * 54}" y="238" text-anchor="middle">index ${j}</text>`).join("")}
</svg>`
    }
  ],

  example: {
    title: "A trace table, references, and the midpoint bug replayed",
    tabs: [
      { label: "TraceTable.java", file: "practice/examples/m01-l2/TraceTable.java",
        output: "i | alight | board | onBoard | peak | peakStation\n0 | 0 | 40 | 40 | 40 | 0\n1 | 15 | 25 | 50 | 50 | 1\n2 | 30 | 10 | 30 | 50 | 1\n3 | 10 | 30 | 50 | 50 | 1\nbusiest after station 1 with 50 on board\naverage boarding per station: 26\n" },
      { label: "References.java", file: "practice/examples/m01-l2/References.java",
        output: "after alias[0] = 9:   seats = [9, 1, 2]\nafter copy[1] = 7:    seats = [9, 1, 2], copy = [9, 7, 2]\nalias == seats: true, copy == seats: false\nsame == seats: false, Arrays.equals(same, seats): true\nafter cancelLast:     seats = [9, 1, 0]\nafter replaceAll:     seats = [9, 1, 0]\nafter book(free):     free = 5\n" },
      { label: "MidpointBug.java", file: "practice/examples/m01-l2/MidpointBug.java",
        output: "target 7, buggy:\n  left=0 right=3 found=-1  mid=1 (left overwritten 0 -> 1)  nums[1]=3 < 7  -> left=2 right=3\n  left=2 right=3 found=-1  mid=0 (left overwritten 2 -> 0)  nums[0]=1 < 7  -> left=1 right=3\n  left=1 right=3 found=-1  mid=1 (left=1)  nums[1]=3 < 7  -> left=2 right=3\n  left=2 right=3 found=-1  <- seen before: the loop never ends\n  returns nothing (stopped by the replay)\ntarget 7, fixed:\n  left=0 right=3 found=-1  mid=1  nums[1]=3 < 7  -> left=2 right=3\n  left=2 right=3 found=-1  mid=2  nums[2]=5 < 7  -> left=3 right=3\n  left=3 right=3 found=-1  mid=3  nums[3]=7 == 7  -> left=3 right=2\n  returns 3\ntarget 1, buggy:\n  left=0 right=3 found=-1  mid=1 (left overwritten 0 -> 1)  nums[1]=3 > 1  -> left=1 right=0\n  returns -1\ntarget 1, fixed:\n  left=0 right=3 found=-1  mid=1  nums[1]=3 > 1  -> left=0 right=0\n  left=0 right=0 found=-1  mid=0  nums[0]=1 == 1  -> left=0 right=-1\n  returns 0\ntarget 3, buggy:\n  left=0 right=3 found=-1  mid=1 (left overwritten 0 -> 1)  nums[1]=3 == 3  -> left=1 right=0\n  returns 1\ntarget 3, fixed:\n  left=0 right=3 found=-1  mid=1  nums[1]=3 == 3  -> left=0 right=0\n  left=0 right=0 found=1  mid=0  nums[0]=1 < 3  -> left=1 right=0\n  returns 1\n" }
    ],
    note: `<p>Run each file with <code>java --source 21</code> and its name. In <b>TraceTable.java</b>, write your own table before you run it. Two rows are worth a second look: at station 3 the count returns to 50, but <code>onBoard &gt; peak</code> is false for a tie, so the earlier station 1 is kept; and the average is 26, not 26.25, because <code>105 / 4</code> divides two <code>int</code> values. <b>References.java</b> walks through the memory model: one array with two names, a clone, <code>==</code> against <code>Arrays.equals</code>, and the two methods, one that writes through its parameter and one that only reassigns it. <b>MidpointBug.java</b> replays your line next to the fix and stops the buggy loop the moment a state repeats; the guard exists only for the replay.</p>`
  },

  tryIt: [
    { type: "predict",
      q: `<p>Predict both numbers this prints, separated by a space, before you check.</p><pre><code>int[] fares = {50, 80, 120};
int[] f = fares;
f[2] = 100;
System.out.print(fares[2] + " ");
fares = new int[]{1, 2, 3};
System.out.println(f[2] + fares[2]);</code></pre>`,
      answer: "100 103", accept: ["100 103", "100, 103", "100 and 103"],
      explain: `<p><code>f</code> and <code>fares</code> start as aliases, so <code>f[2] = 100</code> changes the one array and <code>fares[2]</code> prints 100. Then <code>fares</code> is pointed at a new array, but <code>f</code> still names the old one: <code>f[2]</code> is 100 and <code>fares[2]</code> is 3, so the second number is 103. If you wrote 120 first, you thought <code>f = fares</code> made a copy. If you wrote 6 second, you thought reassigning <code>fares</code> moved <code>f</code> as well.</p>` },
    { type: "predict",
      q: `<p>Trace your buggy line once more, this time on <code>nums = [1, 3, 5, 7]</code> with target 1. What does the search for the first position return?</p><pre><code>int left = 0, right = nums.length - 1, found = -1;
while (left &lt;= right) {
    int mid = left = (right - left) / 2;
    if (nums[mid] == target) { found = mid; right = mid - 1; }
    else if (nums[mid] &lt; target) left = mid + 1;
    else right = mid - 1;
}
return found;</code></pre>`,
      answer: "-1", accept: ["-1", "−1", "minus 1", "minus one"],
      explain: `<p>The line sets mid = left = (3 − 0) / 2 = 1. Since 3 &gt; 1, right = 0. Now left = 1 &gt; right = 0, so the loop ends with found = −1. The answer is 0: the line moved left past index 0 before anything had ruled it out. The fixed line keeps left at 0, and the second iteration finds the 1.</p>` },
    { type: "fixbug",
      q: `<p>This method should return the fares with a booking fee added and leave the caller's array unchanged. After a call, the caller's array has changed too. Fix the first line of the method.</p>`,
      code: "static int[] withFee(int[] fares, int fee) {\n    int[] out = fares;\n    for (int i = 0; i < out.length; i++) out[i] += fee;\n    return out;\n}",
      answer: "int[] out = fares.clone();",
      accept: ["int[] out = fares.clone();", "fares.clone()", "Arrays.copyOf(fares, fares.length)", "int[] out = Arrays.copyOf(fares, fares.length);"],
      explain: `<p><code>int[] out = fares;</code> copies the reference, so the loop writes into the caller's array. <code>fares.clone()</code> (or <code>Arrays.copyOf(fares, fares.length)</code>) creates a second array first. Run on <code>{200, 350}</code> with fee 15, the buggy version leaves the caller holding <code>[215, 365]</code>; the fixed one leaves <code>[200, 350]</code>.</p>` }
  ],

  extraFiles: [
    { file: "practice/examples/m01-l2/PredictAlias.java", run: true, output: "100 103\n" },
    { file: "practice/examples/m01-l2/FeeBug.java", run: true, output: "buggy: result [215, 365], caller's fares [215, 365]\nfixed: result [215, 365], caller's fares [200, 350]\n" },
    { file: "practice/examples/m01-l2/QuizBump.java", run: true, output: "2 1\n" }
  ],

  trace: {
    widget: "binary-search", engine: "midpoint-bug",
    input: { nums: [1, 3, 5, 7], target: 7 },
    intro: `<p>This is your own search for the first position, with the midpoint line exactly as you typed it. Before each step, predict the new <code>mid</code> and the new bounds. Watch for the first state where <code>mid</code> falls outside [left, right].</p>`,
    second: {
      input: { nums: [2, 4, 6, 8, 10], target: 10 },
      columns: ["left", "right", "mid", "found"],
      intro: `<p>Now trace the same buggy line by hand on a longer array, without the visualiser. Fill all eight rows: one each time the midpoint line runs and one each time the comparison moves a bound. Check your table, then look back over it: which rows repeat, and what does that tell you about the loop?</p>`
    }
  },

  mistakes: [
    { mistake: `<p>Tracing what you meant instead of what you wrote: reading <code>int mid = left = (right - left) / 2;</code> as "the midpoint".</p>`,
      fix: `<p>Trace the literal text, one operator at a time. An assignment is an expression, and <code>a = b = x</code> means <code>a = (b = x)</code>: the line overwrites <code>left</code> before <code>mid</code> gets its value.</p>` },
    { mistake: `<p>Believing that <code>int[] b = a;</code> makes a copy.</p>`,
      fix: `<p>It copies the reference: one array, two names. Use <code>a.clone()</code> or <code>Arrays.copyOf(a, a.length)</code>. For a 2-D array, <code>clone()</code> copies only the outer array, so the rows are still shared (lesson 2.3).</p>` },
    { mistake: `<p>Concluding from "Java is pass-by-value" that a method cannot change the caller's array, or the opposite: that reassigning a parameter changes the caller's variable.</p>`,
      fix: `<p>The value passed is the reference. Writes through it (<code>s[0] = 9</code>) are visible to the caller; reassigning it (<code>s = new int[3]</code>) is not.</p>` },
    { mistake: `<p>Comparing two arrays with <code>==</code> to check that they hold the same values.</p>`,
      fix: `<p><code>==</code> compares identity. Use <code>Arrays.equals(a, b)</code>, or <code>Arrays.deepEquals</code> for arrays of arrays.</p>` },
    { mistake: `<p>Tracing only the "interesting" middle iterations and skipping the first iteration and the final loop check.</p>`,
      fix: `<p>Off-by-one bugs live at the edges. Always write the row for the first iteration, the last one, and the check that ends the loop.</p>` }
  ],

  production: `<p>Tracing is most of debugging at work: you read logs as a recorded trace, set breakpoints and watches in the IntelliJ IDEA or VS Code debugger to see each state, and read unfamiliar code in reviews by predicting what it does. Aliasing causes real production bugs. A getter that returns its internal array lets any caller change the object's state, which is why <i>Effective Java</i> recommends defensive copies, and why <code>List.copyOf</code> and unmodifiable views exist. A cache that hands out the same mutable object to every caller turns one caller's edit into everyone's data. When you read code, ask of every reference: who else holds this?</p>`,

  deeper: `<p><b>Why the line compiles.</b> The Java Language Specification (§15.26) defines an assignment as an expression whose value is the value of the variable after the assignment, and the assignment operators group from right to left. So <code>a = b = x</code> is legal and means <code>a = (b = x)</code>, and <code>int mid = left = expr;</code> declares <code>mid</code> while assigning to <code>left</code>. The compiler cannot know you meant <code>+</code>.</p>
<p><b>Strings and other immutable objects.</b> Aliasing a <code>String</code> is harmless, because no method can change a <code>String</code>; each "change" makes a new one. Aliasing a <code>StringBuilder</code>, an array or an <code>ArrayList</code> is not harmless.</p>
<p><b>Frames and deep recursion.</b> Each call pushes a frame, so a recursion 10<sup>5</sup> levels deep may need more stack than the JVM's default and throw <code>StackOverflowError</code>. Lessons 2.6 and M4 deal with this.</p>
<p><b>Tools that draw the model for you.</b> <a href="https://pythontutor.com/java.html">Python Tutor</a> runs small Java programs online and draws the frames and the heap after each step. Use it to check a hand trace, not to replace one: the point of tracing is that you can do it in an interview, with no tool.</p>`,

  interview: {
    answer: `<p>"Java always passes a copy of what the variable holds. For an int that's the number, so the method can't change the caller's variable. For an array it's a reference, so the method gets its own copy of an arrow to the same array: if it writes s[0] = 9, the caller sees it, but if it does s = new int[3], only the method's variable moves. That's why in-place problems work: the caller reads the array I modified. And if I need an independent copy, I call clone or Arrays.copyOf."</p>`,
    followups: [
      { q: "How would you copy a 2-D int array so that changing the copy never affects the original?", a: "Make a new outer array and clone each row: grid.clone() alone copies only the outer array, so the rows would still be shared." },
      { q: "Your loop never ends on one input. How do you find the cause?", a: "Trace or print the loop's state at the top of each iteration and look for a state that repeats. The step just before the first wrong state, for example a bound moving the wrong way, is the bug." }
    ]
  },

  recall: {
    line: "Trace the literal code into a table, one row per step; variables hold values or references; int[] b = a makes an alias; the midpoint is left + (right - left) / 2.",
    cards: [
      { front: "What does int[] b = a; copy, and how do you get a real copy?", back: "Only the reference: a and b name one array. Use a.clone() or Arrays.copyOf(a, a.length)." },
      { front: "A method gets int[] s from its caller. Which change does the caller see: s[0] = 9 or s = new int[3]?", back: "s[0] = 9, which writes through the shared reference. Reassigning s only changes the method's own copy of the reference." },
      { front: "Lesson from my bug: what does int mid = left = (right - left) / 2; do, and what is the fix?", back: "It stores half the interval's width in left, then in mid, so mid can fall outside [left, right] and left can move backwards: the search loops for ever (target 7 on [1, 3, 5, 7]) or skips the answer (target 1). Fix: int mid = left + (right - left) / 2;" },
      { front: "What goes into a trace table?", back: "One column per changing variable, one row per step with the values after it, including the first iteration, the last and the final loop check, on the smallest input that reaches every branch." }
    ]
  },

  references: [
    { title: "Java Language Specification, Java SE 21: §15.26 Assignment Operators", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.26" },
    { title: "Java Virtual Machine Specification, Java SE 21: §2.5 Run-Time Data Areas (frames and the heap)", url: "https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-2.html#jvms-2.5" },
    { title: "Lopez et al. (2008): Relationships between reading, tracing and writing skills in introductory programming", url: "https://doi.org/10.1145/1404520.1404531" }
  ],

  quick: [
    { type: "single", q: "After int[] a = {1, 2}; int[] b = a; b[0] = 5; what is a[0]?",
      options: [
        { t: "1, because b is a copy of a", ok: false, why: "b = a copies the reference, not the array, so there is only one array." },
        { t: "5, because a and b refer to the same array", ok: true, why: "The write through b changes the one array that a also refers to." },
        { t: "It does not compile, because an array cannot be assigned to another array variable", ok: false, why: "Assigning one array variable to another is legal; it makes an alias." }
      ] },
    { type: "short", q: "Replaying int mid = left = (right - left) / 2; on [1, 3, 5, 7] with target 7, which (left, right) state is the first to repeat?",
      answers: ["(2, 3)", "(2,3)", "2, 3", "2,3", "2 and 3", "left 2 right 3", "left=2 right=3", "left = 2, right = 3"],
      why: "(0, 3) leads to (2, 3); from there mid = 0 sends left back to 1, and (1, 3) leads to (2, 3) again, so the loop cycles for ever." },
    { type: "single", q: "Which statement about Java argument passing is true?",
      options: [
        { t: "Arrays are passed by reference, so reassigning the parameter inside the method changes the caller's variable", ok: false, why: "Reassigning the parameter changes only the method's own copy of the reference; the caller's variable still names the original array." },
        { t: "Every argument is passed by value; for an array the value is a reference, so writes through the parameter are visible to the caller", ok: true, why: "The method and the caller hold two copies of one reference, so they see the same array but have separate variables." },
        { t: "Primitives and arrays are both copied in full when passed, so the caller never sees a change", ok: false, why: "Only the reference is copied, not the array, so a write such as s[0] = 9 is visible to the caller." }
      ] }
  ]
};
