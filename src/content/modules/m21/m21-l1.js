// Lesson 21.1 · When greedy is correct. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m21-l1/.
const M = 20;                                                            // px per minute in the swap diagram
const job = (x, y, w, label, cls) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="30" rx="5"/><text class="t" x="${x + w / 2}" y="${y + 20}" text-anchor="middle">${label}</text>`;
const X = t => 40 + t * 45;                                              // time scale of the stays-ahead diagram
const iv = (a, b, y, label, cls) => `<rect class="${cls}" x="${X(a)}" y="${y}" width="${X(b) - X(a)}" height="24" rx="4"/><text class="t" x="${(X(a) + X(b)) / 2}" y="${y + 17}" text-anchor="middle">${label}</text>`;

export default {
  id: "m21-l1",
  minutes: 60,
  label: "Core",
  prereqs: ["m13-l2", "m04-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>A greedy algorithm builds its answer one step at a time, always taking the choice that looks best right now and never going back. When it works it is short and fast, often a sort and one loop. Many natural greedy rules are wrong, though, so a greedy idea only counts once it has a proof, and the first thing to do with a new rule is to try to break it on small inputs.</p>`,
  analogy: {
    text: `<p>Hiking in fog with no map, you can always take the step that goes uphill. You will reach a top, but perhaps only a small hill next to the real summit. A greedy proof is the map that shows there is only one top, so that every uphill step leads to it.</p>`,
    limit: `<p>The hiker never learns whether the hill was the highest; with an algorithm you can check, either with a proof that holds for every input or with one small counterexample that shows a second, higher top.</p>`
  },
  how: `<p><b>What a greedy algorithm is.</b> It makes a sequence of choices, each by a fixed local rule (the earliest end, the smallest cookie that fits, the largest coin), and never revisits one. That makes it fast, usually a sort and one pass, O(n log n). It also makes it fragile: the rule only looks at the present, and an early choice can block a better plan later.</p>
<p><b>The two properties.</b> A greedy algorithm is correct when two things hold. The <i>greedy-choice property</i>: some optimal solution makes the same first choice as the greedy. <i>Optimal substructure</i>: after that choice, what is left is a smaller problem of the same kind, and an optimal answer to it completes an optimal answer to the whole. Induction on the number of choices then finishes the proof. In code the two become one invariant: after every step, some optimal solution agrees with all the choices made so far.</p>
<p><b>Proof tool 1: the exchange argument.</b> Take any optimal solution O. Where it disagrees with the greedy's choice, change O by swapping its choice for the greedy's, and show that the result is still allowed and no worse. Then some optimal solution agrees with the greedy, and induction does the rest. Lesson 13.2 swapped a best schedule's first interval for the one that ends first. A second common form swaps an adjacent pair. One ticket counter serves passengers whose requests take t minutes, and each passenger waits for everyone served before them. If an 8-minute request stands just before a 3-minute one, swapping the two leaves everyone else's wait unchanged and cuts the pair's waiting by 8 − 3 = 5 (first diagram, and the second tab of the worked example). An order with no such pair is sorted, so shortest first is optimal. The same swap, with a different key, sorts the people of Two City Scheduling in lesson 21.2.</p>
<p><b>Proof tool 2: greedy stays ahead.</b> Choose a measure of progress after k steps and prove by induction that, after every step, the greedy is at least as far ahead as any other solution. For interval scheduling the measure is the end of the k-th kept interval. The greedy's first interval ends no later than anyone's, because it ends first of all. If the greedy's k-th interval ends no later than another solution's k-th, then that solution's (k + 1)-th interval starts after both, so the greedy could take it, and it takes one that ends no later (second diagram). So the other solution can never be longer. Problems that measure progress by distance, such as refuelling where the stop farthest along is the best one, are usually proved this way.</p>
<p><b>Proof tool 3: a bound that the greedy meets.</b> Sometimes the greedy's own choices prove it optimal. The stabbing greedy of lesson 13.2 places each point because of an interval that shares no point with the intervals behind the earlier points; disjoint intervals need different points, so no plan uses fewer. Showing a lower bound that every solution must pay, and that the greedy pays exactly that, is a proof too.</p>
<p><b>Counterexamples.</b> One small input on which the greedy is worse than the best answer ends the discussion. Change-making is the classic example. With Rail Saathi's coins and notes (₹1, 2, 5, 10, 20, 50, 100, 200, 500), "the largest that fits" is always optimal. A canteen that issues tokens worth 1, 3 and 4 is different: the greedy pays 6 as 4 + 1 + 1, three tokens, where 3 + 3 needs two. Its first choice, the 4, is already wrong, so the greedy-choice property fails. Kozen and Zaks proved that if largest-first fails for a coin system at all, it fails below the sum of the two largest coins, which is why the worked example only has to check the amounts below 700 to clear the rupee system.</p>
<p><b>The habit: break it before you code it.</b> When a greedy rule comes to mind, spend two minutes trying to break it. Say the rule in one sentence. Try the inputs that hurt greedy rules: ties, the largest and smallest values, an item that looks best but blocks two others, and inputs of two or three items. If the problem is small enough, compare the rule with a brute force on every input up to size 5 or 6; the template has the harness, and the module lab does this for three problems. If no counterexample appears, write the exchange argument or the stays-ahead induction in three sentences. If you can find neither, distrust the rule and think about dynamic programming.</p>
<p><b>Greedy or DP?</b> The canteen tokens show the boundary. Dynamic programming (module 22) tries every first choice and keeps the best one, so it is right whenever the problem has optimal substructure. Greedy commits to one first choice, so it is right only when that choice is provably safe. Fractional knapsack, where you may take part of an item, is solved greedily by value per kilogram; 0/1 knapsack, where each item is taken whole or not at all, needs DP.</p>`,
  diagrams: [
    {
      id: "adjacent-swap", title: "The exchange: swapping an adjacent out-of-order pair saves exactly the difference",
      alt: "Top row, before: the passengers served earlier take W minutes in total, then an 8-minute request, then a 3-minute request, then the rest. The 3-minute passenger waits W + 8. Bottom row, after the swap: W minutes, then the 3-minute request, then the 8-minute one, then the rest. The 8-minute passenger now waits W + 3. Nobody outside the pair waits a different time, so the total waiting drops by 8 − 3 = 5 minutes. An order with no such pair is sorted shortest first.",
      svg: `<svg viewBox="0 0 600 240" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="22">before</text>
${job(20, 30, 180, "served earlier: W min", "c-mute")}${job(200, 30, 8 * M, "8 min", "c-alt")}${job(360, 30, 3 * M, "3 min", "c-hl")}${job(420, 30, 160, "the rest", "c-mute")}
<text class="t-s" x="20" y="84">the 3-minute passenger waits W + 8</text>
<text class="t-s" x="20" y="116">after the swap</text>
${job(20, 124, 180, "served earlier: W min", "c-mute")}${job(200, 124, 3 * M, "3 min", "c-hl")}${job(260, 124, 8 * M, "8 min", "c-alt")}${job(420, 124, 160, "the rest", "c-mute")}
<text class="t-s" x="20" y="178">the 8-minute passenger waits W + 3; everyone else waits exactly as before</text>
<text class="t t-b" x="20" y="212">total waiting drops by 8 − 3 = 5</text>
<text class="t-s" x="20" y="232">so an order with no longer-before-shorter pair, shortest first, is optimal</text>
</svg>`
    },
    {
      id: "stays-ahead", title: "Greedy stays ahead: the greedy's k-th interval ends no later than any other plan's k-th",
      alt: "Five half-open requests: [0, 2), [1, 4), [2, 5), [5, 9) and [6, 8). Top row, the earliest-end greedy keeps [0, 2), [2, 5) and [6, 8). Bottom row, another compatible plan keeps [1, 4) and [5, 9). After one interval the greedy is at time 2 and the other plan at 4; after two, 5 against 9. Because the greedy is never behind, it can always take one more interval whenever the other plan can, so it keeps at least as many: 3 against 2.",
      svg: `<svg viewBox="0 0 600 230" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="${X(0)}" y="22">greedy (earliest end)</text>
${iv(0, 2, 30, "g1", "c-hl")}${iv(2, 5, 30, "g2", "c-hl")}${iv(6, 8, 30, "g3", "c-hl")}
<text class="t-s" x="${X(0)}" y="96">another compatible plan</text>
${iv(1, 4, 104, "o1", "c-alt")}${iv(5, 9, 104, "o2", "c-alt")}
<path class="ln-dash" d="M ${X(2)} 58 L ${X(2)} 140"/><path class="ln-dash" d="M ${X(4)} 58 L ${X(4)} 140"/>
<path class="ln-dash" d="M ${X(5)} 58 L ${X(5)} 140"/><path class="ln-dash" d="M ${X(9)} 58 L ${X(9)} 140"/>
${[0, 2, 4, 5, 6, 8, 9, 12].map(t => `<text class="t-s" x="${X(t)}" y="156" text-anchor="middle">${t}</text>`).join("")}
<text class="t-s" x="${X(0)}" y="186">after 1 interval: greedy at 2, the other plan at 4; after 2: 5 against 9</text>
<text class="t-s" x="${X(0)}" y="206">never behind, so whenever the other plan can take one more, the greedy can too</text>
</svg>`
    }
  ],
  example: {
    title: "When largest-first change is optimal, and the swap behind shortest first",
    tabs: [
      { label: "ChangeMachine.java", file: "practice/examples/m21-l1/ChangeMachine.java",
        output: "Rs coins and notes [500, 200, 100, 50, 20, 10, 5, 2, 1]: greedy is optimal for every amount from 1 to 699\n  (Kozen and Zaks: a failure, if there were one, would come below 500 + 200 = 700)\ncanteen tokens [4, 3, 1]: greedy is wrong for 24 of the amounts 1 to 100\n  first failure at 6: greedy 4 + 1 + 1 (3 pieces), best 3 + 3 (2 pieces)\n" },
      { label: "ClerkOrder.java", file: "practice/examples/m21-l1/ClerkOrder.java",
        output: "arrival order [8, 3, 12, 5, 2, 10]: total waiting 100 minutes\nswap the adjacent pair (8, 3): total 95, which saves 8 - 3 = 5\nshortest first [2, 3, 5, 8, 10, 12]: total waiting 63 minutes\nbest of all 720 orders: 63 minutes\n" }
    ],
    note: `<p>Run each with <code>java --source 21 ChangeMachine.java</code> (and so on). <b>ChangeMachine</b> compares largest-first change with a DP that knows the true minimum for every amount. For the rupee system it checks every amount below 700, which by the Kozen–Zaks bound clears all amounts; for the canteen's tokens it finds the first failure at 6 and counts 24 failures up to 100 (6, 10, 14 and every fourth amount after). <b>ClerkOrder</b> applies the exchange step once, to the first adjacent pair that is out of order, and sees exactly 8 − 3 = 5 minutes saved; then it confirms that shortest first matches the best of all 720 orders. The totals are <code>long</code> because n passengers each waiting up to the sum of all requests can pass 2³¹ − 1.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>Coins worth 1, 5, 6 and 9. What is the smallest amount for which "the largest coin that fits" uses more coins than necessary?</p>`,
      answer: "11", accept: ["11"],
      explain: `<p>Up to 10 the greedy is optimal (10 = 9 + 1 and 5 + 5 both use two coins). At 11 the greedy pays 9 + 1 + 1, three coins, while 5 + 6 needs two. <code>CoinBreak.java</code> searches upwards and prints <code>first failure at 11: greedy 3, best 2</code>; it also prints that for tokens 1, 3, 4 the amount 10 costs the greedy 4 tokens against 3.</p>` },
    { type: "choose", q: `<p>A greedy rule agrees with a brute force on 2 000 random small inputs. What does that tell you?</p>`,
      options: [
        { t: "Counterexamples, if any, are rare or need other inputs; the rule still needs a proof", ok: true, why: "Random tests sample the inputs. A rule can fail on 1 input in 2 000, as fewest conflicts did in the M13 lab, or only on sizes the test never tried." },
        { t: "The rule is correct", ok: false, why: "Passing tests is evidence, not a proof; only an argument that covers every input is." },
        { t: "The rule is correct for every input up to the size that was tested", ok: false, why: "Random inputs do not cover every input of that size; an exhaustive search would, which is why the lab enumerates them." },
        { t: "The brute force must be wrong too, since they agree", ok: false, why: "Agreement is what you hope for; it only means no difference was found on those inputs." }
      ] },
    { type: "write", q: `<p>A colleague says: "To finish as many jobs as possible before their deadlines, always do the shortest job first." Give a counterexample with two jobs, written as (hours, deadline hour), and say what each order achieves. Work starts at hour 0.</p>`,
      answer: `<p>Jobs (2 h, by hour 2) and (1 h, by hour 3). Shortest first runs the 1-hour job until hour 1 and the 2-hour job until hour 3, which misses its deadline of 2: one job on time. Earliest deadline first runs the 2-hour job until hour 2 and the 1-hour job until hour 3: both on time. So shortest first is not optimal.</p>`,
      explain: `<p>Self-check: your two jobs must give a different count for the two orders, and the shorter job must have the later deadline. The right rule takes jobs by deadline and, when the plan runs late, drops the longest job taken so far; lesson 21.3 proves it and runs it on Rail Saathi's depot jobs.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m21-l1/CoinBreak.java", run: true, output: "tokens [4, 3, 1], amount 10: greedy 4, best 3\ncoins [9, 6, 5, 1]: first failure at 11: greedy 3, best 2\n" }
  ],
  mistakes: [
    { mistake: `<p>Trusting a greedy rule because it passes the examples in the statement.</p>`, fix: `<p>Examples are chosen to explain the problem, not to break your rule. Giving each child the largest cookie passes many inputs and fails on <code>g = [1, 2]</code>, <code>s = [1, 2]</code> (P0455#w1). Try ties and two-item inputs, then a brute force on all small inputs.</p>` },
    { mistake: `<p>Proving that the first choice is safe and stopping there.</p>`, fix: `<p>The induction also needs optimal substructure: say what problem is left after the choice and why an optimal answer to it completes an optimal answer to the whole. For the counter: after the shortest request, the rest is the same problem on n − 1 passengers, each waiting the same extra amount.</p>` },
    { mistake: `<p>An exchange argument whose swap produces something that is not allowed.</p>`, fix: `<p>After the swap, check feasibility as well as cost. Swapping two cookies between children only works if each cookie still satisfies its new child, which is why the proof gives the least greedy child the smallest cookie that fits, not just any small cookie.</p>` },
    { mistake: `<p>Sorting by a key that looks natural instead of the key the exchange produces.</p>`, fix: `<p>In Two City Scheduling, sending the n cheapest A fares to A costs 1 010 instead of 120 on <code>[[10, 100], [20, 1000]]</code> (P1029#w1), and booking the cheapest single fare first fails too (P1029#w2). The swap compares a − b between two people, so that is the key.</p>` },
    { mistake: `<p>Forgetting that ties and equal values can change a greedy's answer.</p>`, fix: `<p>State what the rule does on a tie and include ties in your tests; in the module lab, "start at the station with the most gas" is first wrong on a tie between two stations with equal gas.</p>` }
  ],
  production: `<p>Proven greedy algorithms run underneath much everyday software. DEFLATE, the compression in zip, gzip and PNG, builds Huffman codes by repeatedly merging the two least frequent symbols, a greedy proved optimal by an exchange argument. Link-state routing protocols such as OSPF have every router compute shortest paths with Dijkstra's algorithm, whose correctness is a stays-ahead argument (lesson 20.3), and network design tools use Kruskal and Prim. Batch systems that know each job's length in advance serve shortest jobs first to minimise the average wait, the counter of this lesson; interactive schedulers cannot know lengths, so they approximate it. Currencies are designed as canonical coin systems so that cash registers, vending machines and ATMs can make change greedily, which the rupee system passes; a system like the canteen tokens would need a DP in every till. Caching shows the other side: evicting the item used furthest in the future is provably optimal by an exchange argument, but it needs the future, so real caches approximate it with LRU. At Rail Saathi, the ticket machines make change largest-first, and the test that clears every amount below 700 is part of the machine software's release checks. The engineering lesson is the same as in interviews: a greedy rule that has a proof is cheap and safe; one without a proof is a bug waiting for the right input.</p>`,
  deeper: `<p><b>Matroids.</b> The Rado–Edmonds theorem says exactly when "sort by weight, take each item that keeps the set feasible" is optimal for every choice of weights: when the feasible sets form a matroid (every subset of a feasible set is feasible, and a smaller feasible set can always be extended from a larger one). Forests of a graph form a matroid, which is why Kruskal works; sets of items under a weight limit do not, which is why 0/1 knapsack needs DP.</p>
<p><b>Canonical coin systems.</b> Kozen and Zaks (1994) showed that the smallest counterexample, if one exists, lies below the sum of the two largest coins, and Pearson (2005) gave a polynomial-time test for whether a coin system is canonical. Both make "is greedy change safe here?" a checkable question rather than a guess.</p>
<p><b>Weighted waiting times.</b> If passengers have weights (priorities) and you minimise the weighted total waiting, the same adjacent swap gives Smith's rule: order by t / w. Compare with cross-multiplication, <code>Long.compare((long) t1 * w2, (long) t2 * w1)</code>, to avoid floating point.</p>
<p><b>Greedy as an approximation.</b> Some greedy rules are not optimal but provably close. For set cover, taking the set that covers the most uncovered elements is within a factor of about ln n of the optimum, and no polynomial-time algorithm does much better unless P = NP. In interviews, say plainly when a greedy is a heuristic rather than an exact algorithm.</p>`,
  interview: {
    answer: `<p>"My first idea is greedy: sort the children by greed and the cookies by size, and give each child, from the least greedy, the smallest cookie that fits. Before coding I'd try to break it: ties, a big cookie that fits everyone, two children and two cookies. Then I'd justify it with an exchange argument. Take any optimal assignment. If it doesn't give the least greedy child the smallest cookie that fits, I reassign: that cookie goes to the least greedy child, and whoever held it gets that child's old cookie, which is at least as large and still fits. The count never drops. So some optimal answer agrees with my first choice, and what's left is the same problem with one child and one cookie fewer; induction finishes it. The invariant in the loop is that the children matched so far are matched as in some optimal answer. Cost: two sorts, O(n log n + m log m), and one linear pass with two pointers, O(1) extra space apart from the sort. If someone proposed a rule I couldn't prove, I'd compare it with a brute force on small inputs and fall back to DP."</p>`,
    followups: [
      { q: "How do you know a greedy is wrong?", a: "A counterexample: a small input where it is worse than the brute force. I look for ties, extremes and an item that looks best but blocks two others, or I enumerate all inputs up to size five or six." },
      { q: "When would you switch to DP?", a: "When the first choice cannot be shown safe: an early choice changes what is possible later in a way the rule can't see, as with coins 1, 3 and 4, or items that have both a weight and a value." }
    ]
  },
  recall: {
    line: "Greedy = one safe choice per step, never undone. Prove it: exchange, stays ahead, or a bound it meets. Break it first: ties, extremes, two items, brute force on all small inputs. Coins {1, 3, 4} at 6.",
    cards: [
      { front: "Which cue suggests a greedy algorithm?", back: "\"Maximum number of\" or \"minimum total\" with an order to choose, a natural local rule (earliest end, smallest that fits), and n up to 10⁵, so a sort and one pass." },
      { front: "What invariant does every greedy proof establish?", back: "After every step, some optimal solution agrees with all the choices made so far (greedy-choice property plus optimal substructure, by induction)." },
      { front: "The exchange step for shortest first at one counter?", back: "A longer request a just before a shorter b: swapping them changes nobody else's wait and cuts the pair's waiting by a − b, so the sorted order is optimal." },
      { front: "Counterexample to largest-coin-first change?", back: "Coins {1, 3, 4}, amount 6: greedy 4 + 1 + 1 (3 coins), best 3 + 3 (2 coins). The rupee system is safe: no failure below 500 + 200." },
      { front: "Java trap in a sort-then-scan greedy?", back: "Sum waiting times or costs in a long, and sort with Integer.compare or Comparator.comparingInt, never a subtraction that can overflow." }
    ]
  },
  references: [
    { title: "Jeff Erickson, Algorithms, chapter 4: Greedy Algorithms (free PDF)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/04-greedy.pdf" },
    { title: "USACO Guide: Greedy Algorithms with Sorting", url: "https://usaco.guide/silver/greedy-sorting" },
    { title: "CP-Algorithms: Scheduling jobs on one machine (the exchange argument)", url: "https://cp-algorithms.com/schedules/schedule_one_machine.html" }
  ],
  quick: [
    { type: "single", q: "Which two properties together make a greedy algorithm correct?",
      options: [
        { t: "The greedy-choice property and optimal substructure", ok: true, why: "Some optimal solution makes the greedy's first choice, and what remains is the same problem; induction does the rest." },
        { t: "Sorted input and a linear pass", ok: false, why: "That is the usual shape of the code, not a reason for it to be correct." },
        { t: "Overlapping subproblems and memoisation", ok: false, why: "Those describe dynamic programming, which tries every choice instead of committing to one." },
        { t: "Passing the examples and a stress test", ok: false, why: "Tests can find counterexamples but cannot prove a rule correct." }
      ] },
    { type: "short", q: "Canteen tokens are worth 1, 3 and 4. How many tokens does \"the largest token that fits\" use for 6?",
      answers: ["3", "three"], why: "4 + 1 + 1 is three tokens, while 3 + 3 uses two: the classic counterexample." },
    { type: "single", q: "At one counter, a request of a minutes stands just before a shorter one of b minutes. How does swapping them change the total waiting time?",
      options: [
        { t: "It drops by a − b", ok: true, why: "Before the swap the pair's second passenger waits W + a, after it W + b, where W is the time before the pair; nobody else's wait changes." },
        { t: "It drops by a + b", ok: false, why: "Only the second of the pair waits differently: before, they waited for a; after, for b." },
        { t: "It does not change, because the same requests are served", ok: false, why: "The sum of the waits depends on the order: ClerkOrder.java goes from 100 to 95 minutes with one swap." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"The maximum number of\" or \"the minimum total\" with an order or a matching to choose",
      "A natural local rule exists (earliest end, smallest that fits, cheapest per unit) and a short swap argument seems possible",
      "n up to 10⁵ or more, so the solution must be a sort and one pass, O(n log n)",
      "Items that can be split, ranked or matched by one number each"
    ],
    not: [
      "Not when items have both a weight and a value under a capacity (0/1 knapsack): DP (M22)",
      "Not when a small counterexample exists, as for coins {1, 3, 4}: DP over amounts",
      "Not when you must count the ways or list every solution: DP or backtracking"
    ]
  },
  idea: "Make the locally best choice and never undo it, but only after an exchange argument, a stays-ahead induction or a matching bound shows that some optimal solution makes the same choice.",
  invariant: "// some optimal solution agrees with every choice made so far (the partial solution can still be completed optimally)",
  correctness: `<p><b>The general argument.</b> Call a partial solution <i>promising</i> if some optimal solution extends it. <i>Initialisation:</i> the empty partial solution is extended by every optimal solution. <i>Maintenance:</i> suppose the choices so far are extended by an optimal solution O, and the greedy now picks g. If O also contains g, it still extends the new partial solution. If not, the exchange step builds O′ from O by replacing some element of O with g, and shows that O′ is still feasible and no worse than O, so O′ is optimal and extends the choices so far plus g. <i>Termination:</i> when the greedy stops, its complete solution is extended by an optimal solution, and since it is complete, it is that optimal solution. Every greedy proof in this module is this argument with a specific exchange step (or with a stays-ahead measure in place of the exchange).</p>
<p><b>Instance: shortest first at one counter.</b> Let an optimal order serve a request of a minutes immediately before one of b minutes with a &gt; b. Swapping them leaves every other passenger's start time unchanged, because the pair occupies the same a + b minutes either way. Inside the pair, the first passenger waits W in both orders, where W is the time before the pair, and the second waits W + a before the swap and W + b after it. The total drops by a − b &gt; 0, contradicting optimality, so an optimal order has no such pair: it is sorted. Ties (a = b) swap at no cost, so every sorted order is optimal.</p>
<p><b>Instance: a counterexample is a disproof.</b> For coins {1, 3, 4}, the greedy-choice property fails at 6: every optimal way to pay 6 is 3 + 3, and none uses the 4 that the greedy takes first. One such input is enough.</p>`,
  cost: `<p><b>Shortest first.</b> <code>durations.clone()</code> O(n), <code>Arrays.sort(int[])</code> a dual-pivot quicksort, O(n log n) on average and in place, then one pass of two additions per passenger: O(n log n) time, O(n) for the copy. Totals in <code>long</code>: 10⁵ requests of up to 10⁴ minutes give waits up to about 5 · 10¹³.</p>
<p><b>Largest-first change.</b> One division and one remainder per denomination: O(k) for k denominations. The DP that checks it is O(A · k) for all amounts up to A: 699 · 9 ≈ 6 300 steps for the rupee system.</p>
<p><b>The habit's cost.</b> A brute force over all orders is O(n! · n): 720 orders of 6 in <code>ClerkOrder.java</code>, 3.6 million of 10. Exhaustive inputs grow exponentially too (values 0..3 and length 5 give 4⁵ = 1 024 arrays), so keep the sizes tiny and the brute force obviously correct; a few seconds of search buys a counterexample you can trace by hand.</p>
<p><b>Typical greedy shapes.</b> Sort plus scan, O(n log n); a <code>PriorityQueue</code> with n offers and polls, O(n log n); a <code>TreeMap</code> with n lookups and removals, O(n log n) (lesson 21.3).</p>`,
  template: {
    file: "practice/templates/m21-l1.java",
    varies: `<p>What varies between problems: the <b>rule</b> (the sort key or the local choice, which the exchange argument justifies), the <b>accumulation</b> (a total, a count, a list of choices) and the <b>oracle</b> you test it against. <code>firstCounterexample</code> and <code>allArrays</code> stay the same: plug in the rule and an obviously correct brute force, and run them before you trust the rule.</p>`
  },
  trace: {
    widget: "array", engine: "interval-schedule",
    input: { intervals: [[2, 5], [1, 3], [4, 7], [6, 8], [3, 9], [8, 10], [7, 11], [10, 12]] },
    intro: `<p>The classic greedy that the stays-ahead proof is about: sort by end, keep every interval that starts at or after the last kept end. Predict the sorted order, then for each interval whether it is kept, and the value of <code>end</code> after each kept one. After the k-th kept interval, <code>end</code> is the earliest time at which any plan can have k intervals finished.</p>`,
    second: { input: { intervals: [[0, 2], [1, 4], [2, 3], [3, 6], [5, 7]] }, columns: ["i", "end", "kept", "removed"],
      intro: `<p>Fill the table for a second input without the visualiser: one row per interval in order of end, with the last kept end and both counts after the decision. Touching intervals may both stay. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the shortest-first total waiting time in order and indent it",
    lines: [
      { code: "static long totalWait(int[] durations) {", indent: 0 },
      { code: "int[] d = durations.clone();", indent: 1 },
      { code: "Arrays.sort(d);", indent: 1 },
      { code: "long served = 0, total = 0;", indent: 1 },
      { code: "for (int x : d) {", indent: 1 },
      { code: "total += served;", indent: 2 },
      { code: "served += x;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "return total;", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "int served = 0, total = 0;", indent: 1, defect: "overflow", why: "10⁵ requests of 10⁴ minutes make waits of about 5 · 10¹³, far beyond an int." },
      { code: "served += x; total += served;", indent: 2, defect: "update-order", why: "Adding the passenger's own request before recording their wait counts time they spend being served as waiting." },
      { code: "for (int i = d.length - 1; i >= 0; i--) {", indent: 1, defect: "greedy", why: "Longest first is the worst order: every inverted pair it creates costs the difference." }
    ]
  },
  ladder: {
    warmup: ["P0455"],
    core: ["P1029", "P0881"],
    stretch: ["P0870"],
    disguised: ["P0122"],
    deeper: [
      { title: "CSES 1630 Tasks and Deadlines (the exchange argument for an order)", url: "https://cses.fi/problemset/task/1630" },
      { title: "CSES 1090 Ferris Wheel (pairing with a swap argument)", url: "https://cses.fi/problemset/task/1090" },
      { title: "AtCoder ABC 131 D Megalomania (deadlines, sorted)", url: "https://atcoder.jp/contests/abc131/tasks/abc131_d" }
    ]
  },
  bugs: [{ ref: "P0455#w1" }, { ref: "P0455#w2" }, { ref: "P1029#w1" }, { ref: "P1029#w2" }],
  whatIf: [
    { q: "What if the coins were {1, 3, 4} instead of the rupee system?", a: "Largest-first fails (6 = 3 + 3), so use a DP over amounts: best[a] = 1 + min over coins c ≤ a of best[a − c], O(amount · coins) (module 22)." },
    { q: "What if passengers had priorities and you minimised the weighted total waiting?", a: "The adjacent swap still works but compares t/w: serve in increasing t/w (Smith's rule). Compare by cross-multiplying in long to avoid division and rounding." },
    { q: "What if items could not be split, in a knapsack with a weight limit?", a: "Value per kilogram is optimal only when items can be split (fractional knapsack). For whole items the greedy can leave capacity unused that a different set fills; 0/1 knapsack needs DP." },
    { q: "What if a rule passes all your random tests but you cannot prove it?", a: "Search every input up to a small size (the lab enumerates all of them), look for the structure an exchange would need, and if there is still no proof, use the DP and keep the greedy as a guess." }
  ],
  contrast: {
    pattern: "dp-1d",
    text: `<p><b>Greedy or DP?</b> Both build an answer from choices; greedy commits to one choice per step, DP tries all of them and keeps the best. Ask whether the first choice can be shown safe with a swap. If yes (earliest end, smallest cookie that fits, shortest request first), greedy is simpler and faster. If a small input shows the locally best choice losing, as 4 does for 6 with coins {1, 3, 4}, or if items carry both a weight and a value, you need DP. A greedy without a proof is a guess; when in doubt, write the DP and use the greedy only as a check.</p>`
  }
};
