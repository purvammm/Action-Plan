/* stack.js · the "Stack, queue and monotonic stack visualiser" family: bracket matching, the next
 * greater element with a monotonic stack, the largest rectangle in a histogram, the sliding
 * window maximum with a monotonic deque and a queue made of two stacks. Each view draws the
 * input as a strip and the stack or deque as a second strip beside it (bottom on the left, top
 * on the right and marked), and counts pushes and pops: each item is pushed once and popped at
 * most once, which is the amortised O(n) argument in numbers.
 *
 * Each engine records the steps of the Java method in practice/widgets/stack/<engine>.java
 * (tools/verify-widgets.mjs checks that they match). Stacks are recorded as Java's ArrayDeque
 * iterates them, top first; the drawings show them bottom to top. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask } = W;
  const { num, plural } = W._h;

  W.renderer("stack", {
    render: (step, ctx) => `<div class="sk">${W.parts.view(step.view, ctx)}</div>`,
    describe: step => W.parts.describe(step.view)
  });

  // ------------------------------------------------------------ helpers
  const topFirst = a => a.slice().reverse();
  const list = a => "[" + a.join(", ") + "]";
  /** A stack drawn bottom to top, its top marked. values: bottom first. */
  function stackStrip(name, values, o) {
    o = o || {};
    const n = values.length;
    return Object.assign({
      name, caption: o.caption || "bottom on the left, top on the right",
      values: values.slice(), pointers: n ? [{ name: "top", at: n - 1, kind: "c" }] : [], regions: [], marks: o.marks || [],
      below: o.below || [], emptyText: o.emptyText || "The stack is empty."
    }, o.extra || {});
  }
  const counts = (c, extra) => [["pushes", c.push], ["pops", c.pop]].concat(extra || []);

  // ------------------------------------------------------------ valid-brackets (LeetCode 20)
  W.engine("stack", "valid-brackets", {
    title: "Bracket matching with a stack of expected closers",
    code: `static boolean isValid(String s) {
    ArrayDeque<Character> expected = new ArrayDeque<>();
    for (int i = 0; i < s.length(); i++) {
        char c = s.charAt(i);
        if (c == '(') {
            expected.push(')');
        } else if (c == '[') {
            expected.push(']');
        } else if (c == '{') {
            expected.push('}');
        } else {
            if (expected.isEmpty()) {
                return false;
            }
            char top = expected.pop();
            if (top != c) {
                return false;
            }
        }
    }
    return expected.isEmpty();
}`,
    example: { s: "{[()]}(" },
    limits: { str: 16 },
    chars: ["c", "top", "expected"],
    run(input, S) {
      const s = input.s, n = s.length;
      const st = [], cnt = { push: 0, pop: 0 };
      const CLOSER = { "(": ")", "[": "]", "{": "}" };
      const view = (i, o) => {
        o = o || {};
        return {
          strips: [
            { name: "s", values: s.split(""), pointers: i != null && i < n ? [{ name: "i", at: i, kind: "a" }] : [], regions: i != null && i > 0 ? [{ from: 0, to: Math.min(i, n) - 1, label: "read", shade: "cross" }] : [], marks: o.marks || [], emptyText: "s is empty." },
            stackStrip("expected", st, { caption: "the closers still owed, innermost on top", emptyText: "expected is empty: nothing is open." })
          ],
          facts: counts(cnt, o.facts),
          callout: o.callout
        };
      };
      const opts = ["push `')'`", "push `']'`", "push `'}'`", "pop the top and compare it with `c`", "`return false`: nothing is open"];
      const cmp = ["they match: the loop moves on", "they differ: `return false`"];
      const charQ = (i, c) => `i = ${i}: c = '${c}'. What does the loop do?`;
      S.set({ invariant: "expected holds, top first, the closing bracket that each still-open bracket needs, innermost first. Every closer so far has matched the top it met. The variables list expected top first, as ArrayDeque iterates it." });
      S.step("Start with an empty stack", "ArrayDeque<Character> expected = new ArrayDeque<>();", { s, expected: [] }, {
        note: n ? `The loop reads "${s}" left to right. An opener pushes the closer it needs; a closer must match the top.` : "s is empty, so the loop never runs and nothing is open.",
        view: view(null)
      });
      for (let i = 0; i < n; i++) {
        const c = s[i];
        if (CLOSER[c]) {
          st.push(CLOSER[c]);
          cnt.push++;
          const right = opts[["(", "[", "{"].indexOf(c)];
          S.step("Push the closer an opener needs", `expected.push('${CLOSER[c]}');`, { i, c, expected: topFirst(st) }, {
            ask: ask.choice(charQ(i, c), opts, right, `'${c}' opens a bracket, so the stack records the closer it needs, '${CLOSER[c]}'.`),
            note: `'${c}' opens: '${CLOSER[c]}' goes on top. expected = ${list(topFirst(st).map(x => `'${x}'`))} (top first).`,
            view: view(i)
          });
          continue;
        }
        if (!st.length) {
          S.step("Match a closer with the top", ["return false;", 1], { i, c, expected: [], returns: false }, {
            ask: ask.choice(charQ(i, c), opts, opts[4], `'${c}' closes, but the stack is empty: no bracket is open, so the string is invalid.`),
            note: `'${c}' closes a bracket that was never opened. The method returns false at once.`,
            view: view(i, { marks: [{ at: i, text: "no opener", tone: "bad" }] })
          });
          return;
        }
        const top = st.pop();
        cnt.pop++;
        S.step("Match a closer with the top", "char top = expected.pop();", { i, c, top, expected: topFirst(st) }, {
          ask: ask.choice(charQ(i, c), opts, opts[3], `'${c}' is a closer, and the stack is not empty, so the top is popped and compared.`),
          note: `The top, '${top}', is popped: it is the closer the innermost open bracket needs.`,
          view: view(i)
        });
        if (top !== c) {
          S.step("Compare", ["return false;", 2], { i, c, top, expected: topFirst(st), returns: false }, {
            ask: ask.choice(`\`top\` = '${top}' and \`c\` = '${c}'. What happens?`, cmp, cmp[1], `The innermost open bracket needs '${top}', but '${c}' arrived: the brackets cross, so the string is invalid.`),
            note: `'${c}' does not close the innermost open bracket (it needed '${top}'). The method returns false.`,
            view: view(i, { marks: [{ at: i, text: `needs '${top}'`, tone: "bad" }] })
          });
          return;
        }
        S.step("Compare", S.line("if (top != c) {") + 2, { i, c, top, expected: topFirst(st) }, {
          ask: ask.choice(`\`top\` = '${top}' and \`c\` = '${c}'. What happens?`, cmp, cmp[0], `'${c}' is exactly the closer the innermost open bracket needs.`),
          note: `'${c}' closes the innermost open bracket. ${st.length ? `${plural(st.length, "bracket")} still open.` : "Nothing is open now."}`,
          view: view(i, { marks: [{ at: i, text: "matched", tone: "ok" }] })
        });
      }
      const ok = st.length === 0;
      S.step("Check that nothing is left open", "return expected.isEmpty();", { expected: topFirst(st), returns: ok }, {
        ask: ask.choice("The whole string has been read. What does `isValid` return?", ["true", "false"], ok ? "true" : "false", ok ? "expected is empty: every opener was closed, in the right order." : `expected still holds ${list(topFirst(st).map(x => `'${x}'`))}: ${plural(st.length, "bracket")} never closed.`),
        note: ok ? `Valid. ${cnt.push} pushes and ${cnt.pop} pops: each character costs at most one stack operation, so the check is O(n).` : `Invalid: ${plural(st.length, "opener")} left without a closer.`,
        view: view(n)
      });
    }
  });

  // ------------------------------------------------------------ next-greater (LeetCode 496/739 pattern)
  W.engine("stack", "next-greater", {
    title: "Next greater element with a monotonic stack of indices",
    code: `static int[] nextGreater(int[] nums) {
    int n = nums.length;
    int[] answer = new int[n];
    Arrays.fill(answer, -1);
    ArrayDeque<Integer> stack = new ArrayDeque<>();
    for (int i = 0; i < n; i++) {
        while (!stack.isEmpty() && nums[stack.peek()] < nums[i]) {
            int j = stack.pop();
            answer[j] = nums[i];
        }
        stack.push(i);
    }
    return answer;
}`,
    example: { nums: [2, 7, 3, 5, 4, 6, 1] },
    limits: { len: 12, abs: 999 },
    run(input, S) {
      const nums = input.nums, n = nums.length;
      const answer = new Array(n).fill(-1), st = [], cnt = { push: 0, pop: 0 };
      const view = (i, j) => ({
        strips: [
          { name: "nums", values: nums.slice(), pointers: [i != null && i < n ? { name: "i", at: i, kind: "a" } : null, j != null ? { name: "j", at: j, kind: "c" } : null].filter(Boolean), regions: [], marks: [], below: answer.map((a, k) => ({ at: k, text: a === -1 ? "?" : num(a), tone: a === -1 ? "muted" : "ok" })), belowLabel: "Under each index: its next greater value once known (? = not found yet; −1 at the end means none)." },
          stackStrip("stack", st, { caption: "indices waiting for a greater value; their values never increase upwards", below: st.map((x, k) => ({ at: k, text: `=${num(nums[x])}`, tone: "muted" })) })
        ],
        facts: counts(cnt)
      });
      const opts = ["pop: `nums[i]` is the top's next greater value", "push `i`: the top is not smaller, or the stack is empty"];
      S.set({ invariant: "The stack holds every index before i that has not found a greater value yet, latest on top, and their values never increase from bottom to top. Each index is pushed once and popped at most once: O(n) in all." });
      S.step("Start with an empty stack", "ArrayDeque<Integer> stack = new ArrayDeque<>();", { answer: answer.slice(), stack: [] }, {
        note: "answer starts as −1 everywhere: an index that never finds a greater value to its right keeps −1.",
        view: view(null)
      });
      for (let i = 0; i < n; i++) {
        while (st.length && nums[st[st.length - 1]] < nums[i]) {
          const j = st.pop();
          cnt.pop++;
          answer[j] = nums[i];
          S.step("Pop what nums[i] answers, then push i", "answer[j] = nums[i];", { i, j, answer: answer.slice(), stack: topFirst(st) }, {
            ask: ask.choice(`i = ${i}: \`nums[i]\` = ${num(nums[i])}, and the top is index ${j} with \`nums[${j}]\` = ${num(nums[j])}. What happens?`, opts, opts[0], `${num(nums[j])} < ${num(nums[i])}: index ${j} has waited for a greater value, and nums[i] is the first one to its right.`),
            note: `Index ${j} is answered: answer[${j}] = ${num(nums[i])}. It will never be needed again, so it leaves the stack.`,
            view: view(i, j)
          });
        }
        const topIdx = st.length ? st[st.length - 1] : null;
        st.push(i);
        cnt.push++;
        S.step("Pop what nums[i] answers, then push i", "stack.push(i);", { i, answer: answer.slice(), stack: topFirst(st) }, {
          ask: ask.choice(topIdx == null ? `i = ${i}: \`nums[i]\` = ${num(nums[i])}, and the stack is empty. What happens?` : `i = ${i}: \`nums[i]\` = ${num(nums[i])}, and the top is index ${topIdx} with \`nums[${topIdx}]\` = ${num(nums[topIdx])}. What happens?`, opts, opts[1], topIdx == null ? "Nothing is waiting, so i is pushed to wait for its own greater value." : `${num(nums[topIdx])} >= ${num(nums[i])}: nums[i] answers nothing on the stack, so i is pushed on top.`),
          note: `Index ${i} waits on top of the stack for a value greater than ${num(nums[i])}.`,
          view: view(i)
        });
      }
      S.step("Return the answers", "return answer;", { answer: answer.slice(), stack: topFirst(st) }, {
        ask: ask.number("The loop has ended. How many indices are still on the stack, with no greater value to their right?", st.length, `${list(topFirst(st))} (top first) never met a greater value, so their answers stay −1.`),
        note: `answer = ${list(answer.map(num))}. ${cnt.push} pushes and ${cnt.pop} pops for ${n} values: never more than 2n stack operations, although one loop sits inside another.`,
        view: view(null)
      });
    }
  });

  // ------------------------------------------------------------ histogram (LeetCode 84)
  W.engine("stack", "histogram", {
    title: "Largest rectangle in a histogram with an increasing stack",
    code: `static int largestRectangleArea(int[] heights) {
    int n = heights.length, best = 0;
    ArrayDeque<Integer> stack = new ArrayDeque<>();
    for (int i = 0; i <= n; i++) {
        int h = i == n ? 0 : heights[i];
        while (!stack.isEmpty() && heights[stack.peek()] >= h) {
            int height = heights[stack.pop()];
            int left = stack.isEmpty() ? -1 : stack.peek();
            int width = i - left - 1;
            best = Math.max(best, height * width);
        }
        stack.push(i);
    }
    return best;
}`,
    example: { heights: [2, 1, 5, 6, 2, 3] },
    limits: { len: 10, abs: 99 },
    validate: input => (input.heights.some(h => h < 0) ? { field: "heights", message: "Heights cannot be negative." } : null),
    run(input, S) {
      const hs = input.heights, n = hs.length;
      const st = [], cnt = { push: 0, pop: 0 };
      let best = 0, bestRect = null;
      const view = (i, o) => {
        o = o || {};
        const ov = o.rect || bestRect;
        return {
          strips: [
            { name: "heights", values: hs.slice(), bars: true, extra: 1, pointers: i != null ? [{ name: "i", at: i, kind: "a" }] : [], regions: [], marks: o.marks || [], overlay: ov ? { from: ov.from, to: ov.to, level: ov.height, label: o.rect ? `${ov.height} × ${ov.to - ov.from + 1} = ${ov.height * (ov.to - ov.from + 1)}` : `best ${ov.height * (ov.to - ov.from + 1)}` } : null, emptyText: "No bars." },
            stackStrip("stack", st, { caption: "bar indices, heights increasing upwards; the bar below each one is its nearest lower bar on the left", below: st.map((x, k) => ({ at: k, text: x < n ? `h=${hs[x]}` : "h=0", tone: "muted" })) })
          ],
          facts: counts(cnt, [["best", best]])
        };
      };
      const opts = ["pop the top: `heights[top] >= h`", "push `i`: the top is lower, or the stack is empty"];
      S.set({ invariant: "The stack holds the bars before i that may still extend to the right, with heights strictly increasing from bottom to top; the bar below each one is its nearest lower bar on the left. A bar is popped when a bar no taller arrives: then both ends of its widest rectangle are known." });
      S.step("Start with an empty stack", "ArrayDeque<Integer> stack = new ArrayDeque<>();", { best, stack: [] }, {
        note: `The loop runs to i = n = ${n}, where h = 0: that imaginary bar of height 0 pops every bar still on the stack.`,
        view: view(null)
      });
      for (let i = 0; i <= n; i++) {
        const h = i === n ? 0 : hs[i];
        while (st.length && hs[st[st.length - 1]] >= h) {
          const top = st.pop();
          cnt.pop++;
          const height = hs[top];
          S.step("Pop the bars that h stops, or push i", "int height = heights[stack.pop()];", { i, h, height, best, stack: topFirst(st) }, {
            ask: ask.choice(`i = ${i}: h = ${h}${i === n ? " (the imaginary bar at the end)" : ""}, and the top is bar ${top} with height ${height}. What happens?`, opts, opts[0], `${height} >= ${h}: bar ${top} cannot extend past i, so its rectangle is complete and it is popped.`),
            note: `Bar ${top} (height ${height}) is popped: its rectangle ends at i − 1 = ${i - 1}.`,
            view: view(i, { marks: [{ at: top, text: "popped", tone: "warn" }] })
          });
          const left = st.length ? st[st.length - 1] : -1;
          const width = i - left - 1;
          const area = height * width;
          const before = best;
          best = Math.max(best, area);
          if (best > before) bestRect = { from: left + 1, to: i - 1, height };
          S.step("Measure the popped bar's rectangle", "best = Math.max(best, height * width);", { i, h, height, left, width, best, stack: topFirst(st) }, {
            ask: ask.number(`Bar ${top} (height ${height}) was popped${left >= 0 ? `, and the new top is bar ${left}` : " and the stack is empty"}. What is the area \`height * width\` of its rectangle?`, area, `left = ${num(left)}${left < 0 ? " (no lower bar on the left)" : " (the nearest lower bar)"}, so width = i − left − 1 = ${i} − ${left < 0 ? `(${num(left)})` : left} − 1 = ${width}, and ${height} × ${width} = ${area}.`),
            note: `The rectangle of height ${height} spans bars ${left + 1} to ${i - 1}: area ${area}. best = ${best}${best > before ? " (new best)" : ""}.`,
            view: view(i, { rect: { from: left + 1, to: i - 1, height } })
          });
        }
        const topIdx = st.length ? st[st.length - 1] : null;
        st.push(i);
        cnt.push++;
        S.step("Pop the bars that h stops, or push i", "stack.push(i);", { i, h, best, stack: topFirst(st) }, {
          ask: ask.choice(topIdx == null ? `i = ${i}: h = ${h}${i === n ? " (the imaginary bar)" : ""}, and the stack is empty. What happens?` : `i = ${i}: h = ${h}, and the top is bar ${topIdx} with height ${hs[topIdx]}. What happens?`, opts, opts[1], topIdx == null ? "Nothing is waiting, so bar i is pushed." : `${hs[topIdx]} < ${h}: the top can still extend right, so bar i goes on top of it.`),
          note: i === n ? "Index n is pushed too; the loop ends after it. Every real bar has been popped and measured." : `Bar ${i} (height ${h}) is pushed: it may extend further right.`,
          view: view(i)
        });
      }
      S.step("Return the largest area", "return best;", { best, stack: topFirst(st) }, {
        ask: ask.number("The loop has ended. What does the method return?", best, bestRect ? `The largest rectangle has height ${bestRect.height} and spans bars ${bestRect.from} to ${bestRect.to}: ${best}.` : "There are no bars, so the area is 0."),
        note: `best = ${best}. ${cnt.push} pushes and ${cnt.pop} pops: each bar is pushed once and popped once, so the scan is O(n).`,
        view: view(null)
      });
    }
  });

  // ------------------------------------------------------------ window-max (LeetCode 239)
  W.engine("stack", "window-max", {
    title: "Sliding window maximum with a monotonic deque",
    code: `static int[] maxSlidingWindow(int[] nums, int k) {
    int n = nums.length;
    int[] result = new int[n - k + 1];
    ArrayDeque<Integer> window = new ArrayDeque<>();
    for (int i = 0; i < n; i++) {
        while (!window.isEmpty() && nums[window.peekLast()] <= nums[i]) {
            window.pollLast();
        }
        window.offerLast(i);
        if (window.peekFirst() <= i - k) {
            window.pollFirst();
        }
        if (i >= k - 1) {
            result[i - k + 1] = nums[window.peekFirst()];
        }
    }
    return result;
}`,
    example: { nums: [1, 3, -1, -3, 5, 3, 6, 7], k: 3 },
    limits: { len: 12, abs: 999 },
    validate: input => {
      const n = input.nums.length;
      if (!n) return { field: "nums", message: "nums needs at least one value." };
      if (input.k < 1 || input.k > n) return { field: "k", message: `k must be from 1 to ${n} (the length of nums).` };
      return null;
    },
    run(input, S) {
      const nums = input.nums, n = nums.length, k = input.k;
      const result = new Array(n - k + 1).fill(0), dq = [], cnt = { push: 0, pop: 0 };
      const view = (i, o) => {
        o = o || {};
        const lo = i == null ? null : Math.max(0, i - k + 1);
        return {
          strips: [
            { name: "nums", values: nums.slice(), pointers: i != null ? [{ name: "i", at: i, kind: "a" }] : [], regions: i != null ? [{ from: lo, to: i, label: i >= k - 1 ? "window" : "filling", shade: "hatch" }] : [], marks: o.marks || [] },
            { name: "window", caption: "the deque: indices, front on the left; their values fall from front to back", values: dq.slice(), pointers: dq.length ? [{ name: "front", at: 0, kind: "d" }, { name: "back", at: dq.length - 1, kind: "c" }] : [], regions: [], marks: [], below: dq.map((x, j) => ({ at: j, text: `=${num(nums[x])}`, tone: "muted" })), emptyText: "The deque is empty." },
            { name: "result", values: result.map((v, j) => (j <= (o.filled == null ? -1 : o.filled) ? v : "")), pointers: [], regions: [], marks: [] }
          ],
          facts: [["k", k], ["offers", cnt.push], ["polls", cnt.pop]]
        };
      };
      const opts = ["drop the back index (`pollLast`): it can never be a maximum again", "add `i` at the back (`offerLast`)"];
      S.set({ invariant: "After step i the deque holds, in increasing index order, exactly the indices j in the window (i − k, i] whose value is greater than every later value up to i. So the values fall from front to back and the front is the window's maximum. The variables list the deque front first." });
      S.step("Start with an empty deque", "ArrayDeque<Integer> window = new ArrayDeque<>();", { k, result: result.slice(), window: [] }, {
        note: `There are n − k + 1 = ${n - k + 1} windows of size ${k}. Java fills result with 0 until each maximum is written.`,
        view: view(null)
      });
      let filled = -1;
      for (let i = 0; i < n; i++) {
        while (dq.length && nums[dq[dq.length - 1]] <= nums[i]) {
          const b = dq.pop();
          cnt.pop++;
          S.step("Drop smaller values from the back", "window.pollLast();", { i, result: result.slice(), window: dq.slice() }, {
            ask: ask.choice(`i = ${i}: \`nums[i]\` = ${num(nums[i])}, and the back of the deque is index ${b} with value ${num(nums[b])}. What happens?`, opts, opts[0], `${num(nums[b])} <= ${num(nums[i])}, and index ${b} leaves the window before i does, so it can never be the maximum again.`),
            note: `Index ${b} (value ${num(nums[b])}) is dropped from the back.`,
            view: view(i, { filled, marks: [{ at: b, text: "dropped", tone: "warn" }] })
          });
        }
        const backIdx = dq.length ? dq[dq.length - 1] : null;
        dq.push(i);
        cnt.push++;
        S.step("Drop smaller values from the back", "window.offerLast(i);", { i, result: result.slice(), window: dq.slice() }, {
          ask: ask.choice(backIdx == null ? `i = ${i}: \`nums[i]\` = ${num(nums[i])}, and the deque is empty. What happens?` : `i = ${i}: \`nums[i]\` = ${num(nums[i])}, and the back of the deque is index ${backIdx} with value ${num(nums[backIdx])}. What happens?`, opts, opts[1], backIdx == null ? "Nothing to drop, so i is added." : `${num(nums[backIdx])} > ${num(nums[i])}: the back stays, and i joins behind it.`),
          note: `Index ${i} joins at the back. deque = ${list(dq)} (values ${list(dq.map(x => num(nums[x])))}).`,
          view: view(i, { filled })
        });
        if (dq[0] <= i - k) {
          const f = dq.shift();
          cnt.pop++;
          S.step("Drop the front once it leaves the window", "window.pollFirst();", { i, result: result.slice(), window: dq.slice() }, {
            ask: ask.number(`The window is now [${i - k + 1}, ${i}]. Which index leaves the deque from the front?`, f, `Index ${f} <= i − k = ${i - k}: it is outside the window, so the front is dropped.`),
            note: `Index ${f} has slid out of the window and leaves from the front.`,
            view: view(i, { filled, marks: [{ at: f, text: "left", tone: "warn" }] })
          });
        }
        if (i >= k - 1) {
          result[i - k + 1] = nums[dq[0]];
          filled = i - k + 1;
          S.step("Read the maximum at the front", "result[i - k + 1] = nums[window.peekFirst()];", { i, result: result.slice(), window: dq.slice() }, {
            ask: ask.number(`What is the maximum of the window \`nums[${i - k + 1}..${i}]\`?`, nums[dq[0]], `The front of the deque, index ${dq[0]}, holds it: ${num(nums[dq[0]])}.`),
            note: `result[${i - k + 1}] = nums[${dq[0]}] = ${num(nums[dq[0]])}, read in O(1) from the front.`,
            view: view(i, { filled })
          });
        }
      }
      S.step("Return the maxima", "return result;", { result: result.slice(), window: dq.slice() }, {
        ask: ask.number("The loop has ended. How many `pollLast` and `pollFirst` calls were made in total?", cnt.pop, `Each index enters the deque once and leaves it at most once: ${cnt.push} offers and ${cnt.pop} polls.`),
        note: `result = ${list(result.map(num))}. At most 2n deque operations: O(n), against O(nk) for scanning each window.`,
        view: view(null, { filled })
      });
    }
  });

  // ------------------------------------------------------------ two-stack-queue (LeetCode 232)
  const OP = /^\s*(push\s+-?\d+|pop|peek|empty)\s*$/;
  W.engine("stack", "two-stack-queue", {
    title: "A queue from two stacks",
    code: `static ArrayDeque<Integer> in = new ArrayDeque<>();
static ArrayDeque<Integer> out = new ArrayDeque<>();

static void push(int x) {
    in.push(x);
}

static int pop() {
    refill();
    int front = out.pop();
    return front;
}

static int peek() {
    refill();
    return out.peek();
}

static boolean empty() {
    return in.isEmpty() && out.isEmpty();
}

static void refill() {
    if (out.isEmpty()) {
        while (!in.isEmpty()) {
            out.push(in.pop());
        }
    }
}`,
    example: { ops: ["push 1", "push 2", "push 3", "pop", "push 4", "peek", "pop", "pop", "pop", "empty"] },
    limits: { len: 14, str: 12, abs: 999 },
    validate: input => {
      let size = 0;
      if (!input.ops.length) return { field: "ops", message: "ops needs at least one operation, for example ['push 1', 'pop']." };
      for (let i = 0; i < input.ops.length; i++) {
        const op = input.ops[i];
        if (!OP.test(op)) return { field: "ops", message: `ops[${i}] = "${op}": write "push 5", "pop", "peek" or "empty".` };
        const w = op.trim().split(/\s+/);
        if (w[0] === "push") size++;
        else if (w[0] === "pop" || w[0] === "peek") {
          if (!size) return { field: "ops", message: `ops[${i}] = "${op}" runs on an empty queue (LeetCode 232 promises it never does).` };
          if (w[0] === "pop") size--;
        }
      }
      return null;
    },
    run(input, S) {
      const ops = input.ops.map(o => o.trim().replace(/\s+/g, " "));
      const ins = [], outs = [], cnt = { push: 0, move: 0, pop: 0 };
      let cur = -1, first = true;
      const view = o => {
        o = o || {};
        // while refill runs, out holds the newest values: in (bottom to top) comes first
        const queue = o.refilling ? ins.concat(topFirst(outs)) : topFirst(outs).concat(ins);
        return {
          strips: [
            stackStrip("in", ins, { caption: "pushes land here; newest on top", emptyText: "in is empty.", marks: o.inMarks }),
            stackStrip("out", outs, { caption: "its top is the front of the queue", emptyText: "out is empty.", marks: o.outMarks }),
            { name: "queue order", caption: o.refilling ? "front on the left: during the refill, in from bottom to top, then out from top to bottom" : "front on the left: out from top to bottom, then in from bottom to top", values: queue, pointers: queue.length ? [{ name: "front", at: 0, kind: "d" }] : [], regions: [], marks: [], emptyText: "The queue is empty." }
          ],
          list: { caption: "ops", items: ops.map((op, i) => ({ text: `\`${op}\``, tone: i === cur ? "accent" : "", mark: i === cur ? "now" : i < cur ? "done" : "" })) },
          facts: [["pushes onto in", cnt.push], ["moves from in to out", cnt.move], ["pops from out", cnt.pop]]
        };
      };
      const record = (subgoal, where, vars, o) => {
        if (first) { first = false; o = Object.assign({}, o, { ask: null }); }
        S.step(subgoal, where, vars, o);
      };
      S.set({ invariant: "The queue, front to back, is out from top to bottom followed by in from bottom to top. Values move from in to out only when out is empty, so out's top is always the front. The variables list both stacks top first." });
      const refill = () => {
        if (!outs.length) {
          while (ins.length) {
            const v = ins.pop();
            outs.push(v);
            cnt.move++;
            record("Refill out only when it is empty", "out.push(in.pop());", { in: topFirst(ins), out: topFirst(outs) }, {
              ask: ask.number("out is empty, so `refill` moves every value from in to out. Which value moves next?", v, `in's top is ${v}, the newest value left in in. Moving the newest first leaves the oldest on top of out.`),
              note: `${v} moves from in to out. ${ins.length ? `${plural(ins.length, "value")} to go.` : `in is empty: out's top, ${outs[outs.length - 1]}, is the oldest value, the front of the queue.`}`,
              invariant: "While refill runs, in holds the oldest values and out the newest, so the queue, front to back, is in from bottom to top followed by out from top to bottom. When in is empty, out from top to bottom is the whole queue again.",
              view: view({ refilling: ins.length > 0, outMarks: [{ at: outs.length - 1, text: "moved", tone: "accent" }] })
            });
          }
        }
      };
      for (let i = 0; i < ops.length; i++) {
        cur = i;
        const w = ops[i].split(" ");
        if (w[0] === "push") {
          const x = Number(w[1]);
          ins.push(x);
          cnt.push++;
          const where = ["on top of `in`", "on top of `out`", "at the bottom of `out`"];
          record("Push onto in", "in.push(x);", { x, in: topFirst(ins), out: topFirst(outs) }, {
            ask: ask.choice(`\`push(${x})\` runs. Where does ${x} go?`, where, where[0], "Every push goes onto in, in O(1). out is only touched by pop and peek."),
            note: `${x} goes on top of in.`,
            view: view({ inMarks: [{ at: ins.length - 1, text: "new", tone: "accent" }] })
          });
        } else if (w[0] === "pop") {
          const moved = !outs.length;
          refill();
          const front = outs.pop();
          cnt.pop++;
          record("Pop and peek from out", "int front = out.pop();", { front, in: topFirst(ins), out: topFirst(outs) }, {
            ask: ask.number(`\`pop()\` runs${moved ? "" : " (out is not empty, so refill moves nothing)"}. What does it return?`, front, `out's top is the oldest value in the queue: ${front}.`),
            note: `pop() returns ${front}, the value pushed longest ago.`,
            view: view()
          });
        } else if (w[0] === "peek") {
          const moved = !outs.length;
          refill();
          const front = outs[outs.length - 1];
          record("Pop and peek from out", "return out.peek();", { returns: front, in: topFirst(ins), out: topFirst(outs) }, {
            ask: ask.number(`\`peek()\` runs${moved ? "" : " (out is not empty, so refill moves nothing)"}. What does it return?`, front, `peek reads out's top without removing it: ${front}.`),
            note: `peek() returns ${front} and leaves it in place.`,
            view: view({ outMarks: [{ at: outs.length - 1, text: "front", tone: "ok" }] })
          });
        } else {
          const e = !ins.length && !outs.length;
          record("Check for an empty queue", "return in.isEmpty() && out.isEmpty();", { returns: e, in: topFirst(ins), out: topFirst(outs) }, {
            ask: ask.choice("`empty()` runs. What does it return?", ["true", "false"], e ? "true" : "false", e ? "Both stacks are empty." : `The queue still holds ${plural(ins.length + outs.length, "value")}.`),
            note: `empty() returns ${e}.`,
            view: view()
          });
        }
      }
    }
  });
})();
