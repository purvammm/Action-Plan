export default {
  id: "P0297",
  source: "LeetCode 297",
  site: "leetcode",
  num: 297,
  title: "Serialize and Deserialize Binary Tree",
  url: "https://leetcode.com/problems/serialize-and-deserialize-binary-tree/",
  difficulty: "Hard",
  tier: 1,
  minutes: 40,
  patterns: ["tree-dfs", "design", "strings"],
  module: "m14",

  contract: `<p>Write a class <code>Codec</code> with two methods. <code>serialize(root)</code> turns any binary tree, possibly empty, into a <code>String</code>; <code>deserialize(data)</code> turns such a string back into a tree with the same shape and the same values. The format is yours to choose. The judge serialises with one <code>Codec</code> object and deserialises with a second, fresh one, so the string must carry everything: nothing may be remembered between the two calls.</p>
<p>The driver here does the same round trip and compares the rebuilt tree with the original as level-order arrays. It also rejects a rebuilt tree that reuses nodes of the original, and a <code>serialize</code> that changes the tree.</p>`,
  clarify: [
    { q: "Do I have to use LeetCode's level-order format?", a: "No. Any format works as long as deserialize rebuilds exactly the tree that was serialised. LeetCode's own array notation is one valid choice, not a requirement." },
    { q: "May the Codec keep state between the two calls?", a: "No. The two calls use different objects, so the string is the only channel. Hiding the tree in a static field is cheating, and the driver detects it because the 'rebuilt' tree would be made of the original nodes." },
    { q: "Can values be negative or repeat?", a: "Yes, from −1000 to 1000 with repeats. So a missing child cannot be marked with a number in that range, and the separator must not clash with the minus sign." },
    { q: "Can the tree be empty, and how large can it be?", a: "It can be empty, and the empty tree must survive the round trip too. There are at most 10⁴ nodes, possibly in one chain." }
  ],
  constraints: `<p>0 ≤ number of nodes ≤ 10⁴ · −1000 ≤ <code>Node.val</code> ≤ 1000</p>`,
  target: `<p>Both directions should be O(n) time with an O(n) string: every node and every missing child is written once and read once. With 10⁴ nodes the limits are generous, so the real target is a format that is decodable without extra information, and code that does not copy the string repeatedly. Recursion depth equals the height, up to 10⁴ for a chain.</p>`,
  handExample: {
    input: "a tree with root 1; its left child 2 has only a right child, 4; its right child 3 is a leaf. Write it in LeetCode's level-order notation.",
    answer: "[1, 2, 3, null, 4]",
    accept: ["[1, 2, 3, null, 4]", "[1,2,3,null,4]", "1, 2, 3, null, 4"],
    explain: `<p>Level by level, left to right: 1; then 2 and 3; then the children of 2, which are null and 4. The children of 3 and 4 are all null, and trailing nulls are left out, so the array is <code>[1, 2, 3, null, 4]</code>. The <code>null</code> in the middle is what keeps the shape: without it, 4 would read as the left child of 2. Any serialisation needs some way to say "no child here".</p>`
  },
  six: {
    contract: "One method turns any tree, even an empty one, into a String; the other, on a fresh Codec, turns that String back into an equal tree built from new nodes. The format is mine.",
    constraints: "Up to 10⁴ nodes, values −1000 to 1000 (no numeric marker for null, and a separator that survives the minus sign): O(n) time and string length.",
    example: "Root 1, left child 2 with a right child 4, right child 3 → LeetCode's notation [1, 2, 3, null, 4]; preorder with # for each missing child gives 1,2,#,4,#,#,3,#,#.",
    brute: "LeetCode's level-order notation with a queue on both sides: O(n), but the writer and the reader must keep two loops in step. Writing only the values loses the shape.",
    bottleneck: "Values alone do not determine a shape: [1, 2] and [1, null, 2] both have preorder 1, 2. A marker for every missing child makes preorder decodable on its own, with one simple recursion on each side.",
    invariant: "read() consumes exactly the tokens of one subtree (its preorder with markers) and returns that subtree. It breaks if the marker can also be a real value, such as −1."
  },
  hints: {
    h1: `<p>Write the values of <code>[1, 2]</code> and of <code>[1, null, 2]</code> in preorder. You get the same text for two different trees. What extra information would let a reader tell them apart?</p>`,
    h2: `<p>Write a marker such as <code>#</code> for every missing child. Then preorder is decodable on its own: a reader that meets a value creates a node and reads its left subtree, then its right subtree; a reader that meets <code>#</code> knows that subtree is empty. Exactly which tokens does one call of the reader consume?</p>`,
    idea: `<p><code>serialize</code>: a preorder walk that appends each value, or <code>#</code> for <code>null</code>, with a comma between tokens, into one <code>StringBuilder</code>. <code>deserialize</code>: split on commas and walk the tokens with one shared <code>Iterator</code>: <code>read()</code> takes the next token; <code>#</code> returns <code>null</code>; otherwise create the node, then <code>node.left = read()</code> and <code>node.right = read()</code>.</p>`
  },
  steps: [
    { label: "Choose a format that keeps the shape", html: `<p>Preorder, with a marker <code>#</code> for every <code>null</code> link and a comma between tokens. The marker cannot be mistaken for a value, and commas separate multi-digit and negative numbers safely. A tree with n nodes has n + 1 null links, so the string has 2n + 1 tokens.</p>` },
    { label: "Write in preorder", html: `<p><code>write(node, out)</code> appends a comma unless <code>out</code> is empty, then <code>#</code> for <code>null</code>, or the value followed by the left subtree and the right subtree. One <code>StringBuilder</code> is shared by all calls, so each character is written once.</p>` },
    { label: "Read with one shared cursor", html: `<p>Split the string on commas and wrap the array in an <code>Iterator&lt;String&gt;</code>, which every call of <code>read</code> advances. A call takes one token: <code>#</code> means an empty subtree; a number becomes a node whose left and right children are the next two subtrees, read in that order.</p>` },
    { label: "Check the edge cases by hand", html: `<p>The empty tree is written as <code>#</code> and read back as <code>null</code>. <code>[1, null, 2]</code> becomes <code>1,#,2,#,#</code>: the first <code>#</code> tells the reader that 1 has no left child, so 2 must be its right child.</p>` }
  ],
  correctness: `<p><b>Return-value design.</b> The reader's contract has two parts: <code>read()</code> returns the root of the subtree it decoded, and as a side effect it advances the shared iterator past exactly that subtree's tokens. The parent relies on both: after the left call returns, the next token is the start of the right subtree.</p>
<p><b>The encoding.</b> Define enc(empty) = <code>#</code> and enc(T) = T's root value, then enc(left subtree), then enc(right subtree), separated by commas. By induction on the subtree, <code>write</code> appends exactly enc(T): the empty case appends <code>#</code>, and the other case appends the value and then, by the induction hypothesis, the two encodings.</p>
<p><b>Claim.</b> If the unread tokens begin with enc(T) for some tree T, then <code>read()</code> returns a tree equal to T and consumes exactly the tokens of enc(T).</p>
<p><b>Proof by induction on the number of nodes in T.</b> <i>Base case:</i> T is empty, so the next token is <code>#</code>; the call consumes it and returns <code>null</code>. <i>Inductive step:</i> the next token is T's root value, never <code>#</code> because the marker is not a number, so the call creates the root and consumes one token. The remaining tokens begin with enc(left) followed by enc(right). By the induction hypothesis the first recursive call returns the left subtree and consumes exactly enc(left), so the tokens now begin with enc(right), and the second call returns the right subtree. In total the call consumed exactly enc(T).</p>
<p><b>Conclusion.</b> <code>deserialize(serialize(T))</code> starts with exactly enc(T) unread, so it returns a tree equal to T, built from new nodes. The base case is where the choice of marker matters: if the marker could also be a value, a real node would be read as an empty subtree.</p>`,
  complexity: `<p><b>Time:</b> <code>serialize</code> visits each of the n nodes and the n + 1 null links once and appends at most six characters each, amortised O(1) per character in a <code>StringBuilder</code>: O(n). <code>deserialize</code> splits the string in O(length) = O(n), then makes one <code>read</code> call per token, 2n + 1 calls, each with an <code>Integer.parseInt</code> of at most five characters: O(n).</p>
<p><b>Space:</b> the string has 2n + 1 tokens, at most about 8n characters, and <code>split</code> creates an array of 2n + 1 small strings: O(n). Both recursions are as deep as the tree, O(h). In a measurement with JDK 21, a default 1 MB thread stack held only about 8 200 frames of a reader of this shape on a cold run, so a chain of 10⁴ nodes can overflow there; the harness runs your code on a 64 MB stack, which held about 770 000. If very deep trees are possible, the level-order format read with a queue needs no recursion at all.</p>
<p><b>A trap that is not slow enough to fail here:</b> building the string with <code>+</code> in the recursion (<code>val + "," + serialize(left) + "," + serialize(right)</code>) copies every partial string again at each level, O(n·h) characters. In a quick measurement it took 30 to 110 ms on a chain of 10⁴ nodes against under 1 ms with the <code>StringBuilder</code>; correct, but quadratic.</p>`,
  traceNote: `<p>The rows show <code>deserialize</code> reading the string that <code>serialize</code> wrote, one token per call of <code>read</code>. After 1 comes the whole left subtree (2, #, #) before the right subtree begins with 3: each call consumes exactly its own subtree's tokens, so the next token always starts the next subtree. Five nodes give eleven tokens: five values and six markers, one per null link.</p>`,
  wrong: [
    {
      id: "w1", label: "Writing values only and rebuilding as a search tree", defect: "wrong-technique",
      code: "class Codec {\n    // Encodes a tree to a single string: preorder values only, no markers.\n    public String serialize(TreeNode root) {\n        StringBuilder out = new StringBuilder();\n        write(root, out);\n        return out.toString();\n    }\n\n    private void write(TreeNode node, StringBuilder out) {\n        if (node == null) return;\n        if (out.length() > 0) out.append(',');\n        out.append(node.val);\n        write(node.left, out);\n        write(node.right, out);\n    }\n\n    // Decodes by inserting each value into a binary search tree.\n    public TreeNode deserialize(String data) {\n        if (data.isEmpty()) return null;\n        TreeNode root = null;\n        for (String token : data.split(\",\")) root = insert(root, Integer.parseInt(token));\n        return root;\n    }\n\n    private TreeNode insert(TreeNode node, int val) {\n        if (node == null) return new TreeNode(val);\n        if (val < node.val) node.left = insert(node.left, val);\n        else node.right = insert(node.right, val);\n        return node;\n    }\n}\n",
      why: `<p>Preorder values plus search-tree insertion rebuild a <i>binary search tree</i> correctly (that is LeetCode 449), but this tree has no ordering. On <code>[1, 2]</code>, 2 is the left child of 1; inserting 1 and then 2 puts 2 on the right, giving <code>[1, null, 2]</code>. Without markers, the values do not say where each subtree ends, so the shape is lost.</p>`,
      test: { a: [[1, 2]], e: [1, 2] }
    },
    {
      id: "w2", label: "A null marker that is also a legal value", defect: "constraint",
      find: "    private static final String NULL = \"#\";",
      replace: "    private static final String NULL = \"-1\";         // -1 is also a legal node value",
      why: `<p>Values run from −1000 to 1000, so −1 can be a real node. The tree <code>[-1]</code> is written as <code>-1,-1,-1</code>, and the reader takes the first token as "empty subtree" and returns an empty tree. The induction's base case needs a marker that no value token can equal: a symbol such as <code>#</code>, or a number outside the range.</p>`,
      test: { a: [[-1]], e: [-1] }
    },
    {
      id: "w3", label: "The empty tree as an empty string", defect: "edge-case",
      find: "        StringBuilder out = new StringBuilder();\n        write(root, out);",
      replace: "        if (root == null) return \"\";                  // the empty tree as an empty string\n        StringBuilder out = new StringBuilder();\n        write(root, out);",
      why: `<p>Special-casing the empty tree in <code>serialize</code> needs a matching case in <code>deserialize</code>, and here it is missing. Java's <code>"".split(",")</code> returns an array holding one empty string, not an empty array, so the reader gets the token <code>""</code> and <code>Integer.parseInt("")</code> throws a <code>NumberFormatException</code>. Writing <code>#</code> for the empty tree, as the reference does, needs no special case at all.</p>`,
      test: { a: [[]], e: [] }
    }
  ],
  variations: [
    `<p><b>The level-order format:</b> write the tree breadth-first with a queue, a marker for each missing child; read it back by polling a parent from a queue and taking the next two tokens as its children. No recursion, so very deep trees are safe; this is the notation LeetCode uses in its tests.</p>`,
    `<p><b>Serialize and Deserialize BST (LeetCode 449):</b> for a search tree the in-order is the sorted values, so preorder values without markers are enough; rebuild with value bounds in O(n). The string is shorter by the n + 1 markers.</p>`,
    `<p><b>Construct Binary Tree from Preorder and Inorder Traversal (LeetCode 105):</b> without markers, a second traversal is what recovers the shape. The markers here do the job of the in-order split.</p>`,
    `<p><b>Find Duplicate Subtrees (LeetCode 652):</b> serialise every subtree in this exact preorder-with-markers format and count the strings in a <code>HashMap</code>; equal strings mean equal subtrees, because the encoding is decodable.</p>`
  ],
  explain: `<p>"The format is up to me, and the string has to carry everything, because the judge deserialises with a different Codec object. Writing only the values in preorder loses the shape: a root with a left child and a root with a right child give the same text. So I write a marker, a hash sign, for every missing child, and put commas between tokens, since values can be negative and have several digits. Serialising is a preorder walk into one StringBuilder. For deserialising I split on commas and keep one iterator shared by all calls. Each call reads one token: a hash means an empty subtree and returns null; a number becomes a node, and then I read its left subtree and then its right subtree. The invariant is that one call consumes exactly the tokens of one subtree, so after the left call the iterator sits at the start of the right subtree; that's an induction on the subtree size. Both directions are O(n) time, the string has 2n plus 1 tokens, and the recursion is as deep as the tree; for very deep trees I'd switch to the level-order format with a queue. I'd test the empty tree, a single node, a root with only a right child, and a negative value like minus one."</p>`,
  followups: [
    { q: "How would you make the string shorter?", a: "Write a binary format instead of text: for example, two bits per node saying which children exist, followed by the values as shorts, in a byte array. For a search tree, drop the markers entirely and rebuild from preorder with bounds, as in LeetCode 449. In text form, trailing markers at the end can also be dropped." },
    { q: "What if the tree can be a million levels deep?", a: "Both recursions would overflow a normal thread stack. Use the level-order format: the writer is a breadth-first loop with an ArrayDeque, and the reader keeps a queue of nodes waiting for their children and reads two tokens per parent. Same O(n) time, no recursion." }
  ],
  insight: {
    trigger: "Turn a tree (or any recursive structure) into text and back, or compare subtrees by content.",
    technique: "Preorder with a marker for every null link, comma-separated, written into one StringBuilder; read back in the same order with one shared iterator.",
    invariant: "read() consumes exactly one subtree's tokens and returns that subtree.",
    trap: "Dropping the markers, a marker that is also a legal value, and the empty tree: \"\".split(\",\") is [\"\"], not an empty array."
  },
  related: ["P0105", "P0102", "P0094"]
};
