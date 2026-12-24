export default {
  id: "P0341",
  source: "LeetCode 341",
  site: "leetcode",
  num: 341,
  title: "Flatten Nested List Iterator",
  url: "https://leetcode.com/problems/flatten-nested-list-iterator/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["design", "stack"],
  module: "m27",

  contract: `<p>You receive a nested list: each element is a <code>NestedInteger</code> that holds either one integer or a list whose elements are again <code>NestedInteger</code>s. Write <code>NestedIterator</code>, an <code>Iterator&lt;Integer&gt;</code> built from that list, whose <code>next()</code> returns the integers one at a time in the order they appear when the structure is read left to right (inner lists in place), and whose <code>hasNext()</code> says whether any integer remains. The judge calls <code>hasNext()</code> and <code>next()</code> in a loop and compares the collected integers with the flattened list.</p>`,
  clarify: [
    { q: "Can a list be empty, or hold only empty lists?", a: "Yes. [[]] and [[], [[]]] contain no integers at all, so hasNext() must return false at once. This is the case that breaks most first attempts." },
    { q: "Will hasNext() be called exactly once before each next()?", a: "LeetCode's judge does that, but the Iterator contract allows hasNext() any number of times and next() without it. A correct iterator returns the same integers either way; some tests here call hasNext() twice before every next()." },
    { q: "May I flatten everything in the constructor?", a: "Yes, and it is the simplest correct answer: O(N) memory and all the work up front. Interviewers usually follow up by asking for the lazy version, which keeps memory proportional to the nesting depth." },
    { q: "How deep can the nesting go?", a: "The statement only limits the top level to 500 elements, so a long chain of lists inside lists is possible. A recursive walk is as deep as the nesting; an explicit stack avoids recursion entirely." }
  ],
  constraints: `<p>1 ≤ number of top-level elements ≤ 500 · every integer lies in [−10⁶, 10⁶] · the nesting depth is not limited by the statement</p>`,
  target: `<p>Let N be the number of integers and L the number of lists. Every approach must look at every element once, so O(N + L) total work is the floor, and it is tiny here. The design question is memory and laziness: flattening up front stores all N integers, while a stack of iterators stores one iterator per list you are currently inside, O(depth), and does the work only as integers are requested.</p>`,
  handExample: {
    input: "nestedList = [[], [1, [2]], [[]], 3]. Which integers does the iterator return, in order?",
    answer: "1, 2, 3",
    accept: ["1, 2, 3", "[1, 2, 3]", "1 2 3"],
    explain: `<p>Read left to right and step into each inner list where it stands. The first element is an empty list and gives nothing; <code>[1, [2]]</code> gives 1 and then 2; <code>[[]]</code> holds only an empty list and gives nothing; the last element is 3.</p>`
  },
  six: {
    contract: "Iterate over every integer of a nested list, left to right with inner lists in place; next returns the next integer, hasNext says whether one remains; lists may be empty or hold only empty lists.",
    constraints: "At most 500 top-level elements, values within ±10⁶, any depth: O(N + L) total time, and ideally O(depth) extra memory.",
    example: "[[3, 4], 5, [6]] → 3, 4, 5, 6; [[]] → nothing at all.",
    brute: "Flatten recursively into an ArrayList in the constructor and walk it with an index: O(N + L) time, O(N) memory, recursion as deep as the nesting.",
    bottleneck: "Speed is not the issue; deciding hasNext is. An unfinished list may still hold no integers, so hasNext must find the next integer, keep it, and stay put until next takes it.",
    invariant: "Either pending holds the next integer, or the integers still to come are exactly those the stacked iterators have not reached, top first. It breaks if hasNext only checks for unfinished lists, or reads past a pending integer when it is called again."
  },
  hints: {
    h1: `<p>When can <code>hasNext()</code> honestly answer true? Try the input <code>[[], [[]]]</code>: no list is used up, yet there is nothing to return.</p>`,
    h2: `<p>Let <code>hasNext()</code> do the searching: move forward until you are holding an integer, or nothing is left. To move through nested lists without recursion, keep a stack of iterators, one per list you are inside, with the innermost on top.</p>`,
    idea: `<p>A private <code>advance()</code>: while no integer is pending and the stack is not empty, pop the top iterator if it is finished; otherwise take its next item, and either keep it as <code>pending</code> (an integer) or push its list's iterator. <code>hasNext()</code> calls <code>advance()</code> and returns <code>pending != null</code>; <code>next()</code> calls <code>advance()</code>, hands over <code>pending</code> and clears it.</p>`
  },
  steps: [
    { label: "Choose the state", html: `<p>An <code>ArrayDeque&lt;Iterator&lt;NestedInteger&gt;&gt;</code> used as a stack, holding one iterator for each list the walk is currently inside, the innermost on top, and an <code>Integer pending</code> for an integer that has been found but not yet returned. The constructor pushes the iterator of the outer list.</p>` },
    { label: "Advance until an integer is pending", html: `<p>Loop while <code>pending == null</code> and the stack is not empty. If the top iterator has no more items, that list is used up: pop it. Otherwise take its next item: an integer becomes <code>pending</code>; a list is entered by pushing its iterator. Empty lists are pushed and popped straight away and give nothing.</p>` },
    { label: "hasNext: advance, then look", html: `<p>Call <code>advance()</code> and return <code>pending != null</code>. When an integer is already pending, <code>advance()</code> does nothing, so calling <code>hasNext()</code> twice cannot skip an integer.</p>` },
    { label: "next: advance, then hand over", html: `<p>Call <code>advance()</code> too, so that <code>next()</code> works even when the caller skipped <code>hasNext()</code>. Throw <code>NoSuchElementException</code> if nothing is pending; otherwise return <code>pending</code> and set it back to <code>null</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Between calls, either <code>pending</code> holds the next integer of the flattened order, or <code>pending</code> is <code>null</code> and the integers still to come are exactly those that the iterators on the stack have not reached yet, taken from the top iterator down.</p>
<p><b>Initialisation.</b> The stack holds the iterator of the whole list and nothing is pending, so the integers to come are all of them, in order.</p>
<p><b>Maintenance of advance().</b> Popping a finished iterator loses nothing, because it has no items left. Taking the next item from the top iterator takes the first unread item of the innermost open list, and every item before it in the flattened order has already been read. If it is an integer, it is therefore the next integer, and keeping it as <code>pending</code> satisfies the invariant. If it is a list, its integers come before everything that follows it, which is exactly what pushing its iterator on top expresses.</p>
<p><b>Termination.</b> Each loop step either reads one item or pops one iterator, and there are only N + L items, so <code>advance()</code> stops, with an integer pending or with the stack empty. An empty stack means no integer is left, so <code>hasNext()</code> answers correctly in both cases, and <code>next()</code> returns the next integer. Because <code>advance()</code> does nothing while an integer is pending, extra <code>hasNext()</code> calls never change what <code>next()</code> returns.</p>`,
  complexity: `<p><b>Time.</b> Over the whole iteration every item is read from its list's iterator once, and every list's iterator is pushed once and popped once, so all calls together cost O(N + L). One call can take longer, for example when it skips a long run of empty lists, but that work is paid once, so the cost per integer returned is amortised O(1 + L/N). <code>ArrayDeque</code> <code>push</code>, <code>pop</code> and <code>peek</code> are O(1) (amortised for <code>push</code>).</p>
<p><b>Space.</b> The stack holds one iterator per open list, O(depth): 10⁴ iterators for the deepest performance test, and a handful for ordinary inputs. Nothing is copied; flattening up front would need O(N) memory instead.</p>`,
  traceNote: `<p>Watch the stack depth. After <code>next()</code> returns 1 the depth is 1; the next <code>hasNext()</code> pushes the iterator of <code>[2, []]</code> and stops at 2. After 2 is returned, <code>hasNext()</code> pushes the empty list, pops it and its parent, and stops at 3. The final <code>hasNext()</code> pops the outer list and answers false.</p>`,
  wrong: [
    {
      id: "w1", label: "A hasNext that only checks for unfinished lists", defect: "edge-case",
      code: "import java.util.*;\n\npublic class NestedIterator implements Iterator<Integer> {\n    private final ArrayDeque<Iterator<NestedInteger>> stack = new ArrayDeque<>();\n\n    public NestedIterator(List<NestedInteger> nestedList) {\n        stack.push(nestedList.iterator());\n    }\n\n    @Override\n    public Integer next() {\n        NestedInteger item = stack.peek().next();\n        while (!item.isInteger()) {                         // go down until an integer\n            stack.push(item.getList().iterator());\n            item = stack.peek().next();                     // fails when that list is empty\n        }\n        return item.getInteger();\n    }\n\n    @Override\n    public boolean hasNext() {\n        while (!stack.isEmpty() && !stack.peek().hasNext()) stack.pop();\n        return !stack.isEmpty();                            // an unfinished list may hold no integers\n    }\n}\n",
      why: `<p>This <code>hasNext()</code> answers "is some list unfinished?", not "is there another integer?". For <code>[[]]</code> the outer list still has one item, the empty list, so <code>hasNext()</code> says true; <code>next()</code> then steps into the empty list and its <code>next()</code> throws <code>NoSuchElementException</code>. The same happens after the last integer of <code>[1, []]</code>. Only searching ahead until an integer is actually found makes <code>hasNext()</code> honest.</p>`,
      test: { a: [[[]], 1], e: [] }
    },
    {
      id: "w2", label: "A hasNext that reads further every time it is called", defect: "contract",
      code: "import java.util.*;\n\npublic class NestedIterator implements Iterator<Integer> {\n    private final ArrayDeque<Iterator<NestedInteger>> stack = new ArrayDeque<>();\n    private Integer pending;\n\n    public NestedIterator(List<NestedInteger> nestedList) {\n        stack.push(nestedList.iterator());\n    }\n\n    @Override\n    public Integer next() {\n        return pending;                                     // trusts that hasNext() was just called once\n    }\n\n    @Override\n    public boolean hasNext() {\n        while (!stack.isEmpty()) {                          // searches even if an integer is already pending\n            if (!stack.peek().hasNext()) { stack.pop(); continue; }\n            NestedInteger item = stack.peek().next();\n            if (item.isInteger()) { pending = item.getInteger(); return true; }\n            stack.push(item.getList().iterator());\n        }\n        return false;\n    }\n}\n",
      why: `<p>This version passes LeetCode's own loop, which calls <code>hasNext()</code> exactly once before each <code>next()</code>. But the Iterator contract lets a caller ask <code>hasNext()</code> as often as it likes, and here every call reads one more integer and overwrites the pending one. Calling it twice before each <code>next()</code> over <code>[[1, 2], 3]</code> returns only 2, because 1 and 3 are overwritten. The fix is the guard in the reference: do nothing while an integer is pending.</p>`,
      test: { a: [[[1, 2], 3], 2], e: [1, 2, 3] }
    },
    {
      id: "w3", label: "A stack of elements pushed in list order", defect: "invariant",
      code: "import java.util.*;\n\npublic class NestedIterator implements Iterator<Integer> {\n    private final ArrayDeque<NestedInteger> stack = new ArrayDeque<>();\n\n    public NestedIterator(List<NestedInteger> nestedList) {\n        for (NestedInteger item : nestedList) stack.push(item);   // the last item ends up on top\n    }\n\n    @Override\n    public Integer next() {\n        hasNext();\n        return stack.pop().getInteger();\n    }\n\n    @Override\n    public boolean hasNext() {\n        while (!stack.isEmpty() && !stack.peek().isInteger()) {\n            List<NestedInteger> inner = stack.pop().getList();\n            for (NestedInteger item : inner) stack.push(item);\n        }\n        return !stack.isEmpty();\n    }\n}\n",
      why: `<p>A stack of elements is a fine design, but the top must always be the next element in reading order. <code>push</code> puts each item on top, so pushing a list from first to last leaves its <i>last</i> item on top and the iterator returns every list backwards: <code>[1, 2]</code> comes out as 2, 1. Pushing each list from its last item to its first (a reverse loop over indexes) restores the invariant.</p>`,
      test: { a: [[1, 2], 1], e: [1, 2] }
    }
  ],
  variations: [
    `<p><b>Flatten up front.</b> A recursive walk in the constructor appends every integer to an <code>ArrayList</code>, and the iterator reads it with an index. It is the shortest correct answer and every call is O(1) in the worst case, at the cost of O(N) memory and recursion as deep as the nesting: in one measured run with Java's default stack, a chain 10 000 lists deep worked and one 50 000 deep threw <code>StackOverflowError</code>.</p>`,
    `<p><b>Peeking Iterator (LeetCode 284).</b> The same idea at its simplest: hold one element that has been read early, with a clear rule for when it is handed over.</p>`,
    `<p><b>Binary Search Tree Iterator (LeetCode 173).</b> Another explicit stack that replaces recursion so the walk can pause between calls, using O(height) memory.</p>`,
    `<p><b>Building the structure.</b> Mini Parser (LeetCode 385) goes the other way: it reads a string such as <code>[123,[456,[789]]]</code> and builds the <code>NestedInteger</code> objects, again with a stack of open lists. A Rail Saathi network stored as zones, divisions, routes and stations can be walked station by station with exactly this iterator.</p>`
  ],
  explain: `<p>"Each element is an integer or a list, nested to any depth, and lists can be empty. The tricky method is hasNext: a list that isn't finished can still hold no integers, like a list containing only an empty list. So I make hasNext do the searching. I keep a stack of iterators, one for each list I'm inside, innermost on top, and a pending integer. A private advance method loops while nothing is pending and the stack isn't empty: if the top iterator is finished I pop it; otherwise I take its next item, and an integer becomes pending while a list gets its iterator pushed. hasNext calls advance and checks pending; next calls advance, returns pending and clears it. The invariant is that either pending is the next integer, or the stacked iterators hold exactly what's left. Because advance does nothing while an integer is pending, hasNext can be called any number of times. Every list is pushed and popped once, so the total time is linear and the memory is the nesting depth. I'd test an input with only empty lists, hasNext called twice, and a deep chain."</p>`,
  followups: [
    { q: "Why an explicit stack rather than recursion?", a: "Two reasons. An iterator must pause between calls, and a recursive walk cannot stop halfway and resume later without extra machinery. And recursion depth equals nesting depth: in one measured run with Java's default stack, depth 50 000 already threw StackOverflowError. The ArrayDeque keeps the same information on the heap." },
    { q: "Can you make hasNext O(1) in the worst case?", a: "Not lazily: a long run of empty lists has to be skipped by some call. Amortised O(1) per element is the honest bound for the lazy version. Flattening in the constructor makes every call O(1) in the worst case, at the cost of O(N) memory and all the work up front." }
  ],
  insight: {
    trigger: "An iterator over a nested or tree-shaped structure in which some branches may be empty.",
    technique: "A stack of iterators, one per open list, plus a pending element that hasNext finds before it answers.",
    invariant: "Either pending holds the next integer, or the stacked iterators hold exactly the integers still to come.",
    trap: "A hasNext that says true for a list holding only empty lists, and a hasNext that reads further every time it is called."
  },
  related: ["P0284", "P0173", "P0394"]
};
