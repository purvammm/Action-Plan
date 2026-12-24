# Questions A: verification report

Run on 2026-12-24 with openjdk version "21.0.13.1" 2026-11-17 LTS.

## java --source 21 SourceFacts.java

Status: ok.

```
ok      hm-default-capacity  (int-hashmap-get int-hashmap-resize)
ok      hm-load-factor  (int-hashmap-get int-hashmap-resize)
ok      hm-tree-thresholds  (int-hashmap-get int-hash-flooding)
ok      hm-treeify-trigger  (int-hashmap-get)
ok      hm-tree-bins-twice-size  (int-hashmap-get)
ok      hm-poisson  (int-hashmap-get int-hashmap-resize)
ok      hm-tree-lookup  (int-hashmap-get int-hash-flooding int-record-keys)
ok      hm-spread  (int-hash-spreading int-hashmap-get)
ok      hm-index  (int-hash-spreading)
ok      hm-spread-reason  (int-hash-spreading)
ok      hm-resize  (int-hashmap-resize)
ok      hm-newHashMap  (int-hashmap-resize)
ok      hm-iteration-capacity  (int-hashmap-iteration)
ok      hm-clear-keeps-table  (int-hashmap-iteration int-hashmap-resize)
ok      hm-iterator-skips-empty  (int-hashmap-iteration)
ok      hm-load-factor-doc  (int-hashmap-resize)
ok      string-hash-formula  (int-hash-flooding)
ok      long-hash-xor  (int-record-keys)
ok      hs-backed-by-map  (int-hashset)
ok      lhm-entry  (int-linkedhashmap int-lru-lfu)
ok      lhm-accesses  (int-linkedhashmap int-lru-lfu)
ok      lhm-eldest  (int-linkedhashmap int-lru-lfu)
ok      lhm-iteration-size  (int-linkedhashmap int-hashmap-iteration)
ok      ihm-linear-probe  (int-open-addressing)
ok      threadlocal-linear-probe  (int-open-addressing)
ok      record-hash-combiner  (int-record-keys)
ok      record-hash-unspecified  (int-record-keys)
ok      al-growth  (int-arraylist-growth int-arraylist-shrink)
ok      al-newLength  (int-arraylist-growth java-string-building)
ok      al-remove-shifts  (int-arraylist-costs)
ok      al-removeif-marks  (int-arraylist-costs)
ok      al-trim  (int-arraylist-shrink)
ok      al-sort-in-place  (int-sorts-compared)
ok      ll-node  (int-linkedlist-memory int-linkedlist-get)
ok      ll-nearer-end  (int-linkedlist-get)
ok      ad-capacity  (int-arraydeque java-stack-queue)
ok      ad-docs  (int-arraydeque java-stack-queue)
ok      ad-circular  (int-arraydeque)
ok      stack-push-locks  (java-stack-queue)
ok      vector-addelement-locks  (java-stack-queue)
ok      list-indexof-object  (java-remove-index)
ok      binarysearch-contract  (java-binary-search-api)
ok      stack-is-vector  (java-stack-queue)
ok      pq-layout  (int-priorityqueue int-heap-build)
ok      pq-capacity  (int-priorityqueue)
ok      pq-costs  (int-priorityqueue)
ok      pq-heapify  (int-heap-build)
ok      tm-red-black  (int-treemap int-bst-balance)
ok      tm-entry  (int-treemap)
ok      tm-fixups  (int-bst-balance)
ok      tm-delete-successor  (int-bst-delete)
ok      skiplist-expected-log  (int-bst-balance)
ok      character-cache  (int-trie-memory)
ok      tm-headmap-view  (int-treemap-rank)
ok      tm-view-size-counts  (int-treemap-rank)
ok      tm-consistent-with-equals  (java-comparator-equals)
ok      sort-primitive  (int-sorts-compared int-anti-quicksort)
ok      sort-objects  (int-sorts-compared int-stable-sort)
ok      sort-timsort-doc  (int-sorts-compared int-timsort)
ok      dpq-heapsort-fallback  (int-sorts-compared int-anti-quicksort)
ok      dpq-small-and-counting  (int-sorts-compared)
ok      timsort-constants  (int-timsort)
ok      timsort-strict-descending  (int-timsort)
ok      timsort-min-run  (int-timsort)
ok      dpq-counting-trigger  (int-sorts-compared)
ok      pq-ties-arbitrary  (int-stable-sort)
ok      ad-full-and-size  (int-arraydeque)
ok      linkedlist-null-ends  (int-sentinels int-linkedlist-get)
ok      binarysearch-link-traversals  (int-linkedlist-get)
ok      binarysearch-randomaccess  (int-linkedlist-get)
ok      randomaccess-marker  (int-linkedlist-get)
ok      linkedlist-ends  (int-sentinels int-linkedlist-get)
ok      list-sort-copies  (int-sorts-compared)
ok      collections-sort  (int-sorts-compared)
ok      integer-cache  (java-integer-cache)
ok      integer-constructor-deprecated  (java-integer-cache)
ok      long-cache  (java-integer-cache)
ok      math-exact-and-floor  (java-overflow java-negative-modulo)
ok      math-abs-min  (java-abs-min-value)
ok      string-fields  (int-string-storage java-string-equality)
ok      substring-copies  (java-substring-cost int-string-storage)
ok      stringbuilder-growth  (java-string-building)
ok      stringbuilder-default  (java-string-building)
ok      thread-stack-size  (java-deep-recursion)
ok      list-of-rejects-null  (java-aslist-listof)
ok      aslist-fixed-size  (java-aslist-listof)
ok      bitset-words  (int-visited-sets)
ok      al-iterator-fail-fast  (java-concurrent-modification)
ok      stringbuffer-synchronized  (java-string-building)
ok      split-fastpath  (java-split-scanner)
ok      math-ceildiv-since-18  (java-negative-modulo)
ok      charat-constant  (java-substring-cost)
ok      list-reversed-view  (java-sequenced)
ok      readline-null-at-end  (java-split-scanner)
ok      printwriter-no-autoflush  (java-fast-io)
ok      system-out-autoflush  (java-fast-io)
ok      scanner-regex  (java-fast-io)
97 facts confirmed, 0 missing
[varies] sources read from /inner_container/opt/toolchains/.local/share/mise/installs/java/corretto-21.0.13.1.2/lib/src.zip
```

## java --add-opens java.base/java.util=ALL-UNNAMED --source 21 HashMapInternals.java

Status: ok.

```
new HashMap<>(): table length 0 before the first put
table length after: put #1 -> 16, put #13 -> 32, put #25 -> 64, put #49 -> 128, put #97 -> 256, put #193 -> 512, put #385 -> 1024, put #769 -> 2048
new HashMap<>(100):    put #1 -> 128 put #97 -> 256 put #193 -> 512
HashMap.newHashMap(100): put #1 -> 256 put #193 -> 512
12 keys i << 16 in 16 buckets: 12 buckets used; with (n - 1) & hashCode alone: 1
colliding keys (key count:table length, T = tree bin): 1:16, 2:16, 3:16, 4:16, 5:16, 6:16, 7:16, 8:16, 9:32, 10:64, 11:64T
Comparable keys, one tree bin of 10000: 11.9 compareTo and 13.9 equals calls per get
non-Comparable keys, one tree bin of 10000: more than 2500 equals calls per get: true
[timing] non-Comparable keys: 5001 equals calls per get in this run
"Aa".hashCode() = 2112, "BB".hashCode() = 2112; 1024 strings of length 20, 1 distinct hash code, bin TreeNode, all found: true
100 000 keys put, then all removed: table length 262144 -> 262144, size 0
10^6 record Cell keys: 31969 non-empty buckets of 2097152, 31473 of them tree bins
1 000 000 keys: table length 2097152; after clear(): size 0, table length 2097152
[timing] one entry, 100 iterations: 238.5 ms with the old 2^21-bucket table, 0.037 ms with a new map (240 entries seen)
```

## java --source 21 CollectionMemory.java

Status: ok.

```
-- one million elements
int[]                                             4.0 MB    4.0 bytes each
Integer objects (Integer.valueOf above 127)      16.0 MB   16.0 bytes each
ArrayList<Integer>, presized (refs only)          4.0 MB    4.0 bytes each
ArrayList<Integer>, grown from empty             14.6 MB   14.6 bytes each
ArrayDeque<Integer>, grown from empty            14.9 MB   14.9 bytes each
LinkedList<Integer>                              24.0 MB   24.0 bytes each
PriorityQueue<Integer>, grown from empty         13.7 MB   13.7 bytes each
HashMap<Integer, Integer>, newHashMap(n)         40.4 MB   40.4 bytes each
HashMap<Integer, Integer>, grown from empty      48.8 MB   48.8 bytes each
HashSet<Integer>, grown from empty               48.8 MB   48.8 bytes each
LinkedHashMap<Integer, Integer>, grown           56.8 MB   56.8 bytes each
TreeMap<Integer, Integer>                        40.0 MB   40.0 bytes each
HashMap<Integer, Integer> with boxing (put(i, i))   80.8 MB   80.8 bytes each
-- one entry node each (the bucket table allocated before measuring)
HashMap.Node                                     32.0 MB   32.0 bytes each
LinkedHashMap.Entry                              40.0 MB   40.0 bytes each
HashSet element (a HashMap.Node)                 32.0 MB   32.0 bytes each
-- object sizes
new Object()                                     16.0 MB   16.0 bytes each
class with one int field                         16.0 MB   16.0 bytes each
class with two int fields                        24.0 MB   24.0 bytes each
Long objects (Long.valueOf above 127)            24.0 MB   24.0 bytes each
int[0]                                           16.0 MB   16.0 bytes each
-- one million (r, c) pairs
new int[1_000_000][2]                            28.0 MB   28.0 bytes each
new int[2][1_000_000]                             8.0 MB    8.0 bytes each
long[] with r << 32 | c packed                    8.0 MB    8.0 bytes each
-- visited set for a 1000 x 1000 grid, every cell marked
boolean[1_000_000]                                1.0 MB    1.0 bytes each
boolean[1000][1000]                               1.0 MB    1.0 bytes each
BitSet(1_000_000)                                 0.1 MB    0.1 bytes each
HashSet<Integer> of r * 1000 + c (with boxing)   64.8 MB   64.8 bytes each
HashSet<Long> of r << 32 | c (with boxing)      153.0 MB  153.0 bytes each
HashSet<String> of r + "," + c                   96.9 MB   96.9 bytes each
[timing] summing int[4000][4000], best of 5: row by row 7 ms, column by column 147 ms (total 160000000)
```

## java --add-opens java.base/java.util=ALL-UNNAMED --source 21 ArrayGrowth.java

Status: ok.

```
new ArrayList<>() capacities: [0, 10, 15, 22, 33, 49, 73, 109, 163, 244, 366, 549] ... 1215487 after 1 000 000 adds
30 new arrays; 2430972 references copied, 2.43 per add
new ArrayList<>(0) capacities: [0, 1, 2, 3, 4, 6, 9, 13, 19, 28, 42]
after removing down to 10 elements: capacity 1215487; after trimToSize(): 10; after clear(): 10 (was 1215487 when full)
100 000 adds then clear(): capacity 106710 -> 106710
ArrayDeque capacities (elements.length), adding at both ends: [17, 36, 74, 111, 166, 249, 373, 559, 838, 1257]
after addLast 0..4 and addFirst -1: head 16, tail 5 of 17 slots; deque [-1, 0, 1, 2, 3, 4]
PriorityQueue capacities: [11, 24, 50, 102, 153, 229, 343, 514, 771, 1156]
StringBuilder capacities: [16, 34, 70, 142, 286, 574, 1150, 2302]
```

## java --source 21 DequesAndLists.java

Status: ok.

```
Stack after push 1, 2, 3: [1, 2, 3], peek 3, get(0) 1
ArrayDeque after push 1, 2, 3: [3, 2, 1], peek 3
Stack is a Vector, so add(0, 99) works: [99, 1, 2, 3]; Stack instanceof List: true
push 1, offer 2, push 3: [3, 1, 2]; poll() returns 3, pollLast() returns 2
ArrayDeque.offer(null): NullPointerException
LinkedList.offer(null) accepted; poll() returns null and then size 0, so null cannot tell you it was empty
empty ArrayDeque: poll() null, peek() null
empty ArrayDeque: pop() throws NoSuchElementException
empty Stack: pop() throws EmptyStackException
two-stack queue: 1334624 operations, 2669248 stack moves (2.00 per operation), agrees with ArrayDeque; the costliest single poll made 586475 moves
[timing] n = 50000: LinkedList get(i) loop 932 ms, LinkedList for-each 0.72 ms, ArrayList get(i) loop 0.45 ms (sum 11249775000)
node steps for that get(i) loop, walking from the nearer end: 624975000 (about n * n / 4 = 625000000)
```

## java --source 21 HeapInternals.java

Status: ok.

```
new PriorityQueue<>(List.of(5, 1, 4, 2, 3)) prints [1, 2, 4, 5, 3]; polls 1 2 3 4 5
remove(Object) of a delay that is not there, 100000 in the heap: 100000 equals calls, removed false
after changing 4300 from 10 to 90 inside the heap, poll() returns 4300:90
lazy deletion after 6 updates of 3 trains: 5100:5 6200:40 4300:90 (3 stale entries skipped)
2^20 decreasing keys: new PriorityQueue<>(list) 2097112 compareTo calls (2.00 per key), 1048576 offers 18874390 calls (18.00 per key)
hand-written heap, 2^20 decreasing keys: heapify 1048557 swaps (bound n - bitCount(n) = 1048575), one-by-one 18874390 swaps
swaps <= n - bitCount(n) for every n up to 3000, decreasing and random: true
the heights of all nodes of a complete binary tree add up to n - bitCount(n) for every n up to 3000: true
two-heap running median agrees with sorting after each of 2000 values: true
```

## java --source 21 SortInternals.java

Status: ok.

```
by fare, then stably by class: 2A/2405 3A/1325 3A/1710 SL/455 SL/520 SL/640
the same idea with a heapsort by class: 3A/1325 SL/640 SL/520 SL/455
99999 99999 1534837 comparisons for n = 100000 sorted, reversed, random (n log2 n = 1660964)
459994 comparisons for ten sorted runs of 10 000 values each
subtracting comparator, 20 arrays of 2000 random ints: 3 threw ("Comparison method violates its general contract!"), 17 came back unsorted, 0 sorted
subtracting comparator on [-2000000000, 2000000000, 0]: [0, 2000000000, -2000000000]; 2000000000 - (-2000000000) = -294967296
fare descending, then PNR ascending: P1 P2 P3 P4 = P1 P2 P3 P4; with .reversed() at the end, PNR descends too: P2 P1 P4 P3
packed longs sorted: -2147483648@5 -3@1 -3@4 0@3 5@0 5@2 2147483647@6; same as a stable index sort: true
Collections.sort(linkedList): [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
```

## java --add-opens java.base/java.util=ALL-UNNAMED --source 21 TreeStructures.java

Status: ok.

```
TreeMap, keys 1..10000 in increasing order: height 24 nodes (2 log2(n + 1) = 26.6, log2(n + 1) = 13.3)
TreeMap, keys 1..1000000 in increasing order: height 37 nodes (2 log2(n + 1) = 39.9, log2(n + 1) = 19.9)
first departure at or after 09:40 (580): 580=T7400; last before 09:40: 415=T5100; at or after 22:00 (1320): null
TreeMap.put(null, ...) with natural ordering: NullPointerException
with Comparator.nullsFirst: {null=unscheduled, 600=T4300}
[timing] 1000 headMap(t).size() calls on 100 000 keys (map changing between calls): 1791 ms, 48749221 entries counted
[timing] 10^6 random puts then 10^6 gets, best of 3: TreeMap 1449 ms, HashMap 216 ms (8861277609474)
plain BST of 10 000 keys: height 10000 nodes from sorted input, 31 from shuffled input
BST insert/delete, 200 000 random operations: in-order traversal equals the TreeSet every 1000 operations: true
```

## java --source 21 UnionFindCosts.java

Status: ok.

```
naive        n = 16384: 12287.13 links per operation, final height 16383
by size      n = 16384: 1.00 links per operation, final height 1
compression  n = 16384: 1.50 links per operation, final height 16382
both         n = 16384: 1.00 links per operation, final height 1
union by size, n = 16384: largest height over 20 random runs 7; merging equal-sized groups gives 14 = log2 n
100000 stations, 80000 random links: union-find counts 25527 groups, BFS counts 25527; the 160000 finds inside those unions followed 0.55 parent links each on average
```

## java --source 21 Caches.java

Status: ok.

```
LRU (hand-written/LinkedHashMap): get 4300 -> 1/1; put 7400 evicts 5100: get 5100 -> -1/-1; LinkedHashMap order, eldest first: [4300, 7400]
access order after put A, B, C: containsKey("A") leaves [A, B, C], get("A") gives [B, C, A]
calling get while iterating an access-order LinkedHashMap: ConcurrentModificationException
LFU: after 4300 used 3 times and 5100 twice, put 7400 evicts 5100: get 5100 -> -1, get 4300 -> 1
200 random runs of 500 operations: hand-written LRU agrees true, LinkedHashMap LRU agrees true, LFU agrees true
```

## java --source 21 TriesAndRanges.java

Status: ok.

```
trie of 20000 words (129904 letters): 82210 nodes; Node[26] children 11.8 MB (144 bytes per node), HashMap children 13.8 MB (168 bytes per node)
an empty HashMap: 48 bytes; its first put adds 112 bytes (a 16-slot table and one node; 'a' is a cached Character)
prefix counts before and after 5000 deletions agree with a sorted map: true
n = 100000, 20 000 mixed operations: Fenwick and lazy segment tree agree with brute force: true; most Fenwick loop steps for one prefix or update: 16 (floor(log2 n) + 1 = 17); most segment-tree nodes visited by one operation: 67
recursive segment tree on n = 100000: largest node index used 262141 (4n = 400000, 2n = 200000)
range minimum, 2000 queries: iterative segment tree (2n = 200000 ints) and sparse table (17 levels, 1568946 ints) agree with brute force: true
after set(5, -1): min over [0, 9] is -1
```

## java --source 21 GraphMemory.java

Status: ok.

```
List<List<Integer>>:         14.7 MB (37 bytes per directed entry)
List<int[]>[] with weights:  18.2 MB (46 bytes per directed entry)
CSR int arrays:               2.4 MB (6 bytes per directed entry, including the fill copy)
boolean[10 000][10 000] matrix: 100.2 MB, whatever the number of edges
BFS distances from station 0 identical on lists and CSR: true; reachable: 98018
[timing] 10 BFS runs: lists 110 ms, CSR 33 ms
```

## java --source 21 KeyEncoding.java

Status: ok.

```
new Cell(2, 3).hashCode() = 65 (31 * 2 + 3 = 65)
distinct hash codes over 1 000 000 cells: record Cell(r, c) 31969, Long r << 32 | c 1024, int r * 1000 + c 1000000
[timing] add + contains of 10^6 cells: HashSet<Cell> 375 ms, HashSet<Long> 595 ms, HashSet<Integer> ids 88 ms, boolean[] 9.0 ms (1000000 1000000 1000000 1000000)
pack (5, -1): (long) i << 32 | j = -1 -> i = -1; with j & 0xffffffffL = 25769803775 -> i = 5, j = -1
10^6 memo lookups allocate: String keys "a,b" 48.0 MB, Long keys a * 1000 + b 24.0 MB, long[][] 0.0 MB (sum 3000000)
```

## java --source 21 NumbersThatBite.java

Status: ok.

```
10^5 values of 10^9: int sum 276447232, long sum 100000000000000
a = b = 100000: a * b = 1410065408, (long) (a * b) = 1410065408, (long) a * b = 10000000000
Math.multiplyExact(100000, 100000): ArithmeticException: integer overflow
Math.addExact(MAX_VALUE, 1): ArithmeticException: integer overflow
Math.toIntExact(3_000_000_000L) throws: true
Integer.MIN_VALUE / -1 = -2147483648 (no exception)
(MOD-1) * (MOD-2) as long = 1000000011000000030 (< Long.MAX_VALUE 9223372036854775807), mod = 2
the same product in int: 923446814, % MOD = 923446814
sum of 20 such products: reduced each step 40; unreduced, the true sum is 20000000220000000600 but the long holds 1553256146290448984 (wrapped, still positive: true)
(5 - 7) % MOD = -2; (5 - 7 + MOD) % MOD = 1000000005; Math.floorMod(5 - 7, MOD) = 1000000005
-7 / 2 = -3, -7 % 2 = -1, Math.floorDiv(-7, 2) = -4, Math.floorMod(-7, 2) = 1, 7 % -3 = 1, Math.floorMod(7, -3) = -2
-1 % 26 = -1; ((-1 % 26) + 26) % 26 = 25; 7 / 2 = 3, ceiling (7 + 2 - 1) / 2 = 4, Math.ceilDiv(7, 2) = 4
Math.abs(Integer.MIN_VALUE) = -2147483648; -Integer.MIN_VALUE = -2147483648; "polygenelubricants".hashCode() = -2147483648; Math.abs(h) % 10 = -8, Math.floorMod(h, 10) = 2, (h & 0x7fffffff) % 10 = 0
Math.absExact(Integer.MIN_VALUE) throws: true
1 << 31 = -2147483648, 1 << 32 = 1, 1 << 33 = 2, 1L << 32 = 4294967296, 1 << 40 stored in long = 256, 1L << 40 = 1099511627776
-8 >> 1 = -4, -8 >>> 1 = 2147483644, -1 >>> 28 = 15
lo = 1.5e9, hi = 2e9: (lo + hi) / 2 = -397483648, lo + (hi - lo) / 2 = 1750000000, (lo + hi) >>> 1 = 1750000000
lo = -10, hi = -3: lo + (hi - lo) / 2 = -7, (lo + hi) >>> 1 = 2147483641, (lo + hi) >> 1 = -7
relaxing 1 -> 2 (w 5) before vertex 1 is reached: INF + 5 = -2147483644; dist with the overflow [0, 4, -2147483644], with the INF check [0, 4, 2147483647]
0.1 + 0.2 == 0.3: false (0.30000000000000004); ten 0.1s sum to 0.9999999999999999; Math.abs(s - 1.0) < 1e-9: true
0.0 == -0.0: true, Double.compare(0.0, -0.0) = 1, Double.valueOf(0.0).equals(-0.0): false; NaN == NaN: false, Double.compare(NaN, NaN) = 0
n = 10^18 - 1: (long) Math.sqrt(n) = 1000000000, root * root <= n: false; corrected root 999999999
(int) 2.9 = 2, (int) -2.9 = -2, Math.round(-2.5) = -2, Math.round(2.5) = 3, (int) 1e10 = 2147483647
```

## java --source 21 BoxingTraps.java

Status: ok.

```
Integer a = 1000, b = 1000: a == b false, a.equals(b) true; 100 == 100 true; Integer.valueOf(127) == Integer.valueOf(127) true, 128: false
int 1000 == Integer 1000: true (the Integer is unboxed); a.intValue() == b.intValue(): true; Objects.equals(a, b): true; a.compareTo(b) == 0: true
Long 127L == 127L: true, 128L == 128L: false; Long.valueOf(5).equals(5): false (5 boxes to an Integer)
127 of each letter: left.get('a') == right.get('a') is true, equals is true
128 of each letter: left.get('a') == right.get('a') is false, equals is true
int free = seats.get("T5100") for a missing key: NullPointerException
seats.put(k, seats.get(k) + 1) for a new key: NullPointerException
after merge("T5100", 1, Integer::sum): 1; getOrDefault("T7400", 0) = 0
Integer total += i for 0..999: 499500 (it works, with a new Integer for most steps)
new Integer[5] starts as [null, null, null, null, null]; new int[5] starts as [0, 0, 0, 0, 0]
int v = memo[2] before it is filled: NullPointerException
comparing with a null Integer: NullPointerException
Integer r = flag ? 1 : nullInteger: NullPointerException (the int branch makes the result an int)
```

## java -XX:AutoBoxCacheMax=1000 --source 21 BoxingTraps.java

Status: ok.

```
Integer a = 1000, b = 1000: a == b true, a.equals(b) true; 100 == 100 true; Integer.valueOf(127) == Integer.valueOf(127) true, 128: true
int 1000 == Integer 1000: true (the Integer is unboxed); a.intValue() == b.intValue(): true; Objects.equals(a, b): true; a.compareTo(b) == 0: true
Long 127L == 127L: true, 128L == 128L: false; Long.valueOf(5).equals(5): false (5 boxes to an Integer)
127 of each letter: left.get('a') == right.get('a') is true, equals is true
128 of each letter: left.get('a') == right.get('a') is true, equals is true
int free = seats.get("T5100") for a missing key: NullPointerException
seats.put(k, seats.get(k) + 1) for a new key: NullPointerException
after merge("T5100", 1, Integer::sum): 1; getOrDefault("T7400", 0) = 0
Integer total += i for 0..999: 499500 (it works, with a new Integer for most steps)
new Integer[5] starts as [null, null, null, null, null]; new int[5] starts as [0, 0, 0, 0, 0]
int v = memo[2] before it is filled: NullPointerException
comparing with a null Integer: NullPointerException
Integer r = flag ? 1 : nullInteger: NullPointerException (the int branch makes the result an int)
```

## java --source 21 CollectionTraps.java

Status: ok.

```
[10, 20, 30].remove(1) -> [10, 30]; remove(Integer.valueOf(10)) -> [20, 30]; a Set<Integer> {1, 2}.remove(1) -> [2]
list key changed after add: contains(route) false, contains(List.of(1, 2, 3)) false; add again -> size 2
get with a new equal key: int[] null, List.of cell, record cell; new int[]{2, 3}.equals(new int[]{2, 3}) false, Arrays.equals true
equals without hashCode: new Point(1, 2).equals(new Point(1, 2)) true, but the HashSet contains it: false
remove inside for-each over [1, 2, 3, 4]: ConcurrentModificationException
removing the second-to-last element inside for-each: no exception, list [1, 3] (3 was never visited)
removeIf -> [1, 3]; Iterator.remove -> [1, 3]; map.values().removeIf(v < 2) -> {b=2, c=3}
put on existing keys while iterating a HashMap: no exception, {Agra=350, Pune=950}
Arrays.asList: set and sort work [1, 2, 9], add throws UnsupportedOperationException
Arrays.asList(Integer[]) is a view: [100, 2, 3]; Arrays.asList(int[]) has size 1 (a List<int[]>)
List.of(...).add: UnsupportedOperationException; List.of(1, null): NullPointerException; List.of(1, 2).contains(null): NullPointerException
Stream.toList().add: UnsupportedOperationException
after src.add(3): Collections.unmodifiableList(src) shows [1, 2, 3], List.copyOf(src) shows [1, 2]
Arrays.fill(adj, new ArrayList<>()) then adj[0].add(7): [[7], [7], [7]]; nCopies the same: [[7], [7], [7]]
Arrays.copyOf(grid, n) is shallow too: grid[1][0] became -7
grid.clone() shares rows: grid[0][0] = 99; row-by-row clone keeps grid[1][1] = 4; int[] b = a then b[0] = 50 gives a = [50, 2, 3]; Arrays.toString(grid) starts with "[[I@": true, deepToString [[99, 2], [-7, 4]]
subsets of [1, 2]: res.add(path) gives [[], [], [], []]; res.add(new ArrayList<>(path)) gives [[], [2], [1], [1, 2]]
TreeSet by length of Pune, Agra, Surat, Delhi, Goa: [Goa, Pune, Surat]; case-insensitive TreeMap after put PUNE then pune: {PUNE=200}; TreeSet<int[]> by p[0] keeps 1 of 2
a PriorityQueue with the same comparator keeps both: size 2
binarySearch for 20 in [10, 20, 20, 20, 30]: 2; for 25: -5 (= -(insertion point 4) - 1); for 5: -1; on unsorted [3, 1, 2] for 3: -4 (3 is at index 0)
int[][] sorted by start with comparingInt(t -> t[0]): [[615, 700], [720, 815], [900, 1030]]; "a.b".split(Pattern.quote(".")) = [a, b], Pattern.quote(".") = \Q.\E
descending [3, -1, MIN_VALUE, 7]: negate-sort-negate [-2147483648, 7, 3, -1]; sort then reverse [7, 3, -1, -2147483648]; Integer[] with reverseOrder [7, 3, -1, -2147483648]
getFirst Delhi, getLast Bhopal, reversed [Bhopal, Gwalior, Agra, Delhi]; LinkedHashMap firstEntry Delhi=0, lastEntry Bhopal=470; deque reversed [3, 2, 1]; removeLast Bhopal -> [Delhi, Agra, Gwalior]
LinkedHashMap putFirst("Mathura", -60) -> {Mathura=-60, Delhi=0, Agra=125, Bhopal=470}; reversed() {Bhopal=470, Agra=125, Delhi=0, Mathura=-60}; pollFirstEntry() Mathura=-60 -> {Delhi=0, Agra=125, Bhopal=470}
reversed() is a view: after stops.add("Itarsi") it shows [Itarsi, Gwalior, Agra, Delhi]
Object[] objs = new String[1]; objs[0] = 1: ArrayStoreException
static counter: first call returns 3, the same call again returns 6
```

## java --source 21 StringsAndIo.java

Status: ok.

```
"PUNE" == "PU" + "NE": true; == part + "NE": false; == new String("PUNE"): false; equals: true; == built.intern(): true
'a' + 'b' = 195; "" + 'a' + 'b' = ab; 'a' + 'b' + "" = 195; (char) ('a' + 2) = c; '7' - '0' = 7; 'z' - 'a' = 25
char ch = 'a'; ch += 1; ch++ gives c; Character.getNumericValue('7') = 7, (int) '7' = 55
sorted char[] as a key: new String(chars) = ailr, String.valueOf(chars) = ailr; chars.toString() starts with "[C@": true
"a.b.c".split(".") has 0 parts; split("\\.") gives [a, b, c]; " 12  7 ".split(" ") = [, 12, , 7]; trim().split("\\s+") = [12, 7]; "a,b,,".split(",") = [a, b]; split(",", -1) = [a, b, , ]
Scanner on "3\nNew Delhi\n": nextInt() = 3, then nextLine() = "", then nextLine() = "New Delhi"
20 000 chars: s += 'x' allocates 200.9 MB (about n^2 / 2 = 200.0 MB of characters); StringBuilder allocates 0.094 MB; equal: true
StringBuilder after 20 000 appends: capacity 36862; after setLength(0): length 0, capacity 36862
20 000 insert(0, 'x') calls allocate 0.074 MB (insert shifts the characters in place, O(n) each)
four 100 000-char strings: one expression p1 + p2 + p3 + p4 allocates 400.0 KB; four += steps allocate 900.1 KB
substring(0, 500 000) allocates 500.0 KB; every substring of a 1000-char string allocates 188.9 MB (167167000 characters copied)
"Train " + one emoji: length() 8, codePointCount 7, charAt(6) is a high surrogate: true
"Bhopal Junction".regionMatches(0, "Bhopal", 0, 6): true; regionMatches(7, "Junction", 0, 8): true
hash of a new string is computed on first use: "2039029" for "Agra"; s.length() and s.charAt(i) are O(1): r
10^6 numbers read the same way by all three readers: true
[timing] best of 3: Scanner 301 ms, BufferedReader + StringTokenizer 55 ms, byte reader 12 ms
[timing] 10^5 lines to a file, best of 3: println per line 69 ms, one StringBuilder printed once 2 ms
```

## java --source 21 Recursion.java

Status: ok.

```
default stack: dive() overflowed every time, between 5 000 and 200 000 frames: true
[varies] frames reached by dive() in 5 tries: [10996, 23580, 23580, 23580, 23580]
sumTail(1 000 000, 0) on the default stack after warm-up: StackOverflowError; sumLoop(1 000 000) = 500000500000
sumTail(1 000 000, 0) on a thread with a 512 MB stack: 500000500000
recursive flood fill of an open 1000 x 1000 grid on the default stack: StackOverflowError
the same fill on a thread with a 1 GB stack: filled 1000000
iterative fill with an ArrayDeque: filled 1000000, at most 499501 cells waiting on the explicit stack
```

## java -Xint --source 21 Recursion.java

Status: ok.

```
default stack: dive() overflowed every time, between 5 000 and 200 000 frames: true
[varies] frames reached by dive() in 5 tries: [10717, 10717, 10717, 10717, 10717]
sumTail(1 000 000, 0) on the default stack after warm-up: StackOverflowError; sumLoop(1 000 000) = 500000500000
sumTail(1 000 000, 0) on a thread with a 512 MB stack: 500000500000
recursive flood fill of an open 1000 x 1000 grid on the default stack: StackOverflowError
the same fill on a thread with a 1 GB stack: filled 1000000
iterative fill with an ArrayDeque: filled 1000000, at most 499501 cells waiting on the explicit stack
```

## java -Xss512m --source 21 Recursion.java

Status: ok.

```
default stack: dive() overflowed every time, between 5 000 and 200 000 frames: false
[varies] frames reached by dive() in 5 tries: [33466979, 33547844, 33547844, 33547844, 33547844]
sumTail(1 000 000, 0) on the default stack after warm-up: returned 500000500000; sumLoop(1 000 000) = 500000500000
sumTail(1 000 000, 0) on a thread with a 512 MB stack: 500000500000
recursive flood fill of an open 1000 x 1000 grid on the default stack: filled 1000000
the same fill on a thread with a 1 GB stack: filled 1000000
iterative fill with an ArrayDeque: filled 1000000, at most 499501 cells waiting on the explicit stack
```

## java --source 21 BinarySearchLoops.java

Status: ok.

```
last fare <= 480, lower midpoint and lo = mid: stuck at lo = 3, hi = 4
last fare <= 480, upper midpoint and lo = mid: index 3 after 3 steps
first fare >= 250, lower midpoint and hi = mid: index 1 after 3 steps
closed interval, lo = mid when a[mid] < x, searching 900: stuck at lo = 3, hi = 4
lo = 10^9, hi = 2 * 10^9: (lo + hi) / 2 = -647483648, lo + (hi - lo) / 2 = 1500000000
```

## javac --release 21 compile-errors/SortIntDescending.java

Expected: a compile error mentioning "no suitable method found for sort(int[],Comparator<Object>)". Status: ok.

```
SortIntDescending.java:7: error: no suitable method found for sort(int[],Comparator<Object>)
        Arrays.sort(fares, Collections.reverseOrder());
              ^
    method Arrays.<T#1>sort(T#1[],Comparator<? super T#1>) is not applicable
      (inference variable T#1 has incompatible bounds
        equality constraints: int
        upper bounds: Object)
    method Arrays.<T#2>sort(T#2[],int,int,Comparator<? super T#2>) is not applicable
      (cannot infer type-variable(s) T#2
        (actual and formal argument lists differ in length))
  where T#1,T#2 are type-variables:
    T#1 extends Object declared in method <T#1>sort(T#1[],Comparator<? super T#1>)
    T#2 extends Object declared in method <T#2>sort(T#2[],int,int,Comparator<? super T#2>)
Note: Some messages have been simplified; recompile with -Xdiags:verbose to get full output
1 error
```

## javac --release 21 compile-errors/GenericArray.java

Expected: a compile error mentioning "error: generic array creation". Status: ok.

```
GenericArray.java:6: error: generic array creation
        List<Integer>[] adj = new List<Integer>[3];
                              ^
1 error
```

## javac --release 21 compile-errors/CharPlusOne.java

Expected: a compile error mentioning "incompatible types: possible lossy conversion from int to char". Status: ok.

```
CharPlusOne.java:5: error: incompatible types: possible lossy conversion from int to char
        c = c + 1;
              ^
1 error
```

## javac --release 21 compile-errors/RawArrayOfLists.java

Expected: success mentioning "uses unchecked or unsafe operations". Status: ok.

```
Note: RawArrayOfLists.java uses unchecked or unsafe operations.
Note: Recompile with -Xlint:unchecked for details.
(run) [[2], [], [0]] [[2], [], []]
```

## javac --release 17 compile-errors/SequencedMethods.java

Expected: a compile error mentioning "error: cannot find symbol". Status: ok.

```
SequencedMethods.java:8: error: cannot find symbol
        System.out.println(stops.getFirst() + " " + stops.getLast() + " " + stops.reversed());
                                ^
  symbol:   method getFirst()
  location: variable stops of type List<String>
SequencedMethods.java:8: error: cannot find symbol
        System.out.println(stops.getFirst() + " " + stops.getLast() + " " + stops.reversed());
                                                         ^
  symbol:   method getLast()
  location: variable stops of type List<String>
SequencedMethods.java:8: error: cannot find symbol
        System.out.println(stops.getFirst() + " " + stops.getLast() + " " + stops.reversed());
                                                                                 ^
  symbol:   method reversed()
  location: variable stops of type List<String>
3 errors
```

## javac --release 21 compile-errors/SequencedMethods.java

Expected: success. Status: ok.

```
(no compiler messages)
(run) Delhi Bhopal [Bhopal, Agra, Delhi]
```

## javac --release 17 compile-errors/SwitchPatterns.java

Expected: a compile error mentioning "patterns in switch statements are not supported in -source 17". Status: ok.

```
SwitchPatterns.java:10: error: patterns in switch statements are not supported in -source 17
            case Confirmed(String coach, int seat) -> coach + "/" + seat;
                 ^
  (use -source 21 or higher to enable patterns in switch statements)
SwitchPatterns.java:10: error: deconstruction patterns are not supported in -source 17
            case Confirmed(String coach, int seat) -> coach + "/" + seat;
                          ^
  (use -source 21 or higher to enable deconstruction patterns)
2 errors
```

## javac --release 21 compile-errors/SwitchPatterns.java

Expected: success. Status: ok.

```
(no compiler messages)
(run) B2/34 WL4 (likely) WL31
```

## compile-errors/Java25Compact.java

Status: ok. JDK 21 (java --source 21) must reject it; JDK 25 (java Java25Compact.java) must run it.

```
JDK 21: Java25Compact.java:4: error: unnamed classes are a preview feature and are disabled by default.
void main() {
^
  (use --enable-preview to enable unnamed classes)
1 error
error: compilation failed
JDK 25: compact source file, instance main, IO.println: 3
```

## javap -c -p Recursion (sumTail)

Status: ok: javac keeps the tail call as an invokestatic followed by lreturn.

```
static long sumTail(long, long);
    Code:
       0: lload_0
       1: lconst_0
       2: lcmp
       3: ifne          10
       6: lload_2
       7: goto          19
      10: lload_0
      11: lconst_1
      12: lsub
      13: lload_2
      14: lload_0
      15: ladd
      16: invokestatic  #16                 // Method sumTail:(JJ)J
      19: lreturn
```

## DualPivotQuicksort in older JDK sources

Status: ok.

```
JDK 11 (/root/.local/share/mise/installs/java/11.0.2/lib/src.zip): five evenly spaced samples, no heapSort, "many data sets": true
JDK 17 (/root/.local/share/mise/installs/java/17.0.2/lib/src.zip): heapSort fallback and "all data sets": true
```

## javap -c -p BoxingTraps

Status: ok: `Integer a = 1000` compiles to a call of Integer.valueOf(int).

## java -XX:+PrintFlagsFinal -version

Status: ok (expected a 1024 KB thread stack, compressed references on by default and off with -Xmx32g, 8-byte object alignment; Linux x64).

```
{
 "ThreadStackSize": "1024",
 "UseCompressedOops": "true",
 "UseCompressedOops with -Xmx32g": "false",
 "ObjectAlignmentInBytes": "8"
}
```

