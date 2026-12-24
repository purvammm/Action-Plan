export default {
  id: "P0950",
  source: "LeetCode 950",
  site: "leetcode",
  num: 950,
  title: "Reveal Cards In Increasing Order",
  url: "https://leetcode.com/problems/reveal-cards-in-increasing-order/",
  difficulty: "Medium",
  tier: 2,
  minutes: 25,
  patterns: ["queue", "simulation", "sorting"],
  module: "m11",

  contract: `<p><code>deck</code> holds n cards with distinct integers. You may stack the cards in any order before a fixed process starts. The process repeats two moves until every card is revealed: take the top card off and reveal it; then, if any cards remain, move the new top card to the bottom of the deck. Return an order of the cards, top first, for which the cards are revealed in increasing order.</p>`,
  clarify: [
    { q: "Is the answer unique?", a: "Yes. The process visits the positions of the deck in a fixed order that does not depend on the numbers, so the k-th position visited must hold the k-th smallest card." },
    { q: "Which end of the output is the top of the deck?", a: "The first element is the top, the first card revealed, so it is always the smallest card." },
    { q: "Are the cards distinct?", a: "Yes, all values are unique and between 1 and 10⁶." },
    { q: "Is a card moved to the bottom after the last reveal?", a: "No. The move happens only while cards remain, so with one card the process simply reveals it." }
  ],
  constraints: `<p>1 ≤ <code>deck.length</code> ≤ 1000 · 1 ≤ <code>deck[i]</code> ≤ 10⁶ · all values are distinct</p>`,
  target: `<p>n ≤ 1000 is small: even O(n²), such as an <code>ArrayList</code> used as a queue with <code>remove(0)</code>, is about 10⁶ steps. Trying arrangements (n! of them) is hopeless beyond about 10 cards. Sorting, O(n log n), plus one O(n) simulation is the natural solution; the difficulty is seeing <i>what</i> to simulate.</p>`,
  handExample: {
    input: "deck = [30, 10, 40, 20]",
    answer: "[10, 30, 20, 40]",
    accept: ["[10, 30, 20, 40]", "10, 30, 20, 40", "10 30 20 40"],
    explain: `<p>Check by running the process on [10, 30, 20, 40]: reveal 10 and move 30 to the bottom, leaving [20, 40, 30]; reveal 20 and move 40, leaving [30, 40]; reveal 30 and move 40, leaving [40]; reveal 40. The cards came out as 10, 20, 30, 40.</p>`
  },
  six: {
    contract: "Arrange distinct cards so that \"reveal the top, then move the next top to the bottom\" reveals them in increasing order; return the arrangement, top first.",
    constraints: "n ≤ 1000, distinct values: sorting plus an O(n) simulation is plenty.",
    example: "[30, 10, 40, 20] → [10, 30, 20, 40]; [40, 10, 30, 20, 50] → [10, 50, 20, 40, 30].",
    brute: "Try every arrangement and run the process on it: O(n!·n).",
    bottleneck: "The process never reads the numbers; it visits positions in a fixed order. Simulate it once on the positions 0 to n − 1 and give the k-th visited position the k-th smallest card.",
    invariant: "The queue holds the unfilled positions in the order the process will reach them, so its front is where the next smallest card goes. It breaks if the move to the bottom happens before the reveal, or if the move is made after the last card."
  },
  hints: {
    h1: `<p>The process does not care which numbers are written on the cards. Which position of the deck is revealed first, which second, which third?</p>`,
    h2: `<p>Run the process on a queue of positions 0, 1, …, n − 1 instead of on cards: take the front position (it is revealed now), then move the next front position to the back. The order in which positions are taken is the order in which they are revealed.</p>`,
    idea: `<p>Sort the cards. Put the positions 0 to n − 1 in an <code>ArrayDeque</code>. For each card in increasing order: poll a position and put the card there; then, if positions remain, move the next one from the front to the back.</p>`
  },
  steps: [
    { label: "Sort the cards", html: `<p>The k-th card revealed must be the k-th smallest, so work through the cards in sorted order. Sort a copy with <code>Arrays.sort</code>.</p>` },
    { label: "Queue the positions", html: `<p>Positions 0 to n − 1 of the answer, in an <code>ArrayDeque&lt;Integer&gt;</code> with position 0 (the top) at the front. The queue plays the deck, but it holds places, not cards.</p>` },
    { label: "Reveal, then move one to the bottom", html: `<p>For each card: <code>poll()</code> the front position, which is revealed now, and put the card there. Then, only if positions remain, move the new front position to the back with <code>offer(poll())</code>, exactly as the process moves the next top card to the bottom.</p>` },
    { label: "Return the filled deck", html: `<p>After n cards every position is filled, and the array is the arrangement, top first.</p>` }
  ],
  correctness: `<p><b>The process ignores the values.</b> Each step removes the top card and possibly moves the next one to the bottom; which <i>position</i> of the original deck is revealed at step k depends only on n. Call these positions p₁, p₂, …, pₙ.</p>
<p><b>Invariant.</b> Before the k-th card is placed, the queue holds the positions not yet revealed, in exactly the order the deck would hold them at that moment of the process, top first. Initially that is 0, 1, …, n − 1, the untouched deck. Each iteration performs one step of the process on the queue: the front is revealed, and the new front goes to the back if anything remains. So the queue keeps mirroring the deck.</p>
<p><b>Conclusion.</b> The k-th position polled is therefore pₖ, and it receives the k-th smallest card. Running the real process on the answer reveals the positions in the order p₁, …, pₙ, so it reveals the cards in increasing order. The arrangement is unique: any valid one must put the k-th smallest card at pₖ.</p>`,
  complexity: `<p><b>Time:</b> <code>Arrays.sort</code> on an <code>int[]</code> (a dual-pivot quicksort) is O(n log n). The simulation does n polls and at most n − 1 moves, each O(1) on an <code>ArrayDeque</code>. Total O(n log n), dominated by the sort.</p>
<p><b>Space:</b> O(n) for the sorted copy, the answer and the queue of boxed positions. With n ≤ 1000, an <code>ArrayList</code> with <code>remove(0)</code> would cost O(n²) = 10⁶ element moves, still fine here, but <code>ArrayDeque</code> is the right queue in Java.</p>`,
  traceNote: `<p>Each row is one card, smallest first, with the open positions after the move to the bottom. Position 1 goes to the bottom three times before 50, the largest card, finally lands on it, which is why the largest card ends up second from the top.</p>`,
  wrong: [
    {
      id: "w1", label: "Placing the cards without sorting them", defect: "contract",
      find: "        Arrays.sort(sorted);\n",
      replace: "",
      why: `<p>The simulation decides which position is revealed k-th, but the card placed there must be the k-th <i>smallest</i>. Without the sort, the cards are placed in input order: [2, 1] stays [2, 1] and reveals 2 first. The values matter only through their order, so sort before placing.</p>`,
      test: { a: [[2, 1]], e: [1, 2] }, stress: true
    },
    {
      id: "w2", label: "Moving a card to the bottom before revealing", defect: "update-order",
      find: "            int pos = positions.poll();\n            result[pos] = card;                                         // revealed from this position\n            if (!positions.isEmpty()) positions.offer(positions.poll()); // the next top goes to the bottom",
      replace: "            if (!positions.isEmpty()) positions.offer(positions.poll()); // moved first\n            int pos = positions.poll();\n            result[pos] = card;",
      why: `<p>The process reveals first and moves second. Swapping the two moves simulates a different process, in which the top card goes to the bottom before anything is revealed. For [1, 2] this version puts 1 at position 1 and returns [2, 1], which reveals 2 first.</p>`,
      test: { a: [[1, 2]], e: [1, 2] }
    },
    {
      id: "w3", label: "Moving a card after the last reveal", defect: "null-pointer",
      find: "            if (!positions.isEmpty()) positions.offer(positions.poll()); // the next top goes to the bottom",
      replace: "            positions.offer(positions.poll());                          // also after the last card",
      why: `<p>After the last card the queue is empty, <code>poll()</code> returns <code>null</code>, and <code>ArrayDeque</code> refuses <code>null</code> elements: <code>offer(null)</code> throws a <code>NullPointerException</code>. Even a one-card deck crashes. The process only moves a card "if cards remain", and the code must say so.</p>`,
      test: { a: [[5]], e: [5] }
    },
    {
      id: "w4", label: "Returning the reveal order of the sorted deck", defect: "contract",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] deckRevealedIncreasing(int[] deck) {\n        int[] sorted = deck.clone();\n        Arrays.sort(sorted);\n        ArrayDeque<Integer> cards = new ArrayDeque<>();\n        for (int card : sorted) cards.offer(card);          // runs the process on the sorted deck\n        int[] result = new int[deck.length];\n        int i = 0;\n        while (!cards.isEmpty()) {\n            result[i++] = cards.poll();                      // records the order of the reveals\n            if (!cards.isEmpty()) cards.offer(cards.poll());\n        }\n        return result;\n    }\n}\n",
      why: `<p>This runs the right process on the wrong thing. It answers "in what order would the sorted deck be revealed?", while the question is "which deck is revealed in sorted order?". The two answers are inverse permutations of each other. For up to four cards they happen to coincide, which makes the bug hard to spot; for [1, 2, 3, 4, 5] this version returns [1, 3, 5, 4, 2] instead of [1, 5, 2, 4, 3].</p>`,
      test: { a: [[1, 2, 3, 4, 5]], e: [1, 5, 2, 4, 3] }
    }
  ],
  variations: [
    `<p><b>Backwards with a deque:</b> undo the process. Take the cards from largest to smallest; for each, if the deck is not empty, move the bottom card to the top (undoing "top to bottom"), then put the card on top. <code>offerFirst</code> and <code>pollLast</code> on an <code>ArrayDeque</code> do both moves in O(1).</p>`,
    `<p><b>Find the Winner of the Circular Game (LeetCode 1823):</b> the same kind of rotating queue. Move k − 1 friends from the front to the back, remove the k-th, and repeat; the recurrence of the Josephus problem then gives an O(n) solution without the queue.</p>`,
    `<p><b>Dota2 Senate (LeetCode 649):</b> two queues of indices, one per party. The senator with the smaller index acts first, bans the front of the other queue and rejoins their own queue with index + n, ready for the next round.</p>`,
    `<p><b>A different rule:</b> if the process moved two cards to the bottom after each reveal, only the simulation loop changes. Simulating the rule on positions works for any rule that does not look at the values.</p>`
  ],
  explain: `<p>"The key observation is that the process never looks at the numbers: it reveals positions of the deck in an order that depends only on how many cards there are. So I simulate the process once on positions. I put the positions zero to n minus one in a queue, top first. Then I go through the cards in sorted order: for each card I poll the front position, which is the one revealed now, and put the card there, and then, if positions remain, I move the next front position to the back, exactly like moving the next top card to the bottom. The invariant is that the queue holds the unfilled positions in the order the process will reach them, so the k-th smallest card lands where the k-th reveal happens. Sorting is O(n log n) and the simulation is O(n), with O(n) space. I'd test one card, two cards, and five cards, because for up to four cards the reveal order of the sorted deck happens to give the same answer, which hides a common mistake."</p>`,
  followups: [
    { q: "Can you build the deck without simulating on positions?", a: "Yes, by running the process backwards: take the cards from largest to smallest, and before putting each card on top, move the bottom card to the top. Each step undoes one step of the reveal process. With an ArrayDeque that is offerFirst and pollLast, O(n) after sorting." },
    { q: "Why ArrayDeque rather than LinkedList or an ArrayList?", a: "ArrayDeque is a circular array: polling the front and offering at the back are O(1) without allocating a node per element. LinkedList allocates a node for every offer, and ArrayList.remove(0) shifts every element, O(n) per call. ArrayDeque does reject null, which is exactly what catches the move after the last card." }
  ],
  insight: {
    trigger: "A process that repeatedly takes items from the front and moves some to the back, and you must choose the input so that the output comes out in a given order.",
    technique: "Simulate the process once on positions with a queue, then fill the positions in the order they are produced.",
    invariant: "The queue holds the unfilled positions in the order the process will reach them.",
    trap: "Forgetting to sort, moving before revealing, moving after the last reveal (offer(null) throws), and returning the reveal order of the sorted deck."
  },
  related: ["P0232", "P0621", "P0994", "P0239"]
};
