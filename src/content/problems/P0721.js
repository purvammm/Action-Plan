export default {
  id: "P0721",
  source: "LeetCode 721",
  site: "leetcode",
  num: 721,
  title: "Accounts Merge",
  url: "https://leetcode.com/problems/accounts-merge/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["union-find", "hashing"],
  module: "m19",

  contract: `<p>Each account is a list of strings: the first is a person's name and the rest are email addresses. Two accounts belong to the same person when they share at least one email, either directly or through a chain of accounts in which each shares an email with the next. Accounts with the same name but no such chain may belong to different people; all accounts of one person do have the same name. Return one list per person: the name first, then every distinct email of that person in sorted order (by <code>String.compareTo</code>). The people may be listed in any order.</p>`,
  clarify: [
    { q: "Do two accounts with the same name belong to the same person?", a: "Not necessarily. Only a shared email links two accounts. Two accounts named Dev with different emails stay separate in the answer." },
    { q: "Is the link transitive?", a: "Yes. If account A shares an email with B, and B shares one with C, all three are one person even when A and C have nothing in common. That chain is what makes this a connectivity problem rather than a pairwise comparison." },
    { q: "Which order does the output need?", a: "Inside each merged account the name comes first, then the emails sorted by character codes, which is what Collections.sort does with Strings: digits, then capitals, then lower-case letters. The merged accounts themselves can come in any order; the tests compare them as an unordered list." },
    { q: "Can the same email appear more than once?", a: "Yes. A shared email appears in at least two accounts, and nothing in the constraints stops one account from listing an email twice. Each email must appear exactly once in the answer." }
  ],
  constraints: `<p>1 ≤ <code>accounts.length</code> ≤ 1000 · 2 ≤ <code>accounts[i].length</code> ≤ 10 · 1 ≤ <code>accounts[i][j].length</code> ≤ 30 · <code>accounts[i][0]</code> is made of English letters · every other entry is a valid email address</p>`,
  target: `<p>n ≤ 1000 accounts with at most 9 emails each, so E ≤ 9000 email entries. Comparing every pair of accounts is about 5·10⁵ pairs with up to 81 string comparisons each, and merging until nothing changes repeats that work. The output has to be sorted anyway, which costs O(E log E), so the target is to find all the links in about O(E) map operations and spend the rest on sorting: a few hundred thousand steps.</p>`,
  handExample: {
    input: "accounts = [[\"Ravi\", \"r1@rs.in\"], [\"Ravi\", \"r2@rs.in\"], [\"Ravi\", \"r2@rs.in\", \"r1@rs.in\"], [\"Asha\", \"a1@rs.in\"]]",
    answer: "[[\"Ravi\", \"r1@rs.in\", \"r2@rs.in\"], [\"Asha\", \"a1@rs.in\"]]",
    accept: ["[[\"Ravi\",\"r1@rs.in\",\"r2@rs.in\"],[\"Asha\",\"a1@rs.in\"]]", "[[\"Asha\",\"a1@rs.in\"],[\"Ravi\",\"r1@rs.in\",\"r2@rs.in\"]]", "[[Ravi,r1@rs.in,r2@rs.in],[Asha,a1@rs.in]]", "[[Asha,a1@rs.in],[Ravi,r1@rs.in,r2@rs.in]]"],
    explain: `<p>The first two Ravi accounts share nothing, but the third lists both <code>r2@rs.in</code> and <code>r1@rs.in</code>, so it links them: all three are one person with two distinct emails, sorted. Asha's account shares no email with anyone and stays as it is. The two people may be listed in either order.</p>`
  },
  six: {
    contract: "Group accounts linked by shared emails, directly or through a chain; return each person's name followed by their distinct emails in sorted order; people in any order.",
    constraints: "At most 1000 accounts with up to 9 emails each, so about 9000 emails: near-linear linking plus O(E log E) for the sorting the output needs.",
    example: "[[Ravi, r1], [Ravi, r2], [Ravi, r2, r1], [Asha, a1]] → [[Ravi, r1, r2], [Asha, a1]]: the third account joins the first two.",
    brute: "Keep each account as a set of emails and merge any two sets that share an email, repeating until no pair does: O(n²·k) set checks per pass and up to n passes.",
    bottleneck: "The brute force compares whole groups to discover links. Remembering, for each email, the first account that listed it finds every link in one pass, and union-find merges groups as the links arrive.",
    invariant: "After account i is processed, two accounts among 0..i have the same root exactly when a chain of shared emails links them. It breaks if accounts are merged by name, or if an account is attached only to the first group it touches."
  },
  hints: {
    h1: `<p>Draw each account as a dot and join two dots whenever the accounts share an email. What does one person look like in that picture, and why is comparing accounts in pairs not enough?</p>`,
    h2: `<p>A person is a connected group of accounts. You never need to compare accounts directly: for each email, remember the first account that listed it. When a later account lists the same email, those two accounts must end in the same group. Which structure merges groups as such links arrive, in near-constant time per link?</p>`,
    idea: `<p>Union-find over account indices. For each account <code>i</code> and each of its emails, call <code>firstOwner.putIfAbsent(email, i)</code>; if it returns an earlier owner, <code>union(owner, i)</code>. Afterwards, put every email of the map under <code>find(owner)</code>, sort each group's emails, and put the root account's name in front.</p>`
  },
  steps: [
    { label: "Find the links in one pass", html: `<p>Walk the accounts in order. For each email, <code>firstOwner.putIfAbsent(email, i)</code> records account <code>i</code> as its first owner if the email is new, and otherwise returns the earlier owner without changing the map. A returned owner means two accounts share this email.</p>` },
    { label: "Merge linked accounts with union-find", html: `<p>Give each account a parent pointer to itself. <code>union(owner, i)</code> finds both roots and hangs the smaller tree under the larger (union by size); <code>find</code> halves the path as it climbs, so trees stay shallow. After the pass, two accounts have the same root exactly when a chain of shared emails links them.</p>` },
    { label: "Collect each email under its person", html: `<p>Iterate over <code>firstOwner</code>, not over the accounts: every distinct email is a key exactly once, so duplicates disappear for free. Add each email to the list of <code>find(owner)</code> in a <code>HashMap&lt;Integer, List&lt;String&gt;&gt;</code>.</p>` },
    { label: "Build each merged account", html: `<p>For each root, start a list with the root account's name (every account of a person has the same name), append the emails, and sort only the emails with <code>Collections.sort(person.subList(1, person.size()))</code>. The order of the people does not matter.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After account <code>i</code> has been processed: (1) <code>firstOwner</code> maps every email of accounts 0..i to the first account that listed it; (2) two accounts among 0..i have the same root exactly when they are connected by a chain of accounts, each sharing an email with the next.</p>
<p><b>Initialisation.</b> Before the first account, the map is empty and no account has been processed, so both parts hold trivially.</p>
<p><b>Maintenance.</b> Part (1): <code>putIfAbsent</code> adds a new email with owner <code>i</code> and never overwrites an earlier owner. Part (2), one direction: every <code>union</code> joins two accounts that share an email, so accounts with the same root are always linked by a chain of such unions, which is a chain of shared emails. The other direction: take any email x listed by accounts among 0..i, and let o be its first owner. Every later account that listed x called <code>union(o, ·)</code> at that moment, so all accounts that list x share o's root. Accounts that share an email therefore share a root, and since "same root" is transitive, so do accounts joined by a chain.</p>
<p><b>Termination.</b> After the last account, the roots split the accounts into exactly the people. Each distinct email is a key once and goes to the root of its owner, which is its person, so no email is lost or repeated. All accounts of a person share the name, so the root's name is correct, and sorting the sublist gives the required order.</p>`,
  complexity: `<p>Let n ≤ 1000 be the number of accounts, E ≤ 9n the number of email entries and L ≤ 30 the length of a string.</p>
<p><b>Time.</b> The first pass makes E calls to <code>HashMap.putIfAbsent</code>, each O(L) expected for hashing and comparing the string, and at most E unions. With union by size and path halving each <code>find</code> costs O(α(n)) amortised, where α is the inverse Ackermann function, at most 4 for any input that fits in memory, so the pass is O(E·L) in practice. Grouping is one <code>find</code> and one <code>computeIfAbsent</code> per distinct email. Sorting the groups with <code>Collections.sort</code> (TimSort) costs O(E log E) comparisons of O(L) each. Total O(E·L·log E): about 9000 × 13 comparisons at the maximum.</p>
<p><b>Space.</b> O(E·L) for the map and the groups (the map holds references to the input strings, not copies), plus two <code>int</code> arrays of size n.</p>`,
  traceNote: `<p>Each row is one account after its emails have been processed. Rows 0 to 2 only add emails to <code>firstOwner</code>. In row 3, account 3 lists k2 (first listed by account 2) and then k1 (first listed by account 0), so it is merged with both, and the <code>parent</code> array shows accounts 0, 2 and 3 under one root. Ravi's account 1 keeps itself as its parent.</p>`,
  wrong: [
    {
      id: "w1", label: "Merging accounts by name", defect: "contract",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<String>> accountsMerge(List<List<String>> accounts) {\n        Map<String, TreeSet<String>> byName = new HashMap<>();\n        for (List<String> account : accounts)\n            byName.computeIfAbsent(account.get(0), k -> new TreeSet<>()).addAll(account.subList(1, account.size()));\n        List<List<String>> merged = new ArrayList<>();\n        for (Map.Entry<String, TreeSet<String>> e : byName.entrySet()) {\n            List<String> person = new ArrayList<>();\n            person.add(e.getKey());\n            person.addAll(e.getValue());           // a TreeSet is already sorted\n            merged.add(person);\n        }\n        return merged;\n    }\n}\n",
      why: `<p>The name looks like a key, but the contract says people can share a name; only a shared email proves two accounts are one person. Grouping by name merges the two Devs, who have nothing in common, into one account with both emails.</p>`,
      test: { a: [[["Dev", "dev1@rs.in"], ["Dev", "dev2@rs.in"]]], e: [["Dev", "dev1@rs.in"], ["Dev", "dev2@rs.in"]] }
    },
    {
      id: "w2", label: "Attaching each account to the first group it touches", defect: "invariant",
      code: "import java.util.*;\n\nclass Solution {\n    public List<List<String>> accountsMerge(List<List<String>> accounts) {\n        List<String> names = new ArrayList<>();\n        List<Set<String>> groups = new ArrayList<>();\n        for (List<String> account : accounts) {\n            List<String> emails = account.subList(1, account.size());\n            Set<String> home = null;\n            for (Set<String> g : groups)\n                if (!Collections.disjoint(g, emails)) { home = g; break; }   // the first group that shares an email\n            if (home == null) { home = new HashSet<>(); groups.add(home); names.add(account.get(0)); }\n            home.addAll(emails);\n        }\n        List<List<String>> merged = new ArrayList<>();\n        for (int i = 0; i < groups.size(); i++) {\n            List<String> person = new ArrayList<>();\n            person.add(names.get(i));\n            List<String> sorted = new ArrayList<>(groups.get(i));\n            Collections.sort(sorted);\n            person.addAll(sorted);\n            merged.add(person);\n        }\n        return merged;\n    }\n}\n",
      why: `<p>One pass that adds each account to the first matching group works until an account bridges two groups that already exist. In the test, k1 and k2 start separate groups; the third account matches the k1 group first, joins it, and the k2 group is never merged in, so k2 appears in two people. A link can join two groups, which is exactly what <code>union</code> does and what this version cannot.</p>`,
      test: { a: [[["Kiran", "k1@rs.in"], ["Kiran", "k2@rs.in"], ["Kiran", "k2@rs.in", "k1@rs.in"]]], e: [["Kiran", "k1@rs.in", "k2@rs.in"]] },
      stress: true
    },
    {
      id: "w3", label: "Adding every account's own list to its root", defect: "edge-case",
      find: "        for (Map.Entry<String, Integer> e : firstOwner.entrySet())    // every distinct email, once\n            emailsByRoot.computeIfAbsent(find(e.getValue()), r -> new ArrayList<>()).add(e.getKey());",
      replace: "        for (int i = 0; i < n; i++)                                   // each account's whole list\n            emailsByRoot.computeIfAbsent(find(i), r -> new ArrayList<>()).addAll(accounts.get(i).subList(1, accounts.get(i).size()));",
      why: `<p>The groups are right, but a shared email is listed by at least two accounts, so copying every account's list into its root's <code>ArrayList</code> adds it twice. The map's keys hold each email once; collect from them, or use a set.</p>`,
      test: { a: [[["Om", "a@x.in", "b@x.in"], ["Om", "b@x.in", "c@x.in"]]], e: [["Om", "a@x.in", "b@x.in", "c@x.in"]] }
    },
    {
      id: "w4", label: "Sorting the name together with the emails", defect: "off-by-one",
      find: "            Collections.sort(person.subList(1, person.size()));       // sort the emails, not the name",
      replace: "            Collections.sort(person);                                 // the name is sorted too",
      why: `<p>Sorting from index 0 instead of 1 moves the name if any email sorts before it. With capitalised names and lower-case emails that never happens, because capitals come before lower-case letters in <code>compareTo</code>, so most tests pass. An email that starts with a digit or a capital that sorts earlier, such as <code>9lives@x.in</code>, lands in front of the name.</p>`,
      test: { a: [[["Bob", "bob@x.in", "Alice9@x.in", "9lives@x.in"]]], e: [["Bob", "9lives@x.in", "Alice9@x.in", "bob@x.in"]] }
    }
  ],
  variations: [
    `<p><b>DFS instead of union-find:</b> build a graph whose nodes are emails, with an edge from each account's first email to each of its other emails, then collect each connected group with a DFS. The cost is the same O(E log E) with the sorting; the recursion can go E levels deep, so an explicit stack is safer.</p>`,
    `<p><b>Satisfiability of Equality Equations (LeetCode 990):</b> union the two variables of every <code>==</code> equation first, then check that no <code>!=</code> equation has both variables under the same root. The order of the two passes matters.</p>`,
    `<p><b>Smallest String With Swaps (LeetCode 1202):</b> union the positions that can be swapped; inside each group, sort the characters and write them back into the group's positions in sorted order.</p>`,
    `<p><b>Most Stones Removed with Same Row or Column (LeetCode 947):</b> treat every row and every column as a node and union each stone's row with its column; the answer is the number of stones minus the number of groups.</p>`
  ],
  explain: `<p>"I first asked whether a shared name means a shared person. It doesn't: only a shared email links two accounts, and the link is transitive, so a person is a connected group of accounts. I don't want to compare accounts in pairs, so I keep a hash map from each email to the first account that listed it. Walking the accounts, putIfAbsent either records the email or hands me an earlier owner, and then I union the two accounts. The union-find uses union by size and path halving, so each operation is effectively constant. The invariant is that after each account, two accounts have the same root exactly when a chain of shared emails links them. At the end I go over the map's keys, so each email is taken once, group them by the root of their owner, sort the emails and put the root's name in front. Linking is near-linear in the number of emails and the sorting is E log E. I'd test two people with the same name, an account that bridges two groups that already exist, and an email that sorts before the name."</p>`,
  followups: [
    { q: "What if accounts arrive one at a time and you must answer 'are these two emails the same person?' after each arrival?", a: "Keep the union-find live: give each email an id when it first appears and union on arrival; each query is two finds, near-constant amortised. If links could also be removed, union-find would not help directly, because it cannot split a group; such problems are often solved offline by processing the removals in reverse as additions." },
    { q: "With only 1000 accounts, do union by size and path compression matter?", a: "Not for passing here, but without them a chain of unions can build a tree n levels deep, so every find costs O(n) and the run O(n·E). With both, each operation is O(α(n)) amortised. They cost two lines, so they belong in the template." }
  ],
  insight: {
    trigger: "Records belong together when they share any attribute, possibly through a chain (accounts sharing emails, bookings sharing a phone number).",
    technique: "A hash map from each attribute to the first record that had it, union-find over the records, then group by root.",
    invariant: "Two records have the same root exactly when a chain of shared attributes links them.",
    trap: "Merging by name, attaching a record only to the first group it touches (bridges are missed), and repeating a shared email in the output."
  },
  related: ["P0990", "P1202", "P0947", "RS17"]
};
