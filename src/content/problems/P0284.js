export default {
  id: "P0284",
  source: "LeetCode 284",
  site: "leetcode",
  num: 284,
  title: "Peeking Iterator",
  url: "https://leetcode.com/problems/peeking-iterator/",
  difficulty: "Medium",
  tier: 1,
  minutes: 15,
  patterns: ["design"],
  module: "m27",

  contract: `<p>Design a class <code>PeekingIterator</code> whose constructor receives an existing <code>Iterator&lt;Integer&gt;</code>. <code>next()</code> and <code>hasNext()</code> must behave exactly like those of the wrapped iterator. The new method <code>peek()</code> returns the element that the next call to <code>next()</code> would return, without moving past it. The caller only calls <code>next()</code> and <code>peek()</code> when an element remains.</p>`,
  clarify: [
    { q: "May I copy the whole wrapped iterator into a list in the constructor?", a: "It would pass these tests, but it misses the point of an iterator: the source may be long or lazy, such as ticket records read from a file, and copying reads all of it and stores it before the first call. The intended design reads at most one element ahead of the caller." },
    { q: "Will next or peek ever be called when nothing is left?", a: "No, every such call is valid. If one were made, throwing NoSuchElementException, as every Java iterator does, would be right; the wrapped iterator already throws it." },
    { q: "How often may peek be called?", a: "Any number of times. Repeated peeks with no next in between return the same element and change nothing." },
    { q: "Can an element be null?", a: "Not here: the values are integers from 1 to 1000. Keeping a separate boolean flag instead of testing the cached value against null means the design still works for a generic iterator where null is a legal element." }
  ],
  constraints: `<p>1 ≤ number of elements ≤ 1000 · 1 ≤ each element ≤ 1000 · every call to <code>next</code> and <code>peek</code> is valid · at most 1000 calls to <code>next</code>, <code>hasNext</code> and <code>peek</code> in total</p>`,
  target: `<p>With at most 1000 calls, running time is not the challenge; any O(1)-per-call design is instant. The real constraint is that a Java iterator cannot look ahead without moving, so the class must take one element out early and hold on to it. The target is O(1) time per call and O(1) extra space: one cached element and one flag.</p>`,
  handExample: {
    input: "The wrapped iterator yields 4, 8, 15. Calls: next(), peek(), peek(), next(), hasNext(). What do they return?",
    answer: "4, 8, 8, 8, true",
    accept: ["4, 8, 8, 8, true", "[4, 8, 8, 8, true]", "4 8 8 8 true"],
    explain: `<p><code>next()</code> returns 4. The first <code>peek()</code> takes 8 out of the wrapped iterator and keeps it; the second returns the same 8. <code>next()</code> hands over the kept 8 instead of reading 15. <code>hasNext()</code> is true because 15 is still in the wrapped iterator.</p>`
  },
  six: {
    contract: "Wrap an Iterator<Integer>; next and hasNext behave as usual; peek returns the next element without consuming it; next and peek are only called when an element remains.",
    constraints: "At most 1000 elements and 1000 calls: O(1) per call. The real constraint is reading at most one element ahead.",
    example: "Over 4, 8, 15: next → 4, peek → 8, peek → 8, next → 8, hasNext → true.",
    brute: "Copy every element into a list in the constructor and walk it with an index: O(n) extra memory, and the whole source is read before the first call.",
    bottleneck: "Only one element is ever needed ahead of the caller. Take it out of the wrapped iterator when peek first needs it, and remember it until next asks for it.",
    invariant: "If hasPeeked is true, peeked is the next element and the wrapped iterator is already past it; otherwise the next element is still inside the wrapped iterator. It breaks if next forgets to clear the flag or hasNext ignores it."
  },
  hints: {
    h1: `<p>A Java iterator cannot show you its next element without moving past it. So once you have looked, you have taken the element out. Where must it wait until <code>next()</code> is called?</p>`,
    h2: `<p>Keep one remembered element and a <code>boolean</code> that says whether you are holding one. Before you write any method, decide what each of <code>peek</code>, <code>next</code> and <code>hasNext</code> must check first.</p>`,
    idea: `<p><code>peek</code>: if nothing is remembered, take one element with <code>iter.next()</code>, remember it and set the flag; return the remembered element. <code>next</code>: return the remembered element if there is one, otherwise <code>iter.next()</code>, and clear the flag. <code>hasNext</code>: <code>hasPeeked || iter.hasNext()</code>.</p>`
  },
  steps: [
    { label: "Choose the state", html: `<p>The wrapped <code>Iterator&lt;Integer&gt; iter</code>, a <code>boolean hasPeeked</code> and an <code>Integer peeked</code>. The flag, rather than <code>peeked == null</code>, records whether an element is being held, so the same code works for any element type.</p>` },
    { label: "Peek: take an element out at most once", html: `<p>If <code>hasPeeked</code> is false, read <code>peeked = iter.next()</code> and set the flag. Either way, return <code>peeked</code>. A second peek finds the flag set and does not touch <code>iter</code>.</p>` },
    { label: "Next: hand over the remembered element first", html: `<p>Take <code>hasPeeked ? peeked : iter.next()</code>, then clear the flag and the cached value, and return what you took. Forgetting to clear the flag makes the same element come out twice.</p>` },
    { label: "HasNext: count the remembered element", html: `<p>Return <code>hasPeeked || iter.hasNext()</code>. After a peek at the last element the wrapped iterator is empty, but one element is still waiting in <code>peeked</code>.</p>` }
  ],
  correctness: `<p>Let S be the sequence the wrapped iterator produces, and let p be the number of elements the caller has received from <code>next()</code> so far.</p>
<p><b>Invariant.</b> If <code>hasPeeked</code> is true, then <code>peeked</code> = S[p] and the wrapped iterator has produced exactly p + 1 elements; otherwise it has produced exactly p.</p>
<p><b>Initialisation.</b> p = 0, the wrapped iterator has produced nothing and the flag is false.</p>
<p><b>Maintenance.</b> <i>peek</i> with the flag false: the wrapped iterator has produced p elements, so <code>iter.next()</code> returns S[p], the element the caller will get next; it is stored and the flag set, so the invariant holds with p unchanged. With the flag true, peek returns S[p] and changes nothing. <i>next</i> with the flag true returns S[p] and clears the flag; p grows by one, and the wrapped iterator has produced p + 1 = the new p elements. With the flag false, <code>iter.next()</code> returns S[p] directly, and both counts grow by one. <i>hasNext</i>: an element remains exactly when p &lt; |S|. With the flag true, S[p] exists, so true is right; with the flag false, the wrapped iterator has produced p elements, so its own <code>hasNext()</code> answers exactly the question.</p>
<p><b>Conclusion.</b> Every call returns what the contract asks for, and the class never holds more than one element that the caller has not yet received.</p>`,
  complexity: `<p><b>Time.</b> Each call makes at most one call to the wrapped iterator's <code>next</code> or <code>hasNext</code> plus a few field assignments, so it is O(1) whenever the wrapped iterator's calls are O(1), as they are for an <code>ArrayList</code> iterator.</p>
<p><b>Space.</b> O(1) extra: one reference and one <code>boolean</code>, however long the sequence is. Copying into a list would need O(n) extra memory and would read the whole source up front.</p>`,
  traceNote: `<p>The first <code>peek()</code> takes 3 out of the wrapped iterator and sets the flag; the second returns the same 3 without touching the iterator. <code>next()</code> hands over the kept 3 and clears the flag, so the following <code>next()</code> reads 6 straight from the wrapped iterator.</p>`,
  wrong: [
    {
      id: "w1", label: "A peek that consumes the element", defect: "contract",
      find: "        if (!hasPeeked) {\n            peeked = iter.next();              // take the element out once and remember it\n            hasPeeked = true;\n        }\n        return peeked;",
      replace: "        return iter.next();                    // looks ahead, but also moves past it",
      why: `<p>Calling the wrapped <code>next()</code> is the only way to see an element, so a peek that does not keep it loses it. Over 1, 2, 3, <code>peek()</code> returns 1 and then <code>next()</code> returns 2: element 1 has vanished. The contract says a peek must not move the iterator; the element has to be kept until <code>next()</code> asks for it.</p>`,
      test: { ops: ["PeekingIterator", "peek", "next"], a: [[[1, 2, 3]], [], []], e: [null, 1, 1] }
    },
    {
      id: "w2", label: "A hasNext that ignores the kept element", defect: "invariant",
      find: "        return hasPeeked || iter.hasNext();",
      replace: "        return iter.hasNext();",
      why: `<p>After a peek at the last element, the wrapped iterator is empty but the element is still waiting in <code>peeked</code>. Over the single value 5, <code>peek()</code> returns 5 and then <code>hasNext()</code> says false, so a caller that loops <code>while (it.hasNext())</code> never receives the last element. The invariant says the next element lives either in <code>peeked</code> or in the wrapped iterator, so both must be asked.</p>`,
      test: { ops: ["PeekingIterator", "peek", "hasNext"], a: [[[5]], [], []], e: [null, 5, true] }
    },
    {
      id: "w3", label: "A next that does not reset the kept element", defect: "state-leak",
      find: "        hasPeeked = false;                     // the remembered element, if any, is handed over\n        peeked = null;\n",
      replace: "",
      why: `<p>Once <code>next()</code> has handed over the kept element, the state must say that nothing is kept any more. Here the flag stays true and the old value stays in <code>peeked</code>, so every later <code>next()</code> returns the same element again and the wrapped iterator is never read. Over 1, 2: <code>peek()</code>, <code>next()</code>, <code>next()</code> returns 1, 1, 1 instead of 1, 1, 2.</p>`,
      test: { ops: ["PeekingIterator", "peek", "next", "next"], a: [[[1, 2]], [], [], []], e: [null, 1, 1, 2] }
    },
    {
      id: "w4", label: "A peek that reads a new element every time", defect: "update-order",
      find: "        if (!hasPeeked) {\n            peeked = iter.next();              // take the element out once and remember it\n            hasPeeked = true;\n        }\n",
      replace: "        peeked = iter.next();                  // read even when an element is already kept\n        hasPeeked = true;\n",
      why: `<p>The check comes first: an element that is already kept must be returned as it is. Without the check, two peeks in a row read two elements, and the first is overwritten and lost. Over 1, 2, 3: <code>peek()</code>, <code>peek()</code>, <code>next()</code> returns 1, 2, 2 instead of 1, 1, 1.</p>`,
      test: { ops: ["PeekingIterator", "peek", "peek", "next"], a: [[[1, 2, 3]], [], [], []], e: [null, 1, 1, 1] }
    }
  ],
  variations: [
    `<p><b>The generic version (LeetCode's follow-up).</b> Declare <code>class PeekingIterator&lt;T&gt; implements Iterator&lt;T&gt;</code> with a <code>T peeked</code>. Because the boolean flag, not a null check, records whether an element is kept, null elements work too. Guava's <code>Iterators.peekingIterator</code> is built the same way.</p>`,
    `<p><b>Merging sorted streams.</b> To merge k sorted streams of Rail Saathi booking records by time, wrap each stream in a peeking iterator and keep the wrappers in a <code>PriorityQueue</code> ordered by <code>peek()</code>. Poll the wrapper with the smallest head, take its <code>next()</code>, and put it back while it still has elements.</p>`,
    `<p><b>Binary Search Tree Iterator (LeetCode 173).</b> Another lazy iterator: an explicit stack keeps only the left spine still to visit, O(height) memory instead of copying all n values.</p>`,
    `<p><b>Flatten Nested List Iterator (LeetCode 341).</b> The same idea one level up: <code>hasNext</code> does the work of finding and keeping the next integer, so that it can be called any number of times.</p>`
  ],
  explain: `<p>"A Java iterator can't show its next element without moving past it, so to support peek I have to take one element out early and keep it. I store the wrapped iterator, an Integer peeked and a boolean hasPeeked. The invariant: if hasPeeked is true, peeked is the next element and the wrapped iterator is already past it; otherwise the next element is still inside the wrapped iterator. Peek reads one element only if the flag is false, then returns the kept one, so repeated peeks are safe. Next returns the kept element if there is one, otherwise the wrapped next, and clears the flag. HasNext is hasPeeked or the wrapped hasNext, because after peeking the last element the wrapped iterator is empty but one element is still waiting. Every call is O(1) and the extra space is one element. I use a flag instead of a null check so it also works generically. I'd test two peeks in a row, peek then hasNext on the last element, and a run with no peeks at all."</p>`,
  followups: [
    { q: "How would you make it work for any element type?", a: "Make it class PeekingIterator<T> implements Iterator<T> with a field T peeked. Keep the boolean flag rather than testing peeked == null, because in a generic sequence null can be a real element." },
    { q: "Where is a peeking iterator useful in real code?", a: "Whenever a decision about the current element depends on the next one: merging k sorted streams (compare the heads with peek), grouping runs of equal keys, or a parser that needs one token of look-ahead." }
  ],
  insight: {
    trigger: "Add look-ahead to an iterator that only offers next and hasNext.",
    technique: "Keep at most one element taken out of the wrapped iterator, with a boolean flag saying whether one is kept.",
    invariant: "If the flag is set, the kept element is the next one and the wrapped iterator is already past it.",
    trap: "A peek that consumes, a next that leaves the flag set, and a hasNext that ignores the kept element."
  },
  related: ["P0173", "P0341", "P0146"]
};
