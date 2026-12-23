export default {
  id: "P0138",
  source: "LeetCode 138",
  site: "leetcode",
  num: 138,
  title: "Copy List with Random Pointer",
  url: "https://leetcode.com/problems/copy-list-with-random-pointer/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["linked-list", "hashing"],
  module: "m10",

  contract: `<p>You get the head of a singly linked list in which every node also has a <code>random</code> pointer that refers to any node of the same list (possibly itself) or is <code>null</code>. Return the head of a <b>deep copy</b>: brand-new nodes, one per original node, with the same values, where each copy's <code>next</code> and <code>random</code> refer to the matching <i>copies</i>, never to original nodes. The original list must be left exactly as it was. On this page a list is written as pairs <code>[val, randomIndex]</code>, where <code>randomIndex</code> is the position of the node that <code>random</code> refers to (<code>null</code> for none); the harness builds real nodes from it and checks the copy node by node.</p>`,
  clarify: [
    { q: "Where can a random pointer point?", a: "To any node of the list: an earlier one, a later one, the node itself, or nowhere (null). So when you copy a node, the node its random refers to may not have been copied yet." },
    { q: "Can two nodes have the same value?", a: "Yes. A value therefore does not identify a node; the copy has to follow node identity, not values." },
    { q: "May I change the original list while copying?", a: "Only temporarily. The interleaving trick links copies into the original and is allowed, but every original next pointer must be restored before you return." },
    { q: "Can the list be empty?", a: "Yes, n can be 0. Then the answer is null." }
  ],
  constraints: `<p>0 ≤ n ≤ 1000 nodes · −10⁴ ≤ <code>Node.val</code> ≤ 10⁴ · <code>Node.random</code> is <code>null</code> or refers to a node of the same list</p>`,
  target: `<p>With n ≤ 1000, even an O(n²) copy runs in about 10⁶ steps, so speed is not what is tested. The expected answer is O(n) time: first with a hash map from original to copy (O(n) extra space), and then, as the usual follow-up, with O(1) extra space by interleaving the copies into the original list.</p>`,
  handExample: {
    input: "list = [[4, 2], [8, null], [15, 0], [16, 2]] (each pair is a value and the index its random refers to). Write the copy in the same format.",
    answer: "[[4, 2], [8, null], [15, 0], [16, 2]]",
    accept: ["[[4, 2], [8, null], [15, 0], [16, 2]]", "[[4,2],[8,null],[15,0],[16,2]]"],
    explain: `<p>The copy has the same shape, so it prints the same: copy 0 has random pointing to copy 2, copy 1 has none, copy 2 points back to copy 0 and copy 3 points to copy 2. What differs is invisible in this format and is exactly what the harness checks: every one of those pointers refers to a new node, not to a node of the original list.</p>`
  },
  six: {
    contract: "Return a deep copy of a list whose nodes also have a random pointer: new nodes with the same values, with each copy's next and random pointing to copies; leave the original unchanged.",
    constraints: "n ≤ 1000, values in ±10⁴ and they may repeat. Aim for O(n) time; O(n) extra space with a map, O(1) with interleaving.",
    example: "[[1, 0]], one node whose random points to itself → [[1, 0]], where the copy's random points to the copy, not to the original node.",
    brute: "Copy the next chain, then for each node find the position of its random target by walking the original from the head, and walk the copy to the same position: O(n²) time, O(1) extra space.",
    bottleneck: "The walks that answer 'which copy belongs to this original node?'. A map from each original node to its copy answers that in O(1).",
    invariant: "Every original node has exactly one copy, made before any pointer is wired, and every pointer already wired in a copy leads to a copy. It breaks if random is copied as it is (it still points into the original) or if a fresh node is made for each random target."
  },
  hints: {
    h1: `<p>Values can repeat, so a value cannot tell you which node a random pointer means. What could you use as the key when you need "the copy of this node"?</p>`,
    h2: `<p>Make all the copies first, before wiring anything, and remember for every original node which copy belongs to it. Then a copy's <code>next</code> is "the copy of the original's next", and its <code>random</code> is "the copy of the original's random".</p>`,
    idea: `<p>Two passes over a <code>HashMap&lt;Node, Node&gt;</code>. Pass 1: <code>copyOf.put(cur, new Node(cur.val))</code> for every node. Pass 2: <code>copy.next = copyOf.get(cur.next)</code> and <code>copy.random = copyOf.get(cur.random)</code>. <code>HashMap.get(null)</code> returns <code>null</code>, so the last node and null randoms need no special case. Return <code>copyOf.get(head)</code>.</p>`
  },
  steps: [
    { label: "Make one copy per node", html: `<p>Walk the list once and map each original node to a new node with the same value. <code>Node</code> does not override <code>equals</code> or <code>hashCode</code>, so <code>HashMap</code> compares nodes by identity, which is what we want when values repeat.</p>` },
    { label: "Wire next and random through the map", html: `<p>Walk the list again. For each original node, set its copy's <code>next</code> to the copy of its <code>next</code> and its copy's <code>random</code> to the copy of its <code>random</code>. Because every copy already exists, a random pointer to a later node works as well as one to an earlier node.</p>` },
    { label: "Return the copy of the head", html: `<p><code>copyOf.get(head)</code> is the head of the new list. For an empty list <code>head</code> is <code>null</code> and so is the answer. The original nodes were only read, never written.</p>` }
  ],
  correctness: `<p><b>After pass 1.</b> <code>copyOf</code> maps each of the n original nodes to its own new node with the same value. Distinct originals get distinct copies, because each iteration creates a new object.</p>
<p><b>Invariant of pass 2.</b> For every original node <code>x</code> already processed, <code>copy(x).next = copy(x.next)</code> and <code>copy(x).random = copy(x.random)</code>, where <code>copy(null) = null</code>.</p>
<p><b>Initialisation.</b> No node is processed, so the statement is true.</p>
<p><b>Maintenance.</b> Processing <code>cur</code> sets exactly those two fields of <code>copy(cur)</code>, using the map. All copies exist after pass 1, so the lookups succeed whatever the direction of <code>random</code>. No other copy is touched.</p>
<p><b>Termination.</b> After all n nodes, following <code>next</code> from <code>copy(head)</code> visits <code>copy(node 0)</code>, <code>copy(node 1)</code>, … and ends with <code>null</code> after <code>copy(node n−1)</code>, and each copy's random refers to the copy of the original's random target. Every pointer leads to a value of the map, so to a new node, never an original. The original list was only read, so it is unchanged.</p>`,
  complexity: `<p><b>Time:</b> two passes of n iterations. Each iteration does one or two <code>HashMap</code> operations (O(1) on average; the identity hash codes of nodes spread well) and a few assignments, so O(n) in total.</p>
<p><b>Space:</b> the n copies are the output and are not counted as extra. The map adds n entries, each a <code>HashMap.Node</code> of about 32 bytes plus a slot in the table, so O(n) extra space. The interleaving version in the variations needs only O(1) extra space.</p>`,
  traceNote: `<p>The pass 1 rows make the copies, with their pointers still <code>null</code>. In the first row of pass 2, the copy of 4 gets its random pointer to the copy of 15, a node further down the list. That works only because pass 1 made every copy before any pointer was wired.</p>`,
  wrong: [
    {
      id: "w1", label: "Copying the random pointer as it is", defect: "state-leak",
      find: "            copy.random = copyOf.get(cur.random);\n",
      replace: "            copy.random = cur.random;                          // still an original node\n",
      why: `<p>This is a shallow copy of <code>random</code>: the new node refers to an original node, so the two lists share nodes. The values still print correctly, which is why the bug survives a quick look; the harness checks identity and reports that the copy's random points into the original list.</p>`,
      test: { a: [[[1, 0]]], e: [[1, 0]] }
    },
    {
      id: "w2", label: "Making a new node for each random target", defect: "invariant",
      find: "            copy.random = copyOf.get(cur.random);\n",
      replace: "            copy.random = cur.random == null ? null : new Node(cur.random.val);\n",
      why: `<p>The rule is one copy per original node. A fresh node with the right value is a second, unconnected copy: it is not in the copied list, and changing one copy would not change the other. The harness reports that the random pointer leads to a node outside the copied list.</p>`,
      test: { a: [[[7, 1], [8, null]]], e: [[7, 1], [8, null]] }
    },
    {
      id: "w3", label: "Interleaving without restoring the original", defect: "state-leak",
      code: `class Solution {
    public Node copyRandomList(Node head) {
        if (head == null) return null;
        for (Node cur = head; cur != null; cur = cur.next.next) {   // weave: A, A', B, B', ...
            Node copy = new Node(cur.val);
            copy.next = cur.next;
            cur.next = copy;
        }
        for (Node cur = head; cur != null; cur = cur.next.next)
            if (cur.random != null) cur.next.random = cur.random.next;
        Node copyHead = head.next;
        for (Node copy = copyHead; copy.next != null; copy = copy.next)
            copy.next = copy.next.next;                               // unweaves the copies only
        return copyHead;
    }
}
`,
      why: `<p>The O(1)-space trick links each copy right after its original, which changes the original's <code>next</code> pointers. This version separates the copies but never sets <code>cur.next = cur.next.next</code> for the originals, so the caller's list still runs through copy nodes. The copy is right; the input is damaged, and the harness checks the input after the call.</p>`,
      test: { a: [[[5, null]]], e: [[5, null]] }
    },
    {
      id: "w4", label: "Interleaving without the null check on random", defect: "null-pointer",
      code: `class Solution {
    public Node copyRandomList(Node head) {
        if (head == null) return null;
        for (Node cur = head; cur != null; cur = cur.next.next) {   // weave: A, A', B, B', ...
            Node copy = new Node(cur.val);
            copy.next = cur.next;
            cur.next = copy;
        }
        for (Node cur = head; cur != null; cur = cur.next.next)
            cur.next.random = cur.random.next;                        // fails when random is null
        Node copyHead = head.next;
        for (Node cur = head; cur != null; cur = cur.next) {
            Node copy = cur.next;
            cur.next = copy.next;                                     // restore the original
            copy.next = copy.next == null ? null : copy.next.next;
        }
        return copyHead;
    }
}
`,
      why: `<p>In the interleaved list the copy of <code>x.random</code> is <code>x.random.next</code>, but only when <code>x.random</code> is not <code>null</code>. The map version gets this for free from <code>HashMap.get(null)</code>; here the first node without a random pointer throws a <code>NullPointerException</code>.</p>`,
      test: { a: [[[1, 1], [2, null]]], e: [[1, 1], [2, null]] }
    }
  ],
  variations: [
    `<p><b>O(1) extra space by interleaving:</b> insert each copy right after its original (A → A′ → B → B′ …). Then the copy of any node <code>x</code> is <code>x.next</code>, so a second pass sets <code>x.next.random = (x.random == null) ? null : x.random.next</code>. A third pass separates the lists and restores every original <code>next</code>. Wrong versions w3 and w4 show the two places where this goes wrong.</p>`,
    `<p><b>Clone Graph (LeetCode 133):</b> the same map from original to copy, filled during a BFS or DFS. Record the copy in the map <i>before</i> visiting the neighbours, because cycles lead back to nodes that are being copied.</p>`,
    `<p><b>Recursive copy with memoisation:</b> <code>copy(x)</code> returns the map entry if there is one; otherwise it creates the copy, records it, and only then sets <code>next = copy(x.next)</code> and <code>random = copy(x.random)</code>. Recording before recursing stops endless recursion through random cycles. The recursion can be n frames deep.</p>`
  ],
  explain: `<p>"The values can repeat, so I can't use them to find nodes; I'll key everything by node identity. First I check the cases: random can point forwards, backwards, to the node itself or to null, and the list can be empty. My approach is two passes with a hash map from each original node to its copy. In the first pass I create one copy per node, with the same value and no pointers yet. In the second pass I set each copy's next to the copy of the original's next, and its random to the copy of the original's random. Making all the copies first is what lets a random pointer refer to a node further down. HashMap.get of null returns null, so the tail and null randoms need no special case. The invariant is one copy per original, and every wired pointer leads to a copy. That's O(n) time and O(n) extra space for the map. If you want O(1) extra space, I'd interleave the copies after their originals, set the randoms through next, and then split the lists and restore the original. I'd test an empty list, a node pointing to itself, and equal values."</p>`,
  followups: [
    { q: "Can you do it with O(1) extra space?", a: "Yes: weave each copy in after its original, so the copy of x is x.next; set x.next.random = x.random.next when x.random is not null; then split the two lists, restoring every original next. It is still O(n) time." },
    { q: "Why not key the map by value?", a: "Values can repeat, so two different nodes with value 6 would share one copy and the structure would collapse. Keying by the node object works because Node keeps Object's identity-based equals and hashCode; if a node class overrode equals by value, IdentityHashMap would be the safe choice." }
  ],
  insight: {
    trigger: "Copy a structure whose pointers can refer to any node (random pointers, graphs), so the copy must keep the shape of the references, not just the values.",
    technique: "A map from each original node to its copy: create every copy first, then wire the pointers through the map (or weave the copies into the list to save the map).",
    invariant: "Exactly one copy per original node, and every pointer of a copy leads to a copy.",
    trap: "Copying random as it is, so it still points into the original; making a new node per random target; leaving the original woven with the copies."
  },
  related: ["P0133", "P0146", "P0141", "P0206"]
};
