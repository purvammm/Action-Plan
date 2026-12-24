// drills.js · the drills bank (docs/DATA.md): statement-to-pattern cards (widget 16), tracing drills
// and find-the-bug items, at least one of each per defect category in taxonomy.js.
// - patternCards: original statement fragments for M5–M27. "pattern" is an outline.patterns id that a
//   lesson teaches (one Bellman–Ford card excepted), "alternatives" are also accepted, and "complexity" is
//   the target the drill compares with (quiz.js matchComplexity).
// - tracing: each "file" is a program under practice/drills/; "output" is its real output from
//   java --source 21 <File>.java (JDK 21), run in that folder.
// - findBug: each "file" under practice/banks/drills/ holds the buggy code (class Buggy, between
//   @code-start and @code-end, the wrong line marked @bug), the fix (class Fixed, lines marked @fix) and
//   a main that prints the input and the expected (Fixed) and observed (Buggy) results of a real run.
// Recheck code, lines and outputs against JDK 21 with: node practice/banks/drills/check-drills.mjs
export default {
  patternCards: [
    { id: "pc001", module: "m05", pattern: "array-inplace", alternatives: ["two-pointers"], complexity: "O(n)",
      statement: "Remove every cancelled seat (marked 0) from a booking array, shifting the rest left in their original order, and return how many remain. Only the first k cells are checked.",
      constraints: "n ≤ 10⁵; O(1) extra memory",
      cue: "Keep the order, O(1) memory and 'only the first k cells count': a write index that copies each kept value forward." },
    { id: "pc002", module: "m05", pattern: "array-inplace", alternatives: ["bits", "number-theory"], complexity: "O(n)",
      statement: "Seats 1 to n were assigned, but one seat number was given twice and another not at all. Find both.",
      constraints: "n ≤ 10⁵; O(n) time and O(1) extra memory",
      cue: "Values that should be exactly 1..n, with O(1) memory: use the array itself, marking index v − 1 as seen (or place each value at its own index)." },
    { id: "pc003", module: "m05", pattern: "hashing", alternatives: ["strings"], complexity: "O(n)",
      statement: "Can the letters of station code A be renamed one for one to give code B (as with 'egg' and 'add')?",
      constraints: "length n ≤ 5·10⁴",
      cue: "A consistent one-to-one renaming: two maps (A to B and B to A), checked at every position." },
    { id: "pc004", module: "m05", pattern: "hashing", alternatives: ["sorting"], complexity: "O(n · k log k)",
      statement: "Group the passengers whose booked seat lists contain the same seats, in any order.",
      constraints: "n ≤ 10⁴ passengers, each with k ≤ 10 seats",
      cue: "'Same items in any order' as a grouping rule: a canonical key (the sorted list) in a HashMap from key to group." },
    { id: "pc005", module: "m05", pattern: "hashing", alternatives: [], complexity: "O(n)",
      statement: "Ticket numbers were issued in no particular order. Find the longest run of consecutive numbers (x, x + 1, x + 2, …) that all appear.",
      constraints: "n ≤ 10⁵; numbers up to 10⁹; O(n) expected",
      cue: "Consecutive values, not positions, in O(n): a HashSet, counting upwards only from numbers whose predecessor is missing." },
    { id: "pc006", module: "m05", pattern: "prefix-sums", alternatives: [], complexity: "O(n + q)",
      statement: "Answer q questions of the form 'how many passengers boarded between stop l and stop r?' on a fixed list of boardings per stop.",
      constraints: "n, q ≤ 10⁵",
      cue: "Many range sums on an array that never changes: build prefix sums once; each answer is one subtraction." },
    { id: "pc007", module: "m05", pattern: "prefix-sums", alternatives: ["hashing"], complexity: "O(n)",
      statement: "Count the stretches of consecutive days whose net change in passengers adds up to exactly k. A day's change can be negative.",
      constraints: "n ≤ 2·10⁵; −10⁴ ≤ change ≤ 10⁴",
      cue: "Trap: 'consecutive days' suggests a window, but with negative values the sum does not grow as the window widens. Count earlier prefix sums equal to prefix − k in a hash map." },
    { id: "pc008", module: "m05", pattern: "prefix-sums", alternatives: ["hashing"], complexity: "O(n)",
      statement: "Find the longest stretch of days with as many delayed trains as on-time trains.",
      constraints: "n ≤ 10⁵; each day is delayed or on time",
      cue: "Equal counts of two kinds: score +1 and −1; the longest stretch with sum 0 lies between two equal prefix sums, so keep the first index of each." },
    { id: "pc009", module: "m05", pattern: "prefix-sums", alternatives: [], complexity: "O(n + m)",
      statement: "Each of m maintenance orders adds x rupees to the fare of every station from l to r. Print the final fare at every station.",
      constraints: "n, m ≤ 2·10⁵",
      cue: "Many range updates, then every value is read once: a difference array (add at l, subtract after r), then one prefix sum." },
    { id: "pc010", module: "m05", pattern: "matrix", alternatives: [], complexity: "O(n^2)",
      statement: "Turn a square seating chart a quarter turn clockwise, in place.",
      constraints: "n × n with n ≤ 1000; O(1) extra memory",
      cue: "Rotate a square grid in place: transpose, then reverse each row (or cycle four cells at a time)." },
    { id: "pc011", module: "m06", pattern: "two-pointers", alternatives: ["binary-search"], complexity: "O(n)",
      statement: "Fares are listed in increasing order. Is there a pair of tickets whose fares add up to exactly the budget?",
      constraints: "n ≤ 10⁵; O(1) extra memory",
      cue: "Sorted input, a pair condition and O(1) memory: one pointer at each end; move the one that brings the sum towards the budget." },
    { id: "pc012", module: "m06", pattern: "two-pointers", alternatives: [], complexity: "O(n^2)",
      statement: "List every distinct triple of altitude changes along a route that sums to zero, with no triple repeated.",
      constraints: "n ≤ 3000",
      cue: "Triples with a target sum and n in the thousands: sort, fix the first value, then opposite-end pointers on the rest, skipping repeated values." },
    { id: "pc013", module: "m06", pattern: "two-pointers", alternatives: ["array-inplace"], complexity: "O(n)",
      statement: "Rearrange the day's ticket records in place so that every confirmed ticket comes before every waitlisted one. Order within each group does not matter.",
      constraints: "n ≤ 10⁶; O(1) extra memory",
      cue: "A two-way split in place where order need not be kept: partition pointers from both ends that swap misplaced pairs." },
    { id: "pc014", module: "m06", pattern: "sliding-window", alternatives: ["prefix-sums"], complexity: "O(n)",
      statement: "For every block of k consecutive days, report the average number of cancellations.",
      constraints: "n ≤ 10⁵; 1 ≤ k ≤ n",
      cue: "A fixed length k at every position: slide one window, adding the day that enters and subtracting the day that leaves." },
    { id: "pc015", module: "m06", pattern: "sliding-window", alternatives: ["two-pointers"], complexity: "O(n)",
      statement: "Find the longest stretch of consecutive days whose total delay stays within D minutes. Delays are never negative.",
      constraints: "n ≤ 10⁵; 0 ≤ delay ≤ 10⁴",
      cue: "Longest contiguous stretch under a sum limit with non-negative values: grow the right end, shrink the left while the total exceeds D." },
    { id: "pc016", module: "m06", pattern: "sliding-window", alternatives: ["hashing"], complexity: "O(n)",
      statement: "Find the longest run of consecutive bookings in which no seat number appears twice.",
      constraints: "n ≤ 10⁵; seat numbers up to 10⁹",
      cue: "Longest contiguous run with 'no repeats': a variable window and a map of last positions; jump the left end past the earlier copy." },
    { id: "pc017", module: "m06", pattern: "sliding-window", alternatives: ["hashing"], complexity: "O(n + m)",
      statement: "In a platform announcement, find the shortest stretch that contains every letter of a code word, repeats included.",
      constraints: "text n ≤ 10⁵; word m ≤ 10⁵; letters only",
      cue: "'Shortest stretch containing all of': a variable window with letter counts; extend until it is valid, then shrink while it stays valid." },
    { id: "pc018", module: "m06", pattern: "sliding-window", alternatives: ["prefix-sums", "hashing"], complexity: "O(n)",
      statement: "Each day is a delayed day or not. Count the stretches of consecutive days with exactly k delayed days.",
      constraints: "n ≤ 3·10⁴; 0 ≤ k ≤ n",
      cue: "'Exactly k' over 0/1 values: windows with at most k minus windows with at most k − 1 (or count prefix sums)." },
    { id: "pc019", module: "m06", pattern: "sliding-window", alternatives: ["prefix-sums", "hashing"], complexity: "O(n)",
      statement: "Remove passengers from either end of a queue so that their fares total exactly X. Return the fewest removals, or −1.",
      constraints: "n ≤ 10⁵; fares are positive",
      cue: "Taking from both ends leaves one middle stretch: find the longest middle stretch with sum total − X, a window because the fares are positive." },
    { id: "pc020", module: "m07", pattern: "sorting", alternatives: [], complexity: "O(n log n)",
      statement: "Arrange train numbers (given as digit strings) so that writing them one after another forms the largest possible number.",
      constraints: "n ≤ 100; each number has at most 10 digits",
      cue: "An order decided by comparing two items at a time (a + b against b + a): a custom comparator, then sort." },
    { id: "pc021", module: "m07", pattern: "sorting", alternatives: [], complexity: "O(n log n)",
      statement: "Sort passengers by coach (A before B), then by seat number from high to low, keeping the original booking order for complete ties.",
      constraints: "n ≤ 10⁵",
      cue: "Several keys plus 'keep the original order for ties': a stable object sort with Comparator.comparing(...).thenComparing(...)." },
    { id: "pc022", module: "m07", pattern: "linear-sort", alternatives: ["sorting"], complexity: "O(n + k)",
      statement: "Sort 10⁷ passenger ages, each a whole number from 0 to 120.",
      constraints: "n ≤ 10⁷; k = 121 possible values",
      cue: "Huge n with a tiny value range: count each value (counting sort) instead of comparing elements." },
    { id: "pc023", module: "m07", pattern: "linear-sort", alternatives: ["sorting"], complexity: "O(n)",
      statement: "Find the largest h such that at least h stations each have h or more trains a day.",
      constraints: "n ≤ 10⁶; O(n) required",
      cue: "Counts that only matter up to n: bucket each value as min(value, n), then scan from the top bucket down." },
    { id: "pc024", module: "m07", pattern: "quickselect", alternatives: ["heap"], complexity: "O(n)",
      statement: "Return the fare that would be at position k if all the fares were sorted, without sorting them.",
      constraints: "n ≤ 10⁶; one query; expected (average) time",
      cue: "One order statistic and 'without sorting': quickselect partitions around a random pivot and continues in one side only." },
    { id: "pc025", module: "m07", pattern: "linear-sort", alternatives: ["heap", "quickselect", "hashing"], complexity: "O(n)",
      statement: "Return the k station codes that appear most often in the day's ticket log.",
      constraints: "n ≤ 10⁵; O(n) wanted",
      cue: "Top k by frequency: count with a HashMap, then bucket the codes by count (O(n)), or keep a heap of size k (O(n log k))." },
    { id: "pc026", module: "m07", pattern: "sorting", alternatives: ["linear-sort"], complexity: "O(n log n)",
      statement: "Arrival minutes of n trains are given in no order. Find the largest gap between two arrivals that are next to each other in time.",
      constraints: "n ≤ 10⁵",
      cue: "'Next to each other in time' on unsorted data: sort first, then one pass over neighbouring pairs." },
    { id: "pc027", module: "m08", pattern: "binary-search", alternatives: [], complexity: "O(q log n)",
      statement: "Departure minutes are sorted. For each of q passengers arriving at minute t, return how many trains have already left (departed before t).",
      constraints: "n, q ≤ 2·10⁵; the list is already sorted",
      cue: "Sorted data and 'how many are below t' for many queries: one lower-bound search per query." },
    { id: "pc028", module: "m08", pattern: "binary-search", alternatives: [], complexity: "O(log n)",
      statement: "In a sorted list of PNR numbers that may repeat, return the first and last position of a given PNR.",
      constraints: "n ≤ 10⁵; O(log n) required",
      cue: "First and last occurrence in sorted data: two boundary searches (the first index ≥ x and the first index > x)." },
    { id: "pc029", module: "m08", pattern: "binary-search", alternatives: [], complexity: "O(log n)",
      statement: "Daily ridership rises strictly to a single peak and then falls strictly. Find the peak day while reading as few days as possible.",
      constraints: "n ≤ 10⁶; O(log n) reads",
      cue: "Strictly up, then strictly down: compare a[mid] with a[mid + 1] and keep the half that still contains the peak." },
    { id: "pc030", module: "m08", pattern: "binary-search-answer", alternatives: [], complexity: "O(n log Q)",
      statement: "A clerk must clear n ticket queues within H hours, one queue at a time. At speed s, a queue of q tickets takes ⌈q / s⌉ hours. Find the smallest speed that finishes in time.",
      constraints: "n ≤ 10⁴ queues of up to Q = 10⁹ tickets; n ≤ H ≤ 10⁹",
      cue: "'Smallest speed that still finishes' and a check that only gets easier as the speed grows: binary search on the speed with an O(n) check." },
    { id: "pc031", module: "m08", pattern: "binary-search-answer", alternatives: ["greedy"], complexity: "O(n log D)",
      statement: "Put k ticket kiosks at k of n possible spots along a platform so that the smallest distance between two kiosks is as large as possible.",
      constraints: "n ≤ 10⁵ sorted spots; positions up to D = 10⁹",
      cue: "'Maximise the minimum distance': guess a distance, place kiosks greedily from the left, and binary search on the guess." },
    { id: "pc032", module: "m08", pattern: "binary-search", alternatives: [], complexity: "O(log(n · m))",
      statement: "A fare table has n rows and m columns; each row is sorted, and each row starts above the previous row's last value. Is fare p in the table?",
      constraints: "n, m ≤ 1000",
      cue: "A grid that reads as one sorted list, row after row: binary search on an index i and look at cell (i / m, i % m)." },
    { id: "pc033", module: "m08", pattern: "ordered-map", alternatives: ["binary-search"], complexity: "O(log n)",
      statement: "Record fare changes as (route, minute, fare) and answer 'what was the fare on this route at minute t?', meaning the latest change at or before t.",
      constraints: "up to 2·10⁵ changes and queries, mixed; cost per call",
      cue: "'Latest value at or before time t': a TreeMap per route with floorEntry(t), or binary search on each route's list of times." },
    { id: "pc034", module: "m09", pattern: "strings", alternatives: ["two-pointers"], complexity: "O(n)",
      statement: "Reverse the order of the words in an announcement, removing leading, trailing and repeated spaces.",
      constraints: "length n ≤ 10⁴",
      cue: "Word-level reordering with messy spaces: split on whitespace (or scan words from the end) and join them with single spaces in a StringBuilder." },
    { id: "pc035", module: "m09", pattern: "sliding-window", alternatives: ["hashing"], complexity: "O(n)",
      statement: "Return every position in a long announcement where some rearrangement of a short code word starts.",
      constraints: "text n ≤ 3·10⁴; word m ≤ n; lower-case letters",
      cue: "'Some rearrangement' is a letter-count signature checked at every position: a fixed window of length m with 26 counts." },
    { id: "pc036", module: "m09", pattern: "palindromes", alternatives: ["dp-string", "manacher"], complexity: "O(n^2)",
      statement: "Return the longest stretch of a station-name string that reads the same backwards.",
      constraints: "n ≤ 1000",
      cue: "Longest palindromic substring with n ≤ 1000: expand around each of the 2n − 1 centres." },
    { id: "pc037", module: "m09", pattern: "hashing", alternatives: ["bits", "palindromes"], complexity: "O(n)",
      statement: "Can the letters of a coach code be rearranged to read the same backwards?",
      constraints: "n ≤ 10⁵; lower-case letters",
      cue: "A rearranged palindrome exists exactly when at most one letter has an odd count: count the letters, or flip bits in a 26-bit mask." },
    { id: "pc038", module: "m09", pattern: "stack", alternatives: ["recursion"], complexity: "O(L)",
      statement: "Expand a route code such as 3[AB]2[C] into ABABABCC. Brackets may nest.",
      constraints: "the expanded text has length L ≤ 10⁵",
      cue: "Nested brackets with a repeat count: a stack of (count, text so far) pairs, or recursion on each bracket." },
    { id: "pc039", module: "m09", pattern: "two-pointers", alternatives: ["strings"], complexity: "O(n + m)",
      statement: "Is the name a passenger typed a subsequence of the booked name (letters in order, gaps allowed)?",
      constraints: "typed n ≤ 100; booked m ≤ 10⁴",
      cue: "'In order but not necessarily adjacent': one pointer per string; advance the typed one only on a match." },
    { id: "pc040", module: "m10", pattern: "linked-list", alternatives: [], complexity: "O(n)",
      statement: "Reverse the coaches from position l to position r of a train stored as a singly linked list, in one pass.",
      constraints: "n ≤ 500 coaches; 1 ≤ l ≤ r ≤ n",
      cue: "Reverse part of a list in place: a dummy head, walk to the node before l, then move each following node to the front of the section." },
    { id: "pc041", module: "m10", pattern: "fast-slow", alternatives: [], complexity: "O(n)",
      statement: "A chain of coaches may loop back on itself because of a bad coupling. Return the coach where the loop starts, using O(1) extra memory.",
      constraints: "n ≤ 10⁴; O(1) extra memory",
      cue: "A cycle in a linked structure with O(1) memory: Floyd's fast and slow pointers, then one pointer restarts from the head and they meet at the entry." },
    { id: "pc042", module: "m10", pattern: "fast-slow", alternatives: [], complexity: "O(n)",
      statement: "Return the middle coach of a train list in one pass (the second middle when the length is even).",
      constraints: "n ≤ 10⁵",
      cue: "One pass to the middle: slow moves one step, fast moves two; when fast runs out, slow is at the middle." },
    { id: "pc043", module: "m10", pattern: "linked-list", alternatives: ["heap", "divide-conquer"], complexity: "O(N log k)",
      statement: "Merge k sorted lists of arrival times into one sorted list.",
      constraints: "k ≤ 10⁴ lists; N ≤ 10⁵ nodes in total",
      cue: "k sorted lists: merge them in pairs (log k rounds of O(N) work), or keep the k current heads in a min-heap." },
    { id: "pc044", module: "m10", pattern: "design", alternatives: ["linked-list", "hashing"], complexity: "O(1)",
      statement: "Design a fare cache with get and put in O(1) that evicts the least recently used route when it is full.",
      constraints: "capacity ≤ 3000; up to 2·10⁵ calls; cost per call",
      cue: "O(1) get and put with 'least recently used': a HashMap to the nodes of a doubly linked list kept in order of use." },
    { id: "pc045", module: "m10", pattern: "linked-list", alternatives: ["two-pointers"], complexity: "O(n)",
      statement: "Remove the k-th coach from the end of a train list, in one pass.",
      constraints: "n ≤ 10⁵; 1 ≤ k ≤ n",
      cue: "k-th from the end in one pass: a lead pointer starts k nodes ahead; when it reaches the end, the trailing pointer is just before the target (start both at a dummy head)." },
    { id: "pc046", module: "m11", pattern: "stack", alternatives: [], complexity: "O(n)",
      statement: "Check that every opening bracket in a signal script is closed by the matching kind, in the right order.",
      constraints: "n ≤ 10⁴; brackets ( [ {",
      cue: "Nested pairs that must close in reverse order: push each opener; on each closer, pop and compare." },
    { id: "pc047", module: "m11", pattern: "stack", alternatives: ["design"], complexity: "O(1)",
      statement: "A stack of luggage tokens that can also report the lightest token at any moment, every operation in O(1).",
      constraints: "up to 3·10⁴ operations; cost per operation",
      cue: "A stack plus 'minimum at any time in O(1)': push the minimum so far alongside each value." },
    { id: "pc048", module: "m11", pattern: "monotonic-stack", alternatives: [], complexity: "O(n)",
      statement: "For each day's fare, how many days until a strictly higher fare (0 if it never comes)?",
      constraints: "n ≤ 10⁵",
      cue: "'Next greater to the right' for every element: a stack of indices still waiting for a larger value, popped when one arrives." },
    { id: "pc049", module: "m11", pattern: "monotonic-stack", alternatives: [], complexity: "O(n)",
      statement: "n canopies of different heights stand side by side along a platform. Find the largest rectangle that fits under them.",
      constraints: "n ≤ 10⁵",
      cue: "Largest rectangle under bars: for each bar, the nearest lower bar on each side, found with one increasing stack." },
    { id: "pc050", module: "m11", pattern: "monotonic-stack", alternatives: [], complexity: "O(n)",
      statement: "For every stretch of consecutive days, take the lowest fare in it. Return the sum of these minimums.",
      constraints: "n ≤ 3·10⁴; answer modulo 10⁹ + 7",
      cue: "Sum of minimums over all stretches: count the stretches in which each element is the minimum, using previous-smaller and next-smaller-or-equal positions from monotonic stacks." },
    { id: "pc051", module: "m11", pattern: "monotonic-deque", alternatives: ["heap"], complexity: "O(n)",
      statement: "For every window of k consecutive minutes, report the highest platform load.",
      constraints: "n ≤ 10⁵; 1 ≤ k ≤ n",
      cue: "Maximum of every fixed-size window: a deque of indices with decreasing values; drop the front when it leaves the window." },
    { id: "pc052", module: "m11", pattern: "monotonic-deque", alternatives: ["prefix-sums"], complexity: "O(n)",
      statement: "Find the shortest stretch of consecutive days whose total is at least K, where a day's value can be negative.",
      constraints: "n ≤ 10⁵; −10⁵ ≤ value ≤ 10⁵",
      cue: "Trap: negatives break the shrinking window. Take prefix sums and keep a deque of increasing prefix values, popping the front while the difference reaches K." },
    { id: "pc053", module: "m11", pattern: "queue", alternatives: ["simulation", "sorting"], complexity: "O(n log n)",
      statement: "Stack numbered boarding cards so that handing out the top card, then moving the next card to the bottom, over and over, gives the cards out in increasing order.",
      constraints: "n ≤ 1000 distinct numbers",
      cue: "A fixed take-and-rotate process: simulate it on a queue of positions, and place the sorted cards in the order the positions come out." },
    { id: "pc054", module: "m11", pattern: "queue", alternatives: ["sliding-window"], complexity: "O(1)",
      statement: "Each time a booking request arrives (times only increase), report how many requests arrived in the last 3000 ms, this one included.",
      constraints: "up to 10⁴ calls; amortised cost per call",
      cue: "Increasing timestamps and only the recent past matters: a queue; drop from the front everything older than t − 3000." },
    { id: "pc055", module: "m12", pattern: "heap", alternatives: [], complexity: "O(log k)",
      statement: "Booking counts stream in. After each one, report the k-th highest count seen so far.",
      constraints: "up to 10⁴ updates; k ≤ 10⁴; cost per update",
      cue: "k-th largest in a stream: a min-heap holding the k largest so far; its top is the answer." },
    { id: "pc056", module: "m12", pattern: "heap", alternatives: ["quickselect", "sorting"], complexity: "O(n log k)",
      statement: "Return the k stations nearest to Nagpur on the map (straight-line distance).",
      constraints: "n ≤ 10⁴; k ≤ n",
      cue: "k smallest by a computed key: a max-heap of size k (or quickselect for O(n) on average)." },
    { id: "pc057", module: "m12", pattern: "heap", alternatives: ["ordered-map"], complexity: "O(log n)",
      statement: "Journey times arrive one by one. After each, report the median of all the times so far.",
      constraints: "up to 5·10⁴ arrivals; cost per arrival",
      cue: "Running median: a max-heap for the lower half and a min-heap for the upper half, kept within one element of each other in size." },
    { id: "pc058", module: "m12", pattern: "heap", alternatives: ["sorting", "simulation"], complexity: "O(n log n)",
      statement: "Repair jobs arrive at given times with durations. One crew always starts the shortest waiting job next (ties to the smaller index). Return the order in which the jobs are done.",
      constraints: "n ≤ 10⁵",
      cue: "'Always pick the best available one' as time moves: sort by arrival, and push the jobs that have arrived into a heap ordered by (duration, index)." },
    { id: "pc059", module: "m12", pattern: "heap", alternatives: ["greedy"], complexity: "O(n log k)",
      statement: "Rearrange coach types so that no two adjacent coaches have the same type, or report that it is impossible.",
      constraints: "n ≤ 500; k distinct types",
      cue: "'No two equal neighbours': always place the most frequent remaining type that differs from the previous one, using a max-heap of counts." },
    { id: "pc060", module: "m12", pattern: "heap", alternatives: [], complexity: "O(k log k)",
      statement: "From two sorted fare lists, return the k cheapest pairs that take one fare from each list.",
      constraints: "lists of up to 10⁵ each; k ≤ 10⁴",
      cue: "k smallest sums from two sorted lists: a min-heap frontier; each popped pair (i, j) pushes its next neighbour." },
    { id: "pc061", module: "m13", pattern: "intervals", alternatives: [], complexity: "O(n log n)",
      statement: "Merge the overlapping maintenance blocks [start, end] on a track into the fewest blocks.",
      constraints: "n ≤ 10⁴",
      cue: "Overlapping ranges to combine: sort by start, then extend the last merged block or start a new one." },
    { id: "pc062", module: "m13", pattern: "intervals", alternatives: ["greedy"], complexity: "O(n log n)",
      statement: "Cancel the fewest bookings of one platform so that the remaining bookings never overlap.",
      constraints: "n ≤ 10⁵",
      cue: "Most non-overlapping intervals (or fewest removals): sort by end time and keep each booking that starts after the last kept one ends." },
    { id: "pc063", module: "m13", pattern: "intervals", alternatives: [], complexity: "O(n)",
      statement: "Insert one new block into a sorted list of disjoint blocks, merging wherever they overlap.",
      constraints: "n ≤ 10⁴; the list is sorted by start",
      cue: "Already sorted and disjoint: one pass in three phases (blocks before, blocks that overlap and merge, blocks after)." },
    { id: "pc064", module: "m13", pattern: "intervals", alternatives: ["two-pointers"], complexity: "O(n + m)",
      statement: "Two crews each have a sorted list of disjoint free periods. List every period when both crews are free.",
      constraints: "lists of n and m periods, each up to 1000",
      cue: "Two sorted interval lists: walk both together; the overlap is [larger start, smaller end]; then advance the period that ends first." },
    { id: "pc065", module: "m13", pattern: "ordered-map", alternatives: ["intervals"], complexity: "O(log n)",
      statement: "Platform bookings arrive one by one. Accept a booking only if it overlaps none of the bookings already accepted.",
      constraints: "up to 10⁵ bookings; cost per booking",
      cue: "Overlap checks while bookings arrive: a TreeMap from start to end; compare the new booking with its floorEntry and ceilingEntry." },
    { id: "pc066", module: "m13", pattern: "sweep-line", alternatives: ["heap", "ordered-map"], complexity: "O(n log n)",
      statement: "Station buildings are boxes [left, right, height] along one street. Output the outline: the points where the tallest height changes.",
      constraints: "n ≤ 10⁴ buildings",
      cue: "An outline that changes only at box edges: sweep the 2n edge events from left to right, keeping the active heights in a TreeMap or max-heap." },
    { id: "pc067", module: "m14", pattern: "tree-dfs", alternatives: ["tree-bfs"], complexity: "O(n)",
      statement: "In a tree of junctions, return the number of junctions on the longest chain from the root down to a leaf.",
      constraints: "n ≤ 10⁴",
      cue: "A value built from the children's answers: return 1 + max(left, right), with 0 for an empty tree." },
    { id: "pc068", module: "m14", pattern: "tree-bfs", alternatives: [], complexity: "O(n)",
      statement: "List the junctions of a tree level by level, left to right, one list per level.",
      constraints: "n ≤ 2000",
      cue: "Level by level: BFS with a queue, handling exactly the nodes that are in the queue at the start of each round." },
    { id: "pc069", module: "m14", pattern: "tree-bfs", alternatives: ["tree-dfs"], complexity: "O(n)",
      statement: "Return the junctions you would see standing to the right of the tree: the last junction on each level.",
      constraints: "n ≤ 100",
      cue: "One answer per level (last, first, largest): level-order BFS, or a DFS that visits the right child first and records the first node at each depth." },
    { id: "pc070", module: "m14", pattern: "tree-dfs", alternatives: ["dp-tree"], complexity: "O(n)",
      statement: "Return the number of edges on the longest route between any two junctions of a binary tree.",
      constraints: "n ≤ 10⁴",
      cue: "A path that may bend at any node: each call returns its height, and the best answer is updated with left + right height at every node." },
    { id: "pc071", module: "m14", pattern: "tree-dfs", alternatives: [], complexity: "O(n)",
      statement: "Find the lowest junction that has both station p and station q in its subtree.",
      constraints: "n ≤ 10⁵; p and q are in the tree",
      cue: "Lowest common ancestor in a plain binary tree: return the node when it is p or q; the first node whose two sides both return non-null is the answer." },
    { id: "pc072", module: "m14", pattern: "dp-tree", alternatives: ["tree-dfs"], complexity: "O(n)",
      statement: "Choose junctions to staff so that no two directly linked junctions are both staffed. Maximise the total footfall of the staffed junctions.",
      constraints: "n ≤ 10⁴",
      cue: "A choice per node with a rule between parent and child: each call returns two values (best with this node taken, best without)." },
    { id: "pc073", module: "m14", pattern: "tree-dfs", alternatives: ["prefix-sums", "hashing"], complexity: "O(n)",
      statement: "Count the downward routes in a tree of fares (starting anywhere and ending at any node below) whose fares add up to the target.",
      constraints: "n ≤ 1000; fares may be negative",
      cue: "Downward paths with a target sum: prefix sums along the current root-to-node path in a hash map, added on entry and removed on exit." },
    { id: "pc074", module: "m14", pattern: "tree-dfs", alternatives: [], complexity: "O(n)",
      statement: "Rebuild a tree of junctions from its preorder and inorder listings. Names are distinct.",
      constraints: "n ≤ 3000",
      cue: "Preorder gives the root first, and its position in inorder splits the two subtrees; a map from name to inorder index keeps it O(n)." },
    { id: "pc075", module: "m15", pattern: "bst", alternatives: ["tree-dfs"], complexity: "O(n)",
      statement: "Check that a tree of fares is a valid binary search tree.",
      constraints: "n ≤ 10⁴; distinct fares, any int value",
      cue: "Pass the allowed range (low, high) down each call; comparing a node only with its children misses violations further down. An in-order walk must be strictly increasing." },
    { id: "pc076", module: "m15", pattern: "bst", alternatives: ["tree-dfs"], complexity: "O(h + k)",
      statement: "Return the k-th cheapest fare stored in a binary search tree.",
      constraints: "n ≤ 10⁴; tree height h",
      cue: "A BST read in order is sorted: an in-order walk with a stack that stops after k nodes." },
    { id: "pc077", module: "m15", pattern: "ordered-map", alternatives: ["bst"], complexity: "O(log n)",
      statement: "Trains report their positions along a line as they enter and leave it. Between reports, answer 'which train is nearest behind kilometre x?'",
      constraints: "up to 10⁵ reports and queries, mixed; cost per call",
      cue: "Insertions, deletions and 'nearest value at or below x' mixed together: a TreeSet (or TreeMap) with floor and ceiling." },
    { id: "pc078", module: "m15", pattern: "bst", alternatives: [], complexity: "O(h)",
      statement: "Delete a fare from a binary search tree and keep it a valid binary search tree.",
      constraints: "n ≤ 10⁴; tree height h",
      cue: "Deleting from a BST: a node with two children takes the value of its in-order successor (the smallest in its right subtree), which is then deleted lower down." },
    { id: "pc079", module: "m15", pattern: "ordered-map", alternatives: ["sliding-window"], complexity: "O(n log k)",
      statement: "Is there a pair of bookings at most k positions apart whose fares differ by at most t?",
      constraints: "n ≤ 10⁵; fares up to 10⁹ in size",
      cue: "A window of the last k items and 'is any value within t of x?': a TreeSet over the window with ceiling(x − t)." },
    { id: "pc080", module: "m16", pattern: "trie", alternatives: [], complexity: "O(L)",
      statement: "Build a station index with add(name), contains(name) and anyStartsWith(prefix).",
      constraints: "up to 3·10⁴ calls; names of length L ≤ 2000; cost per call",
      cue: "Prefix questions over a growing set of words: a trie, one node per character, with an end-of-word flag." },
    { id: "pc081", module: "m16", pattern: "trie", alternatives: [], complexity: "O(L)",
      statement: "Store up to 10⁵ station names and answer, for each query prefix, how many names start with it.",
      constraints: "names and prefixes of length L ≤ 20; cost per call",
      cue: "Counting words by prefix: a trie whose nodes count how many words pass through them." },
    { id: "pc082", module: "m16", pattern: "trie", alternatives: ["bits"], complexity: "O(n · B)",
      statement: "Find two ticket numbers in the list whose XOR is as large as possible.",
      constraints: "n ≤ 2·10⁵; numbers below 2³⁰ (B = 30 bits)",
      cue: "Maximise XOR with a partner: a binary trie over the bits from the top; at each level, go to the opposite bit when it exists." },
    { id: "pc083", module: "m16", pattern: "trie", alternatives: ["hashing"], complexity: "O(N)",
      statement: "Replace each word of an announcement with the shortest station code from a dictionary that the word starts with.",
      constraints: "N ≤ 10⁶ letters in the dictionary and the announcement together",
      cue: "'Shortest dictionary prefix of each word': walk each word down a trie of the dictionary and stop at the first end-of-word node." },
    { id: "pc084", module: "m16", pattern: "hashing", alternatives: [], complexity: "O(L)",
      statement: "Answer 10⁵ questions 'is this exact station code one of our 10⁵ codes?'. No prefix questions are asked.",
      constraints: "codes of length L ≤ 10; cost per query",
      cue: "Trap: only exact lookups and no prefixes, so a HashSet<String> is simpler and smaller than a trie." },
    { id: "pc085", module: "m17", pattern: "backtracking", alternatives: ["bits"], complexity: "O(n · 2^n)",
      statement: "List every combination of the n optional add-ons (meal, bedding, insurance and so on), including taking none.",
      constraints: "n ≤ 16",
      cue: "Every subset with small n: backtracking that includes or skips each item (or a loop over bitmasks); each of the 2ⁿ outputs costs O(n) to copy." },
    { id: "pc086", module: "m17", pattern: "backtracking", alternatives: [], complexity: "O(n · n!)",
      statement: "List every order in which an inspector could visit the n coaches.",
      constraints: "n ≤ 8",
      cue: "Every order of up to 8 items: backtracking with a used[] array; n! leaves, each copied in O(n)." },
    { id: "pc087", module: "m17", pattern: "backtracking", alternatives: [], complexity: "O(n!)",
      statement: "Place n signal posts on an n × n yard grid so that no two share a row, a column or a diagonal. List every arrangement.",
      constraints: "n ≤ 9",
      cue: "One item per row under conflict rules: backtracking with sets (or bitmasks) of the columns and diagonals already used." },
    { id: "pc088", module: "m17", pattern: "backtracking", alternatives: ["graph-traversal"], complexity: "O(n · m · 3^L)",
      statement: "Can a station name be traced through a letter grid by moving between neighbouring cells, using each cell at most once?",
      constraints: "n × m ≤ 6 × 6; name length L ≤ 15",
      cue: "A path that must not reuse cells, at tiny sizes: DFS from each cell, marking on the way in and unmarking on the way out." },
    { id: "pc089", module: "m17", pattern: "knapsack", alternatives: ["dp-1d"], complexity: "O(n · S)",
      statement: "Give each of n fare adjustments a + or − sign so that the total equals the target. Count the ways.",
      constraints: "n ≤ 200; the adjustments add up to S ≤ 2000",
      cue: "Trap: 'every choice of signs' looks like backtracking, but 2²⁰⁰ choices are far too many. Only the running total matters, so count the ways per total (a subset-sum DP)." },
    { id: "pc090", module: "m17", pattern: "backtracking", alternatives: ["dp-bitmask"], complexity: "O(n · 2^n)",
      statement: "Can n parcels be split among k wagons so that every wagon carries exactly the same total weight?",
      constraints: "n ≤ 16; k ≤ n",
      cue: "An all-or-nothing split with n ≤ 16: backtracking with pruning (heaviest first, skip equal choices), or DP over the set of parcels used." },
    { id: "pc091", module: "m18", pattern: "graph-traversal", alternatives: ["union-find"], complexity: "O(n · m)",
      statement: "Count the separate patches of track on a yard map, where track cells join up, down, left or right.",
      constraints: "n × m ≤ 300 × 300 grid",
      cue: "Connected regions in a grid: start a DFS or BFS from every unvisited track cell, marking cells as you go." },
    { id: "pc092", module: "m18", pattern: "graph-traversal", alternatives: [], complexity: "O(n + m)",
      statement: "Every track segment takes 10 minutes. Find the fastest route from Pune to Nagpur.",
      constraints: "n ≤ 10⁵ stations; m ≤ 2·10⁵ segments",
      cue: "Trap: 'fastest route' suggests Dijkstra, but equal weights make BFS exact and cheaper: the fewest hops times 10 minutes." },
    { id: "pc093", module: "m18", pattern: "multi-source-bfs", alternatives: ["graph-traversal"], complexity: "O(n · m)",
      statement: "A station plan has walls, open floor and exits. For every open cell, find the walking distance to its nearest exit.",
      constraints: "n × m ≤ 250 × 250",
      cue: "Distance to the nearest of many sources: put every exit in the queue at distance 0 and run one BFS." },
    { id: "pc094", module: "m18", pattern: "multi-source-bfs", alternatives: ["graph-traversal"], complexity: "O(n · m)",
      statement: "Each minute a fault spreads from every faulty signal to the working signals next to it. How many minutes until every signal is faulty, or −1?",
      constraints: "n × m ≤ 10 × 10",
      cue: "Simultaneous spreading from several starting points, counted in rounds: a multi-source BFS, one level per minute." },
    { id: "pc095", module: "m18", pattern: "state-bfs", alternatives: ["graph-traversal"], complexity: "O(n · m · k)",
      statement: "Find the fewest moves across a yard grid from the top-left to the bottom-right corner if you may break through at most k walls.",
      constraints: "n × m ≤ 40 × 40; k ≤ n · m",
      cue: "Shortest path where something extra matters (walls you may still break): BFS over (cell, breaks left), with visited on the whole state." },
    { id: "pc096", module: "m18", pattern: "graph-traversal", alternatives: ["union-find"], complexity: "O(n + m)",
      statement: "Can the stations be split into two shifts so that every direct track joins stations of different shifts?",
      constraints: "n ≤ 100 stations; m tracks",
      cue: "Two groups with every edge crossing between them: two-colour the graph with BFS or DFS; an edge with both ends the same colour means no." },
    { id: "pc097", module: "m18", pattern: "graph-traversal", alternatives: ["multi-source-bfs"], complexity: "O(n · m)",
      statement: "Water on a height map flows to equal or lower neighbours. Which cells can drain to both the west edge and the east edge?",
      constraints: "n × m ≤ 200 × 200",
      cue: "'Can reach the border' asked for every cell: search backwards from the border cells instead (one traversal per edge), then intersect." },
    { id: "pc098", module: "m19", pattern: "union-find", alternatives: [], complexity: "O(m α(n))",
      statement: "Tracks are laid one at a time. After each new track, report how many separate networks the stations form.",
      constraints: "n ≤ 10⁵ stations; m ≤ 2·10⁵ tracks",
      cue: "Connectivity that changes as edges arrive: union-find with union by size and path compression (α(n) ≤ 4 in practice); the count drops by one on each successful union." },
    { id: "pc099", module: "m19", pattern: "union-find", alternatives: ["graph-traversal"], complexity: "O(n α(n))",
      statement: "n tracks were meant to link n stations as a tree, but they contain one loop. Return the track on the loop that comes last in the list.",
      constraints: "n ≤ 1000",
      cue: "Add the tracks in order with union-find: the first track whose two ends are already connected closes the loop, and it is the loop's last track in the list." },
    { id: "pc100", module: "m19", pattern: "union-find", alternatives: ["dijkstra", "binary-search-answer"], complexity: "O(m log m)",
      statement: "Each track has a height above the flood plain. Find the highest flood level that still leaves a route from Pune to Nagpur on tracks above the water.",
      constraints: "n ≤ 10⁵ stations; m ≤ 2·10⁵ tracks",
      cue: "A route judged by its worst track: add tracks from highest to lowest with union-find and stop when the two stations join (or binary search on the level)." },
    { id: "pc101", module: "m19", pattern: "graph-traversal", alternatives: ["union-find"], complexity: "O(n + m + q)",
      statement: "The track map never changes. Answer 10⁵ questions of the form 'are stations a and b connected?'",
      constraints: "n ≤ 10⁵; m ≤ 2·10⁵; q ≤ 10⁵",
      cue: "A fixed graph with many connectivity questions: label each component once (BFS, DFS or union-find); then each question compares two labels." },
    { id: "pc102", module: "m19", pattern: "union-find", alternatives: ["graph-traversal"], complexity: "O(k α(n))",
      statement: "Rules say either 'station a is in the same fare zone as b' or 'a is in a different zone from b'. Can all the rules hold at once?",
      constraints: "n stations; k ≤ 10⁵ rules",
      cue: "Equalities first, then the inequalities: union every 'same' pair; any 'different' pair with one root is a contradiction." },
    { id: "pc103", module: "m20", pattern: "topo-sort", alternatives: ["graph-traversal"], complexity: "O(n + m)",
      statement: "Some maintenance jobs must finish before others (a before b). Give an order that respects every rule, or report a circular dependency.",
      constraints: "n ≤ 2000 jobs; m ≤ 5000 rules",
      cue: "'Before' rules and 'any valid order or impossible': Kahn's algorithm; if fewer than n jobs come out, there is a cycle." },
    { id: "pc104", module: "m20", pattern: "topo-sort", alternatives: ["dp-grid", "graph-traversal"], complexity: "O(n · m)",
      statement: "On a height map, find the longest walk through strictly increasing cells, moving up, down, left or right.",
      constraints: "n × m ≤ 200 × 200",
      cue: "Strictly increasing moves can never return to a cell, so the moves form a DAG: memoised DFS (or a topological order) gives the longest path." },
    { id: "pc105", module: "m20", pattern: "dijkstra", alternatives: [], complexity: "O((n + m) log n)",
      statement: "Tracks have positive travel times that differ. Find the quickest time from Bhopal to every other station.",
      constraints: "n ≤ 10⁵; m ≤ 2·10⁵",
      cue: "One source and non-negative weights that differ: Dijkstra with a PriorityQueue, skipping stale entries." },
    { id: "pc106", module: "m20", pattern: "zero-one-bfs", alternatives: ["dijkstra"], complexity: "O(n · m)",
      statement: "Each yard cell has an arrow. Moving the way the arrow points costs 0; changing a cell's arrow first costs 1. Find the cheapest way from the top-left to the bottom-right cell.",
      constraints: "n × m ≤ 100 × 100",
      cue: "Edge costs of only 0 or 1: 0-1 BFS with a deque (0-cost moves to the front, 1-cost moves to the back)." },
    { id: "pc107", module: "m20", pattern: "bellman-ford", alternatives: [], complexity: "O(k · m)",
      statement: "Some fares are rebates (negative), but no loop of trips pays you overall. Find the cheapest fare from the hub to every station using at most k trips.",
      constraints: "n ≤ 100; m ≤ 10⁴; k < n",
      cue: "Trap: negative fares break Dijkstra. Bellman–Ford relaxes every edge in each of k rounds (copy the distances each round to cap the number of trips)." },
    { id: "pc108", module: "m20", pattern: "mst", alternatives: ["union-find"], complexity: "O(m log m)",
      statement: "Connect all n villages to the signal network with the least total cable, choosing from m possible links with known costs.",
      constraints: "n ≤ 10⁴; m ≤ 10⁵",
      cue: "Connect everything at minimum total cost, with no start or end: a minimum spanning tree (Kruskal: sort the links and use union-find; or Prim)." },
    { id: "pc109", module: "m20", pattern: "dijkstra", alternatives: ["state-bfs"], complexity: "O((n + m) log n)",
      statement: "Find the cheapest fare from s to t when you hold one coupon that makes any single track free.",
      constraints: "n ≤ 10⁵; m ≤ 2·10⁵; fares positive",
      cue: "A shortest path plus a one-time option: Dijkstra over (station, coupon used or not), a graph with two layers." },
    { id: "pc110", module: "m21", pattern: "greedy", alternatives: ["dp-1d"], complexity: "O(n)",
      statement: "Each station shows how many stations ahead a train can run on one refuel there. Can a train starting at the first station reach the last one?",
      constraints: "n ≤ 10⁴",
      cue: "Reachability with 'up to k steps ahead': keep the farthest index reachable so far; fail if the scan passes it." },
    { id: "pc111", module: "m21", pattern: "greedy", alternatives: [], complexity: "O(n)",
      statement: "On a circular line, station i supplies g[i] litres of fuel and the leg to the next station needs c[i]. From which station can a full circle start, if any?",
      constraints: "n ≤ 10⁵",
      cue: "One circle of gains and costs: a start exists exactly when the total is non-negative; restart just after any point where the running sum goes negative." },
    { id: "pc112", module: "m21", pattern: "dp-1d", alternatives: ["knapsack"], complexity: "O(X · k)",
      statement: "Fare tokens are worth 1, 7 and 10 rupees. Pay exactly X rupees with the fewest tokens.",
      constraints: "X ≤ 10⁴; k = 3 token values",
      cue: "Trap: largest first looks right, but 14 = 7 + 7 beats 10 + 1 + 1 + 1 + 1. For arbitrary token values, the fewest tokens needs DP over amounts." },
    { id: "pc113", module: "m21", pattern: "greedy", alternatives: ["dp-interval"], complexity: "O(n)",
      statement: "A signal string holds '(', ')' and '*', where '*' may stand for '(', ')' or nothing. Can it be balanced?",
      constraints: "n ≤ 100",
      cue: "Balance with wildcards: track the lowest and highest possible number of open brackets; fail when the highest drops below 0, succeed if the lowest can end at 0." },
    { id: "pc114", module: "m21", pattern: "dp-1d", alternatives: ["binary-search"], complexity: "O(n log n)",
      statement: "Each charter trip has a start, an end and a profit. One rake can run trips that do not overlap. Maximise the total profit.",
      constraints: "n ≤ 5·10⁴",
      cue: "Trap: earliest-end greedy maximises the number of trips, not the profit. Sort by end; best(i) = max(skip trip i, its profit + best(last trip ending before it starts)), found by binary search." },
    { id: "pc115", module: "m21", pattern: "greedy", alternatives: ["sorting"], complexity: "O(n log n)",
      statement: "Send 2n inspectors, exactly n to Pune and n to Nagpur. Each inspector has a cost for each city. Minimise the total cost.",
      constraints: "2n ≤ 100",
      cue: "A fixed split with two costs per person: sort by costPune − costNagpur and send the first half to Pune (an exchange argument shows that no swap helps)." },
    { id: "pc116", module: "m21", pattern: "heap", alternatives: ["greedy"], complexity: "O(n log n)",
      statement: "Join n rail sections into one, any two at a time; each join costs the sum of the two lengths. Find the cheapest total.",
      constraints: "n ≤ 10⁵",
      cue: "Any two may be joined: always join the two shortest, using a min-heap (Huffman's rule). If only neighbours could join, greedy would fail and interval DP would be needed." },
    { id: "pc117", module: "m22", pattern: "dp-1d", alternatives: [], complexity: "O(n)",
      statement: "A footbridge has n steps, each with a toll paid when you stand on it. You may climb one or two steps at a time. Find the cheapest way to the top.",
      constraints: "n ≤ 1000",
      cue: "Each position is reached from the previous one or two: dp[i] = cost[i] + min(dp[i − 1], dp[i − 2]); two variables are enough." },
    { id: "pc118", module: "m22", pattern: "dp-1d", alternatives: [], complexity: "O(n)",
      statement: "Choose stations along a line for kiosks so that no two chosen stations are next to each other. Maximise the total footfall.",
      constraints: "n ≤ 10⁵",
      cue: "Take or skip each position under a 'not adjacent' rule: dp[i] = max(dp[i − 1], dp[i − 2] + value[i])." },
    { id: "pc119", module: "m22", pattern: "dp-1d", alternatives: [], complexity: "O(n)",
      statement: "Find the largest total of a run of consecutive days' profits. Profits can be negative; the run must not be empty.",
      constraints: "n ≤ 10⁵",
      cue: "Best contiguous sum: Kadane's rule, where the best run ending today either extends yesterday's run or starts fresh." },
    { id: "pc120", module: "m22", pattern: "dp-1d", alternatives: [], complexity: "O(n)",
      statement: "Buy and sell a rail bond many times; after each sale you must wait one day before buying again. Maximise the profit.",
      constraints: "n ≤ 5000 days",
      cue: "Rules that depend on yesterday's action (holding, just sold, resting): a state machine DP with one value per state per day." },
    { id: "pc121", module: "m22", pattern: "knapsack", alternatives: ["dp-1d"], complexity: "O(n · S)",
      statement: "Can the parcels be split into two wagons with exactly equal total weight?",
      constraints: "n ≤ 200 parcels; total weight S ≤ 2·10⁴",
      cue: "Two equal halves means a subset with sum S / 2: a boolean 0/1 knapsack over sums, looping the sums downwards." },
    { id: "pc122", module: "m22", pattern: "lis", alternatives: [], complexity: "O(n log n)",
      statement: "Pick the longest sequence of trains, in timetable order, whose speeds strictly increase.",
      constraints: "n ≤ 10⁵",
      cue: "Longest strictly increasing subsequence with n = 10⁵: a tails array updated by binary search, not the O(n²) DP." },
    { id: "pc123", module: "m22", pattern: "lis", alternatives: ["sorting"], complexity: "O(n log n)",
      statement: "A box fits inside another when both its length and its width are strictly smaller. Find the longest chain of boxes that nest one inside the next.",
      constraints: "n ≤ 10⁵",
      cue: "Two dimensions that must both increase: sort by length ascending and width descending, then take the LIS of the widths." },
    { id: "pc124", module: "m22", pattern: "dp-1d", alternatives: [], complexity: "O(n)",
      statement: "A coach code such as 226 can be read as letters (1 = A … 26 = Z). Count the ways to read it.",
      constraints: "n ≤ 100 digits",
      cue: "Count the ways to cut a string into valid pieces of length 1 or 2: dp[i] = dp[i − 1] (if the last digit is valid) + dp[i − 2] (if the last two are)." },
    { id: "pc125", module: "m22", pattern: "dp-grid", alternatives: [], complexity: "O(n · m)",
      statement: "A robot moves only right or down across a yard grid with blocked cells. How many routes lead from the top-left to the bottom-right?",
      constraints: "n × m ≤ 100 × 100",
      cue: "Moves only right or down: grid DP, where each open cell adds the routes from the cell above and the cell to its left." },
    { id: "pc126", module: "m22", pattern: "dp-grid", alternatives: [], complexity: "O(n · m)",
      statement: "Find the largest square block of free seats in a coach grid (1 = free, 0 = taken).",
      constraints: "n × m ≤ 300 × 300",
      cue: "Largest all-ones square: side[r][c] = 1 + min(above, left, above-left) for each free cell." },
    { id: "pc127", module: "m23", pattern: "dp-string", alternatives: [], complexity: "O(n · m)",
      statement: "Two inspectors list the stations they checked, in order. Find the length of the longest list of stations that appears in both, in the same order (gaps allowed).",
      constraints: "n, m ≤ 1000",
      cue: "Two sequences, order kept, gaps allowed: the longest common subsequence, with dp[i][j] over the two prefixes." },
    { id: "pc128", module: "m23", pattern: "dp-string", alternatives: ["dp-interval"], complexity: "O(n^2)",
      statement: "Find the longest sequence of letters, not necessarily adjacent, in a coach code that reads the same backwards.",
      constraints: "n ≤ 1000",
      cue: "Longest palindromic subsequence: DP over ranges (i, j), or the LCS of the string and its reverse." },
    { id: "pc129", module: "m23", pattern: "dp-string", alternatives: ["greedy"], complexity: "O(n · m)",
      statement: "Does a ticket code match a pattern in which '?' stands for any one character and '*' for any run of characters, even an empty one?",
      constraints: "code n ≤ 2000; pattern m ≤ 2000",
      cue: "Matching where '*' can absorb any run: DP over (prefix of the code, prefix of the pattern)." },
    { id: "pc130", module: "m23", pattern: "dp-interval", alternatives: [], complexity: "O(n^3)",
      statement: "n rail sections lie in a row. Join neighbouring pieces two at a time until one remains; each join costs the total length of the two pieces. Find the cheapest total.",
      constraints: "n ≤ 300",
      cue: "Only neighbours can join, so the order of joins matters: interval DP over [i, j], choosing the last split k. The 'join the two shortest' greedy fails here." },
    { id: "pc131", module: "m23", pattern: "dp-bitmask", alternatives: [], complexity: "O(2^n · n^2)",
      statement: "An inspector must visit each of n stations exactly once, starting at the depot, with known travel times between every pair. Find the shortest total time.",
      constraints: "n ≤ 15",
      cue: "Visit every one of very few items once, where order matters: DP over (set of stations visited, last station)." },
    { id: "pc132", module: "m23", pattern: "dp-digit", alternatives: ["number-theory"], complexity: "O(log N)",
      statement: "Count the ticket numbers from 1 to N that contain no digit 4.",
      constraints: "N ≤ 10¹⁸",
      cue: "Counting numbers up to N by a digit rule, with N far too large to scan: digit DP over the positions with a 'still tight' flag (about 19 digits × 10 choices)." },
    { id: "pc133", module: "m23", pattern: "dp-tree", alternatives: ["tree-dfs"], complexity: "O(n)",
      statement: "For every station of a branch-line network shaped like a tree, find the sum of its distances to all the other stations.",
      constraints: "n ≤ 3·10⁴",
      cue: "An answer for every node as the root: compute it for one root, then reroot; moving to a child changes the sum by n − 2 · size(child)." },
    { id: "pc134", module: "m23", pattern: "dp-optimisation", alternatives: ["dp-1d"], complexity: "O(n)",
      statement: "Pick two stations i < j to maximise score[i] + score[j] + i − j.",
      constraints: "n ≤ 5·10⁴",
      cue: "A pair score that splits into an i part and a j part: scan j and keep the best score[i] + i seen so far." },
    { id: "pc135", module: "m24", pattern: "range-query", alternatives: [], complexity: "O((n + q) log n)",
      statement: "Fares at n stations change one at a time. Between changes, answer 'total fare from station l to station r'.",
      constraints: "n, q ≤ 3·10⁴, updates and queries mixed",
      cue: "Point updates mixed with range sums: a Fenwick tree (or a segment tree), O(log n) each; prefix sums alone would cost O(n) per update." },
    { id: "pc136", module: "m24", pattern: "range-query", alternatives: [], complexity: "O(n log n + q)",
      statement: "Daily ridership never changes. Answer 10⁶ queries 'lowest value between day l and day r'.",
      constraints: "n ≤ 2·10⁵; q ≤ 10⁶",
      cue: "A static array, a min or max query and a huge q: a sparse table answers each query in O(1) after an O(n log n) build." },
    { id: "pc137", module: "m24", pattern: "range-query", alternatives: ["divide-conquer"], complexity: "O(n log n)",
      statement: "For each booking in order, count the earlier bookings with a strictly higher fare.",
      constraints: "n ≤ 10⁵; fares up to 10⁹",
      cue: "For every element, count the earlier elements greater than it: a Fenwick tree over compressed values (or merge sort). A TreeSet cannot count ranks in O(log n)." },
    { id: "pc138", module: "m24", pattern: "range-query", alternatives: [], complexity: "O((n + q) log n)",
      statement: "Add x to every fare from station l to station r, and answer 'highest fare from l to r', with both kinds of request mixed.",
      constraints: "n, q ≤ 10⁵",
      cue: "Range updates and range queries mixed: a segment tree with lazy propagation." },
    { id: "pc139", module: "m24", pattern: "prefix-sums", alternatives: [], complexity: "O(n + q)",
      statement: "The day's fares are fixed. Answer 2·10⁵ queries for the total fare from station l to station r.",
      constraints: "n, q ≤ 2·10⁵; no updates",
      cue: "Trap: with no updates, a segment tree is more than you need; prefix sums answer each query in O(1)." },
    { id: "pc140", module: "m25", pattern: "bridges", alternatives: [], complexity: "O(n + m)",
      statement: "Which tracks are critical, meaning that closing any one of them would split the network?",
      constraints: "n ≤ 10⁵; m ≤ 10⁵; undirected",
      cue: "'Removing one edge disconnects': bridges from one DFS with discovery times and low-links (low[v] > disc[u])." },
    { id: "pc141", module: "m25", pattern: "scc", alternatives: [], complexity: "O(n + m)",
      statement: "All tracks are one-way. Group the stations so that within each group every station can reach every other.",
      constraints: "n ≤ 10⁵; m ≤ 2·10⁵",
      cue: "Mutual reachability in a directed graph: strongly connected components (Tarjan's or Kosaraju's algorithm)." },
    { id: "pc142", module: "m25", pattern: "euler", alternatives: [], complexity: "O(n + m)",
      statement: "An inspection car must run along every track exactly once in one continuous trip. Is it possible, and in what order?",
      constraints: "n ≤ 10⁵; m ≤ 2·10⁵",
      cue: "Use every edge exactly once: an Euler path; check the degree conditions, then build it with Hierholzer's algorithm." },
    { id: "pc143", module: "m25", pattern: "euler", alternatives: ["backtracking"], complexity: "O(m log m)",
      statement: "Rebuild a passenger's journey from unordered tickets (from, to), starting at Delhi and using every ticket once; if several routes work, return the alphabetically smallest.",
      constraints: "m ≤ 300 tickets",
      cue: "Every ticket used once in one route: an Euler path with sorted destinations (Hierholzer's algorithm), reversed at the end." },
    { id: "pc144", module: "m26", pattern: "bits", alternatives: ["hashing"], complexity: "O(n)",
      statement: "Every coach number in a log appears twice except one. Find it with O(1) extra memory.",
      constraints: "n ≤ 3·10⁴",
      cue: "Pairs that cancel and O(1) memory: XOR all the values; equal values cancel out." },
    { id: "pc145", module: "m26", pattern: "bits", alternatives: ["backtracking"], complexity: "O(2^n)",
      statement: "For each of the 2ⁿ subsets of n add-on options, compute its total price.",
      constraints: "n ≤ 20",
      cue: "Every subset with n ≤ 20: loop over the masks; total[mask] = total[mask without its lowest bit] + the price of that bit." },
    { id: "pc146", module: "m26", pattern: "number-theory", alternatives: [], complexity: "O(n log log n)",
      statement: "Count the prime platform numbers below n.",
      constraints: "n ≤ 5·10⁶",
      cue: "Every prime up to a few million: the sieve of Eratosthenes, crossing out the multiples of each prime p from p²." },
    { id: "pc147", module: "m26", pattern: "number-theory", alternatives: ["bits"], complexity: "O(log N)",
      statement: "Compute 2^N modulo 10⁹ + 7, the number of ways to switch N signals on or off.",
      constraints: "N ≤ 10¹⁸",
      cue: "A huge exponent under a modulus: binary exponentiation, squaring the base at each bit (products in long)." },
    { id: "pc148", module: "m26", pattern: "string-matching", alternatives: [], complexity: "O(n + m)",
      statement: "Find every position where a code word occurs in a signal log.",
      constraints: "log length n ≤ 10⁶; word m ≤ 10⁵",
      cue: "Exact occurrences of a pattern in a long text: KMP's failure function or the Z-function, in linear time." },
    { id: "pc149", module: "m26", pattern: "string-matching", alternatives: ["binary-search-answer", "suffix"], complexity: "O(n log n)",
      statement: "Find the longest stretch of the signal log that occurs at least twice (the two copies may overlap).",
      constraints: "n ≤ 3·10⁴",
      cue: "Longest repeated substring: binary search on the length, checking each length with a rolling hash in O(n)." },
    { id: "pc150", module: "m26", pattern: "randomisation", alternatives: ["design", "hashing"], complexity: "O(1)",
      statement: "Keep a set of station ids with insert, remove and getRandom, each in O(1) on average.",
      constraints: "up to 2·10⁵ calls; average cost per call",
      cue: "O(1) removal plus a uniform random pick: an ArrayList of values and a HashMap from value to index; remove by swapping with the last element." },
    { id: "pc151", module: "m27", pattern: "design", alternatives: ["linked-list", "hashing"], complexity: "O(1)",
      statement: "A fare cache evicts the least frequently used route, breaking ties by least recent use. get and put must be O(1).",
      constraints: "capacity ≤ 10⁴; up to 2·10⁵ calls; cost per call",
      cue: "Evict by frequency, then recency, in O(1): a map from key to entry, a map from frequency to a LinkedHashSet of keys, and the current minimum frequency." },
    { id: "pc152", module: "m27", pattern: "design", alternatives: ["stack"], complexity: "O(1)",
      statement: "A station-map app supports visit(page), back(k) and forward(k); a new visit clears the forward history.",
      constraints: "up to 5000 calls; cost per call",
      cue: "Back and forward, with the forward part erased on a new visit: one list plus a current index and a 'last valid' index." },
    { id: "pc153", module: "m27", pattern: "design", alternatives: [], complexity: "O(1)",
      statement: "Wrap an iterator of departures so that callers can peek() at the next departure without consuming it.",
      constraints: "up to 1000 calls; cost per call",
      cue: "Peek without consuming: cache one element ahead and keep a flag that says whether the cache is full." },
    { id: "pc154", module: "m27", pattern: "design", alternatives: ["binary-search", "ordered-map"], complexity: "O(log s)",
      statement: "A seat map supports set(seat, value), snap() and get(seat, snapId), which returns the value at any earlier snapshot.",
      constraints: "up to 5·10⁴ calls; s snapshots; cost of one get",
      cue: "Versioned values: for each seat, a list of (snapId, value) changes; get is a binary search (or TreeMap.floorEntry) on the snapId." },
    { id: "pc155", module: "m27", pattern: "design", alternatives: ["queue", "sliding-window"], complexity: "O(1)",
      statement: "As each new ticket price arrives, report the average of the last k prices.",
      constraints: "up to 10⁴ calls; k ≤ 1000; cost per call",
      cue: "Only the last k values matter: a circular buffer (or ArrayDeque) and a running sum, subtracting the value that leaves." }
  ],

  tracing: [
    { id: "tr-contract-1", defect: "contract", module: "m07", title: "The second-highest fare after a sort", file: "practice/drills/TrContract1.java",
      question: `<p>The method should return the second-highest <i>distinct</i> fare, or -1 if there is none. What does this print?</p>`,
      output: "450\n75\n-1",
      explain: `<p>Sorting puts both copies of 450 at the end, so <code>sorted[n - 2]</code> is 450 again, and <code>{75, 75}</code> gives 75 instead of -1. The code answers "second from the top", not "second distinct value": skip the values equal to the maximum before you choose.</p>` },
    { id: "tr-contract-2", defect: "contract", module: "m08", title: "What Arrays.binarySearch returns", file: "practice/drills/TrContract2.java",
      question: `<p>The departure minutes are sorted. Predict each line; the last line turns a miss into a position.</p>`,
      output: "2\n-3\n-5\n0",
      explain: `<p>A hit returns its index (2). A miss returns <code>-(insertion point) - 1</code>: 610 belongs at index 2, so -3, and 800 at index 4, so -5. For 500 the result is -1, and <code>-i - 1</code> recovers the insertion point 0. Read this contract before treating every negative result as "not found".</p>` },
    { id: "tr-constraint-1", defect: "constraint", module: "m05", title: "A counting array meets a negative temperature", file: "practice/drills/TrConstraint1.java",
      question: `<p>Platform temperatures run from -20 to 50 degrees. What does this print?</p>`,
      output: "31\ncrash: Index -3 out of bounds for length 51",
      explain: `<p>The first call works because every value is between 0 and 50. The bound says values can be negative, so <code>count[-3]</code> throws. Shift the index (<code>count[t + 20]</code> with 71 slots), or use a map when the range is wide.</p>` },
    { id: "tr-wrong-technique-1", defect: "wrong-technique", module: "m06", title: "A window over values that can be negative", file: "practice/drills/TrWrongTechnique1.java",
      question: `<p>Both methods count the stretches whose sum is exactly 3. What does each line print?</p>`,
      output: "3 3\n2 3",
      explain: `<p>With non-negative values the two agree. On <code>{3, -1, 1, 2}</code> the window drops the leading 3 when the sum reaches 5, so it never sees <code>[1, 2]</code>. A shrinking window needs sums that only grow as the window widens; with negatives, count prefix sums in a hash map instead.</p>` },
    { id: "tr-off-by-one-1", defect: "off-by-one", module: "m01", title: "Window sums and a loop bound", file: "practice/drills/TrOffByOne1.java",
      question: `<p>The outer loop should visit every block of 3 consecutive loads. What does this print?</p>`,
      output: "2 8",
      explain: `<p>With <code>i + k &lt; load.length</code> the loop stops after i = 1, so it sees two blocks (sums 8 and 6) and misses the last one, 4 + 1 + 5 = 10. The last valid start is n − k, so the condition is <code>i + k &lt;= load.length</code>. Check the first and the last iteration of every loop.</p>` },
    { id: "tr-off-by-one-2", defect: "off-by-one", module: "m08", title: "A lower bound that cannot say \"none\"", file: "practice/drills/TrOffByOne2.java",
      question: `<p>The comment states the contract. What does this print?</p>`,
      output: "1\n2\n3",
      explain: `<p>600 is at index 1, and 610 belongs at index 2. For 800 the answer should be 4 (no departure is at least 800), but with <code>hi = a.length - 1</code> the range never contains 4, so it returns 3. Use the half-open range <code>hi = a.length</code>.</p>` },
    { id: "tr-off-by-one-3", defect: "off-by-one", module: "m09", title: "Where substring ends", file: "practice/drills/TrOffByOne3.java",
      question: `<p>Predict all three lines.</p>`,
      output: "NDLS\n-BCT\nBC",
      explain: `<p><code>substring(begin, end)</code> stops before <code>end</code>. <code>substring(dash)</code> keeps the dash, and ending at <code>length() - 1</code> drops the last letter. The code after the dash is <code>route.substring(dash + 1)</code>.</p>` },
    { id: "tr-state-leak-1", defect: "state-leak", module: "m01", title: "Two names for one array", file: "practice/drills/TrStateLeak1.java",
      question: `<p>Follow every reference to the array. What does this print?</p>`,
      output: "[0, 0, 1, 1]\n[0, 1, 1, 1]",
      explain: `<p><code>view</code> and the parameter <code>seats</code> refer to the same array as <code>coach</code>, so <code>seats[2] = 1</code> and <code>view[3] = 1</code> both change it. Reassigning <code>seats</code> inside the method only moves the local reference. <code>clone()</code> makes a separate array, so <code>copy[1] = 1</code> changes the copy alone.</p>` },
    { id: "tr-state-leak-2", defect: "state-leak", module: "m17", title: "Backtracking stores one list four times", file: "practice/drills/TrStateLeak2.java",
      question: `<p>The method should list every subset of <code>{1, 2}</code>. What does this print?</p>`,
      output: "4\n[[], [], [], []]",
      explain: `<p>All four entries of <code>out</code> are the same <code>path</code> object, and it is empty again when the search ends. Store a snapshot instead: <code>out.add(new ArrayList&lt;&gt;(path))</code>.</p>` },
    { id: "tr-state-leak-3", defect: "state-leak", module: "m18", title: "nCopies shares one list", file: "practice/drills/TrStateLeak3.java",
      question: `<p>This builds adjacency lists for 3 stations and adds the tracks 0 → 1 and 1 → 2. What does it print?</p>`,
      output: "[[1, 2], [1, 2], [1, 2]]\n2",
      explain: `<p><code>Collections.nCopies(n, x)</code> repeats one reference, so all three slots hold the same list and every track lands in it. Build adjacency lists in a loop that calls <code>new ArrayList&lt;&gt;()</code> once per station.</p>` },
    { id: "tr-invariant-1", defect: "invariant", module: "m06", title: "A three-way partition that skips a value", file: "practice/drills/TrInvariant1.java",
      question: `<p>The comment states the invariant. What does each line print?</p>`,
      output: "[0, 1, 2]\n[1, 0, 2]",
      explain: `<p>After a 2 is swapped to the end, the value that arrives at <code>i</code> comes from the unseen part, but <code>i++</code> skips it. In the second array that value is 0, and it stays in the middle. The invariant says <code>a[i..hi]</code> is unseen, so only <code>hi</code> may move here: <code>swap(a, i, hi--)</code>.</p>` },
    { id: "tr-invariant-2", defect: "invariant", module: "m08", title: "A binary search that stops moving", file: "practice/drills/TrInvariant2.java",
      question: `<p>The loop is capped at 5 steps so that the program ends. What does it print?</p>`,
      output: "5 10\n5 6\n5 6\n5 6\n5 6",
      explain: `<p>With <code>lo = mid</code> and a midpoint that rounds down, the range [5, 6] gives mid = 5 every time, so nothing changes; without the cap the loop never ends. When the update is <code>lo = mid</code>, round the midpoint up: <code>mid = lo + (hi - lo + 1) / 2</code>.</p>` },
    { id: "tr-update-order-1", defect: "update-order", module: "m05", title: "Store, then look up", file: "practice/drills/TrUpdateOrder1.java",
      question: `<p>The method should return the indices of two different bookings. What does it print?</p>`,
      output: "0 0\n0 1",
      explain: `<p>Storing fare 300 before looking up its partner lets booking 0 pair with itself (300 + 300 = 600). The second input has no such fare, so it happens to work. Look up first, then store the current index.</p>` },
    { id: "tr-update-order-2", defect: "update-order", module: "m03", title: "Two variables updated in the wrong order", file: "practice/drills/TrUpdateOrder2.java",
      question: `<p>The comment says what it should print. What does it really print?</p>`,
      output: "2 4 8 16 32",
      explain: `<p><code>prev = cur</code> overwrites the old <code>prev</code> before it is used, so <code>cur = prev + cur</code> just doubles <code>cur</code>. Compute the new value first: <code>int next = prev + cur; prev = cur; cur = next;</code>.</p>` },
    { id: "tr-edge-case-1", defect: "edge-case", module: "m22", title: "Kadane's rule on an all-negative week", file: "practice/drills/TrEdgeCase1.java",
      question: `<p>The run must not be empty. What does this print?</p>`,
      output: "4\n0",
      explain: `<p>Starting <code>best</code> at 0 is right only when some run has a positive total. For <code>{-4, -2, -7}</code> no non-empty run totals 0; the answer is -2. Start <code>best</code> and <code>cur</code> at <code>gains[0]</code> and loop from index 1.</p>` },
    { id: "tr-edge-case-2", defect: "edge-case", module: "m01", title: "One departure, no gap", file: "practice/drills/TrEdgeCase2.java",
      question: `<p>The comment states what short input should give. What does this print?</p>`,
      output: "11\n-2147483648",
      explain: `<p>With one departure the loop never runs, so the starting value <code>Integer.MIN_VALUE</code> leaks out. Handle fewer than two values first, or start <code>best</code> at 0 here, because a gap between sorted times is never negative.</p>` },
    { id: "tr-overflow-1", defect: "overflow", module: "m02", title: "Revenue that wraps round", file: "practice/drills/TrOverflow1.java",
      question: `<p>Both lines compute 50,000 × 72 × 1,250. What do they print?</p>`,
      output: "205032704\n4500000000",
      explain: `<p>The first product is computed in <code>int</code> and wraps before it is widened to <code>long</code>: 4,500,000,000 − 2³² = 205,032,704. Casting the first factor makes the whole product <code>long</code>.</p>` },
    { id: "tr-overflow-2", defect: "overflow", module: "m08", title: "The midpoint of two large indices", file: "practice/drills/TrOverflow2.java",
      question: `<p>Predict the three midpoints.</p>`,
      output: "-97483648\n2050000000\n2050000000",
      explain: `<p><code>lo + hi</code> is 4,100,000,000, which wraps to a negative <code>int</code> before the division. <code>lo + (hi - lo) / 2</code> never goes above <code>hi</code>, and <code>&gt;&gt;&gt; 1</code> reads the wrapped sum as unsigned, which works when both values are non-negative.</p>` },
    { id: "tr-overflow-3", defect: "overflow", module: "m20", title: "Infinity plus a fare", file: "practice/drills/TrOverflow3.java",
      question: `<p>Unreached stations hold <code>Integer.MAX_VALUE</code>. What does this print?</p>`,
      output: "[0, 7, -2147483644]",
      explain: `<p><code>INF + 5</code> wraps to a large negative number, which then looks like the best distance. Skip relaxing from unreached stations (<code>if (dist[u] == INF) continue;</code>), or use a smaller infinity such as <code>Integer.MAX_VALUE / 2</code>, or <code>long</code> distances.</p>` },
    { id: "tr-collection-trap-1", defect: "collection-trap", module: "m02", title: "Integer == at 127 and at 1000", file: "practice/drills/TrCollectionTrap1.java",
      question: `<p>Both stations sold the same number of tickets each time. What does each line print?</p>`,
      output: "true\nfalse\ntrue",
      explain: `<p><code>==</code> on <code>Integer</code> compares references. Values from -128 to 127 come from a shared cache, so 127 looks equal, while each 1000 is boxed into its own object. Compare boxed values with <code>equals</code>, or unbox them first.</p>` },
    { id: "tr-collection-trap-2", defect: "collection-trap", module: "m02", title: "remove(3) on a list of Integer", file: "practice/drills/TrCollectionTrap2.java",
      question: `<p>Predict both lists.</p>`,
      output: "[3, 1, 2]\n[1, 2]",
      explain: `<p><code>remove(3)</code> with an <code>int</code> calls <code>remove(int index)</code> and deletes the element at index 3 (the 5). To remove the value 3, pass an object: <code>remove(Integer.valueOf(3))</code>.</p>` },
    { id: "tr-collection-trap-3", defect: "collection-trap", module: "m07", title: "A comparator that subtracts", file: "practice/drills/TrCollectionTrap3.java",
      question: `<p>A comparator returns a negative number, zero or a positive number. What does this print?</p>`,
      output: "2\n-1294967296\n1",
      explain: `<p>1,500,000,000 − (−1,500,000,000) overflows and comes out negative, so the comparator claims the larger value is the smaller one, and a sort that uses it can misorder elements. <code>Integer.compare</code> (or <code>Comparator.comparingInt</code>) never overflows.</p>` },
    { id: "tr-collection-trap-4", defect: "collection-trap", module: "m05", title: "A key changed inside a HashSet", file: "practice/drills/TrCollectionTrap4.java",
      question: `<p>The route list is changed after it is added to the set. What does this print?</p>`,
      output: "false\nfalse\n1",
      explain: `<p>A <code>HashSet</code> files each element under the hash code it had when it was added. Adding <code>BPL</code> changes the list's hash code, so the set looks in the wrong place, and the original two-station list no longer equals the stored one. Never change a key while it is in a hash set or map; store an immutable copy (<code>List.copyOf</code>).</p>` },
    { id: "tr-null-pointer-1", defect: "null-pointer", module: "m02", title: "Unboxing a missing value", file: "practice/drills/TrNullPointer1.java",
      question: `<p>Train 12952 has no waitlist entry. What does this print?</p>`,
      output: "0\nNullPointerException\nnull",
      explain: `<p><code>get</code> returns <code>null</code> for a missing key. Assigning it to an <code>int</code> unboxes it and throws, while an <code>Integer</code> simply holds <code>null</code>. Use <code>getOrDefault</code>, or check for <code>null</code> before unboxing.</p>` },
    { id: "tr-null-pointer-2", defect: "null-pointer", module: "m10", title: "A reversal that loses the rest of the train", file: "practice/drills/TrNullPointer2.java",
      question: `<p>The method should reverse the list 1 → 2 → 3. What does this print?</p>`,
      output: "1",
      explain: `<p><code>cur.next = prev</code> runs before the old <code>next</code> is saved, so <code>cur = cur.next</code> moves to <code>prev</code> (null) and the loop ends after one coach. Save it first: <code>Coach next = cur.next;</code>, then relink, then <code>cur = next</code>.</p>` },
    { id: "tr-visited-1", defect: "visited", module: "m18", title: "Marking when taken out or when queued", file: "practice/drills/TrVisited1.java",
      question: `<p>Both BFS versions explore the same diamond-shaped network. How many times does each add a station to the queue?</p>`,
      output: "5\n4",
      explain: `<p>Marking a station only when it is taken out lets station 3 be queued twice, once from 1 and once from 2. Marking it when it is queued adds each station exactly once. On a dense graph the first version can hold O(m) queue entries instead of O(n).</p>` },
    { id: "tr-recursion-1", defect: "recursion", module: "m04", title: "Base cases for counting climbs", file: "practice/drills/TrRecursion1.java",
      question: `<p>The comment says what <code>ways(n)</code> should count. What does this print?</p>`,
      output: "1\n1\n3",
      explain: `<p>There is one way to climb 0 steps (do nothing), but <code>return n</code> gives 0 for n = 0. Every larger answer inherits the error: <code>ways(2)</code> should be 2 and <code>ways(4)</code> should be 5. Use <code>if (n &lt;= 1) return 1;</code>.</p>` },
    { id: "tr-recursion-2", defect: "recursion", module: "m14", title: "Recursive calls whose answers are thrown away", file: "practice/drills/TrRecursion2.java",
      question: `<p>The five stops have footfall 7, 3, 1, 9 and 8. What does this print?</p>`,
      output: "1\n0\n0",
      explain: `<p>The two recursive calls run, but their results are discarded, so each call reports only whether its own stop counts. The first call should give 3 (7, 9 and 8). Add the children's answers: <code>count += countAbove(s.left(), limit) + countAbove(s.right(), limit)</code>.</p>` },
    { id: "tr-greedy-1", defect: "greedy", module: "m21", title: "The largest token first", file: "practice/drills/TrGreedy1.java",
      question: `<p>Tokens are worth 4, 3 and 1. Each line prints the greedy count and then the DP count. Predict both lines.</p>`,
      output: "3 2\n2 2",
      explain: `<p>For 6, greedy takes 4 + 1 + 1 (three tokens), but 3 + 3 needs only two. For 8 both find 4 + 4. Largest-first is safe only for some token systems; without a proof, use the DP over amounts.</p>` },
    { id: "tr-greedy-2", defect: "greedy", module: "m13", title: "Which end to sort trips by", file: "practice/drills/TrGreedy2.java",
      question: `<p>One rake runs trips that may not overlap. What do the two orders give?</p>`,
      output: "1\n3",
      explain: `<p>Sorted by start, the long trip [1, 10) is taken first and blocks every other trip. Sorted by end, each choice leaves the most time for the rest: the exchange argument shows that the trip that ends first can always replace the first trip of an optimal plan.</p>` },
    { id: "tr-modulo-1", defect: "modulo", module: "m02", title: "% and / with negative numbers", file: "practice/drills/TrModulo1.java",
      question: `<p>Predict all five lines.</p>`,
      output: "-1\n2\n-3\n-4\n6.0",
      explain: `<p>Java's <code>%</code> keeps the sign of the dividend and <code>/</code> rounds towards zero, so -7 % 3 is -1 and -7 / 2 is -3. <code>Math.floorMod</code> and <code>Math.floorDiv</code> round down instead. In the last line <code>7 / 2</code> is integer division (3) before the multiplication by 2.0.</p>` },
    { id: "tr-modulo-2", defect: "modulo", module: "m26", title: "Subtracting two values kept modulo M", file: "practice/drills/TrModulo2.java",
      question: `<p>Two prefix counts are stored modulo 10⁹ + 7. What does each line print?</p>`,
      output: "-999999994\n13\n13",
      explain: `<p>The difference of two reduced values can be negative, and <code>%</code> keeps it negative. Add the modulus before reducing, or use <code>Math.floorMod</code>, to get the true residue, 13.</p>` },
    { id: "tr-too-slow-1", defect: "too-slow", module: "m03", title: "Counting the work of three loop shapes", file: "practice/drills/TrTooSlow1.java",
      question: `<p>Each counter goes up by one per inner iteration, with n = 16. What does this print?</p>`,
      output: "136 64 50",
      explain: `<p>The first pair of loops does n(n + 1)/2 steps, O(n²). The second runs log₂ n = 4 outer rounds of n steps, O(n log n). The third does n/1 + n/2 + … + n/n steps, a harmonic sum, also O(n log n). At n = 2·10⁵ the first is 2·10¹⁰ steps, far beyond a time limit.</p>` },
    { id: "tr-io-1", defect: "io", module: "m02", title: "nextInt, then nextLine", file: "practice/drills/TrIo1.java",
      question: `<p>The input holds a count and then one train name per line. What does this print?</p>`,
      output: "[]\n[Delhi Mail]",
      explain: `<p><code>nextInt</code> reads 2 but leaves the end of that line unread, so the first <code>nextLine</code> returns the empty rest of it, and only one name is read. Call <code>nextLine()</code> once after the number, or read whole lines and parse them.</p>` },
    { id: "tr-io-2", defect: "io", module: "m09", title: "Splitting on one space", file: "practice/drills/TrIo2.java",
      question: `<p>The line has leading, repeated and trailing spaces. Predict the three counts.</p>`,
      output: "6\n2\n2",
      explain: `<p><code>split(" ")</code> makes an empty string at the start and between every two adjacent spaces (only trailing empty strings are dropped), giving 6 parts. Trim and split on <code>"\\\\s+"</code>, or use a <code>StringTokenizer</code>, to get the 2 train numbers.</p>` },
    { id: "tr-other-1", defect: "other", module: "m02", title: "Floating-point equality and rounding", file: "practice/drills/TrOther1.java",
      question: `<p>Predict all four lines.</p>`,
      output: "false\n0.30000000000000004\ntrue\n-2",
      explain: `<p>0.1 and 0.2 have no exact binary form, so their sum is slightly above 0.3. Compare doubles with a tolerance, or keep money in whole paise as a <code>long</code>. <code>Math.round</code> rounds halves up, towards positive infinity, so -2.5 becomes -2.</p>` },
    { id: "tr-other-2", defect: "other", module: "m02", title: "char plus int", file: "practice/drills/TrOther2.java",
      question: `<p>Predict all four lines.</p>`,
      output: "68\nB2\n68!\nC",
      explain: `<p><code>char + int</code> is numeric addition ('B' is 66). Evaluation runs from left to right, so a <code>String</code> must come first to get concatenation: <code>"" + coach + number</code> gives B2, while <code>coach + number + "!"</code> adds the numbers first. Casting <code>coach + 1</code> back to <code>char</code> gives the next letter.</p>` }
  ],

  findBug: [
    { id: "fb-contract-1", defect: "contract", module: "m05", title: "PNRs once each, in booking order", file: "practice/banks/drills/FbContract1.java", bugLine: 3,
      code: `// Return the PNRs in booking order, each one once.
static List<String> uniqueInOrder(List<String> pnrs) {
    Set<String> seen = new HashSet<>();
    seen.addAll(pnrs);
    return new ArrayList<>(seen);
}`,
      input: "uniqueInOrder([8812, 1043, 8812, 5521])",
      expected: "[8812, 1043, 5521]",
      observed: "[5521, 1043, 8812]",
      fix: `Set<String> seen = new LinkedHashSet<>();`,
      explain: `<p>A <code>HashSet</code> keeps no order, so the PNRs come back in hash order. The contract asks for booking order: a <code>LinkedHashSet</code> keeps insertion order with the same O(1) operations.</p>` },
    { id: "fb-contract-2", defect: "contract", module: "m13", title: "Merging blocks that touch", file: "practice/banks/drills/FbContract2.java", bugLine: 8,
      code: `// Blocks are closed intervals [start, end]: blocks that overlap or touch become one block.
static List<int[]> merge(int[][] blocks) {
    int[][] b = blocks.clone();
    Arrays.sort(b, Comparator.comparingInt(x -> x[0]));
    List<int[]> out = new ArrayList<>();
    for (int[] cur : b) {
        int[] last = out.isEmpty() ? null : out.get(out.size() - 1);
        if (last != null && cur[0] < last[1]) last[1] = Math.max(last[1], cur[1]);
        else out.add(new int[]{cur[0], cur[1]});
    }
    return out;
}`,
      input: "merge([[3, 5], [1, 3], [7, 8]])",
      expected: "[[1, 5], [7, 8]]",
      observed: "[[1, 3], [3, 5], [7, 8]]",
      fix: `if (last != null && cur[0] <= last[1]) last[1] = Math.max(last[1], cur[1]);`,
      explain: `<p>The blocks are closed intervals, so [1, 3] and [3, 5] share minute 3 and must merge. <code>cur[0] &lt; last[1]</code> keeps touching blocks apart; use <code>&lt;=</code>. Half-open intervals would need <code>&lt;</code>, so check which kind the statement uses.</p>` },
    { id: "fb-contract-3", defect: "contract", module: "m16", title: "A whole name or only a prefix in a trie", file: "practice/banks/drills/FbContract3.java", bugLine: 9,
      code: `// class Node { final Node[] next = new Node[26]; boolean end; }
// Is this exact station name stored in the trie?
static boolean contains(Node root, String name) {
    Node cur = root;
    for (char c : name.toCharArray()) {
        cur = cur.next[c - 'a'];
        if (cur == null) return false;
    }
    return cur != null;
}`,
      input: "stored \"kota\" and \"kottayam\"; contains(root, \"kott\")",
      expected: "false",
      observed: "true",
      fix: `return cur.end;`,
      explain: `<p>Reaching the node for the last letter only proves that some stored name starts with "kott". An exact match needs the end-of-word flag on that node: <code>return cur.end;</code>.</p>` },
    { id: "fb-constraint-1", defect: "constraint", module: "m09", title: "Letter counts with capital letters", file: "practice/banks/drills/FbConstraint1.java", bugLine: 4,
      code: `// Names may mix upper- and lower-case letters; case does not matter.
static int[] letterCounts(String name) {
    int[] count = new int[26];
    for (char c : name.toCharArray()) count[c - 'a']++;
    return count;
}

static boolean sameLetters(String a, String b) {
    return Arrays.equals(letterCounts(a), letterCounts(b));
}`,
      input: "sameLetters(\"Rewa\", \"Ware\")",
      expected: "true",
      observed: "ArrayIndexOutOfBoundsException: Index -15 out of bounds for length 26",
      fix: `for (char c : name.toCharArray()) count[Character.toLowerCase(c) - 'a']++;`,
      explain: `<p>The constraint says names mix upper- and lower-case letters, but <code>c - 'a'</code> assumes lower case: 'R' − 'a' is −15. Fold the case with <code>Character.toLowerCase</code> first (or count over 128 ASCII slots).</p>` },
    { id: "fb-wrong-technique-1", defect: "wrong-technique", module: "m20", title: "Plain BFS on tracks with fares", file: "practice/banks/drills/FbWrongTechnique1.java", bugLine: 5,
      code: `// Cheapest total fare from src to every station; every fare is positive. adj.get(u) holds {v, fare}.
static int[] cheapest(List<List<int[]>> adj, int src) {
    int[] best = new int[adj.size()];
    Arrays.fill(best, -1);
    Queue<int[]> q = new ArrayDeque<>();
    q.add(new int[]{src, 0});
    while (!q.isEmpty()) {
        int[] cur = q.poll();
        if (best[cur[0]] != -1) continue;
        best[cur[0]] = cur[1];
        for (int[] e : adj.get(cur[0]))
            if (best[e[0]] == -1) q.add(new int[]{e[0], cur[1] + e[1]});
    }
    return best;
}`,
      input: "fares 0->1 = 10, 0->2 = 1, 2->1 = 2; cheapest(adj, 0)",
      expected: "[0, 3, 1]",
      observed: "[0, 10, 1]",
      fix: `Queue<int[]> q = new PriorityQueue<>(Comparator.comparingInt(x -> x[1]));`,
      explain: `<p>A FIFO queue settles stations in hop order, so station 1 is fixed at 10 by the direct track before the cheaper route 0 → 2 → 1 (fare 3) is seen. When positive weights differ, always take the cheapest pending entry: Dijkstra with a priority queue.</p>` },
    { id: "fb-off-by-one-1", defect: "off-by-one", module: "m06", title: "The length of a window", file: "practice/banks/drills/FbOffByOne1.java", bugLine: 7,
      code: `// Longest run of consecutive days whose total load is at most the budget (loads are non-negative).
static int longestWithin(int[] load, int budget) {
    int left = 0, sum = 0, best = 0;
    for (int right = 0; right < load.length; right++) {
        sum += load[right];
        while (sum > budget) sum -= load[left++];
        best = Math.max(best, right - left);
    }
    return best;
}`,
      input: "longestWithin([2, 1, 1, 3, 1], 4)",
      expected: "3",
      observed: "2",
      fix: `best = Math.max(best, right - left + 1);`,
      explain: `<p>The window <code>[left, right]</code> includes both ends, so it holds <code>right - left + 1</code> days. Here the days 2, 1, 1 fit the budget of 4, but the code reports 2.</p>` },
    { id: "fb-off-by-one-2", defect: "off-by-one", module: "m09", title: "The length after expanding a palindrome", file: "practice/banks/drills/FbOffByOne2.java", bugLine: 7,
      code: `// Length of the longest palindrome that grows outwards from s[i..j] (j = i or j = i + 1).
static int expand(String s, int i, int j) {
    while (i >= 0 && j < s.length() && s.charAt(i) == s.charAt(j)) {
        i--;
        j++;
    }
    return j - i + 1;
}

static int longestPalindrome(String s) {
    int best = 0;
    for (int c = 0; c < s.length(); c++)
        best = Math.max(best, Math.max(expand(s, c, c), expand(s, c, c + 1)));
    return best;
}`,
      input: "longestPalindrome(\"abaxy\")",
      expected: "3",
      observed: "5",
      fix: `return j - i - 1;`,
      explain: `<p>The loop stops one step past the palindrome on each side, so the palindrome is <code>s[i + 1 .. j - 1]</code>, of length <code>j - i - 1</code>. Adding 1 instead also counts the two characters that did not match.</p>` },
    { id: "fb-off-by-one-3", defect: "off-by-one", module: "m24", title: "A Fenwick update that stops early", file: "practice/banks/drills/FbOffByOne3.java", bugLine: 3,
      code: `// Fenwick tree over days 1..n in tree[1..n] (tree.length is n + 1).
static void add(long[] tree, int day, long x) {
    for (int i = day; i < tree.length - 1; i += i & -i) tree[i] += x;
}

static long total(long[] tree, int day) {   // the sum of days 1..day
    long s = 0;
    for (int i = day; i > 0; i -= i & -i) s += tree[i];
    return s;
}`,
      input: "n = 8; add(tree, 3, 5); add(tree, 6, 2); total(tree, 8)",
      expected: "7",
      observed: "0",
      fix: `for (int i = day; i < tree.length; i += i & -i) tree[i] += x;`,
      explain: `<p>The tree uses indices 1 to n, so n is a valid index and the loop must run while <code>i &lt; tree.length</code>. Stopping at n − 1 skips <code>tree[8]</code>, the cell that covers all eight days, so the total of days 1 to 8 reads 0.</p>` },
    { id: "fb-state-leak-1", defect: "state-leak", module: "m07", title: "Sorting the caller's array", file: "practice/banks/drills/FbStateLeak1.java", bugLine: 3,
      code: `// Report the median fare without changing the caller's booking order.
static String summary(int[] fares) {
    int[] sorted = fares;
    Arrays.sort(sorted);
    return "median " + sorted[sorted.length / 2] + ", first booking " + fares[0];
}`,
      input: "summary([450, 120, 300])",
      expected: "median 300, first booking 450",
      observed: "median 300, first booking 120",
      fix: `int[] sorted = fares.clone();`,
      explain: `<p><code>sorted = fares</code> copies the reference, not the array, so <code>Arrays.sort</code> reorders the caller's bookings and <code>fares[0]</code> becomes 120. Sort a copy: <code>fares.clone()</code>.</p>` },
    { id: "fb-state-leak-2", defect: "state-leak", module: "m22", title: "Rolling rows that share one array", file: "practice/banks/drills/FbStateLeak2.java", bugLine: 12,
      code: `// Cheapest path from the top row to the bottom row, moving down, down-left or down-right.
static int cheapestDescent(int[][] g) {
    int n = g[0].length;
    int[] prev = g[0].clone(), cur = new int[n];
    for (int r = 1; r < g.length; r++) {
        for (int c = 0; c < n; c++) {
            int best = prev[c];
            if (c > 0) best = Math.min(best, prev[c - 1]);
            if (c + 1 < n) best = Math.min(best, prev[c + 1]);
            cur[c] = best + g[r][c];
        }
        prev = cur;
    }
    int answer = Integer.MAX_VALUE;
    for (int v : prev) answer = Math.min(answer, v);
    return answer;
}`,
      input: "cheapestDescent([[0, 0, 0], [1, 9, 9], [50, 1, 50]])",
      expected: "2",
      observed: "10",
      fix: `prev = cur.clone();`,
      explain: `<p>After <code>prev = cur</code> both names refer to one array, so in the next row each <code>cur[c]</code> overwrites a value that later columns still read as the previous row. Copy the row (or swap two arrays): <code>prev = cur.clone()</code>.</p>` },
    { id: "fb-invariant-1", defect: "invariant", module: "m06", title: "Shrinking a window only once", file: "practice/banks/drills/FbInvariant1.java", bugLine: 6,
      code: `// Fewest consecutive coaches whose free seats add up to at least the group size (values positive); 0 if none.
static int fewestCoaches(int[] free, int group) {
    int left = 0, sum = 0, best = Integer.MAX_VALUE;
    for (int right = 0; right < free.length; right++) {
        sum += free[right];
        if (sum >= group) {
            best = Math.min(best, right - left + 1);
            sum -= free[left++];
        }
    }
    return best == Integer.MAX_VALUE ? 0 : best;
}`,
      input: "fewestCoaches([1, 1, 1, 7], 7)",
      expected: "1",
      observed: "4",
      fix: `while (sum >= group) {`,
      explain: `<p>A shortest-window loop must keep "after shrinking, the window is no longer valid". With <code>if</code> the left end moves at most once per step, so the window [1, 1, 1, 7] is measured but never shrunk to [7]. Shrink with <code>while</code>.</p>` },
    { id: "fb-invariant-2", defect: "invariant", module: "m08", title: "Losing the answer in a binary search", file: "practice/banks/drills/FbInvariant2.java", bugLine: 6,
      code: `// Side of the smallest square block of seats (side x side) that holds at least \`need\` passengers.
static int smallestSide(int need) {
    int lo = 1, hi = need;   // the answer is always in [lo, hi]
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if ((long) mid * mid >= need) hi = mid - 1;
        else lo = mid + 1;
    }
    return lo;
}`,
      input: "smallestSide(16)",
      expected: "4",
      observed: "3",
      fix: `if ((long) mid * mid >= need) hi = mid;`,
      explain: `<p>The comment promises that the answer stays in [lo, hi]. When <code>mid * mid &gt;= need</code>, mid itself may be the answer, so <code>hi = mid - 1</code> can drop it: for 16 the search discards 4 and returns 3. Keep it with <code>hi = mid</code>.</p>` },
    { id: "fb-invariant-3", defect: "invariant", module: "m11", title: "Equal prices in a monotonic stack", file: "practice/banks/drills/FbInvariant3.java", bugLine: 6,
      code: `// For each day: how many consecutive days, ending today, had a price no higher than today's.
static int[] span(int[] price) {
    int[] out = new int[price.length];
    Deque<Integer> stack = new ArrayDeque<>();   // indices; prices strictly decreasing from bottom to top
    for (int i = 0; i < price.length; i++) {
        while (!stack.isEmpty() && price[stack.peek()] < price[i]) stack.pop();
        out[i] = stack.isEmpty() ? i + 1 : i - stack.peek();
        stack.push(i);
    }
    return out;
}`,
      input: "span([5, 5, 3, 5])",
      expected: "[1, 2, 1, 4]",
      observed: "[1, 1, 1, 2]",
      fix: `while (!stack.isEmpty() && price[stack.peek()] <= price[i]) stack.pop();`,
      explain: `<p>A day's span includes the earlier days with an equal price, so equal prices must be popped too, which keeps the stack strictly decreasing as its comment says. With <code>&lt;</code>, an equal price stays on the stack and cuts the span short.</p>` },
    { id: "fb-invariant-4", defect: "invariant", module: "m19", title: "A union that links a non-root", file: "practice/banks/drills/FbInvariant4.java", bugLine: 11,
      code: `// Union-find over stations: each group is a tree, and find returns its root.
static int find(int[] parent, int x) {
    while (parent[x] != x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
    }
    return x;
}

static void union(int[] parent, int a, int b) {
    parent[a] = b;
}`,
      input: "4 stations; union(0, 1); union(0, 2); find(1) == find(2)?",
      expected: "true",
      observed: "false",
      fix: `parent[find(parent, a)] = find(parent, b);`,
      explain: `<p>Union must link two roots. <code>parent[a] = b</code> moves a out of its group: after the second union 0 points to 2, but 1 is still its own root, so 1 and 2 look disconnected. Link the roots: <code>parent[find(parent, a)] = find(parent, b)</code>.</p>` },
    { id: "fb-update-order-1", defect: "update-order", module: "m02", title: "A swap that overwrites before it saves", file: "practice/banks/drills/FbUpdateOrder1.java", bugLine: 6,
      code: `// Reverse the coach order in place.
static void reverse(int[] coaches) {
    for (int i = 0, j = coaches.length - 1; i < j; i++, j--) {
        int tmp = coaches[i];
        coaches[i] = coaches[j];
        coaches[j] = coaches[i];
    }
}`,
      input: "reverse([1, 2, 3, 4])",
      expected: "[4, 3, 2, 1]",
      observed: "[4, 3, 3, 4]",
      fix: `coaches[j] = tmp;`,
      explain: `<p>By the time <code>coaches[j]</code> is assigned, <code>coaches[i]</code> already holds the value from <code>j</code>, so the old value is lost and the second half mirrors the first. Write the saved value: <code>coaches[j] = tmp</code>.</p>` },
    { id: "fb-update-order-2", defect: "update-order", module: "m22", title: "The loop direction of a 0/1 knapsack", file: "practice/banks/drills/FbUpdateOrder2.java", bugLine: 5,
      code: `// Best total value of freight bundles with total weight at most cap; each bundle is loaded at most once.
static int bestLoad(int[] weight, int[] value, int cap) {
    int[] dp = new int[cap + 1];   // dp[c] = best value within capacity c, using the bundles so far
    for (int i = 0; i < weight.length; i++)
        for (int c = weight[i]; c <= cap; c++)
            dp[c] = Math.max(dp[c], dp[c - weight[i]] + value[i]);
    return dp[cap];
}`,
      input: "bestLoad(weight = [2, 3], value = [3, 4], cap = 4)",
      expected: "4",
      observed: "6",
      fix: `for (int c = cap; c >= weight[i]; c--)`,
      explain: `<p>With capacities increasing, <code>dp[c - weight[i]]</code> may already include bundle i, so one bundle is loaded twice (3 + 3 = 6). Loop the capacities downwards so that each update reads values from before bundle i.</p>` },
    { id: "fb-update-order-3", defect: "update-order", module: "m20", title: "Decrement, then test", file: "practice/banks/drills/FbUpdateOrder3.java", bugLine: 16,
      code: `// Kahn's algorithm: an order of the n jobs that respects every rule {a, b} ("a before b").
static List<Integer> order(int n, int[][] rules) {
    List<List<Integer>> after = new ArrayList<>();
    for (int i = 0; i < n; i++) after.add(new ArrayList<>());
    int[] indeg = new int[n];
    for (int[] r : rules) {
        after.get(r[0]).add(r[1]);
        indeg[r[1]]++;
    }
    Deque<Integer> ready = new ArrayDeque<>();
    for (int i = 0; i < n; i++) if (indeg[i] == 0) ready.add(i);
    List<Integer> out = new ArrayList<>();
    while (!ready.isEmpty()) {
        int u = ready.poll();
        out.add(u);
        for (int v : after.get(u)) if (indeg[v]-- == 0) ready.add(v);
    }
    return out;
}`,
      input: "order(3, [[0, 1], [1, 2]])",
      expected: "[0, 1, 2]",
      observed: "[0]",
      fix: `for (int v : after.get(u)) if (--indeg[v] == 0) ready.add(v);`,
      explain: `<p><code>indeg[v]-- == 0</code> compares the old value, so a job becomes ready only if its in-degree was already 0. Decrement first: <code>--indeg[v] == 0</code>.</p>` },
    { id: "fb-edge-case-1", defect: "edge-case", module: "m01", title: "A formation of one coach", file: "practice/banks/drills/FbEdgeCase1.java", bugLine: 3,
      code: `// Longest run of identical consecutive coach types in the formation (0 for an empty string).
static int longestRun(String coaches) {
    int best = 0, run = 1;
    for (int i = 1; i < coaches.length(); i++) {
        run = coaches.charAt(i) == coaches.charAt(i - 1) ? run + 1 : 1;
        best = Math.max(best, run);
    }
    return best;
}`,
      input: "longestRun(\"S\")",
      expected: "1",
      observed: "0",
      fix: `int best = coaches.isEmpty() ? 0 : 1, run = 1;`,
      explain: `<p>The loop starts at index 1, so a single coach never updates <code>best</code>, which stays 0. Start <code>best</code> at 1 for a non-empty string and keep 0 for an empty one.</p>` },
    { id: "fb-edge-case-2", defect: "edge-case", module: "m10", title: "Removing the head of a train", file: "practice/banks/drills/FbEdgeCase2.java", bugLine: 5,
      code: `// class Node { final int code; Node next; }
// Remove every coach with the given code from the train; return the new head.
static Node removeAll(Node head, int code) {
    Node dummy = new Node(0, head);
    Node cur = head;
    while (cur.next != null) {
        if (cur.next.code == code) cur.next = cur.next.next;
        else cur = cur.next;
    }
    return dummy.next;
}`,
      input: "removeAll([7, 7, 3], 7)",
      expected: "[3]",
      observed: "[7, 3]",
      fix: `Node cur = dummy;`,
      explain: `<p>Starting at <code>head</code> never examines the head itself, so a train that starts with code 7 keeps its first 7 (and an empty train throws). Start at the dummy node, so that every real node has a predecessor.</p>` },
    { id: "fb-overflow-1", defect: "overflow", module: "m05", title: "Prefix sums in int", file: "practice/banks/drills/FbOverflow1.java", bugLine: 3,
      code: `// Total revenue (in paise, up to 2 * 10^9 a day) of days l..r inclusive, from a prefix array.
static long rangeTotal(int[] revenue, int l, int r) {
    int[] prefix = new int[revenue.length + 1];
    for (int i = 0; i < revenue.length; i++) prefix[i + 1] = prefix[i] + revenue[i];
    return prefix[r + 1] - prefix[l];
}`,
      input: "rangeTotal([2000000000, 1500000000, 1000000000], 0, 2)",
      expected: "4500000000",
      observed: "205032704",
      fix: `long[] prefix = new long[revenue.length + 1];`,
      explain: `<p>Each day's revenue fits in an <code>int</code>, but the running total does not: 4,500,000,000 wraps to 205,032,704. Store prefix sums in <code>long</code>.</p>` },
    { id: "fb-overflow-2", defect: "overflow", module: "m26", title: "A modular product in int", file: "practice/banks/drills/FbOverflow2.java", bugLine: 6,
      code: `// base^exp modulo MOD = 1_000_000_007, by repeated squaring.
static int power(int base, int exp) {
    int result = 1;
    base %= MOD;
    while (exp > 0) {
        if ((exp & 1) == 1) result = result * base % MOD;
        base = (int) ((long) base * base % MOD);
        exp >>= 1;
    }
    return result;
}`,
      input: "power(3, 200)",
      expected: "136318165",
      observed: "-859167796",
      fix: `if ((exp & 1) == 1) result = (int) ((long) result * base % MOD);`,
      explain: `<p><code>result * base</code> multiplies two values below 10⁹ + 7 in <code>int</code>, which overflows before <code>% MOD</code> is applied. Widen first, <code>(long) result * base % MOD</code>, as the next line already does.</p>` },
    { id: "fb-overflow-3", defect: "overflow", module: "m02", title: "Math.abs of the smallest int", file: "practice/banks/drills/FbOverflow3.java", bugLine: 3,
      code: `// Which of the 10 booking servers (0..9) handles this passenger id.
static int server(String passengerId) {
    return Math.abs(passengerId.hashCode()) % 10;
}`,
      input: "server(\"polygenelubricants\")   (its hashCode() is -2147483648)",
      expected: "2",
      observed: "-8",
      fix: `return Math.floorMod(passengerId.hashCode(), 10);`,
      explain: `<p><code>Math.abs(Integer.MIN_VALUE)</code> is still negative, because +2³¹ does not fit in an <code>int</code>, so the server number comes out as −8. <code>Math.floorMod(h, 10)</code> always gives 0 to 9.</p>` },
    { id: "fb-overflow-4", defect: "overflow", module: "m02", title: "An int shift for station 40", file: "practice/banks/drills/FbOverflow4.java", bugLine: 4,
      code: `// Bitmask of the stations (numbered 0 to 59) that a season pass covers.
static long coverMask(int[] stations) {
    long mask = 0;
    for (int s : stations) mask |= 1 << s;
    return mask;
}`,
      input: "coverMask([3, 40])",
      expected: "1099511627784",
      observed: "264",
      fix: `for (int s : stations) mask |= 1L << s;`,
      explain: `<p><code>1 &lt;&lt; s</code> is an <code>int</code> shift, and Java uses only the low five bits of the distance, so <code>1 &lt;&lt; 40</code> is <code>1 &lt;&lt; 8</code>, which is 256. Shift a <code>long</code>: <code>1L &lt;&lt; s</code>.</p>` },
    { id: "fb-collection-trap-1", defect: "collection-trap", module: "m02", title: "Comparing Integer counts with !=", file: "practice/banks/drills/FbCollectionTrap1.java", bugLine: 5,
      code: `// Did two days have exactly the same number of bookings on every train?
static boolean sameCounts(Map<String, Integer> a, Map<String, Integer> b) {
    if (!a.keySet().equals(b.keySet())) return false;
    for (String train : a.keySet())
        if (a.get(train) != b.get(train)) return false;
    return true;
}`,
      input: "sameCounts({12951=300, 12952=45}, {12951=300, 12952=45})",
      expected: "true",
      observed: "false",
      fix: `if (!a.get(train).equals(b.get(train))) return false;`,
      explain: `<p>The values of a <code>Map&lt;String, Integer&gt;</code> are objects, and <code>!=</code> compares references. Counts outside -128 to 127 are separate objects, so two equal counts of 300 look different. Use <code>equals</code> (or <code>Objects.equals</code> when a value may be null).</p>` },
    { id: "fb-collection-trap-2", defect: "collection-trap", module: "m12", title: "Reading a heap in iteration order", file: "practice/banks/drills/FbCollectionTrap2.java", bugLine: 8,
      code: `// The k cheapest fares, in increasing order.
static List<Integer> cheapest(int[] fares, int k) {
    PriorityQueue<Integer> heap = new PriorityQueue<>(Comparator.reverseOrder());   // the k kept, largest on top
    for (int f : fares) {
        heap.offer(f);
        if (heap.size() > k) heap.poll();
    }
    return new ArrayList<>(heap);
}`,
      input: "cheapest([900, 450, 700, 120, 800], 3)",
      expected: "[120, 450, 700]",
      observed: "[700, 450, 120]",
      fix: `return heap.stream().sorted().toList();`,
      explain: `<p>A <code>PriorityQueue</code> only guarantees that its head is the extreme value; iteration walks its internal array, which is not sorted. Sort the k values (or poll them all) before returning.</p>` },
    { id: "fb-collection-trap-3", defect: "collection-trap", module: "m10", title: "A LinkedHashMap in insertion order", file: "practice/banks/drills/FbCollectionTrap3.java", bugLine: 3,
      code: `// A fare cache that evicts the least recently used route once it holds more than \`capacity\` routes.
static Map<String, Integer> fareCache(int capacity) {
    return new LinkedHashMap<String, Integer>(16, 0.75f, false) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Integer> eldest) {
            return size() > capacity;
        }
    };
}`,
      input: "capacity 2; put NDLS-BCT, put NDLS-HWH, get NDLS-BCT, put NDLS-MAS; the routes kept",
      expected: "[NDLS-BCT, NDLS-MAS]",
      observed: "[NDLS-HWH, NDLS-MAS]",
      fix: `return new LinkedHashMap<String, Integer>(16, 0.75f, true) {`,
      explain: `<p>With <code>accessOrder</code> set to <code>false</code> the map keeps insertion order, so <code>get</code> does not refresh NDLS-BCT and it is evicted first. Pass <code>true</code>, so that every access moves the entry to the end.</p>` },
    { id: "fb-null-pointer-1", defect: "null-pointer", module: "m10", title: "Merging until both lists end", file: "practice/banks/drills/FbNullPointer1.java", bugLine: 5,
      code: `// class Node { final int minute; Node next; }
// Merge two sorted lists of arrival minutes into one sorted list.
static Node merge(Node a, Node b) {
    Node dummy = new Node(0, null), tail = dummy;
    while (a != null || b != null) {
        if (a.minute <= b.minute) { tail.next = a; a = a.next; }
        else { tail.next = b; b = b.next; }
        tail = tail.next;
    }
    tail.next = a != null ? a : b;
    return dummy.next;
}`,
      input: "merge([540, 600], [570])",
      expected: "[540, 570, 600]",
      observed: "NullPointerException",
      fix: `while (a != null && b != null) {`,
      explain: `<p>With <code>||</code> the loop goes on after one list is used up and then reads <code>a.minute</code> or <code>b.minute</code> on null. Loop while both are non-null; the line after the loop already attaches the rest.</p>` },
    { id: "fb-null-pointer-2", defect: "null-pointer", module: "m15", title: "A missing child in a BST search", file: "practice/banks/drills/FbNullPointer2.java", bugLine: 4,
      code: `// record Node(int fare, Node left, Node right) {}
// Is this fare stored in the binary search tree?
static boolean contains(Node node, int fare) {
    if (node.left() == null && node.right() == null) return node.fare() == fare;
    if (node.fare() == fare) return true;
    return contains(fare < node.fare() ? node.left() : node.right(), fare);
}`,
      input: "the tree 500 (left child 300, no right child); contains(root, 700)",
      expected: "false",
      observed: "NullPointerException",
      fix: `if (node == null) return false;`,
      explain: `<p>The leaf test does not cover a node with one child: searching right from 500 reaches <code>null</code> and calls a method on it. Test for <code>null</code> first; the leaf case is then not needed at all.</p>` },
    { id: "fb-visited-1", defect: "visited", module: "m18", title: "Marking a station when it leaves the queue", file: "practice/banks/drills/FbVisited1.java", bugLine: 9,
      code: `// Fewest hops from src to every station (every hop counts 1).
static int[] hops(List<List<Integer>> adj, int src) {
    int[] dist = new int[adj.size()];
    boolean[] seen = new boolean[adj.size()];
    Deque<Integer> q = new ArrayDeque<>(List.of(src));
    seen[src] = true;
    while (!q.isEmpty()) {
        int u = q.poll();
        seen[u] = true;
        for (int v : adj.get(u)) {
            if (seen[v]) continue;
            dist[v] = dist[u] + 1;
            q.add(v);
        }
    }
    return dist;
}`,
      input: "a triangle 0-1, 0-2, 1-2; hops(adj, 0)",
      expected: "[0, 1, 1]",
      observed: "[0, 1, 2]",
      fix: `// no "seen[u] = true" here: mark each station when it is queued
for (int v : adj.get(u)) {
    if (seen[v]) continue;
    seen[v] = true;
    dist[v] = dist[u] + 1;
    q.add(v);
}`,
      explain: `<p>Station 2 is queued from 0 but not marked, so when 1 is processed it still looks unseen and its distance is overwritten with 2. Mark each station when it is queued, so that its first distance, the shortest, is final.</p>` },
    { id: "fb-recursion-1", defect: "recursion", module: "m14", title: "A subtree size that ignores the children", file: "practice/banks/drills/FbRecursion1.java", bugLine: 5,
      code: `// record Zone(String name, List<Zone> children) {}
// Number of zones in this zone's subtree, the zone itself included.
static int size(Zone z) {
    int total = 1;
    for (Zone child : z.children()) size(child);
    return total;
}`,
      input: "size(North), where North has Delhi (with Delhi Cantt), Ambala and Firozpur below it",
      expected: "5",
      observed: "1",
      fix: `for (Zone child : z.children()) total += size(child);`,
      explain: `<p>The recursive calls run, but their results are dropped, so every call returns 1. Add each child's size: <code>total += size(child)</code>.</p>` },
    { id: "fb-recursion-2", defect: "recursion", module: "m14", title: "The null base case of a route sum", file: "practice/banks/drills/FbRecursion2.java", bugLine: 4,
      code: `// record Node(int fare, Node left, Node right) {}
// Is there a root-to-leaf route whose fares add up exactly to the target?
static boolean hasRoute(Node n, int target) {
    if (n == null) return target == 0;
    int rest = target - n.fare();
    if (n.left() == null && n.right() == null) return rest == 0;
    return hasRoute(n.left(), rest) || hasRoute(n.right(), rest);
}`,
      input: "the tree 5 (left child 3, no right child); hasRoute(root, 5)",
      expected: "false",
      observed: "true",
      fix: `if (n == null) return false;`,
      explain: `<p>Treating an empty child as "a route that ends here" lets 5 count as a root-to-leaf route through the missing right child. Only leaves end a route: return <code>false</code> for null and test the sum at the leaves.</p>` },
    { id: "fb-recursion-3", defect: "recursion", module: "m17", title: "Choosing from the wrong start", file: "practice/banks/drills/FbRecursion3.java", bugLine: 9,
      code: `// Every way to choose k of the stations 0..n-1, each choice in increasing order.
static void choose(int n, int k, int start, List<Integer> path, List<List<Integer>> out) {
    if (path.size() == k) {
        out.add(new ArrayList<>(path));
        return;
    }
    for (int j = start; j < n; j++) {
        path.add(j);
        choose(n, k, start + 1, path, out);
        path.remove(path.size() - 1);
    }
}`,
      input: "choose(3, 2, 0, [], out); print out",
      expected: "[[0, 1], [0, 2], [1, 2]]",
      observed: "[[0, 1], [0, 2], [1, 1], [1, 2], [2, 1], [2, 2]]",
      fix: `choose(n, k, j + 1, path, out);`,
      explain: `<p>The next choice must come after the one just made, so the recursive call needs <code>j + 1</code>. With <code>start + 1</code>, a later station can be followed by an earlier one or by itself, giving [1, 1] and [2, 1].</p>` },
    { id: "fb-greedy-1", defect: "greedy", module: "m21", title: "Serving the longest job first", file: "practice/banks/drills/FbGreedy1.java", bugLine: 7,
      code: `// One clerk serves the waiting passengers one at a time. Choose the order that makes
// the sum of everyone's waiting time (before their own service starts) as small as possible.
static long totalWait(int[] serviceMinutes) {
    int[] s = serviceMinutes.clone();
    Arrays.sort(s);
    long clock = 0, total = 0;
    for (int i = s.length - 1; i >= 0; i--) {
        total += clock;
        clock += s[i];
    }
    return total;
}`,
      input: "totalWait([5, 1, 3])",
      expected: "5",
      observed: "13",
      fix: `for (int i = 0; i < s.length; i++) {`,
      explain: `<p>Each service time is added to the wait of everyone served after it, so long services should come last. Shortest first is optimal: swapping any adjacent pair that is out of order lowers the total, which is the exchange argument.</p>` },
    { id: "fb-modulo-1", defect: "modulo", module: "m02", title: "A weekday before Monday", file: "practice/banks/drills/FbModulo1.java", bugLine: 4,
      code: `// static final String[] DAYS = {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"};
// The weekday \`shift\` days after \`today\` (0 = Mon, 6 = Sun); shift may be negative.
static String dayAfter(int today, int shift) {
    return DAYS[(today + shift) % 7];
}`,
      input: "dayAfter(1, -3)",
      expected: "Sat",
      observed: "ArrayIndexOutOfBoundsException: Index -2 out of bounds for length 7",
      fix: `return DAYS[Math.floorMod(today + shift, 7)];`,
      explain: `<p>Java's <code>%</code> keeps the sign of the dividend, so (1 − 3) % 7 is −2, which is not a valid index. <code>Math.floorMod</code> returns 0 to 6 for any shift.</p>` },
    { id: "fb-modulo-2", defect: "modulo", module: "m02", title: "A ceiling after integer division", file: "practice/banks/drills/FbModulo2.java", bugLine: 3,
      code: `// Coaches needed for all the passengers, at 72 seats per coach.
static int coachesNeeded(int passengers) {
    return (int) Math.ceil(passengers / 72);
}`,
      input: "coachesNeeded(150)",
      expected: "3",
      observed: "2",
      fix: `return (passengers + 71) / 72;`,
      explain: `<p><code>passengers / 72</code> is integer division, so 150 / 72 is already 2 before <code>Math.ceil</code> sees it. Use the integer ceiling <code>(passengers + 71) / 72</code>.</p>` },
    { id: "fb-too-slow-1", defect: "too-slow", module: "m03", title: "List.contains in a loop", file: "practice/banks/drills/FbTooSlow1.java", bugLine: 3,
      code: `// Number of different PNRs in the day's log (up to 200 000 entries, time limit 2 seconds).
static int distinct(String[] pnrs) {
    List<String> seen = new ArrayList<>();
    for (String p : pnrs) if (!seen.contains(p)) seen.add(p);
    return seen.size();
}`,
      input: "distinct(pnrs) with 200 000 different PNRs, P0000000 to P0199999",
      expected: "200000",
      observed: "still running after 2 s (time limit exceeded)",
      fix: `Set<String> seen = new HashSet<>();`,
      explain: `<p><code>ArrayList.contains</code> scans the list, so the loop makes about n²/2 = 2·10¹⁰ comparisons for 200,000 PNRs. A <code>HashSet</code> makes each check O(1) on average, O(n) in total.</p>` },
    { id: "fb-too-slow-2", defect: "too-slow", module: "m26", title: "Trial division up to n", file: "practice/banks/drills/FbTooSlow2.java", bugLine: 4,
      code: `// Is the ticket serial number (up to 10^12) prime? Time limit 2 seconds.
static boolean isPrime(long n) {
    if (n < 2) return false;
    for (long d = 2; d < n; d++)
        if (n % d == 0) return false;
    return true;
}`,
      input: "isPrime(999999999989)",
      expected: "true",
      observed: "still running after 2 s (time limit exceeded)",
      fix: `for (long d = 2; d * d <= n; d++)`,
      explain: `<p>A composite n always has a divisor no larger than √n, so testing up to √n (10⁶ steps here) is enough. Looping all the way to n takes about 10¹² steps for this prime.</p>` },
    { id: "fb-io-1", defect: "io", module: "m02", title: "Splitting on a single space", file: "practice/banks/drills/FbIo1.java", bugLine: 3,
      code: `// One input line holds two whole numbers, separated by spaces: coaches and seats per coach.
static int totalSeats(String line) {
    String[] parts = line.split(" ");
    return Integer.parseInt(parts[0]) * Integer.parseInt(parts[1]);
}`,
      input: "totalSeats(\"18  72\")   (two spaces)",
      expected: "1296",
      observed: "NumberFormatException: For input string: \"\"",
      fix: `String[] parts = line.trim().split("\\\\s+");`,
      explain: `<p><code>split(" ")</code> makes an empty token between two adjacent spaces, and <code>parseInt("")</code> throws. Trim and split on runs of whitespace, or read the numbers with a tokenizer.</p>` },
    { id: "fb-io-2", defect: "io", module: "m02", title: "Printing a double as it is", file: "practice/banks/drills/FbIo2.java", bugLine: 6,
      code: `// The output line: the word "average", a space, then the average fare with exactly two decimals.
static String averageLine(int[] fares) {
    long total = 0;
    for (int f : fares) total += f;
    double avg = (double) total / fares.length;
    return "average " + avg;
}`,
      input: "averageLine([100, 100, 170])",
      expected: "average 123.33",
      observed: "average 123.33333333333333",
      fix: `return String.format(Locale.ROOT, "average %.2f", avg);`,
      explain: `<p>Concatenation prints every digit of the double, but the format asks for exactly two decimals. Format it: <code>String.format(Locale.ROOT, "average %.2f", avg)</code>; <code>Locale.ROOT</code> keeps the decimal point a dot on any machine.</p>` },
    { id: "fb-other-1", defect: "other", module: "m05", title: "Joining two codes into one key", file: "practice/banks/drills/FbOther1.java", bugLine: 4,
      code: `// How many different (from, to) journeys are in the log? Station codes have 1 to 4 letters.
static int differentJourneys(String[][] journeys) {
    Set<String> seen = new HashSet<>();
    for (String[] j : journeys) seen.add(j[0] + j[1]);
    return seen.size();
}`,
      input: "differentJourneys([[AB, C], [A, BC], [AB, C]])",
      expected: "2",
      observed: "1",
      fix: `for (String[] j : journeys) seen.add(j[0] + "|" + j[1]);`,
      explain: `<p>Joining without a separator makes different pairs collide: "AB" + "C" and "A" + "BC" are both "ABC". Use a separator that cannot appear in a code, or a record such as <code>Journey(from, to)</code> as the key.</p>` }
  ]
};
