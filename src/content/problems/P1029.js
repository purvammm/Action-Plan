export default {
  id: "P1029",
  source: "LeetCode 1029",
  site: "leetcode",
  num: 1029,
  title: "Two City Scheduling",
  url: "https://leetcode.com/problems/two-city-scheduling/",
  difficulty: "Medium",
  tier: 2,
  minutes: 20,
  patterns: ["greedy", "sorting"],
  module: "m21",
  seenInGuide: true,

  contract: `<p>A company interviews 2n people. <code>costs[i] = [a, b]</code> gives the fare for flying person i to city A and to city B. Exactly n people must go to each city. Return the smallest possible total of the fares.</p>`,
  clarify: [
    { q: "Must the split be exactly n and n?", a: "Yes. Without that rule everyone would simply fly to their cheaper city." },
    { q: "Can a person's two fares be equal?", a: "Yes. Such a person costs the same in either city, so they can fill whichever side needs them." },
    { q: "Do ties in the order matter?", a: "No. Two people with the same difference a − b can swap cities without changing the total, so any tie order gives the same answer." },
    { q: "Can the total overflow?", a: "No. At most 100 fares of at most 1000 make 10⁵, and every difference a − b lies within ±999." }
  ],
  constraints: `<p>2n = <code>costs.length</code> · 2 ≤ <code>costs.length</code> ≤ 100 (even) · 1 ≤ a, b ≤ 1000</p>`,
  target: `<p>Trying every split means choosing n of 2n people: C(100, 50) ≈ 10²⁹ ways, impossible. A DP over (person, seats left in A) is O(n²) = 10⁴ steps and correct. The greedy that sorts by the difference is O(n log n) and is the answer interviewers look for, with a proof.</p>`,
  handExample: {
    input: "costs = [[50, 20], [30, 200], [40, 30], [10, 90]]",
    answer: "90",
    accept: ["90"],
    explain: `<p>The differences a − b are 30, −170, 10 and −80. The two smallest, −170 and −80, belong to persons 1 and 3, who fly to A for 30 + 10 = 40. Persons 0 and 2 fly to B for 20 + 30 = 50. The total is 40 + 50 = 90; every other split of the four people costs at least 180.</p>`
  },
  six: {
    contract: "2n people, fares a (city A) and b (city B); exactly n per city; minimise the total.",
    constraints: "2n ≤ 100, fares ≤ 1000: any polynomial method works; brute force over splits does not.",
    example: "[[10, 100], [20, 1000]] → 120: the second person flies to A, the first to B.",
    brute: "Try every choice of n people for A: C(2n, n) splits.",
    bottleneck: "Only the difference a − b says how much it matters where a person goes; once people are ordered by it, the split is forced.",
    invariant: "After sorting by a − b, the first n people have the n smallest differences and fly to A. It breaks if the order uses one city's fare alone, or takes the cheapest single fare first."
  },
  hints: {
    h1: `<p>Imagine everyone first booked to city B. Now n of them must be moved to A. What does moving one particular person change in the total?</p>`,
    h2: `<p>Moving person i from B to A changes the total by <code>a − b</code>. So the total is the sum of all b fares plus the sum of a − b over the people sent to A. Which n people make that second sum smallest?</p>`,
    idea: `<p>Sort a copy of <code>costs</code> by <code>a − b</code> with <code>Comparator.comparingInt(p -&gt; p[0] - p[1])</code>. The first n people fly to A and pay a; the rest fly to B and pay b. Return the sum.</p>`
  },
  steps: [
    { label: "Find the number that decides each person", html: `<p>For person i, <code>a − b</code> is what flying them to A adds compared with flying them to B. A very negative value means A is much cheaper; a large positive value means B is much cheaper. The fares themselves do not matter on their own.</p>` },
    { label: "Sort by the difference", html: `<p>Clone the array, so the caller's order survives, and sort with <code>Comparator.comparingInt(p -&gt; p[0] - p[1])</code>. The key is a value within ±999, not a comparator that subtracts two keys, so nothing can overflow.</p>` },
    { label: "Split at the middle", html: `<p>The first n people in that order fly to A and pay <code>p[0]</code>; the other n fly to B and pay <code>p[1]</code>. Add up the fares.</p>` }
  ],
  correctness: `<p><b>Exchange argument.</b> Write d(i) = a(i) − b(i). Take an optimal assignment and suppose it sends some person x to B and some person y to A with d(x) &lt; d(y). Swap them: x flies to A and y to B. The total changes by (a(x) + b(y)) − (b(x) + a(y)) = d(x) − d(y) &lt; 0, so the new assignment is cheaper than the optimum, which is impossible. Therefore in every optimal assignment, everyone sent to A has a difference no larger than anyone sent to B.</p>
<p><b>The sorted split has the same cost.</b> Sorting by d and sending the first n people to A gives an assignment with exactly that property. Two assignments with the property can differ only in which of several people with the same d, at the boundary, go to A; swapping two people with equal d changes the total by d(x) − d(y) = 0. So the sorted split costs the same as an optimal one, and it is optimal.</p>
<p><b>Another view.</b> The total equals (the sum of every b) + (the sum of d over the people sent to A). The first part is the same for every split, so the best split sends to A the n people with the smallest d, which is what the sort finds.</p>`,
  complexity: `<p><b>Time.</b> <code>clone()</code> copies 2n references, O(n). <code>Arrays.sort</code> on an object array is TimSort, O(n log n) comparisons; <code>comparingInt</code> computes the int key for each comparison without boxing. The final pass is O(n). Total O(n log n), tiny for 2n ≤ 100.</p>
<p><b>Space.</b> O(n) for the cloned array of references and TimSort's temporary buffer. The inner <code>int[2]</code> rows are shared with the caller, not copied.</p>`,
  traceNote: `<p>The rows are in sorted order of <code>a − b</code>. The two rows with −10 tie, and either order gives the same total; the city switches from A to B exactly in the middle, whatever the fares are.</p>`,
  wrong: [
    {
      id: "w1", label: "Sending the cheapest A fares to A", defect: "greedy",
      find: "Arrays.sort(people, Comparator.comparingInt(p -> p[0] - p[1]));",
      replace: "Arrays.sort(people, Comparator.comparingInt(p -> p[0]));            // the cheapest flights to A first",
      why: `<p>A cheap fare to A says nothing about how much is saved by using it. For [[10, 100], [20, 1000]], the first person has the cheaper A fare, so this version sends them to A and the second person to B for 1000: 1010 in all. Sending the second person to A saves 980, the first only 90, so the right split costs 20 + 100 = 120. The exchange argument names the key: the difference a − b.</p>`,
      test: { a: [[[10, 100], [20, 1000]]], e: 120 }, stress: true
    },
    {
      id: "w2", label: "Booking the cheapest single fare first", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public int twoCitySchedCost(int[][] costs) {\n        int m = costs.length, n = m / 2;\n        List<int[]> options = new ArrayList<>();                     // {fare, person, city}\n        for (int i = 0; i < m; i++) {\n            options.add(new int[]{costs[i][0], i, 0});\n            options.add(new int[]{costs[i][1], i, 1});\n        }\n        options.sort(Comparator.comparingInt(o -> o[0]));            // the cheapest fare anywhere first\n        boolean[] placed = new boolean[m];\n        int[] seats = {n, n};\n        int total = 0;\n        for (int[] o : options) {\n            if (placed[o[1]] || seats[o[2]] == 0) continue;\n            placed[o[1]] = true;\n            seats[o[2]]--;\n            total += o[0];\n        }\n        return total;\n    }\n}\n",
      why: `<p>Taking the cheapest fare on offer, again and again, looks like it must keep the total low. For [[10, 11], [12, 500]], the cheapest fare is the first person's 10 to A, which fills city A, so the second person must fly to B for 500. The first person barely cared (B costs only 1 more), while the second saves 488 by flying to A: 12 + 11 = 23 is the answer. A greedy has to compare what each choice costs the <i>others</i>, and the difference a − b does exactly that.</p>`,
      test: { a: [[[10, 11], [12, 500]]], e: 23 }
    },
    {
      id: "w3", label: "Trying every split", defect: "too-slow",
      code: "class Solution {\n    public int twoCitySchedCost(int[][] costs) {\n        return best(costs, 0, costs.length / 2, costs.length / 2);\n    }\n\n    private int best(int[][] costs, int i, int leftA, int leftB) {\n        if (i == costs.length) return 0;\n        int result = Integer.MAX_VALUE;\n        if (leftA > 0) result = Math.min(result, costs[i][0] + best(costs, i + 1, leftA - 1, leftB));\n        if (leftB > 0) result = Math.min(result, costs[i][1] + best(costs, i + 1, leftA, leftB - 1));\n        return result;\n    }\n}\n",
      why: `<p>The recursion is correct, but it visits every split: with 100 people that is C(100, 50) ≈ 10²⁹ leaves. The result of a call depends only on (i, leftA), since leftB follows from them, so memoising it would give an O(n²) DP; the sort-based greedy needs no search at all.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>An unequal split:</b> if k people must go to A and the rest to B, the same argument applies: send the k people with the smallest a − b to A.</p>`,
    `<p><b>Without sorting:</b> the total is the sum of every b plus the n smallest differences, and quickselect finds the n-th smallest difference in O(n) on average. The idea is the one behind Kth Largest Element in an Array (LeetCode 215).</p>`,
    `<p><b>Mice and Cheese (LeetCode 2611):</b> the same difference trick with k pieces for the first mouse: take the k largest values of reward1 − reward2.</p>`,
    `<p><b>Three cities with fixed counts:</b> the exchange between two people no longer yields a single sort order. A DP over (person, seats left in each city), or a min-cost flow, replaces the greedy.</p>`
  ],
  explain: `<p>"Every person has two fares, and exactly half must go to each city. I first imagined booking everyone to city B: then I have to move n people to A, and moving person i changes the total by a minus b. So the total is the sum of all the B fares plus the sum of a minus b over the people I move, and to minimise it I move the n people with the smallest differences. In code, I sort a copy of the array by a minus b, send the first half to A and the second half to B. The proof is an exchange argument: if someone in B had a smaller difference than someone in A, swapping them would make the total cheaper, so an optimal split must look like the sorted one. Sorting is O(n log n), the pass is linear, and the comparator uses a key, not a subtraction of two keys. I'd test all-equal fares, a case where the cheap A fare belongs to the wrong person, and ties."</p>`,
  followups: [
    { q: "Why is sorting by the A fare wrong if the cheap A fares are the ones you use?", a: "Because the question is what you save, not what you pay. A person with a cheap A fare and an even cheaper B fare gains nothing from A. The difference a − b measures the saving, and the exchange argument shows it decides the order." },
    { q: "How would you solve it if the greedy's proof did not apply, say with three cities?", a: "With a DP: dp over the people processed so far and the seats still free in each city, taking the minimum of the choices for the current person. With counts n, n and n that is O(n³) states, fine for small n." }
  ],
  insight: {
    trigger: "Split items between two options with fixed counts, each item with a cost for each option.",
    technique: "Sort by the difference of the two costs and give the first half to the first option.",
    invariant: "In an optimal split, everyone on side A has a difference no larger than anyone on side B; otherwise a swap saves money.",
    trap: "Sorting by one option's cost alone, or booking the cheapest single option first; both ignore what the choice costs the others."
  },
  related: ["P0455", "P0215", "P0435"]
};
