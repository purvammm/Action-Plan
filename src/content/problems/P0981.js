export default {
  id: "P0981",
  source: "LeetCode 981",
  site: "leetcode",
  num: 981,
  title: "Time Based Key-Value Store",
  url: "https://leetcode.com/problems/time-based-key-value-store/",
  difficulty: "Medium",
  tier: 2,
  minutes: 30,
  patterns: ["ordered-map", "binary-search", "design"],
  module: "m08",

  contract: `<p>Design a class <code>TimeMap</code> that stores several versions of each key. <code>set(key, value, timestamp)</code> records that <code>key</code> had <code>value</code> from that time on. <code>get(key, timestamp)</code> returns the value from the most recent <code>set</code> of that key whose timestamp is at most the given one, or the empty string <code>""</code> if there is none (the key was never set, or only later). Timestamps passed to <code>set</code> strictly increase over the whole run.</p>`,
  clarify: [
    { q: "What does get return when the key exists but every version is later than the query?", a: "The empty string, the same as for a key that was never set." },
    { q: "Do set timestamps always increase?", a: "Yes, strictly, across all keys. That allows a plain list per key with binary search; a TreeMap does not need the guarantee." },
    { q: "Can a get ask about a time between two sets?", a: "Yes, and that is the main case: it returns the value of the latest set at or before that time." },
    { q: "How many calls are there?", a: "Up to 2·10⁵ set and get calls in total, so each operation must be about O(log n)." }
  ],
  constraints: `<p>1 ≤ key and value length ≤ 100 (lowercase letters and digits) · 1 ≤ <code>timestamp</code> ≤ 10⁷ · set timestamps strictly increase · at most 2·10⁵ calls to <code>set</code> and <code>get</code>.</p>`,
  target: `<p>With 2·10⁵ calls, a get that scans a key's history costs up to 10⁵ steps, about 10¹⁰ in total: far too slow. Each get is a "largest timestamp ≤ t" query, a floor query, which a sorted structure answers in O(log n): <code>TreeMap.floorEntry</code>, or binary search over the key's timestamps, which arrive sorted.</p>`,
  handExample: {
    input: "set(\"pnr\", \"wl3\", 5), set(\"pnr\", \"cnf\", 9), then get(\"pnr\", 8)",
    answer: "wl3",
    accept: ["wl3", "\"wl3\""],
    explain: `<p>The versions of "pnr" are wl3 at time 5 and cnf at time 9. The latest version at or before time 8 is the one set at time 5, so the answer is "wl3". A get at time 9 or later would return "cnf", and a get at time 4 would return "".</p>`
  },
  six: {
    contract: "set stores (key, timestamp) → value; get returns the value of the latest set of the key at or before the timestamp, or \"\".",
    constraints: "Up to 2·10⁵ calls and timestamps up to 10⁷: each call must be about O(log n).",
    example: "set(pnr, wl3, 5), set(pnr, cnf, 9): get(pnr, 8) = wl3, get(pnr, 9) = cnf, get(pnr, 4) = \"\".",
    brute: "Keep each key's versions in a list and scan backwards from the newest for each get: O(1) set, O(versions) get.",
    bottleneck: "The scan looks at every version newer than the query. The versions are sorted by timestamp, so the floor query is a binary search.",
    invariant: "Each key maps to a sorted map from timestamp to value containing exactly the sets made so far. It breaks with lowerEntry (strictly before), or a missing null check for unknown keys."
  },
  hints: {
    h1: `<p>For one key, picture its versions on a timeline. A get asks for the version just at or before a point on that timeline. What kind of query is that?</p>`,
    h2: `<p>It is a floor query: the largest stored timestamp that is at most t. Which Java collection answers floor queries directly, and what should the outer map from keys look like?</p>`,
    idea: `<p>Use <code>Map&lt;String, TreeMap&lt;Integer, String&gt;&gt;</code>. <code>set</code> does <code>computeIfAbsent(key, k -&gt; new TreeMap&lt;&gt;()).put(timestamp, value)</code>. <code>get</code> looks up the key's TreeMap, calls <code>floorEntry(timestamp)</code>, and returns its value or "" when the map or the entry is null.</p>`
  },
  steps: [
    { label: "Choose the state", html: `<p>One <code>HashMap</code> from key to that key's history, and each history a <code>TreeMap&lt;Integer, String&gt;</code> ordered by timestamp. The invariant: the history of a key holds exactly the sets made for it so far.</p>` },
    { label: "Record a version", html: `<p><code>history.computeIfAbsent(key, k -&gt; new TreeMap&lt;&gt;()).put(timestamp, value)</code> creates the history on first use and adds the version in O(log n).</p>` },
    { label: "Answer a floor query", html: `<p><code>floorEntry(timestamp)</code> returns the entry with the largest key at most <code>timestamp</code>, or <code>null</code>. Its sibling <code>lowerEntry</code> is strictly less, which is the wrong one here.</p>` },
    { label: "Handle the empty cases", html: `<p>If the key has no history, or <code>floorEntry</code> returns <code>null</code> because every version is later, return "".</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After any sequence of calls, <code>history.get(key)</code> is null if the key was never set, and otherwise a TreeMap whose entries are exactly the (timestamp, value) pairs of the sets made for that key.</p>
<p><b>Initialisation.</b> The constructor leaves <code>history</code> empty, and no key has been set.</p>
<p><b>Maintenance.</b> <code>set</code> creates the key's TreeMap if it is missing and puts one entry; timestamps are distinct, so no earlier version is overwritten. <code>get</code> changes nothing.</p>
<p><b>Answers.</b> By the invariant, the versions of <code>key</code> at or before time t are exactly the entries of its TreeMap with keys ≤ t. <code>floorEntry(t)</code> returns the one with the largest key among them, the latest such set, or null when there is none; with no TreeMap at all there are no versions. In both empty cases the contract asks for "".</p>`,
  complexity: `<p><b>Time.</b> <code>HashMap</code> lookups are O(1) expected (hashing a key costs O(key length) ≤ 100). <code>TreeMap.put</code> and <code>floorEntry</code> are O(log v) for a key with v versions, because a TreeMap is a red-black tree. Each call is therefore O(log n) with n ≤ 2·10⁵, about 18 comparisons of boxed <code>Integer</code> keys.</p>
<p><b>Space.</b> O(n) entries in total. Each TreeMap entry is an object with key, value, two child links, a parent link and a colour bit, so roughly 40 bytes plus the boxed key; the list-and-binary-search alternative stores the same data in two arrays and uses several times less memory.</p>`,
  traceNote: `<p>Each row is one call. After the two sets the key's history has two versions; the gets at 15, 20 and 5 return the floor version, the exact version and nothing.</p>`,
  wrong: [
    {
      id: "w1", label: "lowerEntry instead of floorEntry", defect: "off-by-one",
      find: "versions.floorEntry(timestamp)",
      replace: "versions.lowerEntry(timestamp)",
      why: `<p><code>lowerEntry</code> finds the largest key strictly less than the query, so a get at exactly the time of a set misses that version and returns the one before it, or "". The contract says "at most", which is <code>floorEntry</code>. The four methods differ only at the boundary: floor ≤, lower &lt;, ceiling ≥, higher &gt;.</p>`,
      test: { ops: ["TimeMap", "set", "get"], a: [[], ["k", "v", 1], ["k", 1]], e: [null, null, "v"] }
    },
    {
      id: "w2", label: "No check for a key that was never set", defect: "null-pointer",
      find: "Map.Entry<Integer, String> latest = versions == null ? null : versions.floorEntry(timestamp);",
      replace: "Map.Entry<Integer, String> latest = versions.floorEntry(timestamp);",
      why: `<p><code>history.get(key)</code> returns null for a key that has no history yet, and calling <code>floorEntry</code> on it throws <code>NullPointerException</code>. There are two different "nothing" cases, an unknown key and a key whose versions are all later, and both must return "".</p>`,
      test: { ops: ["TimeMap", "get"], a: [[], ["x", 1]], e: [null, ""] }
    },
    {
      id: "w3", label: "Scanning a list backwards for each get", defect: "too-slow",
      code: "import java.util.*;\n\nclass TimeMap {\n    private final Map<String, List<Integer>> times = new HashMap<>();\n    private final Map<String, List<String>> values = new HashMap<>();\n\n    public TimeMap() {\n    }\n\n    public void set(String key, String value, int timestamp) {\n        times.computeIfAbsent(key, k -> new ArrayList<>()).add(timestamp);   // timestamps arrive in increasing order\n        values.computeIfAbsent(key, k -> new ArrayList<>()).add(value);\n    }\n\n    public String get(String key, int timestamp) {\n        List<Integer> ts = times.get(key);\n        if (ts == null) return \"\";\n        for (int i = ts.size() - 1; i >= 0; i--)                              // walk back from the newest version\n            if (ts.get(i) <= timestamp) return values.get(key).get(i);\n        return \"\";\n    }\n}\n",
      why: `<p>The lists are the right data (they are sorted because set timestamps increase), but the walk from the newest version costs O(versions) per get. With 10⁵ versions of one key and 10⁵ gets about times early in its history, that is close to 10¹⁰ steps. A binary search over the same list, or a TreeMap, answers each get in O(log n).</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>A list per key with binary search:</b> because set timestamps increase, append to an <code>ArrayList</code> (or growable int and String arrays) and find the last timestamp ≤ t with the M8 template ("first index with time &gt; t", minus one). Same O(log n) per get, O(1) amortised per set, and much less memory than a TreeMap.</p>`,
    `<p><b>Sets out of order:</b> if timestamps could arrive in any order, the list version would need sorted inserts (O(n) each), while the TreeMap version works unchanged. That is the usual reason to prefer the ordered map.</p>`,
    `<p><b>Snapshot Array (LeetCode 1146):</b> the same idea per array index: each index keeps (snapshot id, value) pairs, and a get is a floor query on the snapshot id.</p>`,
    `<p><b>Contains Duplicate III (LeetCode 220):</b> a TreeSet over a sliding window, using <code>ceiling</code> to find the nearest value at least x − t.</p>`
  ],
  explain: `<p>"Each get asks for the latest version of a key at or before a time, which is a floor query. So I keep a HashMap from key to a TreeMap from timestamp to value. Set does computeIfAbsent to create the key's TreeMap and puts the version. Get looks up the key's TreeMap; if there isn't one, the answer is the empty string. Otherwise floorEntry gives the entry with the largest timestamp at most the query, or null if every version is later, which is also the empty string. The invariant is that each key's TreeMap holds exactly the versions set so far, so the floor entry is the right version. Both operations are O(log n) because the TreeMap is a balanced tree. Since set timestamps only increase, a list per key with my own binary search would also work and use less memory. I'd test a get at the exact timestamp, before the first version, after the last, and a key that was never set."</p>`,
  followups: [
    { q: "When would you write your own binary search instead of using TreeMap?", a: "When the versions arrive in sorted order, as here: an ArrayList per key plus a binary search gives the same O(log n) gets with O(1) amortised sets, less memory and better cache behaviour. If the order were arbitrary, the TreeMap would be simpler." },
    { q: "What do floorEntry, lowerEntry, ceilingEntry and higherEntry return?", a: "The entry with the greatest key ≤ x, the greatest key < x, the least key ≥ x and the least key > x respectively, or null if no such key exists. All are O(log n)." }
  ],
  insight: {
    trigger: "Versions or events stored by time, and queries for the latest one at or before a moment (or the nearest value to x).",
    technique: "A TreeMap (or TreeSet) with floorEntry, ceilingEntry and friends; or a sorted list with the binary-search template.",
    invariant: "Each key's ordered map holds exactly the versions recorded so far; the floor entry is the latest one at or before the query.",
    trap: "lowerEntry is strictly before; history.get(key) is null for unknown keys; scanning versions linearly is quadratic overall."
  },
  related: ["P0034", "P0704", "P0146"]
};
