// Module 19 · Union-find: module-level content. The lessons live in m19-l1.js … m19-l3.js next to
// this file. Lab outputs were recorded with Java 21.0.13 on the harness files the build writes to
// labs/m19/P0721/ (P0721.java and StressP0721.java) and on labs/m19/OrderMatters.java.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const term = s => `<pre><code class="language-text">${esc(s)}</code></pre>`;
const java = s => `<pre><code>${esc(s)}</code></pre>`;

const STUB_RUN = `$ java --source 21 P0721.java
DSA Mastery in Java · P0721 Accounts Merge · suite s1uy5zg4
Java 21.0.13.1 · 16 tests

FAIL  #1   visible      2.4 ms  two accounts share an email
      input:    accounts = [["Asha","asha@rs.in","ak@rs.in"],["Ravi","ravi@rs.in"],["Asha","ak@rs.in","asha.k@mail.in"]]
      expected: [["Asha","ak@rs.in","asha.k@mail.in","asha@rs.in"],["Ravi","ravi@rs.in"]]
      actual:   []
FAIL  #2   visible      0.1 ms  the same name, but no shared email
      input:    accounts = [["Dev","dev1@rs.in"],["Dev","dev2@rs.in"]]
      expected: [["Dev","dev1@rs.in"],["Dev","dev2@rs.in"]]
      actual:   []
...
FAIL  #14  perf         0.6 ms  1000 accounts of 9 emails, 300 people
FAIL  #15  perf         0.5 ms  1000 accounts in one chain (one person, 8001 emails)
FAIL  #16  perf         0.4 ms  1000 accounts, no shared emails

16 of 16 tests did not pass.
Paste this line into the course page:
RESULT P0721 s1uy5zg4 0/16 0000000000000000 1tzfeil`;
const GOOD_RUN = `$ java --source 21 P0721.java
DSA Mastery in Java · P0721 Accounts Merge · suite s1uy5zg4
Java 21.0.13.1 · 16 tests

PASS  #1   visible      2.6 ms  two accounts share an email
PASS  #2   visible      0.3 ms  the same name, but no shared email
PASS  #3   visible      0.1 ms  the last account links the first two
PASS  #4   visible      0.1 ms  a chain of shared emails
PASS  #5   hidden       0.1 ms  one account with one email
PASS  #6   hidden       0.2 ms  an email listed twice in one account
PASS  #7   hidden       0.1 ms  two identical accounts
PASS  #8   hidden       0.1 ms  the shared email appears once
PASS  #9   hidden       0.1 ms  digits and capitals sort before lower-case letters
PASS  #10  hidden       0.1 ms  one account joins four others
PASS  #11  hidden       0.1 ms  two people with the same name, two accounts each
PASS  #12  hidden       0.1 ms  two names, one of them split
PASS  #13  hidden       0.1 ms  each account shares one email with the next
PASS  #14  perf         8.6 ms  1000 accounts of 9 emails, 300 people
PASS  #15  perf         7.3 ms  1000 accounts in one chain (one person, 8001 emails)
PASS  #16  perf         8.1 ms  1000 accounts, no shared emails

All tests passed.
Paste this line into the course page:
RESULT P0721 s1uy5zg4 16/16 1111111111111111 1itts19

$ java --source 21 StressP0721.java 721 400
Stress test P0721 · seed 721 · 400 random inputs
No difference found in 400 random inputs.
STRESS PASS P0721 400 seed 721`;
const BUG_RUN = `$ java --source 21 P0721.java
DSA Mastery in Java · P0721 Accounts Merge · suite s1uy5zg4
Java 21.0.13.1 · 16 tests

PASS  #1   visible      4.1 ms  two accounts share an email
PASS  #2   visible      0.3 ms  the same name, but no shared email
FAIL  #3   visible      0.2 ms  the last account links the first two
      input:    accounts = [["Kiran","k1@rs.in"],["Kiran","k2@rs.in"],["Kiran","k2@rs.in","k1@rs.in"]]
      expected: [["Kiran","k1@rs.in","k2@rs.in"]]
      actual:   [["Kiran","k1@rs.in"],["Kiran","k2@rs.in"]]
FAIL  #4   visible      0.2 ms  a chain of shared emails
      input:    accounts = [["Meera","m1@rs.in","m2@rs.in"],["Meera","m3@rs.in","m4@rs.in"],["Meera","m4@rs.in","m2@rs.in"],["Neha","neha@rs.in"]]
      expected: [["Meera","m1@rs.in","m2@rs.in","m3@rs.in","m4@rs.in"],["Neha","neha@rs.in"]]
      actual:   [["Meera","m1@rs.in","m2@rs.in"],["Meera","m3@rs.in","m4@rs.in"],["Neha","neha@rs.in"]]
PASS  #5   hidden       0.2 ms  one account with one email
PASS  #6   hidden       0.2 ms  an email listed twice in one account
PASS  #7   hidden       0.2 ms  two identical accounts
PASS  #8   hidden       0.2 ms  the shared email appears once
PASS  #9   hidden       0.2 ms  digits and capitals sort before lower-case letters
FAIL  #10  hidden       0.2 ms  one account joins four others
      input:    accounts = [["Ira","i1@x.in"],["Ira","i2@x.in"],["Ira","i3@x.in"],["Ira","i4@x.in"],["Ira","i1@x.in","i2@x.in","i3@x.in","i4@x.in"]]
      expected: [["Ira","i1@x.in","i2@x.in","i3@x.in","i4@x.in"]]
      actual:   [["Ira","i1@x.in"],["Ira","i2@x.in"],["Ira","i3@x.in"],["Ira","i4@x.in"]]
PASS  #11  hidden       0.1 ms  two people with the same name, two accounts each
PASS  #12  hidden       0.2 ms  two names, one of them split
PASS  #13  hidden       0.2 ms  each account shares one email with the next
FAIL  #14  perf         9.0 ms  1000 accounts of 9 emails, 300 people
FAIL  #15  perf         8.7 ms  1000 accounts in one chain (one person, 8001 emails)
PASS  #16  perf         3.8 ms  1000 accounts, no shared emails

5 of 16 tests did not pass.
Paste this line into the course page:
RESULT P0721 s1uy5zg4 11/16 1100111110111001 0fj0hou

$ java --source 21 StressP0721.java 721 400
Stress test P0721 · seed 721 · 400 random inputs

Mismatch on trial 99:
  input:        accounts = [["Asha","p0e3@rs.in","p0e0@rs.in"],["Asha","p0e1@rs.in"],["Asha","p0e3@rs.in","p0e1@rs.in","p0e2@rs.in"]]
  brute force:  [["Asha","p0e0@rs.in","p0e1@rs.in","p0e2@rs.in","p0e3@rs.in"]]
  your answer:  [["Asha","p0e0@rs.in","p0e3@rs.in"],["Asha","p0e1@rs.in","p0e2@rs.in"]]
Reproduce it with:  java --source 21 StressP0721.java 721 99
STRESS FAIL P0721 trial 99 seed 721`;
const ORDER_RUN = `$ java --source 21 OrderMatters.java
People found in Kiran's accounts A = [k1], B = [k2], C = [k2, k1], in every order:
  ABC: union-find finds 1, first group finds 2  <- wrong
  ACB: union-find finds 1, first group finds 1
  BAC: union-find finds 1, first group finds 2  <- wrong
  BCA: union-find finds 1, first group finds 1
  CAB: union-find finds 1, first group finds 1
  CBA: union-find finds 1, first group finds 1
1000 random orders of 40 accounts (seed 19), 19 people:
  union-find gave the same people in 1000 orders
  merges == accounts - people in 1000 orders
  first group was wrong in 758 orders`;

const BUG_LINE = "parent[b] = a;                     // planted: links the two accounts, not their roots";

export default {
  id: "m19",

  intro: `<p>Union-find answers one question very fast: are these two things in the same group yet? It needs two <code>int</code> arrays and a few lines written with care, and it lets the groups grow one link at a time. This module comes straight after graph traversal because it is the second way to find components, and just before spanning trees because Kruskal's algorithm (lesson 20.5) is a union-find loop over sorted edges. It builds on components and undirected cycle checks from lessons 18.2 and 18.6, on amortised analysis from lesson 3.4, and on <code>HashMap</code> from module 5 for turning strings into ids.</p>
<p>Lesson 19.1 builds the structure from scratch: a parent array, union by size, path compression, and exact counts of what each optimisation saves, ending with the near-constant amortised cost. Lesson 19.2 models five connectivity problems (provinces, the redundant edge, merging accounts, equality equations and the smallest string with swaps) and says when a BFS or DFS is the simpler tool. Lesson 19.3 adds links in sorted order to find the smallest limit that connects two places, counts groups as links arrive and keeps data at the roots. The practice session runs <a href="#/problem/P0721">Accounts Merge</a> on the full time ladder, then <a href="#/problem/RS17">Line Closures</a>, a Rail Saathi problem in which segments close and the group count must follow. The lab runs Accounts Merge end to end on your machine, plants a root-linking bug for the harness and the stress test to catch, and shows why an order-dependent shortcut cannot replace <code>union</code>.</p>`,

  objectives: [
    "Write union-find from a blank editor in Java 21 with union by size and path halving, state its invariant as a comment, and prove that union by size keeps every element within ⌊log₂ n⌋ links of its root.",
    "Explain the near-constant amortised cost of union-find with both optimisations, say in one sentence what α(n) is, and say what each optimisation gives on its own.",
    "Turn a statement into elements, links and a read-out, and solve provinces, redundant connections, accounts merge, equality equations and the smallest string with swaps with one template.",
    "Choose between union-find and BFS or DFS for a connectivity question and give the reason: groups or routes, links that arrive over time, one-way links.",
    "Add links in sorted order to find the smallest limit that connects two places, count the groups after every link, and keep per-group totals at the roots.",
    "Replay closures that are known in advance backwards as unions, and check a union-find solution with the course harness, a stress test and an order-independence test."
  ],

  quiz: [
    { type: "single", q: "Why does union by size keep every element within log₂ n links of its root?",
      options: [
        { t: "An element gets one level deeper only when its tree goes under a tree at least as large, so its tree at least doubles each time", ok: true, why: "A tree cannot hold more than n elements, so the doubling can happen at most log₂ n times per element." },
        { t: "Because path compression points every element at its root", ok: false, why: "Compression shortens paths that have been walked; the log₂ n bound holds even without it." },
        { t: "Because each union adds at most one level to the whole forest", ok: false, why: "Without union by size, n − 1 unions of one level each build a chain of height n − 1." },
        { t: "Because the root is always the element with the smallest index", ok: false, why: "Which element becomes the root depends on the sizes, not on the indices, and the bound comes from the sizes." }
      ] },
    { type: "short", q: "With union by size, at most how many links can separate an element from its root when n = 10⁶?",
      answers: ["19", "nineteen"], why: "A tree of height h holds at least 2ʰ elements, and 2²⁰ = 1 048 576 > 10⁶, so h ≤ 19 = ⌊log₂ 10⁶⌋." },
    { type: "multi", q: "Which statements about the cost of union-find are true?",
      options: [
        { t: "With union by size and path compression, any m operations on n elements cost O(m α(n)) in total", ok: true, why: "Tarjan's bound; α(n) is at most 4 for any n that fits in a computer." },
        { t: "With both optimisations every single find is O(1)", ok: false, why: "One find can still walk ⌊log₂ n⌋ links; the near-constant cost is amortised over all operations." },
        { t: "Union by size alone gives O(log n) per find in the worst case", ok: true, why: "The depth bound is log₂ n; sequence B of FindCost.java pays all 14 links on every find at n = 16 384." },
        { t: "Path compression alone gives O(log n) amortised per operation", ok: true, why: "A long path is paid for once and then flattened; on sequence A it cost 2 steps per operation." },
        { t: "The naive version is O(log n) per operation on average", ok: false, why: "On a chain it is Θ(n) per find: 8 191 steps per operation at n = 16 384 in FindCost.java." }
      ] },
    { type: "order", q: "Put the steps of union(a, b) with union by size in order.",
      items: [
        "Find the roots ra and rb of a and b",
        "If ra == rb, return false: nothing changes",
        "If size[ra] < size[rb], swap ra and rb",
        "Set parent[rb] = ra and add size[rb] to size[ra]",
        "Decrease the group count and return true"
      ],
      why: "Roots come first, because only roots may be linked; the early return protects the sizes and the count; the swap makes the smaller tree go under." },
    { type: "single", q: "parent = [0, 0, 1, 1, 4], and nothing has been compressed. How many groups are there?",
      options: [
        { t: "2", ok: true, why: "Count the roots, where parent[i] == i: elements 0 and 4. Elements 1, 2 and 3 all lead to 0." },
        { t: "3", ok: false, why: "That counts the distinct values of parent (0, 1 and 4); 1 is not a root, so this overcounts (P0547#w1)." },
        { t: "5", ok: false, why: "That would be the count before any union." },
        { t: "1", ok: false, why: "Element 4 is its own root, so it is a separate group." }
      ] },
    { type: "match", q: "Match each problem with what counts as a link in its union-find model.",
      pairs: [
        ["Number of Provinces (547)", "A 1 in the upper half of the matrix"],
        ["Redundant Connection (684)", "An edge, read in input order"],
        ["Accounts Merge (721)", "An email listed by a second account"],
        ["Satisfiability of Equality Equations (990)", "An == equation"],
        ["Smallest String With Swaps (1202)", "A swap pair of positions"]
      ],
      why: "The template stays the same; only the elements, the links and the read-out change." },
    { type: "multi", q: "Edges arrive in the order (0, 1), (2, 3), (1, 2), (0, 3), (1, 3). Which edges close a cycle when they arrive?",
      options: [
        { t: "(0, 3)", ok: true, why: "After (0, 1), (2, 3) and (1, 2) all four vertices share a root, so (0, 3) joins two connected vertices." },
        { t: "(1, 3)", ok: true, why: "1 and 3 are already connected, through 1–2–3 for example." },
        { t: "(1, 2)", ok: false, why: "It joins the groups {0, 1} and {2, 3}, which had different roots." },
        { t: "(2, 3)", ok: false, why: "2 and 3 were in groups of their own." }
      ] },
    { type: "short", q: "Rules p = q, q != r, r = s, s = p. Can all four hold? Answer yes or no.",
      answers: ["no"], why: "The three = rules put p, q, r and s in one group, so q != r is contradicted. A one-pass check that tests q != r when it is read would wrongly say yes." },
    { type: "single", q: "The graph is fixed, and you must print the stations of a route with the fewest segments. Which tool?",
      options: [
        { t: "BFS over adjacency lists, keeping where each station was reached from", ok: true, why: "BFS reaches stations by number of segments, and the parent links rebuild the route." },
        { t: "Union-find, following parent[] from one station to the other", ok: false, why: "Tree links in a union-find mean \"same group\"; they are not segments, so the path they give may not exist." },
        { t: "Union-find over the segments sorted by length", ok: false, why: "That answers a bottleneck question, not which stations the route passes." }
      ] },
    { type: "short", q: "Segments with opening years: A–B 2003, B–C 2011, A–D 2006, D–C 2009, A–C 2014. In which year were A and C first connected?",
      answers: ["2009"], why: "In year order: A–B, A–D, then D–C in 2009 joins C to A's group. The route A–B–C waits for 2011, and the direct A–C segment for 2014." },
    { type: "single", q: "Each root keeps its group's passenger total in total[]. Which line belongs right after parent[rb] = ra in a real merge?",
      options: [
        { t: "total[ra] += total[rb];", ok: true, why: "ra stays the root, so its entry must hold both groups' totals." },
        { t: "total[rb] += total[ra];", ok: false, why: "rb has just gone under ra and its entry is never read again: RootData.java reports 10 instead of 60." },
        { t: "total[ra] = Math.max(total[ra], total[rb]);", ok: false, why: "That keeps a maximum, which is right for a \"largest member\" fact but not for a total." },
        { t: "Nothing: total[find(x)] adds up the members when it is read", ok: false, why: "find returns only the root; nothing adds the members up unless the merge does." }
      ] },
    { type: "multi", q: "Which questions does a union-find sweep over links sorted by value answer?",
      options: [
        { t: "The smallest possible largest link on a route between s and t", ok: true, why: "The value of the link that first joins s and t is that bottleneck." },
        { t: "The number of groups after each link", ok: true, why: "Start at n and subtract one per real merge." },
        { t: "The size of the largest group after each link", ok: true, why: "Keep sizes at the roots and a running maximum; groups only grow." },
        { t: "The cheapest route when a route costs the sum of its links", ok: false, why: "Sums need Dijkstra; the sorted order says nothing about totals." },
        { t: "The stations along the best route", ok: false, why: "Union-find keeps groups, not routes; search the links you have added to rebuild one." }
      ] },
    { type: "single", q: "Segments close one at a time, every closure is known in advance, and after each closure you must report the number of groups. n and the number of closures are up to 10⁵. What works?",
      options: [
        { t: "Start from the network after the last closure and replay the closures backwards as unions", ok: true, why: "Run backwards, every closure becomes a union, which union-find handles in near-constant time; record the counts in reverse." },
        { t: "Set parent[x] = x for one end of each closed segment", ok: false, why: "That cuts x's whole subtree out of its group, even when another route still connects it." },
        { t: "Run a BFS after every closure", ok: false, why: "Correct but O(k (n + m)), more than 10¹⁰ steps here; the perf test of Line Closures stops it (RS17#w4)." }
      ] }
  ],

  lab: {
    title: "Accounts Merge end to end, then a root-linking bug and an order test",
    problem: "P0721",
    files: ["labs/m19/OrderMatters.java"],
    goal: `<p>Run the course harness for <a href="#/problem/P0721">Accounts Merge</a> (LeetCode 721, the first problem of the practice session) from the empty stub to a verified RESULT line and a passing stress test. Then plant the most common union-find bug, linking two elements instead of their roots, predict what it breaks, and let the visible tests and the stress test find it. Finally, run <code>OrderMatters.java</code>, which merges the same accounts in many orders with union-find and with the tempting "attach to the first group" shortcut, to see why a correct merge cannot depend on the order of the input. Do this lab after the practice session, with your own solution.</p>`,
    setup: `<p>You need JDK 21 or newer in WSL 2 or on Windows, set up as in the M1 lab (<code>java -version</code> must print 21 or higher). Download <code>P0721.java</code> and <code>StressP0721.java</code> with the buttons on this page, and <code>OrderMatters.java</code> from the starter files, into one empty folder. The harness downloads contain your saved draft of Accounts Merge if you have one, otherwise the empty stub; the stub versions are also in the repository under <code>labs/m19/P0721/</code>, and <code>OrderMatters.java</code> is in <code>labs/m19/</code>.</p>`,
    steps: [
      `<p>Check the JDK. The first line must name version 21 or newer:</p><pre><code class="language-bash">java -version</code></pre>`,
      `<p>Run the harness on the stub, to check the toolchain on its own:</p><pre><code class="language-bash">java --source 21 P0721.java</code></pre><p>The stub returns an empty list, so all 16 tests fail and the RESULT line reads <code>0/16</code>.</p>`,
      `<p>Before you run any code of yours, write down the expected answers of the four visible tests. Test 1: Asha's two accounts share <code>ak@rs.in</code>, so they merge into one person with three sorted emails, and Ravi stays alone. Test 2: the two Devs share no email and stay two people. Test 3: Kiran's third account lists both earlier emails, so all three accounts are one person. Test 4: Meera's accounts form a chain of shared emails and merge into one person with four emails; Neha stays alone. The harness ignores the order of the people but not the order inside each person: the name first, then the emails in sorted order.</p>`,
      `<p>Replace the stub's <code>class Solution</code> at the bottom of <code>P0721.java</code>, and the one in <code>StressP0721.java</code> (keep the <code>class Brute</code> that follows it there), with your solution from the practice session. Keep <code>public List&lt;List&lt;String&gt;&gt; accountsMerge(List&lt;List&lt;String&gt;&gt; accounts)</code>, and leave out any <code>import</code> line: the harness already imports <code>java.util.*</code>. Run both commands and paste the RESULT line into the "Run it locally" box on the Accounts Merge page:</p><pre><code class="language-bash">java --source 21 P0721.java
java --source 21 StressP0721.java 721 400</code></pre>`,
      `<p>Plant the bug. In your <code>union</code> method, replace the line that hangs one root under the other with a line that links the two arguments instead, as below (if your method calls them something other than a and b, use your names). Before running, predict which of the four visible tests still pass, and whether the stress test will notice. Then run both commands again.</p>${java(BUG_LINE)}<p>The stress test stops at a three-account input. Trace it by hand with the bug: which account changes group when its second email is read, and which group does it leave behind?</p>`,
      `<p>Undo the bug. Run the investigation, prediction first: in how many of the six orders of Kiran's three accounts does the "first group" shortcut find two people instead of one, and in how many of 1 000 random orders of 40 accounts will union-find change its answer?</p><pre><code class="language-bash">java --source 21 OrderMatters.java</code></pre><p>Optional: other seeds and more orders, for example <code>java --source 21 OrderMatters.java 20 1000</code>; with the course's file the shortcut is wrong in 782 of those orders, and union-find in none.</p>`,
      `<p>Write an insight card for Accounts Merge: the trigger is "accounts belong together when they share any email, directly or through a chain", the technique is union-find over accounts with a map from each email to its first account, the invariant is "two accounts share a root exactly when a chain of shared emails links them", and the trap is "merging by name, linking accounts instead of roots, or attaching an account to the first group it touches".</p>`
    ],
    expected: `<p>Real runs with Java 21.0.13 (your times will differ; the RESULT lines and the counts must not). Step 2, the stub (the middle tests are cut):</p>
${term(STUB_RUN)}
<p>Step 4, a correct solution:</p>
${term(GOOD_RUN)}
<p>Step 5, the planted bug, applied to the reference solution's union:</p>
${term(BUG_RUN)}
<p>Step 6, the investigation:</p>
${term(ORDER_RUN)}`,
    verify: `<p>Your correct run must end with exactly <code>RESULT P0721 s1uy5zg4 16/16 1111111111111111 1itts19</code> and the stress test with <code>STRESS PASS P0721 400 seed 721</code>; pasting the RESULT line on the Accounts Merge page records the attempt as passed locally. With the planted bug, a solution shaped like the reference prints <code>RESULT P0721 s1uy5zg4 11/16 1100111110111001 0fj0hou</code> (if your union differs, other tests may fail, but test 3 must), and the stress test stops at trial 99. Your hand trace of that input: account 2's first email belongs to account 0, so account 2 goes under 0; its second email belongs to account 1, and <code>parent[2] = 1</code> moves account 2 out of 0's group into 1's, so p0e0 and p0e3 are left as a second person. <code>OrderMatters</code> must mark orders ABC and BAC wrong, report the same people in all 1 000 orders and the merge rule in all 1 000, and the shortcut wrong in 758.</p>`,
    fixes: [
      { problem: "error: invalid value for --source option: 21", fix: "Your java is older than 21 (JDK 17 prints exactly this). Install JDK 21 or newer, or switch to it, and check again with java -version." },
      { problem: "P0721.java:660: error: class, interface, enum, or record expected, pointing at import java.util.*;, then error: compilation failed", fix: "You pasted your solution together with its import line. Imports may only stand at the top of a Java file, and the harness already has them, so delete the import line from the pasted code." },
      { problem: "Only test 9 fails (digits and capitals sort before lower-case letters), and the RESULT line reads 15/16 1111111101111111 0y6jkvw", fix: "You sorted the whole list, name included, and an email such as 9lives@x.in sorts before Bob. Sort only the emails, for example Collections.sort(person.subList(1, person.size())), or sort them before adding the name in front." }
    ],
    cleanup: `<p>Nothing runs in the cloud and nothing costs money. The source launcher compiles in memory, so no <code>.class</code> files are left behind. Keep <code>OrderMatters.java</code>: shuffling the input and checking that the answer does not change is a quick property test for any merging or grouping code you write.</p>`,
    reflection: "The \"first group\" shortcut was right in four of Kiran's six orders and passes the first two visible tests. Which property of union-find makes its answer the same for every order of the accounts, and which small input would you now write first to catch an order-dependent merge?"
  },

  summary: `<p><b>Disjoint sets (19.1).</b> One <code>parent</code> array stores one tree per group; the root (<code>parent[r] == r</code>) names the group. <code>find</code> climbs to the root; <code>union</code> finds both roots and, if they differ, hangs the smaller tree's root under the larger's (union by size: depth ≤ ⌊log₂ n⌋). Path compression or halving flattens walked paths. Both together: O(α(n)) amortised per operation, where α is the inverse Ackermann function, at most 4 in practice; each alone gives O(log n). The group count starts at n and drops only on a real merge. Two <code>int[]</code> arrays, 8n bytes; an iterative find cannot overflow the stack.</p>
<p><b>Connectivity problems (19.2).</b> Model first: elements, links, read-out. An edge whose ends already share a root closes a cycle. Accounts: map each email to its first account and unite; the name is never a key. Equations: apply every "same" link, then check every "different" pair. Swaps: any order is reachable inside a group, so sort each group's letters into its positions. Read groups through <code>find</code>, never <code>parent[]</code>. Use BFS or DFS for routes, distances, orders and one-way links.</p>
<p><b>A tool (19.3).</b> Sort links by value and unite in order: the value at which s and t first share a root is the smallest possible largest link on a route (the bottleneck). Values on the elements: activate in order, unite with active neighbours. Count groups and track the largest as links arrive; keep sums, minima or counts at the roots, combined into the surviving root on real merges. Many questions with different limits: sort them too and sweep once. Union-find only merges: replay known closures backwards. Kruskal (20.5) is the same loop.</p>
<p><b>Traps.</b> Linking elements instead of roots; comparing <code>parent[a] == parent[b]</code>; counting a merge or adding data when <code>ra == rb</code>; adding data into the root that went under; a recursive find on a chain of 10⁵; one-pass "different" checks; grouping by <code>parent[i]</code>; summing where the question takes a maximum.</p>`,

  cheatsheet: `<p><b>Choosing the technique</b></p>
<table>
<thead><tr><th>Cue in the statement</th><th>Technique</th><th>Invariant or rule</th><th>Cost</th></tr></thead>
<tbody>
<tr><td>Groups that only merge; "same group?" between links</td><td>Union-find, size + halving</td><td>Same root ⇔ connected by the links so far</td><td>O(α(n)) amortised per operation</td></tr>
<tr><td>How many groups; largest group</td><td>Count real merges; size at roots</td><td>count = number of roots</td><td>O(n + m α(n))</td></tr>
<tr><td>Extra edge in a tree; is it a forest?</td><td>Union edges in order</td><td>Equal roots ⇒ the edge closes a cycle</td><td>O(m α(n))</td></tr>
<tr><td>Share any one value, directly or through a chain</td><td>Map value → first owner, then union</td><td>Never key on the name</td><td>O(E α(n) + E log E)</td></tr>
<tr><td>"Same" and "different" constraints</td><td>Two passes</td><td>All "same" first, then check "different"</td><td>O(m α(n))</td></tr>
<tr><td>Swappable positions, smallest result</td><td>Groups of positions, sort each</td><td>Any order is reachable inside a group</td><td>O(n log n)</td></tr>
<tr><td>Earliest time / lowest level / smallest maximum to connect</td><td>Sort links, union in order</td><td>First joining value = bottleneck</td><td>O(m log m)</td></tr>
<tr><td>Links close, all closures known in advance</td><td>Replay backwards as unions</td><td>Union-find never splits</td><td>O(m α(n))</td></tr>
<tr><td>A route, a distance, an order, one-way links</td><td>BFS or DFS instead</td><td>Union-find keeps groups, not routes</td><td>O(V + E)</td></tr>
</tbody>
</table>
<p><b>Templates in short</b></p>
<pre><code>int find(int x) {                                   // path halving, no recursion
    while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
}
boolean union(int a, int b) {
    int ra = find(a), rb = find(b);
    if (ra == rb) return false;                     // nothing changes, count nothing
    if (size[ra] &lt; size[rb]) { int t = ra; ra = rb; rb = t; }
    parent[rb] = ra; size[ra] += size[rb];          // also: data[ra] += data[rb]
    sets--;
    return true;
}

// first value that connects s and t
Arrays.sort(byKey, Comparator.comparingInt(e -&gt; e[2]));
for (int[] e : byKey) { union(e[0], e[1]); if (find(s) == find(t)) return e[2]; }

// strings to ids
Integer id = ids.get(key); if (id == null) { id = ids.size(); ids.put(key, id); }</code></pre>
<p><b>Traps</b></p>
<ul>
<li>Link roots, never elements: <code>parent[rb] = ra</code>, not <code>parent[b] = a</code>.</li>
<li>Same group is <code>find(a) == find(b)</code>; count roots with <code>parent[i] == i</code>; group members by <code>find(i)</code>.</li>
<li>Return early when <code>ra == rb</code>: no count change, no size or data change.</li>
<li>Recursive find without union by size overflows at a chain of 10⁵; use the halving loop.</li>
<li>"Different" constraints after all "same" ones; the name is never a key.</li>
<li>Max along a route, not the sum; sort with <code>comparingInt</code>, never a subtraction.</li>
<li>Union-find cannot split: reverse time for closures known in advance.</li>
</ul>`,

  references: [
    { title: "CP-Algorithms: Disjoint Set Union", url: "https://cp-algorithms.com/data_structures/disjoint_set_union.html" },
    { title: "Sedgewick and Wayne, Algorithms 4th ed., section 1.5: Union-Find", url: "https://algs4.cs.princeton.edu/15uf/" },
    { title: "USACO Guide: Disjoint Set Union", url: "https://usaco.guide/gold/dsu" },
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 15 (union-find and Kruskal)", url: "https://cses.fi/book/book.pdf" }
  ]
};
