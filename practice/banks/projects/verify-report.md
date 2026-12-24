# Projects bank: verification report

**Every check passed.**

Run on 2026-12-24 by `node practice/banks/projects/verify.mjs`.

- JDK 21: openjdk version "21.0.13.1" 2026-11-17 LTS
- JDK 25: openjdk version "25.0.5.1" 2026-11-17 LTS
- Maven: Apache Maven 3.9.16 (2bdd9fddda4b155ebf8000e807eb73fd829a51d5)

## 1. The bank

4 projects checked: fields, module ids, ids, rubric levels, resume placeholders, text rules, files and README templates. No problems.

- p1: 19 starter files listed, 19 on disk, the same set; README template equals the starter's README.md
- p2: 25 starter files listed, 25 on disk, the same set; README template equals the starter's README.md

## 2. JDK facts (JdkFacts.java, JDK 21)

```
Java 21.0.13.1
ok      ArrayList: after the list shrinks under an iterator, hasNext() is still true and next() throws ConcurrentModificationException
ok      ArrayList: set() does not disturb an iterator (it is not a change of size)
ok      ArrayList: get, set, remove and add with a bad index throw IndexOutOfBoundsException and change nothing
ok      Objects.checkIndex throws IndexOutOfBoundsException for -1 and for the length
ok      ArrayList: null elements are allowed; indexOf(null) works; toString() is "[a, null]"
ok      java.util.Random follows the algorithm in its Javadoc for nextInt(), nextInt(bound), nextDouble() and nextBoolean() (100,000 calls)
ok      Math.sqrt returns the double nearest the true root (20,000 integers below 10^8) and is exact on perfect squares
ok      LinkedHashMap in access order with removeEldestEntry evicts the least recently used key
ok      TreeSet.ceiling(prefix) answers startsWith: true for "kesar", false for "kz"
ok      PriorityQueue: heapify gives [1, 2, 3, 5, 4] and five offers give [1, 2, 4, 5, 3], but poll() returns the same order
ok      String.format with Locale.ROOT groups thousands with commas and uses a decimal point
All facts hold.
```

## 3a. P1 dsa-java: Maven builds

- openjdk version "21.0.13.1" 2026-11-17 LTS: `mvn -q test` exit 0; `mvn verify` BUILD SUCCESS, 20 tests, 0 failures, 0 errors, 0 skipped; line coverage DynamicArray.new Iterator() {...} 6/6, DynamicArray 46/46; the 90% check passed; compiler warnings: 0
- openjdk version "25.0.5.1" 2026-11-17 LTS: `mvn -q test` exit 0; `mvn verify` BUILD SUCCESS, 20 tests, 0 failures, 0 errors, 0 skipped; line coverage DynamicArray.new Iterator() {...} 6/6, DynamicArray 46/46; the 90% check passed; compiler warnings: 0

## 3b. P2 route planner: Maven builds

- openjdk version "21.0.13.1" 2026-11-17 LTS: `mvn -q test` exit 0; `mvn package` BUILD SUCCESS, 30 tests, 0 failures, 0 errors, 0 skipped; compiler warnings: 0
- openjdk version "25.0.5.1" 2026-11-17 LTS: `mvn -q test` exit 0; `mvn package` BUILD SUCCESS, 30 tests, 0 failures, 0 errors, 0 skipped; compiler warnings: 0

## 4. Planted bugs

Each bug is applied to a fresh copy of the starter; `mvn -o test` must fail.

| Starter | Bug | Result | Failing tests |
|---|---|---|---|
| P1 | remove() halves the array when it is half full | caught | DynamicArrayTest.addAndRemoveAtTheBoundaryDoNotResizeEveryTime, DynamicArrayTest.halvesWhenARemoveLeavesItAQuarterFull |
| P1 | add(index, e) shifts one element too few | caught | DynamicArrayRandomTest.behavesLikeArrayList, DynamicArrayTest.insertGrowsAFullArray, DynamicArrayTest.insertsAtTheFrontInTheMiddleAndAtTheEnd |
| P1 | the iterator no longer checks for changes | caught | DynamicArrayTest.iteratorIsFailFast |
| P1 | indexOf compares with == instead of equals | caught | DynamicArrayRandomTest.behavesLikeArrayList, DynamicArrayTest.indexOfFindsTheFirstEqualElement |
| P2 | direct trains include trains that call at B before A | caught | MainTest.printsTheTimetableOfADirectQuery, DirectTrainsTest.agreesWithABruteForceOnAGeneratedNetwork, DirectTrainsTest.boardsAtAStopWithNoWait, DirectTrainsTest.findsTheTrainsThatCallAtBothStationsInOrder, DirectTrainsTest.leavesOutTrainsThatCallAtBothStationsTheOtherWay, DirectTrainsTest.sortsByDepartureThenJourneyTimeThenTrainNumber |
| P2 | the sort forgets the journey time | caught | DirectTrainsTest.agreesWithABruteForceOnAGeneratedNetwork, DirectTrainsTest.sortsByDepartureThenJourneyTimeThenTrainNumber |
| P2 | the arrival time is taken modulo a day | caught | MainTest.printsTheTimetableOfADirectQuery, DirectTrainsTest.timesAJourneyPastMidnight |
| P2 | the generator ignores its seed | caught | GeneratorTest.theSameSeedGivesTheSameNetwork |

## 5. P2 on the full dataset

JDK 21:

```
$ generate
Wrote 3,000 stations, 2,000 trains, 91,040 stops, 3,017 track segments, 2,151 waitlisted passengers and 449 cancellations to p2-data in 319 ms
Seed 2027, fingerprint 5922b70871cb4dad
$ info
Rail Saathi network in p2-data: 3,000 stations, 2,000 trains, 91,040 stops, 3,017 track segments, 2,151 waitlisted passengers and 449 cancellations
Fingerprint 5922b70871cb4dad
The busiest stations, by trains calling each day:
  SWNJ  Swarnkhed Junction          194
  MGHJ  Meghgaon Junction           192
  ARNJ  Arjungarh Junction          164
  SWRJ  Swarnhalli Junction         160
  JMTJ  Jamuntal Junction           150
Try: direct JMNJ SRJJ
$ direct JMNJ SRJJ
37 direct trains from JMNJ Jamungaon Junction to SRJJ Surajkhed Junction, by departure time:
Train  Departs  Arrives      Time     Km  Fare         Name
26905  01:11    05:03      3h 52m    274  Rs 277.90    Sonakhed Surajkhed Superfast
29926  02:30    06:09      3h 39m    274  Rs 277.90    Pannabari Rangeenkot Superfast
23166  02:55    06:48      3h 53m    274  Rs 277.90    Gulabgarh Arjunsar Superfast
11731  03:47    08:47      5h 00m    274  Rs 194.40    Gulabgarh Taraganj Express
26330  03:53    07:10      3h 17m    274  Rs 277.90    Pannabari Arjunsar Superfast
23389  04:23    07:59      3h 36m    274  Rs 277.90    Pannabari Kesargarh Superfast
(31 more lines)
$ time
Network: 3,000 stations, 2,000 trains, 91,040 stops, 3,017 track segments, 2,151 waitlisted passengers and 449 cancellations
Load the CSV files: 240 ms. Build the direct-trains index: 27.3 ms.
direct: 1,000 queries between two stops of a random train, after one warm-up pass
  median 0.0162 ms, 95th percentile 0.0337 ms, slowest 0.0940 ms, 10.1 trains per answer
Java 21.0.13.1, 8 processors (checksum 20110)
```

JDK 25: `generate` printed "Seed 2027, fingerprint 5922b70871cb4dad"; the six files are byte for byte the same as on JDK 21.

## 6. P1 benchmark, one run on JDK 21 (simple timing, not JMH)

```
| Operation | dsa-java | JDK | Ratio | Why the difference |
|---|---|---|---|---|
| DynamicArray vs ArrayList: append 1,000,000 Integers | 13.85 ms | 15.54 ms | 0.89 | [why] |
| DynamicArray vs ArrayList: 1,000,000 gets at random indices | 12.32 ms | 12.41 ms | 0.99 | [why] |
| DynamicArray vs ArrayList: 20,000 inserts at index 0 | 11.39 ms | 11.45 ms | 0.99 | [why] |

Java 21.0.13.1, 8 processors; median of 7 runs after 5 warm-up runs (checksum 12011515546464)
```

## 7. JUnit

Checked now: the latest JUnit release on Maven Central is 6.1.3 (major version 6); the starters use 6.1.3.

## Sources checked with the web tools on 2026-12-24

- JUnit 6 is the current major version and 6.1.3 its current release (6.2.0-M1 is a milestone): https://repo.maven.apache.org/maven2/org/junit/junit-bom/maven-metadata.xml, https://docs.junit.org/current/release-notes/ (6.1.3 released on 7 August 2026) and https://docs.junit.org/current/user-guide/ ("JUnit 6.1.3 = JUnit Platform + JUnit Jupiter + JUnit Vintage").
- JUnit 6 needs Maven Surefire or Failsafe 3.0.0 or newer, and the BOM aligns the JUnit versions: https://docs.junit.org/current/running-tests/build-support.html
- Latest plugin releases, from each plugin's maven-metadata.xml under https://repo.maven.apache.org/maven2/: maven-surefire-plugin 3.7.0, maven-compiler-plugin 3.16.0 (4.0.0 is still in beta), maven-jar-plugin 3.5.1, maven-resources-plugin 3.5.0, maven-clean-plugin 3.5.0, jacoco-maven-plugin 0.8.16.
- actions/checkout v7.0.1 and actions/setup-java v6.3.0 are the latest releases (https://github.com/actions/checkout/releases, https://github.com/actions/setup-java/releases); the setup-java README shows `distribution`, `java-version` and `cache: maven`.
- GitHub's `ubuntu-latest` runner is Ubuntu 26.04, with Maven 3.9.15 and JDK 21 and 25 installed: https://github.com/actions/runner-images (images/ubuntu/Ubuntu2604-Readme.md).
