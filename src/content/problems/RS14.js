export default {
  id: "RS14",
  source: "Rail Saathi original",
  site: "original",
  title: "Station Autocomplete",
  difficulty: "Medium",
  tier: 2,
  minutes: 35,
  patterns: ["trie", "design"],
  module: "m16",

  statement: `<p>Rail Saathi's journey planner suggests station names while the passenger types in the search box. Build the index behind the box: it starts with the stations of the network, accepts new stations as lines open, and for any typed prefix returns the first three matching names in alphabetical order.</p>
<p><b>Operations.</b></p>
<ul>
<li><code>StationIndex(String[] names)</code> builds the index from the given names. The array may be empty and may contain the same name more than once.</li>
<li><code>boolean addStation(String name)</code> adds a station. It returns <code>true</code> if the name was not in the index yet and <code>false</code> if it was; the index keeps one copy of each name.</li>
<li><code>List&lt;String&gt; suggest(String prefix)</code> returns the names in the index that start with <code>prefix</code>: at most three of them, the smallest in the order of <code>String.compareTo</code>, in increasing order. In that order a space comes before every letter, so "kota junction" comes before "kotagiri". The empty prefix matches every name, and a name starts with itself. If nothing matches, the list is empty.</li>
</ul>
<p><b>Constraints.</b> 0 ≤ <code>names.length</code> ≤ 10⁴ · every name has 1 to 30 characters, each a lower-case English letter or a space · the total length of all names passed to the constructor and to <code>addStation</code> is at most 2·10⁵ · a prefix has 0 to 30 characters of the same kinds · at most 2·10⁴ calls to <code>addStation</code> and <code>suggest</code> in total.</p>
<p><b>Class.</b> <code>class StationIndex</code> with the constructor and the two methods above. A test lists the calls and the value each one returns (<code>null</code> for the constructor).</p>`,
  examples: [
    { input: "StationIndex([\"pune\", \"pune junction\", \"punalur\", \"puri\"]), suggest(\"pu\"), suggest(\"pune\"), suggest(\"pune \"), addStation(\"pune\"), suggest(\"x\")", output: "[null, [punalur, pune, pune junction], [pune, pune junction], [pune junction], false, []]", explain: `<p>All four names start with "pu"; in sorted order they are punalur, pune, pune junction, puri, so the first three are returned. "pune" matches itself and "pune junction". With the space typed, only "pune junction" is left. Adding "pune" again returns <code>false</code>, and no name starts with "x".</p>` },
    { input: "StationIndex([\"kota junction\", \"kotagiri\", \"kota\"]), suggest(\"kota\"), suggest(\"kota \")", output: "[null, [kota, kota junction, kotagiri], [kota junction]]", explain: `<p>"kota" comes first because it is a prefix of the other two. "kota junction" comes before "kotagiri" because, after the common "kota", a space (character code 32) is smaller than "g" (code 103).</p>` },
    { input: "StationIndex([]), suggest(\"\"), addStation(\"ujjain\"), suggest(\"\")", output: "[null, [], true, [ujjain]]", explain: `<p>An empty index has nothing to suggest, even for the empty prefix. After one station is added, the empty prefix matches it.</p>` }
  ],

  contract: `<p>Keep a set of station names made of lower-case letters and spaces, with each name stored once. The constructor loads an initial list, which may contain repeats. <code>addStation(name)</code> returns whether the name was new. <code>suggest(prefix)</code> returns up to three stored names that start with the prefix, the smallest first in <code>String.compareTo</code> order, in which a space sorts before every letter; the empty prefix matches every name, and nothing matching gives an empty list.</p>`,
  clarify: [
    { q: "How are suggestions ordered?", a: "By String.compareTo, which compares character codes. A space (32) comes before every letter (97 to 122), so \"kota junction\" sorts before \"kotagiri\", and a name comes before every longer name that extends it." },
    { q: "What does the empty prefix return?", a: "Every name starts with the empty prefix, so it returns the three smallest names in the index, or fewer if the index is smaller." },
    { q: "What happens to a name that is added twice?", a: "It is stored once and never appears twice in a suggestion. addStation returns false the second time; repeats inside the constructor's array are simply skipped." },
    { q: "Does a name count as starting with itself?", a: "Yes. suggest(\"pune\") includes \"pune\"." },
    { q: "Which characters can appear?", a: "Only lower-case English letters and spaces, so a trie node needs 27 children." }
  ],
  constraints: `<p>0 ≤ <code>names.length</code> ≤ 10⁴ · names have 1 to 30 characters, each a lower-case letter or a space · total length of all names ever added ≤ 2·10⁵ · prefixes have 0 to 30 such characters · at most 2·10⁴ calls to <code>addStation</code> and <code>suggest</code> in total</p>`,
  target: `<p>Filtering all names and sorting the matches on every call costs O(n·L + k log k) per call: with 10⁴ names that all match, 2·10⁴ calls make billions of string comparisons. A trie walks the prefix, at most 30 steps, and then enters only the nodes on the way to the first three names: at most 3 × 30 nodes, each scanning 27 child slots, about 2 400 steps per call whatever the number of stations. Adding a name costs one step per character.</p>`,
  handExample: {
    input: "StationIndex([\"mau\", \"maur\", \"mau junction\", \"mathura\"]), then suggest(\"ma\") and suggest(\"mau\"). What do the two calls return?",
    answer: "[mathura, mau, mau junction], [mau, mau junction, maur]",
    accept: ["[mathura, mau, mau junction], [mau, mau junction, maur]", "[[mathura, mau, mau junction], [mau, mau junction, maur]]", "mathura, mau, mau junction; mau, mau junction, maur"],
    explain: `<p>Sorted, the names are mathura, mau, mau junction, maur: "t" comes before "u", "mau" is a prefix of the next two, and the space in "mau junction" sorts before the "r" of "maur". All four start with "ma", so the first call returns the first three. The second call drops mathura and returns the other three.</p>`
  },
  six: {
    contract: "A set of names, each stored once; addStation returns whether the name was new; suggest(p) returns up to three names that start with p, smallest first in String.compareTo order (space before letters); the empty prefix matches all.",
    constraints: "At most 2·10⁵ characters of names, 2·10⁴ calls and 30 characters per name: O(L) per addition, and per suggestion a prefix walk plus a bounded search.",
    example: "mau, maur, mau junction, mathura: suggest(ma) → mathura, mau, mau junction; suggest(mau) → mau, mau junction, maur.",
    brute: "A list of the distinct names; suggest filters them with startsWith and sorts the matches: O(n·L + k log k) per call.",
    bottleneck: "Every call looks at every name. In a trie, the names with a given prefix are exactly one subtree, and a preorder walk with the children in compareTo order meets them smallest first, so it can stop after three.",
    invariant: "Children are indexed space first, then a to z, and a node's own name is taken before its children's, so the walk below any node lists names in increasing order. It breaks if the space is placed after z, or if a node's name is added after its children."
  },
  hints: {
    h1: `<p>All the names that start with a given prefix share one place in a trie. Once you are at that place, in which order must you visit the nodes below it to meet the names smallest first?</p>`,
    h2: `<p>Preorder, with the children in the order of <code>String.compareTo</code>: a node's own name before its extensions, and among the children the space first, then a to z. Choose the child indexes so that this order is simply the order of the array.</p>`,
    idea: `<p>A node has <code>Node[27]</code> (index 0 for the space, 1 to 26 for the letters) and the name that ends there. <code>addStation</code> walks the name, creating missing nodes; if the last node already has a name it returns <code>false</code>, otherwise it stores the name and returns <code>true</code>. <code>suggest</code> walks the prefix; if the walk leaves the trie it returns an empty list, and otherwise it searches depth-first from that node, adding a node's name before visiting children 0 to 26, and stops as soon as three names are collected.</p>`
  },
  steps: [
    { label: "Match the child order to compareTo", html: `<p>Map the space to index 0 and the letter c to <code>c - 'a' + 1</code>. Character codes order the space (32) before 'a' (97), so the array order of the children is exactly the order in which <code>String.compareTo</code> compares the next character.</p>` },
    { label: "Store each name once", html: `<p>Walk the name, creating missing nodes, and store the name itself in its last node. If that node already holds a name, the station is a repeat: change nothing and return <code>false</code>. The constructor uses the same private insert, so repeats in the initial list are skipped too.</p>` },
    { label: "Walk to the prefix's node", html: `<p>Follow the prefix one character at a time. If a child is missing, no stored name starts with the prefix, so return an empty list. For the empty prefix the walk stays at the root.</p>` },
    { label: "Collect in preorder and stop at three", html: `<p>At each node, add its name if it has one, then visit the children from index 0 to 26, and check before each child whether three names are already collected. The names come out in increasing order, so the first three are the answer.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> The names stored in the trie are exactly the distinct names added so far, each in the node of its last character. The constructor and <code>addStation</code> keep this, and <code>addStation</code> returns <code>true</code> exactly when the name's node held no name before, that is, when the name was new.</p>
<p><b>The names below a node are the names with its prefix.</b> A name is stored below the node of p exactly when its first |p| characters spell p, so the subtree of the prefix's node holds exactly the matching names. If the walk leaves the trie, no stored name starts with the prefix, and the empty list is right.</p>
<p><b>Preorder meets them in increasing order.</b> Take two names x &lt; y in the subtree. If x is a prefix of y, x's node is an ancestor of y's node, and preorder takes a node's name before anything below it. Otherwise they first differ at some position j with x[j] &lt; y[j]; they share the node of their common prefix, and x lies below the child with the smaller index, because the index order is the character-code order. Preorder finishes that child's whole subtree before it enters the other one, so x comes first.</p>
<p><b>Stopping is safe.</b> The walk produces the matching names in increasing order, so the first three it produces are the three smallest, and the check before each child stops it exactly when three have been collected.</p>`,
  complexity: `<p><b>Time:</b> adding a name of L characters is O(L), so the constructor is O(total length). <code>suggest</code> walks at most 30 characters. Every node lies on the path of a stored name, because nodes are only created while inserting and never removed, so every child the search enters leads to a name. The search therefore enters only nodes on the paths to the names it collects, at most 3 × 30 nodes, and scans at most 27 slots in each: about 2 400 steps per call, however many stations there are. Copying the three names into the result list is O(1).</p>
<p><b>Space:</b> one node per distinct prefix of the stored names, at most 2·10⁵ + 1 nodes. Each holds a 27-slot array of references and a name reference, about 150 bytes with compressed references, so at most about 30 MB; real station names share long prefixes and need far fewer nodes.</p>`,
  traceNote: `<p>Each row shows one call with the stations stored after it, in sorted order. The first <code>suggest("pu")</code> finds three names, and the walk below "pu" visits only the nodes on the way to them. Adding "puri" returns <code>true</code>, adding "pune" a second time returns <code>false</code> and stores nothing. <code>suggest("pz")</code> leaves the trie at its second character, so no node is visited.</p>`,
  wrong: [
    {
      id: "w1", label: "Putting the space after z", defect: "contract",
      find: "        return ch == ' ' ? 0 : ch - 'a' + 1;       // the space (code 32) sorts before 'a' (97)",
      replace: "        return ch == ' ' ? 26 : ch - 'a';          // the space as a 27th letter, after 'z'",
      why: `<p>The trie still finds the right names, but the preorder walk now visits the space child after every letter, so names with a space come out later than <code>String.compareTo</code> puts them. For "kota junction", "kotagiri" and "kota", <code>suggest("kota")</code> returns kota, kotagiri, kota junction. With more than three matches this changes which names are returned, not only their order.</p>`,
      test: { ops: ["StationIndex", "suggest"], a: [[["kota junction", "kotagiri", "kota"]], ["kota"]], e: [null, ["kota", "kota junction", "kotagiri"]] }
    },
    {
      id: "w2", label: "Taking a node's name after its children", defect: "update-order",
      find: "        if (node.name != null) out.add(node.name);          // a name comes before its extensions\n        for (Node child : node.next) {\n            if (out.size() == 3) return;\n            if (child != null) collect(child, out);\n        }",
      replace: "        for (Node child : node.next) {\n            if (out.size() == 3) return;\n            if (child != null) collect(child, out);\n        }\n        if (node.name != null && out.size() < 3) out.add(node.name);   // added after its extensions",
      why: `<p>A name is smaller than every name that extends it, so it must be taken before the walk goes deeper. Visiting the children first lists the longer names first: for "mau", "mau junction" and "maur", <code>suggest("ma")</code> returns mau junction, maur, mau. With many extensions the short name can drop out of the three altogether.</p>`,
      test: { ops: ["StationIndex", "suggest"], a: [[["mau", "mau junction", "maur"]], ["ma"]], e: [null, ["mau", "mau junction", "maur"]] }
    },
    {
      id: "w3", label: "Stopping at more than three", defect: "off-by-one",
      find: "            if (out.size() == 3) return;",
      replace: "            if (out.size() > 3) return;              // one name too many",
      why: `<p>The check runs before each child, so with <code>&gt;</code> the walk enters one more subtree after the third name and adds a fourth. For the five stations starting with "bh", <code>suggest("bh")</code> returns four names. Stop when the list is full, <code>size() == 3</code>.</p>`,
      test: { ops: ["StationIndex", "suggest"], a: [[["bhopal", "bhuj", "bhind", "bhilai", "bhiwani"]], ["bh"]], e: [null, ["bhilai", "bhind", "bhiwani"]] }
    },
    {
      id: "w4", label: "Filtering and sorting every name on each call", defect: "too-slow",
      code: "import java.util.*;\n\nclass StationIndex {\n    private final List<String> names = new ArrayList<>();\n    private final Set<String> seen = new HashSet<>();\n\n    public StationIndex(String[] initial) {\n        for (String name : initial) if (seen.add(name)) names.add(name);\n    }\n\n    public boolean addStation(String name) {\n        if (!seen.add(name)) return false;\n        names.add(name);\n        return true;\n    }\n\n    public List<String> suggest(String prefix) {\n        List<String> matches = new ArrayList<>();\n        for (String name : names) if (name.startsWith(prefix)) matches.add(name);   // every name, every call\n        Collections.sort(matches);\n        return new ArrayList<>(matches.subList(0, Math.min(3, matches.size())));\n    }\n}\n",
      why: `<p>This is correct, and with a few hundred stations it is fast. But each call examines every name and sorts all the matches, although only three are needed. In the performance test 10⁴ names all start with "s", and each of the 2·10⁴ calls sorts 10⁴ strings: more than 10⁹ string comparisons. The trie visits about 90 nodes per call.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>A TreeSet instead of a trie:</b> in a <code>TreeSet&lt;String&gt;</code>, the names with a prefix p are contiguous, starting at <code>ceiling(p)</code>. Take up to three names from there with <code>higher</code> while they start with p: O(log n) comparisons of up to 30 characters per call, and much less code. The trie's cost does not grow with the number of stations, and it can follow the box one keystroke at a time by keeping the current node.</p>`,
    `<p><b>Rank by popularity:</b> the capstone planner can store a search count with each name and keep, in every node, the three best names of its subtree by count (ties by name). Every count change updates the lists on the name's path, O(30 × 3), and a suggestion is then the list stored at the prefix's node.</p>`,
    `<p><b>Static versus changing data:</b> Search Suggestions System sorts a fixed product list once and stores three answers in every node. Here stations keep arriving, so collecting the answer at query time avoids updating stored lists along every new name's path.</p>`,
    `<p><b>Real input:</b> before inserting or searching, normalise the text: lower-case it, trim it and collapse repeated spaces. A station list in several scripts needs map children instead of a 27-slot array.</p>`
  ],
  explain: `<p>"I pin down the order first: String.compareTo, where a space comes before every letter, so kota junction comes before kotagiri. Filtering and sorting all names on every keystroke would work but costs O(n log n) per call, so I use a trie with 27 children per node: index 0 for the space and 1 to 26 for the letters, which makes the array order the same as compareTo's order. Each name is stored in the node of its last character; if that node already has a name, it's a repeat, I store nothing and return false. To suggest, I walk the prefix; if I fall off the trie, nothing matches. Otherwise I search depth-first from that node, taking a node's own name before its children, because a name is smaller than its extensions, and children from index 0 up. That preorder lists names in increasing order, so I stop as soon as I have three. Every node leads to some name, so the search enters at most three paths of thirty nodes: about two thousand steps per call, independent of the number of stations. I'd test a space against a letter, a name that is a prefix of others, repeats, and the empty prefix."</p>`,
  followups: [
    { q: "How would you rank suggestions by how often each station is searched?", a: "Keep a count with every name, and in every node the three best names of its subtree by (count descending, name ascending). When a count changes, walk the name's path and update those small lists, about 30 × 3 comparisons. A suggestion is then the list stored at the prefix's node, O(length of the prefix)." },
    { q: "Would a TreeSet<String> be good enough?", a: "At this size, yes: ceiling(prefix), then up to three higher calls while the names start with the prefix, O(log n) string comparisons per call. The trie pays off when the index is very large, when suggestions must follow each keystroke from the previous position, or when nodes must carry data such as counts." }
  ],
  insight: {
    trigger: "Suggest the first k names with a typed prefix, in sorted order, while new names keep arriving.",
    technique: "A trie whose child order matches String.compareTo, and a preorder search from the prefix's node that stops after k names.",
    invariant: "Children are indexed in character-code order (the space first), and a node's own name is taken before its children, so the search meets names in increasing order.",
    trap: "Putting the space after z; taking a node's name after its children; collecting one name too many; filtering and sorting every name on each call."
  },
  related: ["P0208", "P1268", "P0677", "P0720"]
};
