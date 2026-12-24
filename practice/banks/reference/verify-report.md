# Reference and method: verification report

Run on 2026-12-24 with openjdk version "21.0.13.1" 2026-11-17 LTS, JDK 25 at /root/.local/share/mise/installs/java/corretto-25.0.5/bin, JDK 17 at /root/.local/share/mise/installs/java/17.0.2/bin, PowerShell 7.7.1.

## java --source 21 JdkFacts.java (0.6 s)

Status: ok.

```
Java 21 source: found
ok      java/util/HashMap.java: HashMap starts with 16 buckets
ok      java/util/HashMap.java: HashMap's default load factor is 0.75
ok      java/util/HashMap.java: hash() mixes the high 16 bits into the low ones
ok      java/util/HashMap.java: the bucket index is (n - 1) & hash
ok      java/util/HashMap.java: a resize doubles the table
ok      java/util/HashMap.java: adding to a bucket that holds 8 entries makes it a tree if the table has 64 buckets (a smaller table resizes instead); a resize turns a tree of 6 or fewer back into a list
ok      java/util/HashMap.java: the table resizes once the size passes capacity times the load factor
ok      java/util/HashMap.java: a tree bin keeps the worst case at O(log n) when keys have distinct hashes or are Comparable
ok      java/util/HashMap.java: HashMap.newHashMap(n) presizes a map for n entries
ok      java/util/HashMap.java: iterating walks the whole bucket array, skipping empty buckets
ok      java/util/HashSet.java: HashSet is a HashMap underneath
ok      java/util/LinkedHashMap.java: LinkedHashMap has an access-order constructor, moves an entry on get in that mode, and lets a subclass evict with removeEldestEntry
ok      java/util/Stack.java: Stack is a synchronised Vector
ok      java/util/NavigableMap.java: floorKey and ceilingKey return null when no key qualifies
ok      java/util/ArrayList.java: ArrayList's first array has 10 slots; it then grows by half
ok      java/util/ArrayList.java: the first add replaces the shared empty array with 10 slots; the list stores references in an Object[]
ok      java/util/ArrayList.java: Java 21's sequenced methods getLast, removeFirst and removeLast are defined on ArrayList
ok      java/util/ArrayDeque.java: ArrayDeque starts with 16 + 1 slots, grows by 2 + its size while small and by half from 64, and rejects null
ok      java/util/LinkedList.java: LinkedList.get(i) walks from the nearer end
ok      java/util/PriorityQueue.java: PriorityQueue starts with 11 slots and grows like ArrayDeque
ok      java/util/PriorityQueue.java: heapify sifts down from the last parent, and remove(Object) finds the element with a linear indexOf
ok      java/util/TreeMap.java: TreeMap is a red-black tree
ok      java/util/TreeSet.java: TreeSet wraps a TreeMap
ok      java/util/Arrays.java: Arrays.sort on a primitive array is dual-pivot quicksort; on objects it is TimSort
ok      java/util/DualPivotQuicksort.java: the primitive sort switches to heapsort when recursion gets too deep, so it is O(n log n) on all inputs
ok      java/util/Arrays.java: the object sort is stable
ok      java/util/TimSort.java: TimSort needs far fewer than n log n comparisons on partly sorted input
ok      java/util/Collections.java: Collections.sort calls List.sort
ok      java/util/List.java: List.sort copies to an array and calls Arrays.sort with the comparator
ok      java/util/Arrays.java: Arrays.asList wraps the array in a fixed-size list
ok      java/util/AbstractList.java: add on a list that does not support it throws UnsupportedOperationException
ok      java/util/ImmutableCollections.java: List.of lists reject null even in contains and indexOf
ok      java/lang/Integer.java: the Integer cache covers -128 to 127 unless java.lang.Integer.IntegerCache.high raises the top
ok      java/lang/String.java: substring copies the characters it keeps
ok      java/lang/String.java: String caches its hash code after the first call
ok      java/lang/StringLatin1.java: the copy is Arrays.copyOfRange
ok      java/lang/AbstractStringBuilder.java: StringBuilder grows to twice its length plus 2
ok      java/util/Scanner.java: Scanner reads through a 1 024-character buffer and matches each number against a regular expression
ok      java/io/PrintWriter.java: new PrintWriter(System.out) writes into a BufferedWriter, which only reaches the stream when flushed
ok      java/lang/Math.java: Math.abs(int) is a plain negation, so abs(Integer.MIN_VALUE) stays negative
ok      java/lang/Thread.java: a thread's requested stack size may be ignored on some platforms
all 41 statements found in the source
```

## java --source 21 Pitfalls.java (0.8 s)

Status: ok.

```
== 1
true
false
true
== 2
[4, 1]
[4, 7]
== 3
[2000000000, -2000000000, 5]
[-2000000000, 5, 2000000000]
== 4
false
false
1
== 5
false
true
true
== 6
1
Arrays.asList add: UnsupportedOperationException
List.of set: UnsupportedOperationException
List.of contains(null): NullPointerException
[4, 1, 3, 9]
== 7
1
2
== 8
[1, 2, 4, 5, 3]
1 2 3 4 5
5 4
== 9
[Kalaburagi, Solapur, Pune, Mumbai, Hyderabad]
[Mumbai, Pune, Solapur, Kalaburagi, Hyderabad]
[Hyderabad, Kalaburagi, Mumbai, Pune, Solapur]
== 10
ConcurrentModificationException
[3, 5]
== 11
[2, 1, 3]
2 3
push(null): NullPointerException
poll on empty: null, peek on empty: null
remove on empty: NoSuchElementException
== 12
-1294967296 -1294967296 3000000000
-2147483648 -2147483648
== 13
true
false
== 14
-397483648
1750000000
1750000000
== 15
-1 2
-3 -4
-2 3
== 16
98
b
a1
98
7
b
== 17
false
true
== 18
0
[12, 30]
2 4
== 19
[[1], [1], [1]]
[[1], [], []]
== 20
[[], [], [], []]
[[], [2], [1], [1, 2]]
== 21
after the unflushed PrintWriter
this line arrives
== 22
[varies] the main thread overflowed after 17641 nested calls
main thread: StackOverflowError
512 MB thread: 1000000
== 23
[450, 300, 120]
[450, 300, 120]
```

## java --source 21 CollectionTimings.java (11.0 s)

Status: ok.

```
queue from an ArrayList: both versions agree: true
[timing] queue from an ArrayList  slow: 349 ms at n = 100000, 1404 ms at 2n (x4.0)   fast: 2 ms, 2 ms
membership in a List: both versions agree: true
[timing] membership in a List  slow: 58 ms at n = 20000, 175 ms at 2n (x3.0)   fast: 1 ms, 1 ms
indexing a LinkedList: both versions agree: true
[timing] indexing a LinkedList  slow: 144 ms at n = 20000, 574 ms at 2n (x4.0)   fast: 0 ms, 0 ms
building a String with +=: both versions agree: true
[timing] building a String with +=  slow: 136 ms at n = 50000, 482 ms at 2n (x3.5)   fast: 0 ms, 0 ms
```

## fast I/O template io/tokenizer/Main.java on 4 test inputs and one large input

Status: ok.

```
javac --release 21 -Xlint:all tokenizer/Main.java: compiles with no warnings
pass 01-sample.in
pass 02-split-lines.in
pass 03-long-sums.in
pass 04-crlf-no-final-newline.in
[timing] 1000000 counts and 200000 queries (13.2 MB): 245 ms including JVM start, exit 0
```

## fast I/O template io/bytes/Main.java on 4 test inputs and one large input

Status: ok.

```
javac --release 21 -Xlint:all bytes/Main.java: compiles with no warnings
pass 01-sample.in
pass 02-split-lines.in
pass 03-long-sums.in
pass 04-crlf-no-final-newline.in
[timing] 1000000 counts and 200000 queries (13.2 MB): 155 ms including JVM start, exit 0
```

## both fast I/O templates print the same 200 000 answers for the large input

Status: ok.

```
answers: 200000; identical: true
```

## javac --release 21 compile-errors/SortIntDescending.java must fail

Status: ok.

```
SortIntDescending.java:8: error: no suitable method found for sort(int[],Comparator<Object>)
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

## java --source 21 P0001.java with the stub: every test fails and the RESULT line has only 0s

Status: ok.

```
DSA Mastery in Java · P0001 Two Sum · suite s0t7c44j
Java 21.0.13.1 · 11 tests

FAIL  #1   visible      2.7 ms  the pair is not adjacent
      input:    nums = [2,9,5,11], target = 7
      expected: [0,2]
      actual:   []
FAIL  #2   visible      0.1 ms  4 + 4 would also make 8, but there is only one 4
…
11 of 11 tests did not pass.
Paste this line into the course page:
RESULT P0001 s0t7c44j 0/11 00000000000 1q87qkz
```

## java --source 21 P0001.java with a correct Solution: all tests pass

Status: ok.

```
DSA Mastery in Java · P0001 Two Sum · suite s0t7c44j
Java 21.0.13.1 · 11 tests

PASS  #1   visible      2.4 ms  the pair is not adjacent
PASS  #2   visible      0.1 ms  4 + 4 would also make 8, but there is only one 4
PASS  #3   visible      0.1 ms  two equal values, the smallest input
…
All tests passed.
Paste this line into the course page:
RESULT P0001 s0t7c44j 11/11 11111111111 1f3gwd2
```

## java -DlimitFactor=2 --source 21 P0001.java prints the same RESULT line

Status: ok.

```
RESULT P0001 s0t7c44j 11/11 11111111111 1f3gwd2
```

## JDK 25: java --source 21 P0001.java prints the same RESULT line

Status: ok.

```
Java 25.0.5.1 · 11 tests
RESULT P0001 s0t7c44j 11/11 11111111111 1f3gwd2
```

## JDK 17: java --source 21 is refused

Status: ok.

```
error: invalid value for --source option: 21
```

## java P0001 (no .java) does not find the class

Status: ok.

```
Error: Could not find or load main class P0001
Caused by: java.lang.ClassNotFoundException: P0001
```

## a browser-renamed copy, java --source 21 "P0001 (1).java", still runs

Status: ok.

```
RESULT P0001 s0t7c44j 11/11 11111111111 1f3gwd2
```

## a Solution pasted together with its import line does not compile

Status: ok.

```
P0001.java:617: error: class, interface, enum, or record expected
import java.util.*;
^
1 error
error: compilation failed
```

## java --source 21 StressP0001.java 7 400 with a correct Solution

Status: ok.

```
Stress test P0001 · seed 7 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0001 400 seed 7
```

## the stress harness catches a planted bug and its "Reproduce it with" command fails on the same trial

Status: ok.

```
Stress test P0001 · seed 7 · 400 random inputs

Mismatch on trial 13:
  input:        nums = [-2,-2], target = -4
  brute force:  [0,1]
  your answer:  [0,0]
Reproduce it with:  java --source 21 StressP0001.java 7 13
STRESS FAIL P0001 trial 13 seed 7

--- rerun ---
Stress test P0001 · seed 7 · 13 random inputs

Mismatch on trial 13:
  input:        nums = [-2,-2], target = -4
  brute force:  [0,1]
  your answer:  [0,0]
Reproduce it with:  java --source 21 StressP0001.java 7 13
STRESS FAIL P0001 trial 13 seed 7
```

## bash run-tests.sh with the stub Main.java

Status: ok.

```
      first difference at token 1: expected 704511, got (end of output)
FAIL  09               37 ms

0 of 9 tests passed. Paste this line into the course page:
RESULT CSES1068 s13szx0i 0/9 000000000 0smfq77
```

## bash run-tests.sh with a correct Main.java

Status: ok.

```
PASS  01               36 ms
PASS  02               36 ms
PASS  03               36 ms
PASS  04               38 ms
PASS  05               39 ms
PASS  06               37 ms
PASS  07               36 ms
PASS  08               35 ms
PASS  09               38 ms

9 of 9 tests passed. Paste this line into the course page:
RESULT CSES1068 s13szx0i 9/9 111111111 03ywma0
```

## LIMIT=5 bash run-tests.sh

Status: ok.

```
RESULT CSES1068 s13szx0i 9/9 111111111 03ywma0
```

## LIMIT=1 bash run-tests.sh with an endless loop: TLE

Status: ok.

```
TLE   01             1020 ms
      stopped after 1 s (time limit)
TLE   02             1019 ms
      stopped after 1 s (time limit)
```

## bash run-tests.sh without timeout or gtimeout (as on a Mac without coreutils)

Status: KNOWN ISSUE. When the script falls back to its own watchdog, it starts java in the background, and bash gives a background job an empty standard input, so Main reads null. Reported to the lead with the fix ("$@" <&0 & in run_limited of practice/harness/run-tests.sh.tpl). The toolbox tells Mac users to install coreutils, which provides gtimeout.

```
FAIL  01               39 ms
      exit status 1: Exception in thread "main" java.lang.NullPointerException: Cannot invoke "String.trim()" because the return value of "java.io.BufferedReader.readLine()" is null
	at Main.main(Main.java:6)
FAIL  02               40 ms
      exit status 1: Exception in thread "main" java.lang.NullPointerException: Cannot invoke "String.trim()" because the return value of "java.io.BufferedReader.readLine()" is null
	at Main.main(Main.java:6)
…
0 of 9 tests passed. Paste this line into the course page:
RESULT CSES1068 s13szx0i 0/9 000000000 0smfq77
```

## the same with gtimeout on the PATH (Homebrew coreutils) and a BSD-style date

Status: ok.

```
9 of 9 tests passed. Paste this line into the course page:
RESULT CSES1068 s13szx0i 9/9 111111111 03ywma0
```

## PowerShell 7: -ExecutionPolicy Bypass -File run-tests.ps1 with a correct Main.java

Status: ok.

```

9 of 9 tests passed. Paste this line into the course page:
RESULT CSES1068 s13szx0i 9/9 111111111 03ywma0
```

## PowerShell 7: run-tests.ps1 -Limit 1 with an endless loop: TLE

Status: ok.

```
TLE   01             1024 ms
      stopped after 1 s (time limit)
TLE   02             1008 ms
```

## java -Xss512m --source 21 Pitfalls.java 22: the main thread now survives 10^6 nested calls

Status: ok.

```
== 22
[varies] the main thread overflowed after 33495423 nested calls
1000000
512 MB thread: 1000000
```

## javap -c Pitfalls: map.put(key, 127) boxes with Integer.valueOf

Status: ok.

```
      21: invokestatic  #78                 // Method java/lang/Integer.valueOf:(I)Ljava/lang/Integer;
      35: invokestatic  #78                 // Method java/lang/Integer.valueOf:(I)Ljava/lang/Integer;
      50: invokestatic  #78                 // Method java/lang/Integer.valueOf:(I)Ljava/lang/Integer;
```

## the retry table on the When stuck page matches RULES in src/app/plan/retries.js

Status: ok.

```
app:  {"clean":[["idea",14]],"hinted":[["idea",3],["code",14]],"read":[["idea",1],["idea",3],["code",7],["code",30]],"failed":[["idea",1],["idea",3],["code",7],["code",30]],"lesson":[["idea",3]]}
page: {"clean":[["idea",14]],"hinted":[["idea",3],["code",14]],"read":[["idea",1],["idea",3],["code",7],["code",30]],"failed":[["idea",1],["idea",3],["code",7],["code",30]],"lesson":[["idea",3]]}
```

## every code and output block on the toolbox page and the cheat sheets comes from these programs and their runs (56 blocks)

Status: ok.

```
all lines found
```

