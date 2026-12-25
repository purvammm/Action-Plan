# Checkpoint practical: Repair a broken build and fix a race

Module 1 checkpoint (cp-m01) · 35 minutes · folder `labs/m01-checkpoint`

This README and the checkpoint page in the course app have the same content.

## The task

The inventory team's `rasoi-stock` build has been red since Friday, and on Saturday evening the Baner dark store's screen showed 200 packets of toned milk (`RR-SKU-0042`) reserved from a shelf of 100. You are on call. The project has two modules: `stock-core` holds the `StockCounter` that every checkout thread shares, and `stock-report` prints the shelf report a store manager reads at the start of a shift.

Your task, in 35 minutes:

1. Make `./mvnw clean verify` pass from a clean clone. Fix what the team's enforcer rules report; do not weaken or remove the rules.
2. Make sure that every test in the repository really runs.
3. Fix the race in `StockCounter` that the stress test exposes. The test starts 200 customers, each on its own virtual thread, who press Pay at the same moment for the last 100 packets. It must pass 20 runs in a row.

The build has four faults and the code has one race. None of them is marked in the files: finding them is part of the task. Work in `labs/m01-checkpoint/starter` (or `m01-checkpoint/starter` from the zip on the checkpoint page in the course app), with JDK 25 and no containers. When `./verify.sh` in the lab folder prints `PASS`, you are done. Be ready to explain each fix in one sentence, and to say what changes when `inventory-service` runs as three instances.

## Setup

You need JDK 25 and a terminal; on Windows 11, work inside WSL 2 (lesson 1.1). No containers are needed. Start in the broken project:

```console
$ cd labs/m01-checkpoint/starter
$ ./mvnw clean verify
```

There are no `STEP` markers in this practical: the faults are what you look for. In PowerShell on Windows outside WSL, use `.\mvnw.cmd` and `pwsh .\verify.ps1`.

## Guidance (open a hint only when you are stuck)

<details><summary>Hint 1: Read the first error, fix only that, run again</summary>

Maven stops at the first module that fails, and the enforcer runs in `validate`, the first phase, so a broken rule stops the build before anything compiles. Run `./mvnw clean verify | grep ERROR | head` and read the first block: it names the rule, the module and the dependency path. Fix that one cause and run again; here each fix uncovers the next fault, as it often does in a real build.

</details>

<details><summary>Hint 2: When two versions meet</summary>

`./mvnw dependency:tree -Dverbose -pl stock-report -am | grep commons-lang3` shows which version each path asks for and which one nearest-wins kept (lesson 1.8). A version belongs in one place, the parent's `<dependencyManagement>`, and the modules then declare the dependency without one. Lesson 1.9 showed why the older of the two versions here must not ship.

</details>

<details><summary>Hint 3: A green build that proves nothing</summary>

Compare the `Tests run:` counts with the test classes under `src/test/java`. By default Surefire runs only classes whose names match `Test*`, `*Test`, `*Tests` or `*TestCase` (lesson 1.8); anything else compiles and is silently skipped.

</details>

<details><summary>Hint 4: The race</summary>

`ConcurrentHashMap` makes each `get` and each `put` safe, not the sequence "read the count, check it, write the count minus one" (lesson 1.6). Make the check and the decrement one atomic step. If you use a lock, decide whether the slow ledger write must happen inside it.

</details>

## Checklist

- [ ] `assertj-core` is in `test` scope in `stock-core`, and the enforcer rules in the parent POM are unchanged.
- [ ] `stock-report` declares its dependency on `stock-core`, without a version: the parent manages it.
- [ ] commons-lang3 3.18.0 is managed once, in the parent; neither module pins a version, and the stale 3.12.0 with CVE-2025-48924 is gone.
- [ ] The stress test runs under Surefire (renamed `StockCounterStressTest`, or matched by an include) and passes 20 of 20 runs.
- [ ] `reserve` makes the check and the decrement one atomic step (a compare-and-set loop, `compute`, or a lock), and you can say why `ConcurrentHashMap` alone was not enough.
- [ ] You can say why the fix holds only inside one JVM, and what you would do with three instances of `inventory-service`.
- [ ] `./verify.sh` prints `PASS`.

## Verify

From the lab folder, `./verify.sh` checks `starter/`: a clean build with the enforcer rules, the runtime classpath of each module, whether the stress test ran, its 20 runs, and the unit tests. `./verify.sh solution` checks the reference solution; this is a real run of it:

```console
$ ./verify.sh solution
[PASS] Java 25 (25.0.5.1)
[PASS] ./mvnw clean verify: BUILD SUCCESS in 5 s
[PASS] enforcer: Java 25, dependency convergence and banned test libraries passed in all 3 modules
[PASS] runtime classpaths: stock-core [commons-lang3 3.18.0], stock-report [stock-core 0.1.0-SNAPSHOT, commons-lang3 3.18.0]; no test libraries, one commons-lang3 (3.18.0)
[PASS] the stress test ran: in.rasoirush.inventory.StockCounterStressTest
[PASS] stress test: 20 of 20 runs in a row passed (200 customers on virtual threads, 100 units, 0 oversold)
[PASS] 6 unit tests passed in 2 test classes
PASS
```

`pwsh ./verify.ps1` prints the same lines in PowerShell 7. Run against the untouched starter, the script prints `[FAIL]` lines for the build, the rules, the classpaths, the missing stress test and the unit tests.

## Model solution

<details><summary>Open after your attempt</summary>

#### Fault 1: a test library in compile scope

The first run fails in `validate`:

```console
$ ./mvnw clean verify | grep -E '^\[ERROR\] (Rule|Test libraries|in\.|   )'
[ERROR] Rule 2: org.apache.maven.enforcer.rules.dependency.BannedDependencies failed with message:
[ERROR] Test libraries belong in test scope: they must not ship in the jar
[ERROR] in.rasoirush:stock-core:jar:0.1.0-SNAPSHOT
[ERROR]    org.assertj:assertj-core:jar:3.27.7 <--- banned via the exclude/include list
```

`stock-core/pom.xml` declares `assertj-core` without a scope, so it is in `compile` scope: it would ship in the jar and reach every consumer's runtime classpath. The team's rule bans JUnit and AssertJ in compile scope. Add `<scope>test</scope>`; weakening the rule would only hide the problem.

#### Fault 2: a missing module dependency

```console
$ ./mvnw clean verify | grep -E 'Tests run: [0-9]+, F[^,]*, E[^,]*, S[^,]*$|cannot find symbol' | sed "s#$PWD/##" | head -n 3
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
[ERROR] stock-report/src/main/java/in/rasoirush/inventory/report/ShelfReport.java:[3,30] cannot find symbol
[ERROR] stock-report/src/main/java/in/rasoirush/inventory/report/ShelfReport.java:[4,30] cannot find symbol
```

`ShelfReport` imports `Sku` and `StockCounter` from `stock-core`, but `stock-report/pom.xml` never declares that module, so the compiler cannot see it. Add `in.rasoirush:stock-core` without a version (the parent manages it). Maven now also builds `stock-core` before `stock-report`, whatever the order of `<modules>`.

#### Fault 3: two versions of commons-lang3

```console
$ ./mvnw clean verify | grep -A 7 'Dependency convergence error'
[ERROR] Dependency convergence error for org.apache.commons:commons-lang3:jar:3.18.0. Paths to dependency are:
[ERROR] +-in.rasoirush:stock-report:jar:0.1.0-SNAPSHOT
[ERROR]   +-in.rasoirush:stock-core:jar:0.1.0-SNAPSHOT:compile
[ERROR]     +-org.apache.commons:commons-lang3:jar:3.18.0:compile
[ERROR] and
[ERROR] +-in.rasoirush:stock-report:jar:0.1.0-SNAPSHOT
[ERROR]   +-org.apache.commons:commons-lang3:jar:3.12.0:compile
[ERROR] -> [Help 1]
```

`stock-core` asks for commons-lang3 3.18.0, `stock-report` still pins 3.12.0, and nearest-wins would have kept the stale pin:

```console
$ ./mvnw dependency:tree -Dverbose -pl stock-report -am | grep commons-lang3
[INFO] +- org.apache.commons:commons-lang3:jar:3.18.0:compile
[INFO] |  \- (org.apache.commons:commons-lang3:jar:3.18.0:compile - omitted for conflict with 3.12.0)
[INFO] +- org.apache.commons:commons-lang3:jar:3.12.0:compile
```

3.12.0 is the version with CVE-2025-48924 from lesson 1.9. Manage commons-lang3 once in the parent (`<commons-lang3.version>3.18.0</commons-lang3.version>` and a `<dependencyManagement>` entry) and delete the `<version>` from both modules.

#### Fault 4: a stress test that never ran

The build is now green, and that is the trap:

```console
$ ./mvnw clean verify | grep -E 'Tests run: [0-9]+, F[^,]*, E[^,]*, S[^,]*$|BUILD'
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
[INFO] Tests run: 2, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
$ ls stock-core/src/test/java/in/rasoirush/inventory/ stock-core/target/surefire-reports/
stock-core/src/test/java/in/rasoirush/inventory/:
SlowLedger.java
StockCounterStress.java
StockCounterTest.java

stock-core/target/surefire-reports/:
TEST-in.rasoirush.inventory.StockCounterTest.xml
in.rasoirush.inventory.StockCounterTest.txt
```

Four unit tests in `stock-core` and two in `stock-report`; the class `StockCounterStress` compiled but never ran, because its name matches none of Surefire's default patterns. Rename the file and the class to `StockCounterStressTest`. (An `<include>` in the Surefire configuration also works, but the next test with an odd name would be skipped again.)

#### The race

With the stress test running, the build fails at once:

```console
$ ./mvnw clean verify | grep -E 'Tests run: [0-9]+, F[^,]*, E[^,]*, S[^,]*$|StockCounterStressTest.never|expected|but was'
[ERROR] in.rasoirush.inventory.StockCounterStressTest.neverReservesMoreThanTheShelfHolds()[1] -- Time elapsed: 0.120 s <<< FAILURE!
expected: 100
 but was: 200
	at in.rasoirush.inventory.StockCounterStressTest.neverReservesMoreThanTheShelfHolds(StockCounterStressTest.java:44)
[ERROR]   StockCounterStressTest.neverReservesMoreThanTheShelfHolds:44 [reservations accepted from a shelf of 100] 
expected: 100
 but was: 200
[ERROR] Tests run: 24, Failures: 1, Errors: 0, Skipped: 19
```

Every one of the 200 customers was accepted: oversold by 100 packets, the Saturday incident. `reserve` reads the count, checks it, writes the ledger entry (a 1 ms database write in the test, which lets other virtual threads run) and then writes the old count minus one. All 200 threads read 100 before any of them wrote. JUnit skipped the other 19 runs because the test sets `failureThreshold = 1`. Make the check and the act one atomic step, with a compare-and-set loop on a per-SKU `AtomicInteger`:

```java title="StockCounter.java"
private final Map<Sku, AtomicInteger> shelves = new ConcurrentHashMap<>();

public boolean reserve(Sku sku, int units) {
    Validate.isTrue(units > 0, "units must be positive: %d", units);
    AtomicInteger shelf = shelves.get(sku);
    if (shelf == null) {
        return false;
    }
    int now;
    do {
        now = shelf.get();
        if (now < units) {
            return false;
        }
    } while (!shelf.compareAndSet(now, now - units));
    ledger.record(new LedgerEntry(sku, -units, "reserve"));
    return true;
}
```

`compareAndSet` succeeds only if no other thread changed the count since this thread read it; otherwise the loop reads again and re-checks. The slow ledger write happens after the decision, outside any lock. A `synchronized` method around the whole body is also correct and simpler; it serialises every reservation, including the 1 ms ledger write, which is fine for one shelf and slow for a busy store. Since JDK 24, `synchronized` no longer pins a virtual thread to its carrier (lesson 1.7).

```console
$ ./mvnw clean verify | grep -E 'Tests run: [0-9]+, F[^,]*, E[^,]*, S[^,]*$|BUILD'
[INFO] Tests run: 24, Failures: 0, Errors: 0, Skipped: 0
[INFO] Tests run: 2, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
```

Twenty runs in a row, 0 oversold. One limit stays: this fix holds inside one JVM. Three instances of `inventory-service` share no memory, so in production the decision moves into PostgreSQL, with `UPDATE stock SET units = units - 1 WHERE sku = ? AND units >= 1` and a check that one row changed, or `SELECT ... FOR UPDATE` in a short transaction. Module 5 builds exactly that.

</details>

## Clean up

This practical starts no containers. `./mvnw -q clean` in `starter/` removes the build output (`target/` in each module).
