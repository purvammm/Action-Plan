export default {
  id: "RS33",
  source: "Rail Saathi original",
  site: "original",
  title: "Peak Hour",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["prefix-sums", "sweep-line"],
  module: "m28",

  statement: `<p>Rail Saathi wants to know when one of its busiest platforms is most crowded. Over a long holiday weekend the platform's ticket gates logged n passengers: passenger i was on the platform from minute a<sub>i</sub> to minute b<sub>i</sub>, both minutes included. Minutes are counted from the start of the weekend.</p>
<p>Find the minute at which the largest number of passengers were on the platform together, and that number. If several minutes share the largest number, report the earliest of them.</p>
<p><b>Input.</b> The first line holds n. Each of the next n lines holds a<sub>i</sub> and b<sub>i</sub>.</p>
<p><b>Output.</b> One line with two integers: the busiest minute and the number of passengers on the platform at that minute.</p>
<p><b>Constraints.</b> 1 ≤ n ≤ 2·10⁵ · 0 ≤ a<sub>i</sub> ≤ b<sub>i</sub> ≤ 10⁶ · time limit 2 seconds</p>
<p><b>Program.</b> A <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  examples: [
    { input: "3\n1 5\n3 8\n5 6", output: "5 3", explain: `<p>Minute 5 lies inside all three stays: it is the last minute of the first passenger and the first minute of the third. No other minute has three passengers.</p>` },
    { input: "2\n1 2\n5 6", output: "1 1", explain: `<p>The two passengers are never on the platform together, so minutes 1, 2, 5 and 6 all have one passenger. The earliest of them is reported.</p>` },
    { input: "4\n0 10\n2 3\n7 9\n3 7", output: "3 3", explain: `<p>Three passengers are present at minute 3 (stays 0–10, 2–3 and 3–7) and again at minute 7 (stays 0–10, 3–7 and 7–9). The tie goes to minute 3.</p>` }
  ],

  contract: `<p><b>Input:</b> n stays, each from minute a to minute b with both ends included. <b>Output:</b> the minute with the most passengers present and that count; among tied minutes, the earliest.</p>`,
  clarify: [
    { q: "Is a passenger still there at minute b?", a: "Yes, both ends are included. A stay from 5 to 5 is one minute long, and two stays that end and start at the same minute overlap at that minute." },
    { q: "What if several minutes share the largest count?", a: "Report the earliest of them." },
    { q: "Can a minute be 0, or exactly 10⁶?", a: "Both are possible. Minute 10⁶ needs care with any array indexed by minute: a stay that ends at 10⁶ stops counting at 10⁶ + 1." },
    { q: "Do the counts need a long?", a: "No. At most 2·10⁵ passengers can be present at once, which fits easily in an int." }
  ],
  constraints: `<p>1 ≤ n ≤ 2·10⁵ · 0 ≤ a ≤ b ≤ 10⁶ · 2 seconds</p>`,
  target: `<p>Adding each stay minute by minute costs the total length of all stays, up to 2·10⁵ × 10⁶ = 2·10¹¹ steps. The minutes form a small range, so one array cell per minute fits (10⁶ cells, 4 MB of ints): record only where each stay starts and stops, then one pass over the 10⁶ minutes rebuilds every count. That is O(n + M) for M = 10⁶ minutes. Sorting the 2n start and stop events also works, in O(n log n).</p>`,
  handExample: {
    input: "4\n2 6\n4 9\n6 7\n1 3",
    answer: "6 3",
    accept: ["6 3", "6, 3"],
    explain: `<p>Minute 6 is inside the stays 2–6, 4–9 and 6–7. Minutes 2 to 5 and minute 7 have two passengers, and minutes 1, 8 and 9 have one, so minute 6 is the only one with three.</p>`
  },
  six: {
    contract: "Stays from a to b with both ends included; print the earliest minute with the most passengers present, and that count.",
    constraints: "n ≤ 2·10⁵ and minutes ≤ 10⁶: one array cell per minute fits, so O(n + 10⁶); the counts fit in an int.",
    example: "Stays 1–5, 3–8 and 5–6 → minute 5 with 3.",
    brute: "Add one to every minute of every stay: up to 2·10⁵ × 10⁶ = 2·10¹¹ steps.",
    bottleneck: "A stay changes the count only where it starts and just after it ends. Record +1 at a and −1 at b + 1, and a running sum over the minutes gives every count.",
    invariant: "After minute t, present is the number of passengers at minute t, and bestMinute is the earliest minute so far with the largest count. It breaks with −1 at b instead of b + 1, a ≥ in the comparison, or an array without cell 10⁶ + 1."
  },
  hints: {
    h1: `<p>A stay adds one passenger to a whole range of minutes. At which minutes does the number of passengers on the platform actually change because of that stay?</p>`,
    h2: `<p>The count rises by one at minute a and falls by one at minute b + 1, because the passenger is still there at b. Store those changes in an array indexed by minute; what does a running sum over that array give you at each minute?</p>`,
    idea: `<p><code>int[] change = new int[10⁶ + 2]</code>; for each stay, <code>change[a]++</code> and <code>change[b + 1]--</code>. Then walk t from 0 to 10⁶ with <code>present += change[t]</code>, and remember t whenever <code>present</code> is strictly larger than the best so far, so ties keep the earlier minute.</p>`
  },
  steps: [
    { label: "Read the stays quickly", html: `<p>Read the 2n numbers with <code>BufferedReader</code> and a <code>StringTokenizer</code>; nothing but the changes needs to be stored.</p>` },
    { label: "Record where each count changes", html: `<p>For a stay from a to b, do <code>change[a]++</code> and <code>change[b + 1]--</code>. The passenger is still present at b, so they leave the count at b + 1. The array needs 10⁶ + 2 cells, so that b + 1 = 10⁶ + 1 is a valid index.</p>` },
    { label: "Rebuild every count with a running sum", html: `<p>Walk t from 0 to 10⁶ and add <code>change[t]</code> to <code>present</code>. After the addition, <code>present</code> is the number of passengers on the platform at minute t.</p>` },
    { label: "Keep the earliest peak", html: `<p>Update <code>best</code> and <code>bestMinute</code> only when <code>present &gt; best</code>. With a strict comparison a later minute with the same count never replaces an earlier one. Print <code>bestMinute</code> and <code>best</code>.</p>` }
  ],
  correctness: `<p><b>The running sum is the count.</b> Fix a minute t. A stay [a, b] contributes +1 to <code>change[a]</code> and −1 to <code>change[b + 1]</code>, so its contribution to the prefix sum <code>change[0] + … + change[t]</code> is 1 if a ≤ t &lt; b + 1, that is, if a ≤ t ≤ b, and 0 otherwise (either nothing has been added yet, or both the +1 and the −1 have). Summing over all stays, the prefix sum at t equals the number of passengers on the platform at minute t.</p>
<p><b>Invariant.</b> After the loop body for minute t, <code>present</code> is that prefix sum, the count at t, and <code>bestMinute</code> is the earliest minute in 0..t whose count is the largest so far, <code>best</code>. Initially nothing is counted; at each minute the strict comparison replaces the record only by a strictly larger count, so among equal counts the earliest minute stays.</p>
<p><b>Termination.</b> After t = 10⁶ every possible minute has been examined, so <code>bestMinute</code> is the earliest busiest minute. Because n ≥ 1, at least one minute has a count of 1 or more, so the record is set at least once.</p>`,
  complexity: `<p><b>Time.</b> O(n) to read the stays and record two changes each, then O(M) for the pass over the M + 1 = 10⁶ + 1 minutes: about 1.4·10⁶ simple steps in all, whatever the stay lengths.</p>
<p><b>Space.</b> O(M): one <code>int[]</code> of 10⁶ + 2 cells, 4 MB. If minutes could go up to 10⁹, the array would no longer fit, and sorting the 2n events (or compressing the minutes) would replace it, in O(n log n) time and O(n) space.</p>`,
  wrong: [
    {
      id: "w1", label: "Ending each stay one minute early", defect: "off-by-one",
      find: "            change[b + 1]--;                         // still present at minute b, gone from b + 1",
      replace: "            change[b]--;                             // treats minute b as already gone",
      why: `<p>The stay includes minute b, so the passenger may only leave the count at b + 1. With the −1 at b, every stay loses its last minute: in the first example the passenger of 1–5 is no longer counted at minute 5, so the peak there drops to 2 and the answer becomes 3 2 instead of 5 3. A one-minute stay such as 4–4 vanishes completely.</p>`,
      testIndex: 1
    },
    {
      id: "w2", label: "Letting a tie move the answer later", defect: "contract",
      find: "            if (present > best) {                    // strictly more: a tie keeps the earlier minute",
      replace: "            if (present >= best) {                   // a tie moves the answer later",
      why: `<p>With <code>&gt;=</code>, every later minute with the same count replaces the record, so the answer becomes the <i>latest</i> busiest minute. In the second example minutes 1, 2, 5 and 6 all have one passenger, and this version reports 6 instead of 1. The statement asks for the earliest, which a strict comparison gives for free while the minutes are scanned in increasing order.</p>`,
      testIndex: 2
    },
    {
      id: "w3", label: "An array one cell too short", defect: "edge-case",
      find: "        int[] change = new int[MAX + 2];             // change[t]: arrivals at t minus leavers just before t",
      replace: "        int[] change = new int[MAX + 1];             // one cell for each minute 0..MAX",
      why: `<p>One cell per minute looks like enough, but the −1 of a stay that ends at minute 10⁶ goes to index 10⁶ + 1. That index is outside an array of 10⁶ + 1 cells, so the very first such stay throws <code>ArrayIndexOutOfBoundsException</code>. The hidden test with a stay at the last minute catches it; size the array for the largest index you write, not just the largest minute.</p>`,
      testIndex: 5
    },
    {
      id: "w4", label: "Adding every minute of every stay", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        int n = Integer.parseInt(in.readLine().trim());\n        int[] count = new int[1_000_001];\n        for (int i = 0; i < n; i++) {\n            StringTokenizer st = new StringTokenizer(in.readLine());\n            int a = Integer.parseInt(st.nextToken()), b = Integer.parseInt(st.nextToken());\n            for (int t = a; t <= b; t++) count[t]++;                // one step for every minute of every stay\n        }\n        int best = 0, bestMinute = 0;\n        for (int t = 0; t <= 1_000_000; t++) if (count[t] > best) { best = count[t]; bestMinute = t; }\n        System.out.println(bestMinute + \" \" + best);\n    }\n}\n",
      why: `<p>The counts are exactly right, but the work is the total length of all stays. In the second performance test every passenger stays all 10⁶ + 1 minutes, so the inner loop runs about 2·10¹¹ times. Recording only the two minutes where each stay changes the count makes the cost independent of the stay lengths.</p>`,
      testIndex: 14
    }
  ],
  variations: [
    `<p><b>Car Pooling (LeetCode 1094) and Corporate Flight Bookings (LeetCode 1109).</b> The same start and stop changes, with a whole group added at once instead of one passenger, followed by one running sum.</p>`,
    `<p><b>Minutes up to 10⁹.</b> An array per minute no longer fits. Sort the 2n events instead, a +1 at a and a −1 at b + 1, with the −1 first when two events share a minute, and sweep them in order. Restaurant Customers (CSES 1619) is this version with distinct times.</p>`,
    `<p><b>Minimum Platforms (RS11).</b> Trains hold a platform on a half-open interval [arrival, departure), so the −1 goes at the departure minute itself, not one minute later. The only difference from this task is where each stay ends.</p>`,
    `<p><b>Answering many queries.</b> If the question were "how many passengers at minute t?" for 10⁵ different values of t, keep the rebuilt counts in an array after the pass and answer each query in O(1).</p>`
  ],
  explain: `<p>"Each stay covers a range of minutes, both ends included, and the minutes only go up to a million, so I can afford one array cell per minute. Adding one to every minute of every stay could be two times ten to the eleven steps, so instead I record where each count changes: plus one at minute a and minus one at minute b plus one, because the passenger is still there at b. Then one pass from minute zero to a million keeps a running sum, which is exactly the number of passengers at that minute. I keep the best count and its minute, and I update only when the count is strictly larger, so a tie keeps the earlier minute. The invariant is that after minute t the running sum is the count at t and the record is the earliest peak so far. The array needs a million and two cells, because b plus one can be a million and one. That's O(n plus a million) time and four megabytes. I'd test one-minute stays, stays that touch at an end, a tie, and a stay ending at the last minute."</p>`,
  followups: [
    { q: "What changes if minutes go up to 10⁹?", a: "The array would need 4 GB, so work with the 2n events instead: sort them by minute, with the −1 events at b + 1 before the +1 events at the same minute, and sweep in order keeping the running count. That is O(n log n) time and O(n) memory." },
    { q: "How would you also report how long the peak lasts?", a: "During the pass, track the current run of minutes whose count equals the running maximum. When a new maximum appears, start a new run; when the count drops, close the run. Keep the first run for the earliest peak, or the longest run if the question asks for that." }
  ],
  insight: {
    trigger: "Many intervals over a small integer range, and the question is about the count at single points.",
    technique: "A difference array: +1 at the start, −1 just after the end, then one running sum over the range.",
    invariant: "After position t, the running sum equals the number of intervals that contain t.",
    trap: "The −1 at b instead of b + 1 for inclusive ends, an array one cell too short, and >= where the earliest tie is wanted."
  },
  related: ["P1094", "P1109", "RS11", "CSES1619"]
};
