export default {
  id: "CSES1640",
  source: "CSES 1640",
  site: "cses",
  num: 1640,
  title: "Sum of Two Values",
  url: "https://cses.fi/problemset/task/1640",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["hashing", "two-pointers", "io"],
  module: "m28",

  contract: `<p><b>Input:</b> the first line holds n and x; the second line holds n integers a<sub>1</sub>, …, a<sub>n</sub>. <b>Task:</b> find two different positions i and j with a<sub>i</sub> + a<sub>j</sub> = x. <b>Output:</b> the two positions (numbered from 1) on one line, or the word <code>IMPOSSIBLE</code> if no such pair exists. When several pairs work, any one of them is accepted. The program is a <code>public class Main</code> that reads standard input and writes standard output, as on the CSES judge.</p>`,
  clarify: [
    { q: "Are positions numbered from 1, and in which order should I print them?", a: "From 1. Any valid pair is accepted, and the course checker accepts the two positions in either order. Printing the earlier position first is the natural habit." },
    { q: "May the two values be equal?", a: "Yes, as long as they sit at two different positions: for 3 3 with x = 6 the answer is 1 2. A single value may never be paired with itself, so 1 with x = 2 is IMPOSSIBLE." },
    { q: "Can a sum overflow an int?", a: "No. Two values add up to at most 2·10⁹, below 2³¹ − 1 ≈ 2.147·10⁹, and x − a is at least 1 − 10⁹. Using long for sums is still a good reflex when you are unsure." },
    { q: "Is the input sorted?", a: "No. The values arrive in any order, and the answer must refer to their original positions." }
  ],
  constraints: `<p>1 ≤ n ≤ 2·10⁵ · 1 ≤ x, a<sub>i</sub> ≤ 10⁹ · time limit 1 s on CSES</p>`,
  target: `<p>Checking every pair is n(n − 1)/2 ≈ 2·10¹⁰ additions for n = 2·10⁵, hundreds of times too slow. Sorting followed by two pointers is O(n log n), about 4·10⁶ steps, and one pass with a hash map is O(n) expected. Either fits easily. Reading 2·10⁵ numbers also calls for <code>BufferedReader</code> rather than <code>Scanner</code>.</p>`,
  handExample: {
    input: "5 12\n4 9 1 8 6",
    answer: "1 4",
    accept: ["1 4", "4 1", "1, 4", "4, 1"],
    explain: `<p>4 + 8 = 12, at positions 1 and 4. No other pair works: 6 + 6 would need the 6 twice, but it occurs at only one position, and 9 would need a 3.</p>`
  },
  six: {
    contract: "Two different 1-based positions whose values sum to x, any valid pair in either order; IMPOSSIBLE if there is none.",
    constraints: "n ≤ 2·10⁵, values and x ≤ 10⁹: O(n) or O(n log n); sums fit in an int; read with BufferedReader.",
    example: "x = 12 over 4 9 1 8 6 → 1 4 (4 + 8); 6 + 6 would use one position twice.",
    brute: "Try every pair i < j: about 2·10¹⁰ checks.",
    bottleneck: "For each value the brute force searches all earlier values for x − a. A HashMap from value to position answers that question in O(1).",
    invariant: "Before position i is read, the map holds the values at positions 1 to i − 1 and no pair among them works. It breaks if a value is stored before its partner is looked up: then it can pair with itself."
  },
  hints: {
    h1: `<p>Fix the later of the two positions. What exactly are you looking for among the values before it?</p>`,
    h2: `<p>You need an earlier position whose value is <code>x − a[i]</code>. Keep a <code>HashMap</code> from every value seen so far to a position where it occurs.</p>`,
    idea: `<p>One pass. For each position i, look up <code>x − a[i]</code>: if it is in the map, print that position and i, and stop. Otherwise record <code>a[i] → i</code>. Look up before you record, or a value equal to x/2 pairs with itself. If the loop ends, print <code>IMPOSSIBLE</code>.</p>`
  },
  steps: [
    { label: "Read the input quickly", html: `<p>Wrap <code>System.in</code> in a <code>BufferedReader</code> and take numbers from a <code>StringTokenizer</code> that moves to the next line when the current one runs out, so it does not matter how the numbers are split across lines.</p>` },
    { label: "Turn the pair search into a lookup", html: `<p>Every pair has a later position i. Its partner must be an earlier position holding <code>x − a[i]</code>, so the question at each i is "have I seen the value <code>x − a[i]</code>, and where?". A <code>HashMap&lt;Integer, Integer&gt;</code> from value to position answers it.</p>` },
    { label: "Look up first, then record", html: `<p>Call <code>positionOf.get(x - a)</code> before storing a. The map then holds only earlier positions, so a match is always a different position. <code>putIfAbsent</code> keeps the first position of a repeated value; any position of it would do.</p>` },
    { label: "Stop at the first pair, or report none", html: `<p>Print the stored position and i as soon as a lookup succeeds. If every position has been read without a match, no pair exists: print <code>IMPOSSIBLE</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Just before position i is read, <code>positionOf</code> contains exactly the values at positions 1 to i − 1, each mapped to a position where it occurs, and no two positions before i have values summing to x.</p>
<p><b>Initialisation.</b> Before position 1 the map is empty and there are no earlier positions.</p>
<p><b>Maintenance.</b> A valid pair whose later position is i exists exactly when some earlier position j has <code>a[j] = x − a[i]</code>, that is, exactly when <code>x − a[i]</code> is a key of the map. If it is, the stored j satisfies j &lt; i and <code>a[j] + a[i] = x</code>, so the printed answer is valid. If it is not, no pair ends at i, and recording <code>a[i]</code> restores the invariant for i + 1.</p>
<p><b>Termination.</b> Either a pair is printed, or the loop ends after position n, when by the invariant no two positions at all sum to x, so <code>IMPOSSIBLE</code> is correct. The two printed positions always differ, because the map never contains the current position.</p>`,
  complexity: `<p><b>Time.</b> Reading is O(n). The loop does one <code>HashMap.get</code> and one <code>putIfAbsent</code> per position, O(1) on average, so O(n) expected in total. If many keys collided in one bucket, Java's <code>HashMap</code> would turn that bucket into a balanced tree, so even then each operation is O(log n).</p>
<p><b>Space.</b> O(n): up to 2·10⁵ map entries, each a node plus a boxed key and value, roughly 50 bytes, about 10 MB in total. The sorting alternative uses about the same: an array of (value, position) pairs.</p>`,
  wrong: [
    {
      id: "w1", label: "Recording a value before looking for its partner", defect: "update-order",
      find: "            Integer j = positionOf.get(x - a);                // a partner seen earlier, never i itself\n            if (j != null) {\n                System.out.println(j + \" \" + i);\n                return;\n            }\n            positionOf.putIfAbsent(a, i);",
      replace: "            positionOf.putIfAbsent(a, i);                     // stored before the lookup\n            Integer j = positionOf.get(x - a);\n            if (j != null) {\n                System.out.println(j + \" \" + i);\n                return;\n            }",
      why: `<p>Once a is in the map, the lookup for <code>x − a</code> can find a itself whenever a = x/2. For the input <code>1 2</code> / <code>1</code> this version prints <code>1 1</code>, one position used twice, where the answer is IMPOSSIBLE. The invariant needs the map to hold only positions before the current one, so the lookup must come first.</p>`,
      testIndex: 4
    },
    {
      id: "w2", label: "Checking every pair", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int n = Integer.parseInt(st.nextToken()), x = Integer.parseInt(st.nextToken());\n        int[] a = new int[n];\n        st = new StringTokenizer(in.readLine());\n        for (int i = 0; i < n; i++) a[i] = Integer.parseInt(st.nextToken());\n        for (int i = 0; i < n; i++)\n            for (int j = i + 1; j < n; j++)                 // n(n - 1)/2 pairs\n                if (a[i] + a[j] == x) { System.out.println((i + 1) + \" \" + (j + 1)); return; }\n        System.out.println(\"IMPOSSIBLE\");\n    }\n}\n",
      why: `<p>Correct, and fast enough for every small test, which is why it is tempting. When no pair exists it must try all n(n − 1)/2 ≈ 2·10¹⁰ pairs for n = 2·10⁵, and the first performance test stops it at the time limit. The map replaces the inner loop with one O(1) lookup.</p>`,
      testIndex: 13
    },
    {
      id: "w3", label: "Printing positions in the sorted copy", defect: "contract",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int n = Integer.parseInt(st.nextToken()), x = Integer.parseInt(st.nextToken());\n        int[] a = new int[n];\n        st = new StringTokenizer(in.readLine());\n        for (int i = 0; i < n; i++) a[i] = Integer.parseInt(st.nextToken());\n        Arrays.sort(a);                                     // the original positions are lost here\n        int lo = 0, hi = n - 1;\n        while (lo < hi) {\n            long sum = (long) a[lo] + a[hi];\n            if (sum == x) { System.out.println((lo + 1) + \" \" + (hi + 1)); return; }\n            if (sum < x) lo++; else hi--;\n        }\n        System.out.println(\"IMPOSSIBLE\");\n    }\n}\n",
      why: `<p>The two-pointer search is right, but it runs on a sorted copy, and <code>lo + 1</code> and <code>hi + 1</code> are positions in that copy, not in the input. In the first test the sorted values are 2 3 4 6 8, and the pair 2 + 8 is printed as <code>1 5</code>; in the input, positions 1 and 5 hold 3 and 2. Sort (value, position) pairs instead, so every value carries its original position with it.</p>`,
      testIndex: 1
    }
  ],
  variations: [
    `<p><b>Sort and two pointers.</b> Sort pairs (value, original position), put <code>lo</code> at the start and <code>hi</code> at the end, move <code>lo</code> up while the sum is too small and <code>hi</code> down while it is too large. O(n log n) time with no hashing; print the stored positions.</p>`,
    `<p><b>Sum of Three Values (CSES 1641).</b> Fix the first value and run two pointers on the sorted rest: O(n²) for n ≤ 5000. The hash map idea extends too, but two pointers keep the memory small.</p>`,
    `<p><b>Two Sum (LeetCode 1).</b> The same lookup as a method returning an array, with a guarantee that exactly one answer exists.</p>`,
    `<p><b>Count the pairs instead.</b> Store how many times each value has appeared and add <code>count[x − a]</code> at every step. The count can reach n(n − 1)/2 ≈ 2·10¹⁰, so it needs a <code>long</code>.</p>`
  ],
  explain: `<p>"I need two different positions whose values add up to x, any valid pair, or IMPOSSIBLE. With n up to two hundred thousand, trying all pairs is about two times ten to the ten, so that's out. I fix the later position of the pair: its partner must be an earlier position holding x minus the current value. So I scan once with a HashMap from each value seen so far to its position. At each position I look up x minus a first; if it's there I print that position and the current one and stop, otherwise I record a. Looking up before recording is the invariant that matters: the map only holds earlier positions, so a value equal to half of x can't pair with itself. The sums fit in an int, since two values add up to at most two billion. That's O(n) expected time and O(n) space, and I read with BufferedReader because of the input size. I'd test a single value equal to half of x, two equal values, and a case with no answer."</p>`,
  followups: [
    { q: "What if the values were already sorted?", a: "Two pointers from both ends find a pair in O(n) time with O(1) extra space, with no map at all: if the sum is too small, move the left pointer right; if too large, move the right pointer left. That is Two Sum II, LeetCode 167." },
    { q: "Could chosen inputs make the HashMap slow?", a: "Keys can in principle be picked to collide in one bucket. Java's HashMap turns a long bucket into a balanced tree, so each operation stays O(log n) even then. Sorting with two pointers avoids hashing altogether and is O(n log n) in the worst case." }
  ],
  insight: {
    trigger: "Find two positions whose values add up to a target, with n around 10⁵ or more.",
    technique: "One pass with a HashMap from value to position: look up x − a, then record a.",
    invariant: "The map holds exactly the values before the current position, and no pair among them works.",
    trap: "Recording before looking up, so a value pairs with itself, and printing indices of a sorted copy instead of the original positions."
  },
  related: ["P0001", "P0167", "P0015", "P1679"]
};
