# Shard it yourself: model solution (M4 lab)

Consistent hashing with virtual nodes, modulo and rendezvous routing, and a quorum replication simulator, in plain
Java 25 (Maven wrapper, JUnit 6, AssertJ; no other dependencies). The course's ring and quorum widgets run the same
algorithms in JavaScript, and a build script checks that both give identical results on the same seeds.

## Run it

```bash
./mvnw -q -B verify     # compile and run the tests
./mvnw -q exec:java     # the experiments: moved keys when a node joins, stale reads for each R and W
./mvnw -q exec:java -Dexec.mainClass=example.sangam.shard.ModelDump    # JSON for the cross-check
```

On Windows, use `mvnw.cmd` instead of `./mvnw`. The first run downloads Maven 3.9.16 into `~/.m2/wrapper`.

## What is here (`src/main/java/example/sangam/shard`)

| Class | What it does |
|---|---|
| `Fnv1a` | FNV-1a 32-bit hash over UTF-8 bytes, and the MurmurHash3 finaliser `mix32` |
| `Mulberry32` | a small seeded random generator (the same numbers as the JavaScript models for the same seed) |
| `Router` | the interface, plus `loads`, `moved` (moved-key counting) and `imbalance` |
| `ModuloRouter` | `nodes[hash(key) mod n]` |
| `RendezvousRouter` | highest random weight: the node with the largest `hash(node + ":" + key)` |
| `ConsistentHashRing` | the ring: virtual nodes, owner, replicas, add and remove a node, ownership arcs |
| `Keys` | seeded test keys `user:<n>` |
| `QuorumConfig`, `QuorumSimulator`, `VersionVector` | N, R and W with latency, crashes, partitions, clock skew, last-writer-wins or version vectors, sloppy quorums with hinted handoff, and read repair |
| `ModelDump` | prints ring and quorum results for fixed seeds as JSON |
| `Main` | prints the two experiments as tables |

The quorum rules are written out at the top of `QuorumSimulator.java` (and in `docs/MODELS.md` §7 of the course).

## Cross-check with the course widgets

From the repository root, `node tools/compare-models.mjs` copies this folder to a scratch directory, builds it, runs
`ModelDump` and replays every case in `src/shared/models/40-ring.js` and `50-quorum.js`; it prints a table and fails on
any difference. If you change an algorithm here, change the JavaScript model the same way (and the other way round):
the random draws and the order of events must stay identical.
