# dsa-java

Data structures and graph algorithms written from scratch in Java 21. Each one states its
invariant and costs, and is checked against the JDK class that does the same job with
[N] random operations.

[![CI](https://github.com/[your user name]/dsa-java/actions/workflows/ci.yml/badge.svg)](https://github.com/[your user name]/dsa-java/actions/workflows/ci.yml)

## Why I built it

[Two or three sentences in your own words: what you wanted to understand, and what you can
explain now that you could not before.]

## Build and test

You need JDK 21 or newer and Maven 3.9.

```
mvn -q test       # the unit tests and the randomised tests
mvn verify        # the same, plus the coverage report and the 90% line-coverage check
```

The coverage report is `target/site/jacoco/index.html`. GitHub Actions runs `mvn verify` on
Java 21 and Java 25 for every push and pull request (`.github/workflows/ci.yml`).

## The structures

| Structure | Package | Operations and costs | Checked against |
|---|---|---|---|
| Dynamic array | `dsajava.array` | get, set O(1); add at the end O(1) amortised; add or remove at i O(n − i) | `ArrayList` |
| Hash map, separate chaining | `dsajava.hash` | get, put, remove O(1) expected, O(n) worst case | `HashMap` |
| LRU cache | `dsajava.cache` | get, put O(1) expected | `LinkedHashMap` in access order |
| Circular deque | `dsajava.deque` | add and poll at both ends O(1) amortised | `ArrayDeque` |
| Binary heap | `dsajava.heap` | offer, poll O(log n); peek O(1); heapify O(n) | `PriorityQueue` |
| AVL tree map | `dsajava.tree` | get, put, remove, floor, ceiling O(log n) | `TreeMap` |
| Trie | `dsajava.trie` | insert, contains, startsWith O(L) for a word of length L | `TreeSet<String>` |
| Union-find | `dsajava.unionfind` | find, union O(α(n)) amortised | a relabelling array |
| Fenwick tree | `dsajava.range` | point update, prefix sum O(log n) | a plain array |
| Segment tree, lazy propagation | `dsajava.range` | range add, range sum O(log n) | a plain array |
| BFS, DFS, topological sort | `dsajava.graph` | O(V + E) | brute force on small graphs |
| Dijkstra, 0-1 BFS, Kruskal | `dsajava.graph` | O(E log V), O(V + E), O(E log E) | Bellman-Ford, brute force |

## The invariants, in my words

- **Dynamic array.** [What is true of `elements`, `size` and the capacity before and after
  every operation, and what would break without it.]
- **[Structure].** [Its invariant in one or two sentences.]

## Design notes

[One decision per structure and its trade-off. For example: the dynamic array doubles when
full and halves when a quarter full; halving at half full would let one add and one remove at
the boundary resize every time.]

## How it is tested

- Unit tests for the edge cases of each structure: [empty, one element, the resize
  boundaries, bad indices, null elements, duplicates].
- One randomised test per structure: [N] operations from fixed seeds against the reference,
  comparing every return value and exception; a failure names the seed and the operation.
- Line coverage: [X]% on the core classes (JaCoCo; `mvn verify` fails if any class has less than 90%).

## Benchmarks

Machine: [processor, memory, operating system, JDK version]. Run `mvn -q test-compile`, then
`java -cp target/classes:target/test-classes dsajava.bench.Bench` (on Windows PowerShell, put
the class path in quotes and separate it with `;`). Each row is the median of 7 runs after 5
warm-up runs: simple timing, not JMH.

| Operation | dsa-java | JDK | Ratio | Why the difference |
|---|---|---|---|---|
| [operation] | [ms] | [ms] | [ratio] | [your explanation] |

## What I would do next

[For example: a red-black tree, a skip list, a generic graph API, or JMH benchmarks.]

## Credits

The build files, the CI workflow and the dynamic array came from the starter project of the
course "DSA Mastery in Java". [What you changed in them; everything else is your own work.]
