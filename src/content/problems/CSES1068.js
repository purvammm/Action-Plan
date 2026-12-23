export default {
  id: "CSES1068",
  source: "CSES 1068",
  site: "cses",
  num: 1068,
  title: "Weird Algorithm",
  url: "https://cses.fi/problemset/task/1068",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["io", "java"],
  module: "m02",

  contract: `<p><b>Input:</b> standard input holds one integer n. <b>Process:</b> starting from n, repeat one rule until the value is 1: an even value is halved, and an odd value is replaced by three times itself plus one. <b>Output:</b> print every value of this walk, from the starting n to the final 1 inclusive, on one line separated by spaces. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the CSES judge.</p>`,
  clarify: [
    { q: "Is the starting value printed?", a: "Yes. The walk begins with n itself and ends with 1, so for n = 1 the whole output is \"1\"." },
    { q: "How large can the values get?", a: "Much larger than n. The input fits in an int, but the walk from 113383 is the first one below 10⁶ to pass 2³¹ − 1, and the walk from 704511 climbs to 56 991 483 520. Values need a long." },
    { q: "Does every walk reach 1?", a: "For every n from 1 to 10⁶, yes: running all of them confirms it. For all positive integers this is the Collatz conjecture, still unproved, but the judge only uses this range." },
    { q: "Does the exact whitespace matter?", a: "The course checker compares whitespace-separated tokens, so spaces versus newlines would not fail a test. Print one line with single spaces anyway; it is what the statement asks for." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁶</p>`,
  target: `<p>For n ≤ 10⁶ the longest walk has 525 numbers (it starts at 837799), so the simulation itself is tiny: O(L) for a walk of L numbers. Nothing about the algorithm needs optimising. What decides the verdict is Java detail: the value range, which needs a <code>long</code>, and getting the output to the judge correctly.</p>`,
  handExample: {
    input: "5",
    answer: "5 16 8 4 2 1",
    accept: ["5 16 8 4 2 1", "5, 16, 8, 4, 2, 1"],
    explain: `<p>5 is odd, so the next value is 3 · 5 + 1 = 16. Then 16, 8, 4 and 2 are even and are halved until the walk reaches 1. The starting 5 and the final 1 are both printed.</p>`
  },
  six: {
    contract: "Read n; print the whole walk from n down to 1 (halve when even, 3n + 1 when odd), space-separated, including n and the final 1.",
    constraints: "n ≤ 10⁶, but walks climb as high as 56 991 483 520, so use a long; at most 525 numbers are printed.",
    example: "5 → 5 16 8 4 2 1.",
    brute: "Simulate the rule exactly as stated; that is already optimal, O(length of the walk).",
    bottleneck: "There is no algorithmic bottleneck. The risks are int overflow on 3n + 1 and output handling: build the text once, print it once, and flush anything you buffer yourself.",
    invariant: "out holds the walk from the start up to the current value, and n always equals the true current value. It breaks if n is an int: past 2³¹ − 1 it wraps around and never reaches 1."
  },
  hints: {
    h1: `<p>The rule is a direct simulation. Before you write it, ask how large the numbers can get on the way down to 1, for every allowed n.</p>`,
    h2: `<p>Keep the current value in a <code>long</code>: some walks that start below 10⁶ pass 2³¹ − 1. Collect every value in one <code>StringBuilder</code>, beginning with n itself.</p>`,
    idea: `<p>Read n with a <code>BufferedReader</code>. Append n; then, while n is not 1, apply the rule and append the new value after a space. Print the <code>StringBuilder</code> once at the end.</p>`
  },
  steps: [
    { label: "Read the input", html: `<p><code>BufferedReader in = new BufferedReader(new InputStreamReader(System.in))</code>, then <code>Long.parseLong(in.readLine().trim())</code>. For one number <code>Scanner</code> would also be fine; <code>BufferedReader</code> is the habit that stays fast when inputs have 10⁵ or more tokens.</p>` },
    { label: "Choose the type from the value range", html: `<p>The input fits in an int, but the walk does not: from 113383 the walk reaches 827370449, and 3 · 827370449 + 1 = 2482111348 is above 2³¹ − 1. A <code>long</code> holds about 9.2·10¹⁸, far above the highest value any walk in range reaches.</p>` },
    { label: "Simulate and collect", html: `<p>Append n to a <code>StringBuilder</code>. While <code>n != 1</code>, set <code>n = (n % 2 == 0) ? n / 2 : 3 * n + 1</code> and append a space and the new n.</p>` },
    { label: "Write once", html: `<p>Print the whole line with one <code>System.out.println(out)</code>. <code>System.out</code> flushes after every <code>println</code>, so one call means one write. If you use your own <code>PrintWriter</code> instead, it keeps the text in its buffer until you call <code>flush()</code> or <code>close()</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> At the top of each loop iteration, <code>out</code> contains, separated by single spaces, exactly the values of the walk from the start up to and including the current value, and <code>n</code> equals that current value.</p>
<p><b>Initialisation.</b> Before the loop, <code>out</code> holds the starting value and <code>n</code> is that value.</p>
<p><b>Maintenance.</b> One iteration applies the rule once and appends the result. The arithmetic is exact: every value reached from a start of at most 10⁶ stays below 5.7·10¹⁰, far inside the range of a <code>long</code>, so <code>3 * n + 1</code> never wraps around.</p>
<p><b>Termination.</b> The loop stops exactly when <code>n</code> becomes 1, after that 1 has been appended, so the printed line is the whole walk. Every start from 1 to 10⁶ reaches 1, which running all of them confirms, so the loop always ends for the judge's inputs.</p>`,
  complexity: `<p><b>Time.</b> O(L) for a walk of L numbers, with L ≤ 525 here: each step is one remainder, one comparison and one multiply or divide, plus a <code>StringBuilder.append</code> of at most 11 digits, amortised O(1) per character.</p>
<p><b>Space.</b> O(L) characters of output, a few kilobytes at most. Nothing else is stored.</p>
<p><b>Output cost in general.</b> <code>System.out</code> is created with autoflush on, so every <code>println</code> is a separate write to the operating system. With 525 numbers that does not matter; with 10⁵ lines or more, one <code>StringBuilder</code> or a <code>PrintWriter</code> around a <code>BufferedWriter</code>, flushed once, is the habit that keeps judge-style programs fast.</p>`,
  wrong: [
    {
      id: "w1", label: "An int that overflows", defect: "overflow",
      find: "long n = Long.parseLong(in.readLine().trim());", replace: "int n = Integer.parseInt(in.readLine().trim());",
      why: `<p>The input fits in an int, so <code>int</code> looks safe, but the walk outgrows it. From 113383 the 120th step computes 3 · 827370449 + 1 = 2482111348, which an <code>int</code> cannot hold: Java wraps it around to −1812855948 without any error. From there the walk continues among negative numbers, falls into a cycle that never contains 1, and the program runs until the time limit stops it. Multiply the largest value by 3 before choosing a type, as the overflow checklist says.</p>`,
      testIndex: 6
    },
    {
      id: "w2", label: "A PrintWriter that is never flushed", defect: "io",
      code: "import java.io.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        long n = Long.parseLong(in.readLine().trim());\n        PrintWriter out = new PrintWriter(new BufferedWriter(new OutputStreamWriter(System.out)));\n        out.print(n);\n        while (n != 1) {\n            n = (n % 2 == 0) ? n / 2 : 3 * n + 1;\n            out.print(' ');\n            out.print(n);\n        }\n        out.println();                                  // still only in the buffer\n    }\n}\n",
      why: `<p>A <code>PrintWriter</code> over a <code>BufferedWriter</code> is the right fast-output tool, but it collects text in memory and writes it only when you call <code>flush()</code> or <code>close()</code>. This program ends without either, so the buffered text is never written and the judge receives an empty output. Even <code>n = 1</code> fails. The fix is one line at the end of <code>main</code>: <code>out.flush();</code>, or <code>out.close();</code>, or a try-with-resources block around the writer.</p>`,
      testIndex: 2
    },
    {
      id: "w3", label: "A do-while loop that runs once too often for n = 1", defect: "edge-case",
      code: "import java.io.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        long n = Long.parseLong(in.readLine().trim());\n        StringBuilder out = new StringBuilder();\n        do {                                            // the body runs once before the test\n            out.append(n).append(' ');\n            n = (n % 2 == 0) ? n / 2 : 3 * n + 1;\n        } while (n != 1);\n        out.append(1);\n        System.out.println(out);\n    }\n}\n",
      why: `<p>A <code>do</code>-<code>while</code> loop always runs its body at least once, so for <code>n = 1</code> it applies the rule to 1 and walks 1 → 4 → 2 → 1, printing "1 4 2 1" instead of "1". Every other input is correct, which is why the smallest input on the edge-case checklist is the one to try. A plain <code>while (n != 1)</code> after printing the starting value has no special case.</p>`,
      testIndex: 2
    }
  ],
  variations: [
    `<p><b>Count the steps instead of printing them.</b> The same loop with a counter. Number of Steps to Reduce a Number to Zero (LeetCode 1342) is a cousin with a simpler rule.</p>`,
    `<p><b>Sort Integers by The Power Value (LeetCode 1387).</b> The number of steps to reach 1 is the "power" of a number. Computing it for a whole range repeats work, so memoise the step counts of values already seen.</p>`,
    `<p><b>Many test cases in one input.</b> Read the number of cases first and loop over them, appending every answer to one <code>StringBuilder</code> that is printed once at the end; one write instead of one per case.</p>`,
    `<p><b>Happy Number (LeetCode 202).</b> Another repeated rule, but there the walk can loop, so you detect the cycle with a <code>HashSet</code> or with fast and slow pointers instead of trusting it to end.</p>`
  ],
  explain: `<p>"I read one number n and print the whole walk: halve it when it's even, three n plus one when it's odd, until it's 1, including n and the 1. The algorithm is a direct simulation; the walk for n up to a million has at most 525 numbers, so time isn't the issue. Two Java details are. First, the values: n fits in an int, but the walk can climb far above it; from 113383 it already passes two to the thirty-one, so I keep n in a long. With an int it would wrap to a negative number and never reach 1. Second, output: I read with BufferedReader, append every value to one StringBuilder, and print it with a single println at the end. If I used my own PrintWriter, I'd have to flush it, or the output would be lost. The loop invariant is that the builder holds the walk so far and n is the current value. I'd test n equals 1, an even start, 113383, and 837799, the longest walk."</p>`,
  followups: [
    { q: "Why use a long when n is at most 10⁶?", a: "The input fits in an int, but the walk does not. From 113383 it passes 2³¹ − 1, and from 704511 it reaches 56 991 483 520. An int would wrap around to a negative number, and the walk would never reach 1." },
    { q: "When does printing with System.out.println in a loop become a problem?", a: "When the output has hundreds of thousands of lines. System.out flushes after every println, so each line is a separate write to the operating system. Build the text in a StringBuilder, or use a PrintWriter around a BufferedWriter, and write or flush it once at the end." }
  ],
  insight: {
    trigger: "A judge-style task that simulates a rule and prints every step.",
    technique: "BufferedReader to read, a long for values that grow, one StringBuilder for the output, printed once.",
    invariant: "The output holds the walk so far, and n always equals the true current value.",
    trap: "int overflow on 3n + 1, and a PrintWriter that is never flushed."
  },
  related: ["P0007", "P0509"]
};
