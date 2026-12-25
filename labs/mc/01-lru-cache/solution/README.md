# LRU cache: model solution (lesson 9.7)

An LRU cache with O(1) `get` and `put` (a hash map plus a doubly linked list), and a thread-safe variant, in plain
Java 25 (Maven wrapper, JUnit 6, AssertJ).

## Run it

```bash
./mvnw -q -B verify     # compile and run the tests
./mvnw -q exec:java     # a short demo: SangamEats keeps the three most recently viewed menus
./mvnw -q exec:java -Dexec.mainClass=example.sangam.lru.LruModelDump   # JSON for the cross-check
```

On Windows, use `mvnw.cmd` instead of `./mvnw`.

## What is here (`src/main/java/example/sangam/lru`)

| Class | What it does |
|---|---|
| `Cache<K, V>` | the interface: `get`, `put`, `size`, `capacity` |
| `LruCache<K, V>` | the cache: map lookups, a linked list in recency order with sentinel nodes, an optional eviction listener |
| `ThreadSafeLruCache<K, V>` | the same behind one `ReentrantLock` (every `get` reorders the list, so reads need the lock too) |
| `LruModelDump` | seeded operation streams and their eviction order, as JSON |
| `Main` | the demo |

The tests compare `LruCache` with the JDK's `LinkedHashMap` in access order on seeded streams, and check that eight
threads hammering `ThreadSafeLruCache` lose no entries.

## Cross-check with the course widget

From the repository root, `node tools/compare-models.mjs` builds a copy of this folder, runs `LruModelDump` and replays
the same streams through the cache simulator's LRU policy (`src/shared/models/30-cache.js`); it fails if any eviction
differs.
