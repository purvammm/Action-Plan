# Questions A: the checks behind `internals.js` and `java.js`

Every claim about the JDK or about Java's behaviour in `src/content/questions/internals.js` (42 questions) and `src/content/questions/java.js` (33 questions) was checked here, against the JDK 21 source or a JDK 21 run. When an answer says "a recorded run", it means one of the programs below.

## Rerun everything

```
node practice/banks/questions/verify.mjs            # compares with expected/, writes verify-report.md
node practice/banks/questions/verify.mjs --record   # rewrites expected/ after a deliberate change
```

The runner finds JDK 21 under `~/.local/share/mise/installs/java` (or `JAVA21_HOME`), and JDK 25 if present for one extra check. Each program also runs alone from this folder, for example `java --source 21 SortInternals.java`; the four that read private fields need `java --add-opens java.base/java.util=ALL-UNNAMED --source 21 <file>`. Lines starting with `[timing]` or `[varies]` change from run to run, so the runner shows them in the report but does not compare them; answers quote them as ranges seen over several runs.

Recorded on 24 December 2026 with Corretto 21.0.13.1.2 (OpenJDK 21.0.13 LTS), Linux x86_64, 8 cores, default flags: 1024 KB thread stacks, compressed references (off from `-Xmx32g` on), 8-byte object alignment. Memory figures come from the thread's allocation counter (`com.sun.management.ThreadMXBean`) and match across runs; timings depend on the machine.

## What each check covers

| Check | What it confirms | Questions |
|---|---|---|
| `SourceFacts.java` | 97 snippets of the JDK's own `src.zip` (constants, algorithms, Javadoc guarantees). Run it with another JDK's `src.zip` as the argument to compare versions: with JDK 11.0.2 the dual-pivot heapsort fallback and "all data sets" wording are missing; with JDK 17.0.2 they are present | all |
| `HashMapInternals.java` | lazy 16-bucket table, resizes at puts 13, 25, 49, 97; `new HashMap<>(100)` against `HashMap.newHashMap(100)`; spreading of `i << 16` keys; the treeify timeline (resize, resize, tree); lookup cost in a tree bin with and without `Comparable` keys; colliding `"Aa"`/`"BB"` strings; record keys giving 31 473 tree bins; tables kept after `remove` and `clear` | int-hashmap-get, int-hash-spreading, int-hashmap-resize, int-hash-flooding, int-record-keys, int-hashmap-iteration |
| `CollectionMemory.java` | bytes per element for arrays, boxed values, `ArrayList`, `ArrayDeque`, `LinkedList`, `PriorityQueue`, `HashMap`, `HashSet`, `LinkedHashMap`, `TreeMap`; node and object sizes; 2-D array shapes; visited-set options; row against column traversal | int-boxing-cost, int-2d-arrays, int-hashset, int-linkedhashmap, int-linkedlist-memory, int-visited-sets, int-open-addressing |
| `ArrayGrowth.java` | capacity sequences of `ArrayList` (default and `new ArrayList<>(0)`), `ArrayDeque`, `PriorityQueue`, `StringBuilder`; copies per add; no shrinking without `trimToSize` | int-arraylist-growth, int-arraylist-shrink, int-arraydeque, int-priorityqueue, java-string-building |
| `DequesAndLists.java` | `Stack` against `ArrayDeque`; push/offer on one deque; nulls; empty-deque behaviour; the two-stack queue's moves; `LinkedList.get(i)` loops | java-stack-queue, int-two-stack-queue, int-linkedlist-get, int-linkedlist-memory |
| `HeapInternals.java` | heap layout against poll order; `remove(Object)` scans; mutated keys; lazy deletion; heapify against n offers; the n − bitCount(n) identity and bound; two-heap median against sorting | int-priorityqueue, int-heap-build, int-two-heaps-median |
| `SortInternals.java` | stability; TimSort comparisons on sorted, reversed, run-structured and random input; subtracting comparators; multi-key comparators; packed-long sorting | int-sorts-compared, int-stable-sort, int-timsort, java-comparator-subtraction, java-sort-descending |
| `TreeStructures.java` | `TreeMap` height on increasing keys; floor and ceiling on a timetable; `null` keys; `headMap(t).size()` cost; `TreeMap` against `HashMap` time; plain BST heights; BST delete against `TreeSet` | int-treemap, int-bst-balance, int-bst-delete, int-treemap-rank |
| `UnionFindCosts.java` | parent links per operation for four union-find versions; height bound; group count against BFS | int-union-find |
| `Caches.java` | hand-written LRU, `LinkedHashMap` LRU and O(1) LFU against a slow simulation; which calls count as access; `get` during iteration | int-lru-lfu, int-lfu-invariant, int-linkedhashmap, java-concurrent-modification |
| `TriesAndRanges.java` | trie memory (array against `HashMap` children); prefix counts and deletion; Fenwick, recursive and iterative segment trees, lazy propagation and a sparse table against brute force, with work per operation | int-trie-memory, int-trie-operations, int-fenwick, int-segment-tree, int-sparse-table |
| `GraphMemory.java` | memory of list, weighted-list, CSR and matrix representations; BFS on lists and CSR | int-graph-memory |
| `KeyEncoding.java` | distinct hash codes of record, packed `Long` and `int` keys; hash-set times; the sign-extension bug; memo lookup allocations | int-record-keys, java-memo-keys |
| `NumbersThatBite.java` | overflow, exact methods, modular arithmetic, division and remainder, `Math.abs(MIN_VALUE)`, shifts, midpoints, INF in a relaxation, doubles | java-overflow, java-negative-modulo, java-abs-min-value, java-shifts, java-midpoint, java-infinity, java-floating-point |
| `BoxingTraps.java` (also with `-XX:AutoBoxCacheMax=1000`) | `Integer` and `Long` caches; boxed counters; unboxing `null`; the ternary trap | java-integer-cache, java-unboxing-null |
| `CollectionTraps.java` | `remove(int)`; mutable and array keys; `equals` without `hashCode`; `ConcurrentModificationException` and its quirk; `Arrays.asList`, `List.of`, `Stream.toList`; aliasing; comparator-defined equality; `Arrays.binarySearch`; descending sorts; sequenced collections; `ArrayStoreException`; static state | java-remove-index, java-mutable-keys, java-array-keys, java-equals-hashcode, java-concurrent-modification, java-aslist-listof, java-aliasing, java-comparator-equals, java-binary-search-api, java-sort-descending, java-sequenced, java-generic-arrays, java-static-state |
| `StringsAndIo.java` | `==` on strings; char arithmetic; `split`; `Scanner`; allocation of `+=`, one-expression concatenation and `StringBuilder`; `substring` copies; code points; reading and writing speed | java-string-equality, java-char-arithmetic, java-split-scanner, java-string-building, java-substring-cost, java-fast-io, int-string-storage |
| `Recursion.java` (default, `-Xint`, `-Xss512m`) | recursion depth on the default stack; tail recursion still overflowing; bigger thread stacks; recursive against iterative flood fill | java-deep-recursion, java-dfs-space |
| `BinarySearchLoops.java` | the loops that never end and their fixes; midpoint overflow | java-midpoint |
| `compile-errors/` | javac messages for `Arrays.sort(int[], Comparator)`, generic array creation, `c = c + 1`; the raw-array idiom compiling with a note; sequenced methods and switch patterns failing with `--release 17`; a Java 25 compact source file rejected by JDK 21 and run by JDK 25 | java-sort-descending, java-generic-arrays, java-char-arithmetic, java-sequenced |
| `javap` checks | `sumTail` keeps its recursive `invokestatic`; autoboxing calls `Integer.valueOf` | java-dfs-space, java-integer-cache |
| Older JDK sources | JDK 11's `DualPivotQuicksort` samples five evenly spaced elements, has no heapsort and promises O(n log n) only "on many data sets"; JDK 17's has the fallback (runs when those JDKs are installed) | int-anti-quicksort |
| JVM flags | `-XX:+PrintFlagsFinal`: 1024 KB thread stacks, compressed references on by default and off with `-Xmx32g`, 8-byte alignment | java-deep-recursion, int-boxing-cost |

The default-stack depth of a trivial recursive method varied from 10 717 to 58 948 frames over 50 tries (10 runs of 5), lower while the method was still interpreted; with `-Xint` it was 10 717 every time.

## Web sources (checked 24 December 2026)

| Source | URL | Used for |
|---|---|---|
| OpenJDK commit history of `DualPivotQuicksort.java` | https://github.com/openjdk/jdk/commits/master/src/java.base/share/classes/java/util/DualPivotQuicksort.java | "8226297: Dual-pivot quicksort improvements" committed on 12 November 2019 (int-anti-quicksort, int-sorts-compared) |
| JDK 14 project page | https://openjdk.org/projects/jdk/14/ | JDK 14 forked from the main line on 12 December 2019 and reached GA on 17 March 2020, so the change first shipped in JDK 14 |
| JDK 13 project page | https://openjdk.org/projects/jdk/13/ | JDK 13 forked on 13 June 2019 and reached GA on 17 September 2019, before the commit |
| JEP 180: Handle Frequent HashMap Collisions with Balanced Trees | https://openjdk.org/jeps/180 | tree bins in `HashMap` since JDK 8, for keys that implement `Comparable` (int-hashmap-get, int-hash-flooding) |
| JEP 254: Compact Strings | https://openjdk.org/jeps/254 | background for the byte-array-plus-coder representation; the answers rely on the JDK 21 source |

The OpenJDK bug tracker (bugs.openjdk.org) and the ACM page for Tarjan's union-find paper returned HTTP 403 to the fetch tool, so the answers cite neither; the union-find bound is stated without a citation.
