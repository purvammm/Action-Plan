/* heap.js · the "Heap visualiser" family: min-heap inserts with sift-up, polls with sift-down,
 * bottom-up heapify, java.util.PriorityQueue with lazy deletion, and the k largest values in a
 * min-heap of size k. Every view shows the array and the same heap as a tree side by side
 * (the shared part W.parts.tree from recursion.js), with the moving value and the cell it swaps
 * with marked in both.
 *
 * insert, poll and heapify work on an int array with the sift rules of java.util.PriorityQueue
 * (equal values never move; on a tie the left child wins); their mirrors check the final array
 * against PriorityQueue.toArray(). lazy-deletion and top-k use PriorityQueue itself, and record
 * its internal array, so pq below repeats offer, poll and siftDown exactly as the JDK 21 source
 * does. Each engine records the steps of the Java method in practice/widgets/heap/<engine>.java
 * (tools/verify-widgets.mjs checks that they match). */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask, enc, idiv } = W;
  const { num, plural } = W._h;

  /**
   * view.heaps (two-heaps): [{ name, title, strips, tree }, …] drawn as panels side by side, each
   * an array strip above its tree. Each panel's parts compare with the same panel of ctx.prev and
   * ctx.from, so changed cells are outlined and new tree nodes fade in as for a single heap.
   */
  function heapPanels(v, ctx) {
    const sub = (step, k) => (step && step.view && step.view.heaps && step.view.heaps[k] ? { view: { strips: step.view.heaps[k].strips, tree: step.view.heaps[k].tree } } : null);
    return `<div class="hp-two">${v.heaps.map((h, k) => {
      const c = Object.assign({}, ctx, { prev: sub(ctx.prev, k), from: sub(ctx.from, k) });
      return `<div class="hp-panel"><p class="hp-panel-title"><b>${W._h.esc(h.name)}</b> <span>${W._h.rich(h.title || "")}</span></p>${W.parts.view({ strips: h.strips }, c)}${h.tree && W.parts.tree ? W.parts.tree(h.tree, c) : ""}</div>`;
    }).join("")}</div>`;
  }

  W.renderer("heap", {
    render(step, ctx) {
      const v = step.view || {};
      if (v.heaps) return `<div class="hp">${heapPanels(v, ctx)}${W.parts.view({ facts: v.facts, table: v.table, list: v.list, callout: v.callout }, ctx)}</div>`;
      const tree = v.tree && W.parts.tree ? `<div class="hp-tree">${W.parts.tree(v.tree, ctx)}</div>` : "";
      return `<div class="hp"><div class="hp-pair"><div class="hp-array">${W.parts.view({ strips: v.strips }, ctx)}</div>${tree}</div>${W.parts.view({ facts: v.facts, table: v.table, list: v.list, callout: v.callout }, ctx)}</div>`;
    },
    describe(step) {
      const v = step.view || {};
      if (v.heaps) {
        const heaps = v.heaps.map(h => `${h.name}, ${String(h.title || "").replace(/`/g, "")}: ${W.parts.describe({ strips: h.strips }).replace(/\.$/, "")}`).join(". ");
        const more = W.parts.describe({ facts: v.facts, table: v.table, list: v.list, callout: v.callout });
        return heaps + ". " + (more !== "." ? more : "");
      }
      const rest = W.parts.describe({ strips: v.strips, facts: v.facts, table: v.table, list: v.list, callout: v.callout });
      return (v.tree && W.parts.describeTree ? W.parts.describeTree(v.tree) + ". " : "") + (rest !== "." ? rest : "");
    }
  });

  // ------------------------------------------------------------ java.util.PriorityQueue (JDK 21)
  /** offer, poll and peek exactly as PriorityQueue: siftUp stops at a parent <= x; siftDown takes the
   *  right child only when it is strictly smaller and stops when x <= that child. */
  function pq(cmp) {
    const a = [];
    return {
      a,
      get size() { return a.length; },
      peek: () => (a.length ? a[0] : null),
      offer(x) {
        let k = a.length;
        a.push(x);
        while (k > 0) {
          const parent = (k - 1) >>> 1, e = a[parent];
          if (cmp(x, e) >= 0) break;
          a[k] = e;
          k = parent;
        }
        a[k] = x;
      },
      poll() {
        if (!a.length) return null;
        const result = a[0];
        const x = a.pop();
        const n = a.length;
        if (n > 0) {
          let k = 0;
          const half = n >>> 1;
          while (k < half) {
            let child = (k << 1) + 1, c = a[child];
            const right = child + 1;
            if (right < n && cmp(c, a[right]) > 0) c = a[child = right];
            if (cmp(x, c) <= 0) break;
            a[k] = c;
            k = child;
          }
          a[k] = x;
        }
        return result;
      }
    };
  }
  const intCmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);

  // ------------------------------------------------------------ view helpers
  const list = a => "[" + a.map(num).join(", ") + "]";
  const isHeap = (h, size) => { for (let i = 1; i < size; i++) if (h[idiv(i - 1, 2)] > h[i]) return i; return -1; };
  /**
   * The array strip and the tree of heap[0..size). o: { ptr: { name: index }, kinds, sift, swap,
   * child, done (indices from size on are removed), caption, labels: value → text }.
   */
  function heapView(heap, size, o) {
    o = o || {};
    const n = heap.length;
    const kinds = Object.assign({ i: "a", parent: "c", child: "c", start: "d" }, o.kinds);
    const pointers = Object.keys(o.ptr || {}).filter(k => o.ptr[k] != null && o.ptr[k] >= 0).map(k => ({ name: k, at: o.ptr[k], kind: kinds[k] || "b" }));
    const regions = [];
    if (size > 0) regions.push({ from: 0, to: size - 1, label: o.heapLabel || "heap", shade: "plain" });
    if (size < n) regions.push({ from: size, to: n - 1, label: o.restLabel || "not in the heap", shade: "cross" });
    const marks = [];
    if (o.sift != null) marks.push({ at: o.sift, text: o.siftText || "moving", tone: "accent" });
    if (o.swap != null && o.swap !== o.sift) marks.push({ at: o.swap, text: "swapped", tone: "warn" });
    if (o.stale) heap.forEach((v, i) => { if (i < size && i !== o.sift && o.stale(v)) marks.push({ at: i, text: "stale", tone: "muted" }); });
    const label = v => (o.labels ? o.labels(v) : num(v));
    const nodes = heap.map((v, i) => {
      let state = i < size ? "plain" : "hidden";
      let tag = "";
      if (i < size && i === o.sift) { state = "sift"; tag = o.siftText || "moving"; }
      else if (i < size && i === o.swap) { state = "swap"; tag = "swapped"; }
      else if (i < size && i === o.child) { state = "child"; tag = "smaller child"; }
      else if (i < size && o.stale && o.stale(v)) { state = "skipped"; tag = "stale"; }
      return { id: i, parent: i ? idiv(i - 1, 2) : null, label: label(v), sub: `[${i}]`, state, tag };
    });
    return {
      strips: [{ name: o.name || "heap", caption: o.caption || "the array; the children of index i are 2i + 1 and 2i + 2", values: heap.map(label), pointers, regions, marks, emptyText: "The array is empty." }],
      tree: { name: "as a tree", caption: "the same values: level by level, left to right", nodes, slot: 3, emptyText: "The heap is empty." }
    };
  }
  const minHeapCheck = (name, input) => {
    const h = input[name], bad = isHeap(h, h.length);
    return bad > 0 ? { field: name, message: `${name} is not a min-heap: ${name}[${bad}] = ${h[bad]} is smaller than its parent ${name}[${idiv(bad - 1, 2)}] = ${h[idiv(bad - 1, 2)]}.` } : null;
  };

  /**
   * The sift-down loop shared by poll and heapify, one step per swap and one where the value
   * stops (no step when it stops because it reached a leaf). base() gives the variables of the
   * caller's loop; viewOf(at, swappedWith, smallerChild) builds the view.
   */
  function siftDown(S, heap, n, i, base, viewOf, subgoal) {
    while (2 * i + 1 < n) {
      let child = 2 * i + 1;
      const l = child, r = child + 1;
      if (child + 1 < n && heap[child + 1] < heap[child]) child++;
      const v = heap[i];
      const kids = r < n ? `its children are ${num(heap[l])} at [${l}] and ${num(heap[r])} at [${r}]` : `its only child is ${num(heap[l])} at [${l}]`;
      if (heap[i] <= heap[child]) {
        S.step(subgoal, "break;", Object.assign({}, base(), { i, child, heap: heap.slice() }), {
          ask: ask.number(`${num(v)} sits at [${i}], and ${kids}. Where does ${num(v)} end up after this step? Type its index.`, i, `The smaller child is ${num(heap[child])}${r < n && heap[l] === heap[r] ? " (a tie goes to the left child)" : ""}, and ${num(v)} <= ${num(heap[child])}: the heap property holds, so it stays at [${i}].`),
          note: `${num(v)} <= ${num(heap[child])}, so it stops at [${i}]. Every parent is now <= its children.`,
          view: viewOf(i, null, child)
        });
        return i;
      }
      const t = heap[i]; heap[i] = heap[child]; heap[child] = t;
      const from = i;
      i = child;
      S.step(subgoal, "i = child;", Object.assign({}, base(), { i, child, heap: heap.slice() }), {
        ask: ask.number(`${num(v)} sits at [${from}], and ${kids}. Where does ${num(v)} end up after this step? Type its index.`, child, `The smaller child is ${num(heap[from])} at [${child}]${r < n && heap[from] === heap[l === child ? r : l] ? " (a tie goes to the left child)" : ""}. It is smaller than ${num(v)}, so they swap: the smaller value moves up.`),
        note: `${num(v)} swaps with its smaller child ${num(heap[from])}: ${num(heap[from])} moves up to [${from}] and ${num(v)} down to [${child}].`,
        view: viewOf(i, from, null)
      });
    }
    return i;
  }

  // ------------------------------------------------------------ insert
  W.engine("heap", "insert", {
    title: "Min-heap inserts with sift-up",
    code: `static int[] insertAll(int[] values) {
    int[] heap = new int[values.length];
    int size = 0;
    for (int v : values) {
        heap[size] = v;
        int i = size;
        size++;
        while (i > 0) {
            int parent = (i - 1) / 2;
            if (heap[parent] <= heap[i]) {
                break;
            }
            swap(heap, i, parent);
            i = parent;
        }
    }
    return heap;
}

static void swap(int[] a, int i, int j) {
    int t = a[i];
    a[i] = a[j];
    a[j] = t;
}`,
    example: { values: [5, 3, 8, 1, 4, 2] },
    limits: { len: 15, abs: 999 },
    run(input, S) {
      const values = input.values, n = values.length;
      const heap = new Array(n).fill(0);
      let size = 0, swaps = 0;
      const view = (o) => Object.assign(heapView(heap, size, Object.assign({ restLabel: "free" }, o)), { facts: [["size", size], ["swaps so far", swaps], ["values left", list(values.slice(o && o.done != null ? o.done : 0))]] });
      S.set({ invariant: "heap[0..size) is a min-heap: every parent is <= its children, so heap[0] is the smallest value. A new value starts at the end and swaps with its parent while the parent is bigger; equal values never swap, as in java.util.PriorityQueue." });
      S.step("Start with an empty heap", "int size = 0;", { heap: heap.slice(), size }, {
        note: `The array has room for ${plural(n, "value")}; heap[0..size) is the heap, and it is empty.`,
        view: view({ done: 0 })
      });
      const opts = ["swap with the parent: the parent is bigger", "stop: the parent is <= the value"];
      values.forEach((v, k) => {
        heap[size] = v;
        let i = size;
        size++;
        S.step("Add v at the end", "size++;", { v, i, size, heap: heap.slice() }, {
          ask: ask.number(`Insert ${num(v)}: \`heap[size] = v\`. Which index does ${num(v)} start at?`, i, `size was ${i}, so the first free slot is [${i}]: the next leaf, left to right.`),
          note: `${num(v)} goes into the first free slot, [${i}], which keeps the tree complete. ${i ? `Its parent is [${idiv(i - 1, 2)}] = ${num(heap[idiv(i - 1, 2)])}.` : "It is the root."}`,
          view: view({ ptr: { i }, sift: i, done: k + 1 })
        });
        while (i > 0) {
          const parent = idiv(i - 1, 2);
          const prompt = `${num(heap[i])} is at [${i}], and its parent [${parent}] holds ${num(heap[parent])}. What happens?`;
          if (heap[parent] <= heap[i]) {
            S.step("Sift up past bigger parents", "break;", { v, i, parent, size, heap: heap.slice() }, {
              ask: ask.choice(prompt, opts, opts[1], `${num(heap[parent])} <= ${num(heap[i])}, so the heap property holds and sift-up stops${heap[parent] === heap[i] ? ": equal values do not swap" : ""}.`),
              note: `${num(v)} stays at [${i}]. heap[0..${size}) is a min-heap again.`,
              view: view({ ptr: { i, parent }, sift: i, siftText: "stays", done: k + 1 })
            });
            break;
          }
          const t = heap[i]; heap[i] = heap[parent]; heap[parent] = t;
          swaps++;
          const from = i;
          i = parent;
          S.step("Sift up past bigger parents", "i = parent;", { v, i, parent, size, heap: heap.slice() }, {
            ask: ask.choice(prompt, opts, opts[0], `${num(heap[from])} > ${num(v)}: the parent is bigger, so they swap.`),
            note: `${num(v)} moves up to [${i}] and ${num(heap[from])} down to [${from}].${i === 0 ? ` ${num(v)} is the new root: the loop ends because i = 0.` : ""}`,
            view: view({ ptr: { i }, sift: i, swap: from, done: k + 1 })
          });
        }
      });
      S.step("Return the heap", "return heap;", { size, heap: heap.slice() }, {
        ask: ask.number("Every value is in. Which value is at the root, `heap[0]`?", n ? heap[0] : 0, n ? "The root of a min-heap is the smallest value." : "The heap is empty."),
        note: n ? `heap = ${list(heap)}: the same array as java.util.PriorityQueue after these offers. ${swaps} ${swaps === 1 ? "swap" : "swaps"} in all: each insert costs at most the height, O(log n).` : "No values: the heap is empty.",
        view: view({ done: n })
      });
    }
  });

  // ------------------------------------------------------------ poll
  W.engine("heap", "poll", {
    title: "Removing the minimum with sift-down",
    code: `static int[] pollTimes(int[] heap, int times) {
    int size = heap.length;
    int[] polled = new int[times];
    for (int t = 0; t < times; t++) {
        polled[t] = heap[0];
        size--;
        heap[0] = heap[size];
        int i = 0;
        while (2 * i + 1 < size) {
            int child = 2 * i + 1;
            if (child + 1 < size && heap[child + 1] < heap[child]) {
                child++;
            }
            if (heap[i] <= heap[child]) {
                break;
            }
            swap(heap, i, child);
            i = child;
        }
    }
    return polled;
}

static void swap(int[] a, int i, int j) {
    int t = a[i];
    a[i] = a[j];
    a[j] = t;
}`,
    example: { heap: [1, 3, 2, 7, 4, 5, 9], times: 3 },
    limits: { len: 15, abs: 999 },
    validate: input => minHeapCheck("heap", input) || (input.times < 0 || input.times > input.heap.length ? { field: "times", message: `times must be from 0 to ${input.heap.length}.` } : null),
    run(input, S) {
      const heap = input.heap.slice(), times = input.times;
      let size = heap.length, swaps = 0, t = 0;
      const polled = new Array(times).fill(0);
      const view = (o) => Object.assign(heapView(heap, size, Object.assign({ restLabel: "removed" }, o)), { facts: [["size", size], ["polled", list(polled.slice(0, o && o.got != null ? o.got : t))], ["swaps so far", swaps]] });
      S.set({ invariant: "heap[0..size) is a min-heap. poll takes heap[0], moves the last value into the root and sifts it down: it swaps with its smaller child (the left one on a tie) until it is <= both children, as in java.util.PriorityQueue." });
      S.step("Start from a valid heap", "int[] polled = new int[times];", { size, heap: heap.slice(), polled: polled.slice() }, {
        note: `The heap holds ${plural(size, "value")}; it will be polled ${times} ${times === 1 ? "time" : "times"}.`,
        view: view({ got: 0 })
      });
      for (t = 0; t < times; t++) {
        const min = heap[0];
        polled[t] = min;
        size--;
        heap[0] = heap[size];
        const moved = heap[0];
        S.step("Take the root, move the last value up", "heap[0] = heap[size];", { t, size, heap: heap.slice(), polled: polled.slice() }, {
          ask: ask.number(`Poll ${t + 1}: which value does it remove?`, min, "The root, heap[0], is the smallest value of a min-heap."),
          note: size ? `${num(min)} is removed. The last value, ${num(moved)}, moves into the root so the tree stays complete; now it must sink to its place.` : `${num(min)} was the only value: the heap is empty now.`,
          view: view({ sift: size ? 0 : null, siftText: "moved up", got: t + 1 })
        });
        siftDown(S, heap, size, 0, () => ({ t, size, polled: polled.slice() }), (at, swapAt, child) => { if (swapAt != null) swaps++; return view({ ptr: { i: at }, sift: at, swap: swapAt, child, got: t + 1 }); }, "Sift down to the smaller child");
      }
      S.step("Return the polled values", "return polled;", { size, heap: heap.slice(), polled: polled.slice() }, {
        ask: ask.number("The polls are done. How many values are left in the heap?", size, `${heap.length} − ${times} = ${size}.`),
        note: `polled = ${list(polled)}: the smallest values, in increasing order. Each poll costs O(log n) swaps at most; ${swaps} in all here.`,
        view: view({ got: times })
      });
    }
  });

  // ------------------------------------------------------------ heapify
  W.engine("heap", "heapify", {
    title: "Building a heap bottom-up in O(n)",
    code: `static int[] heapify(int[] heap) {
    int n = heap.length;
    for (int start = n / 2 - 1; start >= 0; start--) {
        int i = start;
        while (2 * i + 1 < n) {
            int child = 2 * i + 1;
            if (child + 1 < n && heap[child + 1] < heap[child]) {
                child++;
            }
            if (heap[i] <= heap[child]) {
                break;
            }
            swap(heap, i, child);
            i = child;
        }
    }
    return heap;
}

static void swap(int[] a, int i, int j) {
    int t = a[i];
    a[i] = a[j];
    a[j] = t;
}`,
    example: { values: [9, 4, 7, 1, 3, 8, 2] },
    limits: { len: 15, abs: 999 },
    run(input, S) {
      const heap = input.values.slice(), n = heap.length;
      let swaps = 0, start = null;
      const view = (o) => {
        const v = heapView(heap, n, Object.assign({ heapLabel: "array" }, o));
        if (start != null) {
          const reg = v.strips[0].regions;
          reg.length = 0;
          if (start > 0) reg.push({ from: 0, to: start - 1, label: "not yet", shade: "plain" });
          reg.push({ from: start, to: n - 1, label: start >= idiv(n, 2) ? "leaves: heaps of one" : "subtrees that are heaps", shade: "hatch" });
        }
        return Object.assign(v, { facts: [["n", n], ["first non-leaf", n >= 2 ? `n / 2 − 1 = ${idiv(n, 2) - 1}` : "none"], ["swaps so far", swaps]] });
      };
      S.set({ invariant: "Before the loop handles start, every subtree rooted after start is already a heap (leaves are heaps of one). Sifting heap[start] down makes the subtree at start a heap too. The loop goes from the last non-leaf, n / 2 − 1, down to the root, as java.util.PriorityQueue.heapify does." });
      S.step("Start from the unordered array", "int n = heap.length;", { n, heap: heap.slice() }, {
        note: n >= 2 ? `The ${n - idiv(n, 2)} leaves, [${idiv(n, 2)}..${n - 1}], are heaps of one value already. Only the ${idiv(n, 2)} non-leaves need sifting.` : "With fewer than two values the array is already a heap.",
        view: view({})
      });
      for (start = idiv(n, 2) - 1; start >= 0; start--) {
        const i = start;
        S.step("Pick the next non-leaf, from the bottom up", "int i = start;", { start, i, heap: heap.slice() }, {
          ask: ask.number("Which index does the loop sift down next?", start, start === idiv(n, 2) - 1 ? `The last non-leaf is n / 2 − 1 = ${n} / 2 − 1 = ${start}: the parent of the last index, ${n - 1}.` : `The loop counts down: start = ${start}.`),
          note: `Sift heap[${start}] = ${num(heap[start])} down. Its subtrees are heaps already, so after this the subtree at [${start}] is one too.`,
          view: view({ ptr: { start, i }, sift: i, siftText: "next" })
        });
        siftDown(S, heap, n, i, () => ({ start }), (at, swapAt, child) => { if (swapAt != null) swaps++; return view({ ptr: { start, i: at }, sift: at, swap: swapAt, child }); }, "Sift it down to the smaller child");
      }
      start = null;
      S.step("Return the heap", "return heap;", { n, heap: heap.slice() }, {
        ask: ask.number("The loop has ended. Which value is at the root, `heap[0]`?", n ? Math.min(...heap) : 0, n ? "The whole array is a heap now, so the root is the smallest value." : "The array is empty."),
        note: `heap = ${list(heap)}, the same array that new PriorityQueue<>(values) builds. ${swaps} ${swaps === 1 ? "swap" : "swaps"}: most values sit near the bottom and sink only a little, so the total work is O(n), not O(n log n).`,
        view: view({})
      });
    }
  });

  // ------------------------------------------------------------ lazy-deletion
  const OPS = /^\s*(add\s+-?\d{1,4}\s+[A-Za-z0-9_]{1,8}|remove\s+[A-Za-z0-9_]{1,8}|poll)\s*$/;
  W.engine("heap", "lazy-deletion", {
    title: "PriorityQueue with lazy deletion: stale entries are skipped at the top",
    code: `record Entry(int priority, String name) { }

static List<String> run(String[] ops) {
    PriorityQueue<Entry> heap = new PriorityQueue<>(
        Comparator.comparingInt(Entry::priority).thenComparing(Entry::name));
    Map<String, Integer> live = new HashMap<>();
    List<String> polled = new ArrayList<>();
    for (String op : ops) {
        String[] parts = op.split(" ");
        if (parts[0].equals("add")) {
            int priority = Integer.parseInt(parts[1]);
            heap.offer(new Entry(priority, parts[2]));
            live.put(parts[2], priority);
        } else if (parts[0].equals("remove")) {
            live.remove(parts[1]);
        } else {
            while (!heap.isEmpty() && !isLive(heap.peek(), live)) {
                Entry dropped = heap.poll();
            }
            Entry top = heap.poll();
            if (top != null) {
                live.remove(top.name());
                polled.add(top.name());
            }
        }
    }
    return polled;
}

static boolean isLive(Entry e, Map<String, Integer> live) {
    Integer p = live.get(e.name());
    return p != null && p == e.priority();
}`,
    example: { ops: ["add 5 a", "add 3 b", "add 4 c", "remove b", "add 2 a", "poll", "poll", "poll"] },
    limits: { len: 12, str: 16, abs: 999 },
    validate: input => {
      for (let i = 0; i < input.ops.length; i++) if (!OPS.test(input.ops[i])) return { field: "ops", message: `ops[${i}] = "${input.ops[i]}": write "add 5 a" (a priority from −9999 to 9999 and a name of up to 8 letters or digits), "remove a" or "poll", separated by single spaces.` };
      for (let i = 0; i < input.ops.length; i++) if (/\s{2,}|^\s|\s$/.test(input.ops[i])) return { field: "ops", message: `ops[${i}] = "${input.ops[i]}": use single spaces, because op.split(" ") splits on each one.` };
      return null;
    },
    run(input, S) {
      const ops = input.ops;
      const cmp = (x, y) => (x.p !== y.p ? intCmp(x.p, y.p) : x.name < y.name ? -1 : x.name > y.name ? 1 : 0);
      const heap = pq(cmp), live = new Map(), polled = [];
      const text = e => (e == null ? null : `${e.p} ${e.name}`);
      const isLive = e => live.has(e.name) && live.get(e.name) === e.p;
      const show = () => heap.a.map(text);
      const stale = () => enc.set(heap.a.filter(e => !isLive(e)).map(text));
      const vars = extra => Object.assign({}, extra, { heap: show(), live: enc.map(live), stale: stale(), polled: polled.slice() });
      let cur = -1;
      const view = o => {
        o = o || {};
        const v = heapView(heap.a.slice(), heap.size, { name: "heap", caption: "PriorityQueue's internal array (its iteration order), as priority and name", labels: e => text(e), stale: e => !isLive(e), sift: o.top != null ? 0 : null, siftText: o.topText });
        v.tree.slot = 3.6;
        return Object.assign(v, {
          table: { caption: "live: the current priority of each name", head: ["name", "priority"], rows: enc.map(live).$map, emptyText: "no live names" },
          list: { caption: "ops", items: ops.map((op, i) => ({ text: `\`${op}\``, tone: i === cur ? "accent" : "", mark: i === cur ? "now" : i < cur ? "done" : "" })) },
          facts: [["entries in the heap", heap.size], ["stale entries", stale().$set.length], ["polled", polled.length ? polled.join(", ") : "none yet"]],
          callout: o.callout
        });
      };
      S.set({ invariant: "Every live name has exactly one live entry in the heap: the one whose priority equals live.get(name). Every other entry is stale. Stale entries stay in the heap (PriorityQueue has no decrease-key, and remove(Object) costs O(n)) until they reach the top, where poll skips them." });
      S.step("Start with an empty heap", "List<String> polled = new ArrayList<>();", vars({}), {
        note: "Ordering: smaller priority first, then the name, so equal priorities have a fixed order.",
        view: view()
      });
      const pollOpts = ["skip it: the entry is stale", "return it: the entry is live", "nothing: the heap is empty"];
      ops.forEach((op, k) => {
        cur = k;
        const parts = op.split(" ");
        if (parts[0] === "add") {
          const p = Number(parts[1]), name = parts[2];
          const old = live.has(name) ? live.get(name) : null;
          heap.offer({ p, name });
          live.set(name, p);
          const a = old != null
            ? ask.choice(`\`${op}\`: ${name} already has an entry with priority ${old}. What happens to that old entry?`, ["it stays in the heap and becomes stale", "it is updated to the new priority", "it is taken out of the heap"], "it stays in the heap and becomes stale", `PriorityQueue cannot change an entry's priority in place, so a new entry is offered and live.put records ${p}. The old one, ${old} ${name}, no longer matches live: it is stale.`)
            : ask.number(`\`${op}\` offers the entry ${p} ${name}. Which priority is at the top of the heap now?`, heap.peek().p, `The top is the smallest entry: ${text(heap.peek())}.`);
          S.step("Add a new entry; never update one", "live.put(parts[2], priority);", vars({ op }), {
            ask: a,
            note: old != null ? `The heap now holds ${plural(heap.size, "entry", "entries")}, ${stale().$set.length} of them stale. Lazy deletion trades memory for speed: each add is O(log n).` : `${p} ${name} is offered (sift-up, O(log n)) and live records ${name} = ${p}.`,
            view: view()
          });
        } else if (parts[0] === "remove") {
          const name = parts[1];
          live.delete(name);
          const ro = ["only the live map: the entry stays in the heap, now stale", "the heap: the entry is taken out at once"];
          S.step("Remove by forgetting the name", "live.remove(parts[1]);", vars({ op }), {
            ask: ask.choice(`\`${op}\` runs. What changes?`, ro, ro[0], "Taking an entry out of a PriorityQueue needs remove(Object), a linear search. Forgetting the name costs O(1); the entry is skipped later, when it reaches the top."),
            note: `${name} is no longer live. Its entr${heap.a.filter(e => e.name === name).length === 1 ? "y stays" : "ies stay"} in the heap, stale.`,
            view: view()
          });
        } else {
          while (heap.size && !isLive(heap.peek())) {
            const top = heap.peek();
            const dropped = heap.poll();
            S.step("Poll: skip stale entries at the top", "Entry dropped = heap.poll();", vars({ op, dropped: text(dropped) }), {
              ask: ask.choice(`\`poll\`: the top entry is ${text(top)}. What does poll do with it?`, pollOpts, pollOpts[0], live.has(top.name) ? `live says ${top.name} = ${live.get(top.name)}, not ${top.p}: this entry is out of date.` : `${top.name} is not in live (removed or already polled), so the entry is stale.`),
              note: `${text(dropped)} is polled and thrown away, and the loop looks at the new top.`,
              view: view()
            });
          }
          if (!heap.size) {
            S.step("Poll: skip stale entries at the top", "Entry top = heap.poll();", vars({ op, top: null }), {
              ask: ask.choice("`poll`: the heap is empty. What does poll do?", pollOpts, pollOpts[2], "heap.poll() returns null on an empty queue, so nothing is polled."),
              note: "Nothing to poll: top is null.",
              view: view()
            });
            return;
          }
          const top = heap.peek();
          heap.poll();
          live.delete(top.name);
          polled.push(top.name);
          S.step("Poll: skip stale entries at the top", "polled.add(top.name());", vars({ op, top: text(top) }), {
            ask: ask.choice(`\`poll\`: the top entry is ${text(top)}. What does poll do with it?`, pollOpts, pollOpts[1], `live says ${top.name} = ${top.p}: the entry is current, so it is the true minimum.`),
            note: `${top.name} (priority ${top.p}) is polled and forgotten in live, so any other entry for ${top.name} is stale from now on.`,
            view: view()
          });
        }
      });
      cur = ops.length;
      S.step("Return the polled names", "return polled;", { heap: show(), live: enc.map(live), polled: polled.slice() }, {
        ask: ask.number("The ops are done. How many names were polled?", polled.length, polled.length ? `polled = [${polled.join(", ")}].` : "No poll found a live entry."),
        note: `polled = [${polled.join(", ")}]. ${heap.size ? `${plural(heap.size, "entry", "entries")} remain${heap.size === 1 ? "s" : ""} in the heap; stale ones would be skipped by later polls.` : "The heap is empty."} Dijkstra and Prim use the same trick: skip an entry when its distance no longer matches.`,
        view: view()
      });
    }
  });

  // ------------------------------------------------------------ top-k (LeetCode 703, 215)
  W.engine("heap", "top-k", {
    title: "The k largest values in a min-heap of size k",
    code: `static int kthLargest(int[] nums, int k) {
    PriorityQueue<Integer> heap = new PriorityQueue<>();
    for (int x : nums) {
        heap.offer(x);
        if (heap.size() > k) {
            heap.poll();
        }
    }
    return heap.peek();
}`,
    example: { nums: [3, 1, 5, 12, 2, 11], k: 3 },
    limits: { len: 14, abs: 999 },
    validate: input => {
      const n = input.nums.length;
      if (!n) return { field: "nums", message: "nums needs at least one value." };
      if (input.k < 1 || input.k > n) return { field: "k", message: `k must be from 1 to ${n} (the length of nums).` };
      return null;
    },
    run(input, S) {
      const nums = input.nums, k = input.k;
      const heap = pq(intCmp);
      let seen = 0;
      const view = o => {
        o = o || {};
        const v = heapView(heap.a.slice(), heap.size, { name: "heap", caption: "PriorityQueue's internal array (its iteration order)", sift: o.sift, siftText: o.siftText });
        return Object.assign(v, {
          facts: [["k", k], ["seen", list(nums.slice(0, seen))], ["in the heap", `${heap.size} of at most ${k + 1}`]],
          callout: o.callout
        });
      };
      S.set({ invariant: "After each value, heap holds the k largest values seen so far (all of them while fewer than k have arrived), so its root, the smallest of them, is the kth largest. Each step costs O(log k)." });
      S.step("Start with an empty min-heap", "PriorityQueue<Integer> heap = new PriorityQueue<>();", { k, heap: [] }, {
        note: `A min-heap of at most k = ${k} values: whenever it holds k + 1, the smallest of them cannot be among the k largest, so it goes.`,
        view: view()
      });
      for (const x of nums) {
        seen++;
        heap.offer(x);
        S.step("Offer x", "heap.offer(x);", { x, heap: heap.a.slice() }, {
          ask: ask.number(`\`heap.offer(${num(x)})\` runs. Which value is at the root now?`, heap.peek(), `The root is the smallest value in the heap: ${num(heap.peek())}.`),
          note: `${num(x)} is offered and sifts up to its place. The heap holds ${heap.size} ${heap.size === 1 ? "value" : "values"}.`,
          view: view({ sift: heap.a.indexOf(x), siftText: "new" })
        });
        if (heap.size > k) {
          const min = heap.peek();
          heap.poll();
          S.step("Drop the smallest when there are k + 1", "heap.poll();", { x, heap: heap.a.slice() }, {
            ask: ask.number(`The heap holds k + 1 = ${k + 1} values. Which value does \`heap.poll()\` drop?`, min, `The root, ${num(min)}: the smallest of the k + 1 cannot be one of the k largest.`),
            note: `${num(min)} is dropped. The heap keeps the ${k} largest values seen so far: ${list(heap.a.slice().sort((a, b) => b - a))}.`,
            view: view()
          });
        }
      }
      S.step("Return the root", "return heap.peek();", { heap: heap.a.slice(), returns: heap.peek() }, {
        ask: ask.number(`All values are in. What is the ${k === 1 ? "largest value" : `${k}${(k % 100 >= 11 && k % 100 <= 13) ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[k % 10] || "th")} largest value`}, \`heap.peek()\`?`, heap.peek(), `The heap holds the ${k} largest values, ${list(heap.a.slice().sort((a, b) => b - a))}; the root is the smallest of them.`),
        note: `The method returns ${num(heap.peek())}. O(n log k) time and O(k) memory, which beats sorting when k is small, and works on a stream.`,
        view: view({ sift: 0, siftText: "answer" })
      });
    }
  });

  // ------------------------------------------------------------ two-heaps (LeetCode 295)
  // Two java.util.PriorityQueue heaps side by side (view.heaps): low, a max-heap with
  // Comparator.reverseOrder(), and high, a min-heap. pq above repeats the JDK's sift rules for any
  // comparator, so both internal arrays match the mirror's.
  W.engine("heap", "two-heaps", {
    title: "A running median with two heaps",
    code: `static PriorityQueue<Integer> low = new PriorityQueue<>(Comparator.reverseOrder());
static PriorityQueue<Integer> high = new PriorityQueue<>();

static List<Double> runningMedian(int[] values) {
    List<Double> medians = new ArrayList<>();
    for (int x : values) {
        addNum(x);
        double median = findMedian();
        medians.add(median);
    }
    return medians;
}

static void addNum(int x) {
    low.offer(x);
    high.offer(low.poll());
    if (high.size() > low.size()) {
        low.offer(high.poll());
    }
}

static double findMedian() {
    if (low.size() > high.size()) {
        return low.peek();
    }
    return (low.peek() + high.peek()) / 2.0;
}`,
    example: { values: [5, 15, 1, 3, 8, 7] },
    limits: { len: 10, abs: 999 },
    run(input, S) {
      const values = input.values, n = values.length;
      const low = pq((a, b) => intCmp(b, a)), high = pq(intCmp);
      const medians = [];
      let seen = 0;
      const desc = a => a.slice().sort((x, y) => y - x), asc = a => a.slice().sort((x, y) => x - y);
      const panel = (name, h, title, o) => {
        o = o || {};
        const v = heapView(h.a.slice(), h.size, { name: "array", caption: "PriorityQueue's internal array (its iteration order)", sift: o.at, siftText: o.text });
        v.tree.name = "as a tree";
        v.tree.caption = "the same values, level by level";
        v.tree.emptyText = `${name} is empty.`;
        v.strips[0].emptyText = `${name} is empty.`;
        return { name, title, strips: v.strips, tree: v.tree };
      };
      const view = o => {
        o = o || {};
        return {
          heaps: [panel("low", low, "max-heap of the smaller half: its largest on top", o.low), panel("high", high, "min-heap of the larger half: its smallest on top", o.high)],
          facts: [["values read", list(values.slice(0, seen))], ["low.size()", low.size], ["high.size()", high.size], ["medians", list(medians)]],
          callout: o.callout
        };
      };
      const where = (h, v) => h.a.indexOf(v);
      S.set({ invariant: "Every value in low is <= every value in high, and low holds as many values as high or one more. So the median is low's top when the count is odd, and the mean of the two tops when it is even." });
      S.step("Start with two empty heaps", "List<Double> medians = new ArrayList<>();", { low: [], high: [], medians: [] }, {
        note: "low keeps the smaller half of the values with its largest on top; high keeps the larger half with its smallest on top. The median sits between the two tops.",
        view: view()
      });
      const OPTS = ["move high's smallest back to low", "nothing: low already holds at least as many values as high"];
      for (const x of values) {
        seen++;
        low.offer(x);
        const moved = low.poll();
        high.offer(moved);
        S.step("Pass low's largest to high", "high.offer(low.poll());", { x, low: low.a.slice(), high: high.a.slice() }, {
          ask: ask.number(`x = ${num(x)}: \`low.offer(x)\`, then \`high.offer(low.poll())\`. Which value moves from low to high?`, moved, `low.poll() takes low's largest value. With x added, that is max(${num(x)}${low.size ? ", " + desc(low.a)[0] : ""}) = ${num(moved)}.`),
          note: `${num(moved)} moves up to high${moved === x ? `: ${num(x)} is at least as large as everything in low` : `, and ${num(x)} stays in low`}. Passing low's largest on keeps every value in low <= every value in high.`,
          view: view({ high: { at: where(high, moved), text: "moved in" } })
        });
        const prompt = `low holds ${low.size} ${low.size === 1 ? "value" : "values"} and high holds ${high.size}. What does \`if (high.size() > low.size())\` do?`;
        if (high.size > low.size) {
          const back = high.poll();
          low.offer(back);
          S.step("Rebalance so that low is not smaller", "low.offer(high.poll());", { x, low: low.a.slice(), high: high.a.slice() }, {
            ask: ask.choice(prompt, OPTS, OPTS[0], `high has more values, so its smallest, ${num(back)}, moves back to low. Values only ever move between the two tops, so the order between the halves is kept.`),
            note: `${num(back)} moves back to low: low has ${low.size} and high ${high.size}.`,
            view: view({ low: { at: where(low, back), text: "moved back" } })
          });
        } else {
          S.step("Rebalance so that low is not smaller", "if (high.size() > low.size()) {", { x, low: low.a.slice(), high: high.a.slice() }, {
            ask: ask.choice(prompt, OPTS, OPTS[1], `high.size() = ${high.size} is not more than low.size() = ${low.size}, so the halves are balanced already.`),
            note: `Nothing moves: low has ${low.size} and high ${high.size}.`,
            view: view()
          });
        }
        const odd = low.size > high.size;
        const median = odd ? low.peek() : (low.peek() + high.peek()) / 2;
        medians.push(median);
        S.step("Read the median from the tops", "medians.add(median);", { x, low: low.a.slice(), high: high.a.slice(), median, medians: medians.slice() }, {
          ask: ask.number(`${seen} ${seen === 1 ? "value has" : "values have"} been read. What is \`median = findMedian()\`?`, median, odd ? `low holds one value more than high, so the median is low's top, ${num(low.peek())}.` : `low and high hold ${low.size} each, so the median is the mean of the tops: (${num(low.peek())} + ${num(high.peek())}) / 2.0 = ${num(median)}.`),
          note: odd ? `${seen} values (odd): the median is low's top, ${num(median)}. Reading it costs O(1); each add costs O(log n).` : `${seen} values (even): the median is (${num(low.peek())} + ${num(high.peek())}) / 2.0 = ${num(median)}. Dividing by 2.0 keeps the .5.`,
          view: view({ low: { at: 0, text: "top" }, high: high.size ? { at: 0, text: "top" } : null })
        });
      }
      S.step("Return the medians", "return medians;", { low: low.a.slice(), high: high.a.slice(), medians: medians.slice() }, {
        ask: ask.number(`All ${n} values are in. How many values does low hold?`, low.size, `low holds half of the values, rounded up: ${n} / 2 rounded up = ${low.size}.`),
        note: n ? `medians = ${list(medians)}: one median after each value. Sorting after every value would cost O(n log n) each time; the two heaps need O(log n) per value.` : "No values: medians is empty.",
        view: view()
      });
    }
  });
})();
