# Questions B: verification report

Run on 2026-12-24 with openjdk version "21.0.13.1" 2026-11-17 LTS.

Lines starting with [timing] or [varies] are shown but not compared; every other line must match expected/.

## java --source 21 SourceFactsB.java

Status: ok.

```
ok      indexof-simple-scan  (ch-string-search)
ok      intrinsic-candidate-meaning  (ch-string-search)
ok      indexof-dispatch  (ch-string-search)
ok      contains-is-indexof  (ch-string-search)
ok      format-default-locale  (te-output-format)
ok      formatter-locale  (te-output-format)
ok      random-same-seed  (te-stress-test te-generator)
ok      shuffle-fisher-yates  (ch-randomisation)
ok      arraylist-contains-scans  (te-tle)
ok      arraylist-remove-shifts  (te-tle)
ok      pq-remove-object-scans  (ch-heap-or-treemap)
ok      lhm-access-order  (te-design-tests)
ok      treemap-first-last  (ch-heap-or-treemap ch-window-maximum)
13 facts confirmed, 0 missing
[varies] sources read from /inner_container/opt/toolchains/.local/share/mise/installs/java/corretto-21.0.13.1.2/lib/src.zip
```

## java --source 21 GraphSearch.java

Status: ok.

```
-- memory: BFS queue peak against recursive DFS depth
open 1000 x 1000 grid from a corner: BFS queue peak 1000, DFS depth 1000000
open 1000 x 1000 grid from the centre: BFS queue peak 1999, DFS depth 1000000
complete binary tree of 1048575 nodes: BFS queue peak 524288, DFS depth 20
path of 1000000 stations from one end: BFS queue peak 1, DFS depth 1000000
-- first route found: recursive DFS against BFS, open grid, to the cell below the start
50 x 50 grid: DFS (right, down, left, up) first reaches cell (1, 0) after 2499 steps; BFS distance 1
-- distance to the nearest ticket office: one multi-source BFS against one BFS per office
100000 stations, 200000 links, 1000 offices: multi-source polls 97979, per-office polls 95800014; distances identical: true; farthest station 9 links away
[timing] multi-source 7.8 ms, one BFS per office 3361 ms
-- one-way BFS against bidirectional BFS, 100 random station pairs
200000 stations, 600000 links: same distances 100/100; mean distance 6.97 (max 9); vertices discovered per query: one-way 100688, bidirectional 1511 (67 times fewer)
-- adjacency lists against an adjacency matrix
sparse: 10000 stations, 30000 links: matrix 100.2 MB; BFS reads 60000 list entries against 99790000 matrix cells; same distances: true
[timing] sparse BFS: lists 0.31 ms, matrix 108 ms
dense: 2000 stations, 999080 links (half of all pairs): List<List<Integer>> 60.0 MB, boolean matrix 4.0 MB
-- marking visited when a vertex is queued against when it is polled
triangle s, a, b, marked when queued: dist = [0, 1, 1]
triangle s, a, b, marked when polled: dist = [0, 1, 2]
open 1000 x 1000 grid from a corner: cells queued 1000000 when marked on queueing, 1998001 when marked on polling
complete graph on 2000 stations: queued 2000 when marked on queueing, 1999001 when marked on polling
```

## java --source 21 ShortestPaths.java

Status: ok.

```
-- one negative edge: A->B 2, A->C 5, C->B -4 (a rebate leg), B->D 3; true distances [0, 1, 5, 4]
settled once (done[] array): [0, 1, 5, 5]
lazy deletion only:          [0, 1, 5, 4], vertices expanded 5 times for 4 vertices
Bellman-Ford:                [0, 1, 5, 4]
-- adding a constant to every weight: A->D 2; A->B 1, B->C 1, C->D -1
Bellman-Ford on the real weights: A to D = 1 (three legs)
every weight + 1, then Dijkstra: A to D = 3, which is the direct leg (real cost 2), not the cheapest route
-- re-inserting Dijkstra on negative edges without a negative cycle (2k + 1 vertices, 3k edges)
k =  5: 11 vertices; lazy version expanded 94 vertices (3 * 2^k - 2 = 94), correct true; settled-once version correct false; Bellman-Ford 90 edge checks
k = 10: 21 vertices; lazy version expanded 3,070 vertices (3 * 2^k - 2 = 3,070), correct true; settled-once version correct false; Bellman-Ford 330 edge checks
k = 15: 31 vertices; lazy version expanded 98,302 vertices (3 * 2^k - 2 = 98,302), correct true; settled-once version correct false; Bellman-Ford 720 edge checks
k = 20: 41 vertices; lazy version expanded 3,145,726 vertices (3 * 2^k - 2 = 3,145,726), correct true; settled-once version correct false; Bellman-Ford 1,260 edge checks
-- a negative cycle: A->B 1, B->C 2, C->B -3, C->D 1
an edge still relaxes in round V = 4: negative cycle reported true
-- 0-1 BFS against Dijkstra: 1000 x 1000 yard grid, 60% of cells blocked; entering a blocked cell costs 1, a free one 0
same distances: true; cost to the far corner 320; deque pushes 1,000,000, heap pushes 1,000,000
[timing] 0-1 BFS 62 ms, Dijkstra 167 ms
-- 0-1 BFS: s->a 1, s->b 0, b->a 0 (vertices s, a, b); true costs [0, 0, 0]
0-edges to the front: [0, 0, 0]; 0-edges to the back, final when polled: [0, 1, 0]
-- dense graph: every pair of 3000 stations linked, random fares 1..10^6
same distances: true; 8,997,000 edges; heap pushes 22,683 (V log V would be about 34,652)
[timing] O(V^2) array scan 30 ms, binary heap 54 ms
-- dense graph: every pair of 3000 stations linked, fare 2|u - v| - 1, so every relaxation succeeds
same distances: true; 8,997,000 edges; heap pushes 4,498,501 (V log V would be about 34,652)
[timing] O(V^2) array scan 10 ms, binary heap 3585 ms
-- cheapest fare with at most 1 leg: A->B 100, B->C 100, A->C 500 (edges in that order)
rounds with a copy of the previous round: 500
rounds relaxing in place:                 200 (uses two legs)
-- DAG with negative weights: 20 000 stops, 60 000 one-way legs from lower to higher number, fares -100..100
same distances: true; topological-order relaxations 56,205; Bellman-Ford edge checks 39,720,000 (662 rounds)
[timing] topological order 10.8 ms, Bellman-Ford 379 ms
-- 2000 random graphs with weights 0..9: Dijkstra equal to Bellman-Ford on 2000
```

## java --source 21 CyclesAndOrder.java

Status: ok.

```
-- directed graphs
diamond 0->1, 0->2, 1->3, 2->3: three colours find null; two-state visited says cycle: true; union-find on the same edges says cycle at edge 3
0->1, 1->2, 2->3, 3->1, 3->4, 5->4: three colours find the cycle [1, 2, 3]
Kahn on the same graph places [0, 5] and stops: 2 of 6 placed
-- undirected graphs
two parallel links between stations 0 and 1: skip the parent vertex -> cycle true (found from station 0's second link); skip the parent edge -> cycle true; union-find -> cycle at edge 1
tree 0-1, 1-2, 1-3 stored both ways, checked with the directed three colours: cycle [0, 1]
triangle 0-1, 1-2, 2-0: parent-vertex check -> cycle true; union-find -> cycle at edge 2
tree 0-1, 1-2, 1-3: parent-vertex check -> cycle false; union-find -> -1
-- topological orders of random DAGs (10 tasks, 15 prerequisites each)
Kahn valid 1000/1000, DFS finishing order valid 1000/1000, the two orders differ on 1000 graphs; Kahn with a min-heap equals Kahn with a FIFO queue on 38
tasks 3->1, 2->0: FIFO Kahn [2, 3, 0, 1], min-heap Kahn (smallest first) [2, 0, 3, 1], DFS [3, 2, 1, 0]; checker accepts all three: true; checker rejects [1, 3, 0, 2]: true
```

## java --source 21 GreedyVsDp.java

Status: ok.

```
-- coins
coins {1, 3, 4}, amount 6: greedy uses 3 [4, 1, 1], DP 2; first amount where greedy fails: 6
coins {1, 2, 5, 10, 20, 50, 100, 200, 500}: first failure up to 10 000: -1
coin systems {1, a, b} with 2 <= a < b <= 20: greedy fails for some amount in 100 of 171
-- one track, most trains: greedy orders against brute force, 10 000 random sets of 8 half-open slots [s, e)
earliest end     wrong on     0 of 10000
earliest start   wrong on  2350 of 10000
shortest first   wrong on  7893 of 10000
fewest overlaps  wrong on     0 of 10000
[0,10) [1,2) [3,4): earliest start 1, earliest end 2
[0,5) [4,6) [5,10): shortest first 1, earliest end 2
11 hand-made slots: fewest overlaps 3, earliest end 4, brute force 4
-- capacity 10; items (weight, value): (6, 30), (5, 20), (5, 20)
greedy by value per unit of weight, whole items: 30; DP over capacity: 40; fractional greedy: 46.0
-- slots with fares: earliest-end greedy against DP (sort by end, binary search the last compatible slot)
[0,2) Rs 100, [1,4) Rs 1000, [3,5) Rs 100: earliest-end greedy 200, DP 1000
5000 random sets of 10 slots: DP equals brute force on 5000, earliest-end greedy wrong on 4146
-- fewest rooms for bookings [start, end): sweep against a min-heap of end times
10 000 random sets: sweep (ends before starts at equal times) and heap both equal the brute-force count on 10000
bookings [900, 1000) and [1000, 1100): ends first 1, starts first 2, heap 1
one million random bookings: sweep 598, heap 598
[timing] sweep 927 ms, heap 742 ms
-- minimum spanning trees
1000 random connected graphs: Kruskal and Prim give the same total weight on 1000
triangle A-B 2, B-C 2, A-C 3: minimum spanning tree weight 4; Dijkstra's tree from A uses A-B and A-C, weight 5
sparse: 200000 stations, 600000 links: same weight true
[timing] sparse: Kruskal 322 ms, Prim with a heap 570 ms
dense: 3000 stations, 4498500 links: same weight true
[timing] dense: Kruskal 3267 ms (sorting 4498500 edges), O(V^2) Prim 28 ms
```

## java --source 21 DpMethods.java

Status: ok.

```
-- edit distance
KANPUR -> KHANNA: distance 4; script [keep K, insert H, keep A, keep N, delete P, replace U with N, replace R with A]
table rows (prefix of KANPUR by prefix of KHANNA): [0, 1, 2, 3, 4, 5, 6] [1, 0, 1, 2, 3, 4, 5] [2, 1, 1, 1, 2, 3, 4] [3, 2, 2, 2, 1, 2, 3] [4, 3, 3, 3, 2, 2, 3] [5, 4, 4, 4, 3, 3, 3] [6, 5, 5, 5, 4, 4, 4]
1000 random pairs of strings over {a, b}, length 0..5: table = breadth-first search over single edits = two rows on 1000
two random strings of 5000 letters: full table 2601, two rows 2601; full table holds 25,010,001 ints (100 MB), two rows 10,002
[timing] full table 135 ms, two rows 101 ms
-- grid routes from one corner of a 16 x 16 yard to the other (moves right or down)
answer 155117520 (plain 155117520, memo 155117520, table 155117520, one row 155117520); plain recursion 310,235,039 calls, memoised 451 calls, table 256 cells
-- ways to cover n km in steps of 1 or 2 km, mod 10^9 + 7, n = 1 000 000
memoised recursion: StackOverflowError true; loop with two variables: 534400663
-- one row, capacity 10, a single item of weight 5 and value 20
capacity loop downwards (0/1, each item once): 20; upwards (unbounded, item reused): 40
-- signs for 24 fares of Rs 1..20 so the total is Rs 10: backtracking against a memo on (index, running sum)
sum of fares 228; ways 246851 = 246851; backtracking 33,554,431 calls, memo 4,635 calls (states at most 24 x 457)
[timing] backtracking 44 ms, memo 0.5 ms
-- inspection run from station 0 visiting every station once (any end), random distances
n = 11: bitmask DP 149, every order 149; orders to try 3,628,800, DP states 22,528
[timing] n = 11: bitmask DP 3.0 ms, every order 59 ms
n = 16: bitmask DP 129, every order skipped; orders to try 1,307,674,368,000, DP states 1,048,576
[timing] n = 16: bitmask DP 34.2 ms
-- subset of consignment weights closest to a target, weights up to 10^12
n = 24: meet in the middle 354832, all 2^24 subsets 354832
n = 40: meet in the middle closest difference 9 using 2 x 2^20 = 2,097,152 half-sums instead of 2^40 = 1,099,511,627,776 subsets
[timing] n = 40 meet in the middle 283 ms
```

## java --source 21 Selection.java

Status: ok.

```
-- kth largest of one million random ints: sort, heap of size k, quickselect
k = 10: all three agree true; heap replacements of the root 120; quickselect comparisons 1,655,083 (1.66 n)
[timing] k = 10: sort 73 ms, heap 3 ms, quickselect 10 ms
k = 1,000: all three agree true; heap replacements of the root 6,982; quickselect comparisons 1,683,435 (1.68 n)
[timing] k = 1,000: sort 75 ms, heap 3 ms, quickselect 10 ms
k = 500,000: all three agree true; heap replacements of the root 346,748; quickselect comparisons 2,903,208 (2.90 n)
[timing] k = 500,000: sort 73 ms, heap 159 ms, quickselect 13 ms
increasing input, k = 10: heap replacements of the root 999,990 (every value after the first 10)
-- quickselect comparisons, average of 50 runs, n = 1 000 000 distinct values
largest: 1.89 n comparisons with the pivot on average (expected about 2 n)
median: 3.42 n comparisons with the pivot on average (expected about (2 + 2 ln 2) n = 3.39 n)
-- quickselect worst cases, n = 20 000, median
first element as pivot, sorted input: 150,004,999 comparisons (n^2/2 = 200,000,000)
random pivot, sorted input: 86,050
random pivot, Lomuto partition, all values equal: 150,004,999
random pivot, three-way partition, all values equal: 20,000
-- the 10 most booked trains among 2 000 000 bookings of 100 000 trains (skewed)
total bookings of the 10 chosen: sort 92686, heap 92686, buckets 92686
[timing] counting 6 ms; then sort 25 ms, heap of 10 20 ms, buckets 36 ms
-- 10 000 000 passenger ages 0..119: counting sort against Arrays.sort
same result: true
[timing] Arrays.sort 289 ms, counting sort 25 ms
-- does any PNR repeat among 1 000 000 distinct ones? sort a copy against a HashSet
repeat found: sort false, hash false; extra memory: sorted copy 4.0 MB, HashSet 64.8 MB
[timing] sort and scan 84 ms, HashSet 157 ms
-- Two Sum on 1 000 000 fares: HashMap of value to index against sorting (value, index) pairs
both find a pair with the last fare: hash (999998, 999999) true, sort (999998, 999999) true
[timing] HashMap 253 ms, sort and two pointers 175 ms
-- counting letters in 10 000 000 lower-case characters: int[26] against HashMap<Character, Integer>
same counts true; allocated: int[26] 120 bytes, HashMap 160 MB (boxed counts above 127)
[timing] int[26] 4 ms, HashMap 114 ms
```

## java --source 21 PrefixQueries.java

Status: ok.

```
-- 200,000 made-up station names, 1,958,894 letters in all; 100,000 prefix queries of 1 to 6 letters
trie, array of 26 children: 634,885 nodes, 91.4 MB (144 bytes per node)
trie, HashMap children:     634,885 nodes, 104.6 MB
sorted String[] (names already in memory): 1.7 MB
HashMap of every prefix to its count: 634,884 keys, 125.0 MB
HashSet<String> of the names: 8.5 MB
same counts: trie = sorted array = prefix map true; scan of the HashSet agrees on the first 100 queries true
[timing] 100 000 queries: trie 7 ms, sorted array 76 ms, prefix map 19 ms; HashSet scan 1593 ms for only 100 queries
-- String.indexOf against KMP on a worst case: text of 1 000 000 'a', pattern of 1000 'a' then 'b'
both report -1 and -1 (not found); KMP compared 2,000,999 characters, the simple search about 999,999,000
[timing] String.indexOf 1221 ms, KMP 4.4 ms
random text over 4 letters, a 20-letter pattern taken from position 500 000: indexOf 500000, KMP 500000
[timing] random text: String.indexOf 2.0 ms, KMP 16.4 ms
```

## java --source 21 RangeQueries.java

Status: ok.

```
-- 200 000 random operations on 1000 coaches, each structure against a plain array
Fenwick range sums 49979/49979, segment-tree range minimums 49979/49979; after range adds: lazy segment tree 50049/50049, two Fenwick trees 50049/50049, difference Fenwick point values 50049/50049
-- a Fenwick tree of prefix minimums when a value goes up
fares [5, 3, 8, 6]: minimum of the first 4 = 3
fare 1 raised to 9: Fenwick says 3, the true minimum is 5
-- 200 000 range adds and range sums on 200 000 values: lazy segment tree and two Fenwick trees agree: true
[timing] lazy segment tree 105 ms, two Fenwick trees 26 ms
-- busiest hour in every window of 1000 hours over 1 000 000 hours: deque, heap with lazy removal, TreeMap of counts
same maxima: true; deque pops 998,998 (at most n), heap grew to 991,604 entries
[timing] deque 10 ms, heap 63 ms, TreeMap 331 ms
lazy-removal heap size: decreasing input 1,000 entries (the expired maximum is always on top); increasing input 1,000,000 (expired entries never reach the top)
-- 100 000 waitlisted fares, cancel all of them in random order, asking for the smallest after each
same answers: true
[timing] PriorityQueue.remove(Object) 2388 ms, TreeMap 58 ms, heap with a removed set 31 ms
-- 100 000 queries 'a to b using only legs with fare <= limit' on 100 000 stations and 200 000 legs
offline (sort legs and queries, union-find): 50,914 yes answers; a BFS per query agrees on the first 200 of 200
[timing] offline all 100 000 queries 238 ms; BFS per query 1101 ms for 200 queries (about 551 s for all)
```

## java --source 21 Invariants.java

Status: ok.

```
-- binary search, 20 000 sorted arrays of 0..39 values with duplicates: invariant checked 1,138,931 times, broken 0; answers differing from a linear scan 0; most steps 6 (n = 37, ceil(log2(n + 1)) = 6)
-- variable window, 5000 random days: invariant checked 312,214 times, broken 0; answers differing from brute force 0
-- Floyd, every tail length 0..60 and cycle length 1..60 (3660 lists): first meeting after the smallest positive multiple of lambda that is >= mu in 3660; phase 2 reaches the first cycle node after exactly mu steps in 3660
mu = 3, lambda = 5 (nodes 0..7, 7 -> 3): they meet after 5 moves on node 5, which is 2 nodes past the cycle start; phase 2 then takes 3 moves to node 3
-- monotonic stack, n = 1 000 000: random pushes 1,000,000 pops 999,983 (largest stack 31); increasing pops 999,999; decreasing pops 0 (largest stack 1,000,000)
500 random arrays with repeats: stack answers equal the quadratic scan on 500
-- LIS of [60, 20, 40, 10, 50, 30, 70]: length 4; tails after each value [[60], [20], [20, 40], [10, 40], [10, 40, 50], [10, 30, 50], [10, 30, 50, 70]]; rebuilt from parent links [20, 40, 50, 70]
LIS of [30, 40, 10]: length 2, final tails [10, 40] (not a subsequence)
2000 random arrays with repeats (strictly increasing LIS): tails = quadratic DP on 2000
n = 100 000 random values: both give 623 = 623
[timing] n = 100 000: tails 6 ms, quadratic DP 15498 ms
-- binary counter, 1,000,000 increments: 1,999,993 bit flips in all (2n - popcount(n) = 1,999,993), at most 20 in one increment; actual + change in potential = 2 every time: true
-- opposite-end pointers, 10 000 sorted arrays: same yes/no as checking every pair on 10000; most steps 28 with n = 29
-- Kadane, 10 000 random arrays with negatives: equal to every-subarray brute force on 10000; [-3, -1, -2]: correct -1, started at 0 instead of a[0] 0
-- Boyer-Moore, 10 000 shuffled arrays with a majority value: candidate is the majority on 10000; [1, 2, 3] (no majority) gives candidate 3, so a second pass must count it
-- Dutch national flag, 10 000 arrays of 0, 1, 2: sorted correctly 10000; region invariant broken 0 times; arrays needing more than n swaps 0
advancing i after the swap with hi, on [1, 2, 0]: [1, 0, 2]
-- prefix sums and a hash map, 10 000 random arrays with negatives: query-then-insert equals brute force on 10000, insert-then-query on 8670; [1] with k = 0: 0 against 1
[3, 4, -4, 3], sum exactly 6: a sliding window finds 0, prefix sums with a hash map 1
-- tree 50 (left 30, right 80 with children 40 and 90): each parent-child pair in order true; bounds check false; in-order [30, 50, 40, 80, 90]
-- two-colouring: 5-cycle bipartite false (clash on edge 2-3); 6-cycle bipartite true; 2000 random graphs: BFS colouring = trying every colouring on 2000
-- reservoir sampling over a stream of 10 tickets, 1 000 000 runs: k = 1 counts [100064, 99917, 99941, 100224, 99928, 100176, 99882, 99753, 99895, 100220] (chi-square 2.4, 9 degrees of freedom); k = 3 counts [299701, 299702, 299958, 299419, 299874, 300368, 300642, 300069, 300181, 300086] (expected 300 000 each)
-- comparisons any comparison sort needs in the worst case, ceil(log2 n!), against n log2 n: n = 3: 3 vs 5; n = 4: 5 vs 8; n = 10: 22 vs 33; n = 1,000: 8,530 vs 9,966; n = 1,000,000: 18,488,885 vs 19,931,569;
merge sort on 2^20 random ints: 19,645,345 comparisons; n log2 n = 20,971,520; ceil(log2 n!) = 19,458,756
```

## java --source 21 TestingDemos.java

Status: ok.

```
-- stress test: pairs of fares with sum <= budget, sorted two pointers using < instead of <=, against brute force
values 0..4, lengths 0..8, seed 7: first failure on trial 1: fares [4, 0, 4, 0, 4, 3, 4], budget 0: expected 1, got 0
values 0..1,000,000,000, lengths 0..8, seed 7: no failure in 100,000 trials
-- shrinking: the first failure with lengths up to 30 and values 0..50, then remove elements and lower values while it still fails
failing input: 30 fares [24, 32, 33, 44, 2, 30, 9, 23, 5, 44, 13, 6, 9, 28, 21, 9, 27, 25, 29, 49, 23, 18, 19, 18, 33, 44, 2, 4, 22, 35], budget 17
after shrinking: fares [13, 4], budget 17: expected 1, got 0
-- planted bugs in 'largest total of k consecutive hours' (values may be negative): which tests catch which
best starts at 0               caught by one element, all negative; stress test (values -5..5) at trial 10
int running sum                caught by maximum values; stress test (values -5..5) at trial none
loop stops at n - 1            caught by two elements, k = 1, all negative, increasing; stress test (values -5..5) at trial 10
removes a[i - k + 1]           caught by the statement's example, two elements, k = 1, all negative, increasing; stress test (values -5..5) at trial 1
first window has k - 1 values  caught by the statement's example, one element, two elements, k = 1, all equal, all negative, k = n, maximum values, increasing, decreasing; stress test (values -5..5) at trial 1
slide loop starts at k + 1     caught by the statement's example, two elements, k = 1, all negative, increasing; stress test (values -5..5) at trial 1
records before sliding         caught by two elements, k = 1, all negative, increasing; stress test (values -5..5) at trial 10
Math.abs on the window         caught by one element, all negative; stress test (values -5..5) at trial 1
  test the statement's example    catches 3 of 8
  test one element                catches 3 of 8
  test two elements, k = 1        catches 5 of 8
  test all equal                  catches 1 of 8
  test all negative               catches 7 of 8
  test k = n                      catches 1 of 8
  test maximum values             catches 2 of 8
  test increasing                 catches 5 of 8
  test decreasing                 catches 1 of 8
the statement's example alone catches 3 of 8; the nine tests together catch 8 of 8
-- subsets of [1, 2, 3]: out.add(path) gives [[], [], [], [], [], [], [], []]; out.add(new ArrayList<>(path)) gives [[], [3], [2], [2, 3], [1], [1, 3], [1, 2], [1, 2, 3]]
-- hidden linear-time calls inside a loop, n = 200 000
same results: queue sums true, distinct counts true
[timing] ArrayList.remove(0) x 200,000: 1464 ms; ArrayDeque.pollFirst: 0.5 ms; ArrayList.contains x 50,000: 714 ms; HashSet.add: 3.1 ms
-- 200 000 values of 10^9: int sum 552894464, long sum 200000000000000; the int sum of 2 such values is 2000000000 (right), of 3 it is -1294967296
(x * y) % MOD with int x = 999999999, y = 999999998: -191651326; with long: 72
-- String.format("%.2f", 1234.5) with the default locale German: 1234,50; Indian English: 1234.50; with Locale.ROOT: 1234.50
System.out.println(0.1 + 0.2) prints 0.30000000000000004; printf("%.6f") prints 0.300000
-- recursive binary search that drops the recursive result, on [10, 20, 30, 40, 50]: find 30 -> 2, find 40 -> -1, find 10 -> -1
-- LRU cache of capacity 2 (planted bug: get does not refresh the key) against LinkedHashMap in access order
first failing sequence on trial 5: get(0) put(3,63) put(1,55) get(0) put(0,3) get(3) put(1,14) get(0) put(3,38) get(0)
shrunk to: put(0,3) put(1,14) get(0) put(3,38) get(0); model gets 3 3, cache gets 3 -1; the fixed cache gets 3 3
```

## java --source 21 AssertDemo.java

Status: ok.

```
polled in order: [10, 20, 25, 30, 35, 40, 15, 50] (should be ascending); isHeap() evaluated 0 times
```

## java -ea --source 21 AssertDemo.java

Status: ok.

```
AssertionError: heap order broken after operation 9 (poll returned 10): [20, 25, 15, 40, 50, 30, 35]; polled so far [10]; isHeap() evaluated 9 times
```

## java --source 21 Budgets.java

Status: ok.

```
-- work at each limit: n = 20, 2^n * n = 20,971,520; n = 500, n^3 = 125,000,000; n = 5 000, n^2 = 25,000,000; n = 10^6, n log2 n = 19,931,568
checksums (so the loops are not skipped): 5000 20700937 6168427 1 299999995
[timing] 2^20 subsets x 20: 51 ms; 500^3 triple loop: 411 ms; 5000^2 / 2 pairs: 4 ms; sort 10^6 ints: 82 ms; 10^8 additions with %: 87 ms
```

## javac --release 21 compile-errors/MissingReturn.java

Expected: a compile error mentioning "missing return statement". Status: ok.

```
MissingReturn.java:10: error: missing return statement
    }
    ^
1 error
```

