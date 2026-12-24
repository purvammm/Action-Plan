/* sorting.js · the "Sorting lab": insertion sort, bottom-up merge sort, quicksort and quickselect
 * with the Lomuto partition, heapsort, counting sort, and a stability demonstration with records
 * that share a key. Values are drawn as bars (as cells when a value is negative), with labelled,
 * patterned regions (sorted prefix, runs, partition parts, heap and sorted end), the pointers of
 * the code, and the comparison and swap counts of the run so far. Heapsort also draws the heap as
 * a tree (the shared part W.parts.roundTree from tree.js); the stability view draws each record as
 * a card whose pattern is its key and whose label is its input order.
 *
 * Each engine records the steps of the Java method in practice/widgets/sorting/<engine>.java
 * (tools/verify-widgets.mjs checks that they match). merge records its comparisons and quick its
 * swaps, because their Java methods count them; the other counts are shown as facts. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask, idiv } = W;
  const { esc, num, rich, plural } = W._h;

  // ------------------------------------------------------------ records (stability)
  const KEY_SHADES = ["hatch", "dots", "cross", "solid", "plain"];
  /** A row of record cards: { name, caption, items: [{ key, label, mark, tone }], shadeOf: key → index, pointers: [{ name, at }] }. */
  function recordRow(r, ctx) {
    const prev = ctx && ctx.prev && ctx.prev.view && (ctx.prev.view.records || []).find(x => x.name === r.name);
    const cards = (r.items || []).map((it, i) => {
      const was = prev && prev.items && prev.items[i];
      const changed = was && (was.key !== it.key || was.label !== it.label);
      const shade = KEY_SHADES[(r.shadeOf ? r.shadeOf(it.key) : 0) % KEY_SHADES.length];
      const ptrs = (r.pointers || []).filter(p => p.at === i).map(p => `<span class="wg-ptr kind-${esc(p.kind || "a")}"><span class="wg-ptr-arrow" aria-hidden="true"></span>${esc(p.name)}</span>`).join("");
      return `<li class="so-rec${changed ? " is-changed" : ""}"><span class="so-rec-card shade-${shade}"><span class="so-key">${esc(num(it.key))}</span><span class="so-lab">${esc(it.label)}</span></span>${it.mark ? `<span class="wg-tag tone-${esc(it.tone || "muted")}">${esc(it.mark)}</span>` : ""}<span class="so-idx">${i}</span>${ptrs ? `<span class="so-ptrs">${ptrs}</span>` : ""}</li>`;
    }).join("");
    return `<div class="so-records" data-records="${esc(r.name)}"><p class="wg-strip-name">${esc(r.name)}${r.caption ? ` <span class="wg-strip-cap">${rich(r.caption)}</span>` : ""}</p>${(r.items || []).length ? `<div class="wg-scroll" data-wg-scroll="${esc(r.name)}"><ol class="so-recs">${cards}</ol></div>` : `<p class="wg-empty">No records.</p>`}</div>`;
  }
  const recordText = r => `${r.name}: ${(r.items || []).length ? r.items.map(it => `${num(it.key)} ${it.label}${it.mark ? " (" + it.mark + ")" : ""}`).join(", ") : "empty"}`;

  W.renderer("sorting", {
    render(step, ctx) {
      const v = step.view || {};
      const recs = (v.records || []).map(r => recordRow(r, ctx)).join("");
      const strips = W.parts.view({ strips: v.strips }, ctx);
      const trees = W.parts.roundTree ? (v.trees || []).map(t => W.parts.roundTree(t, ctx)).join("") : "";
      const main = trees ? `<div class="so-pair"><div class="so-arr">${strips}</div><div class="so-tree">${trees}</div></div>` : strips;
      return `<div class="so">${recs}${main}${W.parts.view({ facts: v.facts, table: v.table, list: v.list, callout: v.callout }, ctx)}</div>`;
    },
    describe(step) {
      const v = step.view || {};
      const out = (v.records || []).map(recordText);
      const strips = W.parts.describe({ strips: v.strips });
      if (strips && strips !== ".") out.push(strips.replace(/\.$/, ""));
      if (W.parts.describeRoundTree) for (const t of v.trees || []) out.push(W.parts.describeRoundTree(t));
      const rest = W.parts.describe({ facts: v.facts, table: v.table, list: v.list, callout: v.callout });
      if (rest && rest !== ".") out.push(rest.replace(/\.$/, ""));
      return out.join(". ") + ".";
    }
  });

  // ------------------------------------------------------------ helpers
  /** at(sig, snippet, nth): the line of snippet inside the method whose first line contains sig (see tree.js). */
  function lineFinder(code) {
    const lines = code.split("\n");
    return function at(sig, snippet, nth) {
      const start = lines.findIndex(l => l.includes(sig));
      if (start < 0) throw new Error(`no line of the code contains "${sig}"`);
      if (snippet == null) return start + 1;
      const indent = lines[start].match(/^ */)[0];
      let end = lines.length - 1;
      for (let i = start + 1; i < lines.length; i++) if (lines[i] === indent + "}") { end = i; break; }
      const want = String(snippet).trim();
      let hits = [];
      for (let i = start; i <= end; i++) if (lines[i].trim() === want) hits.push(i + 1);
      if (!hits.length) for (let i = start; i <= end; i++) if (lines[i].includes(want)) hits.push(i + 1);
      if (nth == null && hits.length > 1) throw new Error(`"${want}" matches lines ${hits.join(", ")} after "${sig}": give the occurrence`);
      const k = (nth || 1) - 1;
      if (!hits[k]) throw new Error(`"${want}" occurs ${hits.length} time(s) after "${sig}"`);
      return hits[k];
    };
  }
  const list = a => "[" + a.map(num).join(", ") + "]";
  /** The nums strip: bars when every value is 0 or more, cells otherwise. o: { caption, pointers, regions, marks, below, belowLabel } */
  function numsStrip(nums, o) {
    o = o || {};
    const bars = nums.length > 0 && nums.every(v => v >= 0);
    return { name: o.name || "nums", caption: o.caption || "", values: nums.slice(), bars, max: bars ? Math.max(1, ...nums) : 0, pointers: o.pointers || [], regions: o.regions || [], marks: o.marks || [], below: o.below || [], belowLabel: o.belowLabel, emptyText: "nums is empty." };
  }
  const ptr = (name, at, kind) => (Number.isInteger(at) ? [{ name, at, kind }] : []);
  const region = (from, to, label, shade) => (to >= from ? [{ from, to, label, shade }] : []);

  // Displayed Java of each mirror (practice/widgets/sorting/<engine>.java, written by .work/tsort/splice-code.mjs).
  const CODE = {
    "counting": `static int[] countingSort(int[] nums) {
    int max = 0;
    for (int x : nums) {
        max = Math.max(max, x);
    }
    int[] count = new int[max + 1];
    for (int x : nums) {
        count[x]++;
    }
    for (int v = 1; v <= max; v++) {
        count[v] += count[v - 1];
    }
    int[] out = new int[nums.length];
    for (int i = nums.length - 1; i >= 0; i--) {
        int x = nums[i];
        count[x]--;
        out[count[x]] = x;
    }
    return out;
}`,
    "heap": `static void heapSort(int[] nums) {
    int n = nums.length;
    for (int i = n / 2 - 1; i >= 0; i--) {
        siftDown(nums, i, n);
    }
    for (int end = n - 1; end > 0; end--) {
        swap(nums, 0, end);
        siftDown(nums, 0, end);
    }
}

static void siftDown(int[] nums, int i, int end) {
    while (2 * i + 1 < end) {
        int child = 2 * i + 1;
        if (child + 1 < end && nums[child + 1] > nums[child]) {
            child++;
        }
        if (nums[i] >= nums[child]) {
            return;
        }
        swap(nums, i, child);
        i = child;
    }
}

static void swap(int[] nums, int i, int j) {
    int t = nums[i];
    nums[i] = nums[j];
    nums[j] = t;
}`,
    "insertion": `static void insertionSort(int[] nums) {
    for (int i = 1; i < nums.length; i++) {
        int key = nums[i];
        int j = i - 1;
        while (j >= 0 && nums[j] > key) {
            nums[j + 1] = nums[j];
            j--;
        }
        nums[j + 1] = key;
    }
}`,
    "merge": `static int mergeSort(int[] nums) {
    int n = nums.length;
    int[] buf = new int[n];
    int comparisons = 0;
    for (int width = 1; width < n; width *= 2) {
        for (int lo = 0; lo < n - width; lo += 2 * width) {
            int mid = lo + width;
            int hi = Math.min(lo + 2 * width, n);
            int i = lo, j = mid, k = lo;
            while (i < mid && j < hi) {
                comparisons++;
                if (nums[i] <= nums[j]) {
                    buf[k++] = nums[i++];
                } else {
                    buf[k++] = nums[j++];
                }
            }
            while (i < mid) {
                buf[k++] = nums[i++];
            }
            while (j < hi) {
                buf[k++] = nums[j++];
            }
            System.arraycopy(buf, lo, nums, lo, hi - lo);
        }
    }
    return comparisons;
}`,
    "quick": `static int swaps;

static int sort(int[] nums) {
    swaps = 0;
    quickSort(nums, 0, nums.length - 1);
    return swaps;
}

static void quickSort(int[] nums, int lo, int hi) {
    if (lo >= hi) {
        return;
    }
    int p = partition(nums, lo, hi);
    quickSort(nums, lo, p - 1);
    quickSort(nums, p + 1, hi);
}

static int partition(int[] nums, int lo, int hi) {
    int pivot = nums[hi];
    int i = lo;
    for (int j = lo; j < hi; j++) {
        if (nums[j] < pivot) {
            swap(nums, i, j);
            i++;
        }
    }
    swap(nums, i, hi);
    return i;
}

static void swap(int[] nums, int i, int j) {
    int t = nums[i];
    nums[i] = nums[j];
    nums[j] = t;
    swaps++;
}`,
    "quickselect": `static int findKthLargest(int[] nums, int k) {
    int target = nums.length - k;
    int lo = 0, hi = nums.length - 1;
    while (lo < hi) {
        int p = partition(nums, lo, hi);
        if (p == target) {
            return nums[p];
        }
        if (p < target) {
            lo = p + 1;
        } else {
            hi = p - 1;
        }
    }
    return nums[lo];
}

static int partition(int[] nums, int lo, int hi) {
    int pivot = nums[hi];
    int i = lo;
    for (int j = lo; j < hi; j++) {
        if (nums[j] < pivot) {
            swap(nums, i, j);
            i++;
        }
    }
    swap(nums, i, hi);
    return i;
}

static void swap(int[] nums, int i, int j) {
    int t = nums[i];
    nums[i] = nums[j];
    nums[j] = t;
}`,
    "stability": `record Item(int key, String label) {}

static void compare(Item[] records) {
    Item[] stable = records.clone();
    insertionSort(stable);
    Item[] unstable = records.clone();
    selectionSort(unstable);
}

// stable: a record moves left only past strictly bigger keys
static void insertionSort(Item[] records) {
    for (int i = 1; i < records.length; i++) {
        Item cur = records[i];
        int j = i - 1;
        while (j >= 0 && records[j].key() > cur.key()) {
            records[j + 1] = records[j];
            j--;
        }
        records[j + 1] = cur;
    }
}

// unstable: swapping the smallest key forward can jump a record over an equal one
static void selectionSort(Item[] records) {
    for (int i = 0; i < records.length - 1; i++) {
        int min = i;
        for (int j = i + 1; j < records.length; j++) {
            if (records[j].key() < records[min].key()) {
                min = j;
            }
        }
        Item t = records[i];
        records[i] = records[min];
        records[min] = t;
    }
}`
  };
  // End of the displayed Java.

  // ------------------------------------------------------------ insertion
  W.engine("sorting", "insertion", {
    title: "Insertion sort: grow a sorted prefix",
    code: CODE.insertion,
    example: { nums: [5, 2, 4, 6, 1, 3] },
    limits: { len: 12, abs: 99 },
    run(input, S) {
      const nums = input.nums.slice(), n = nums.length;
      const at = lineFinder(CODE.insertion);
      const SIG = "static void insertionSort(";
      let comparisons = 0, shifts = 0;
      S.set({ invariant: "Before each key is lifted out, nums[0..i) holds the first i values in sorted order. Every value bigger than the key shifts one place right and the key drops into the gap, so the prefix grows by one. Equal values never pass each other: the sort is stable." });
      const view = (o) => {
        o = o || {};
        const regions = o.i != null ? region(0, o.gap ? o.i : o.i - 1, o.gap ? "sorted prefix, with a gap" : "sorted", "hatch") : n ? region(0, 0, "sorted", "hatch") : [];
        const marks = o.gap != null ? [{ at: o.gap, text: "gap", tone: "warn" }] : o.dropped != null ? [{ at: o.dropped, text: "key", tone: "ok" }] : [];
        return {
          strips: [numsStrip(nums, { caption: "the key is lifted out while bigger values shift right", pointers: [...ptr("i", o.i, "a"), ...ptr("j", o.j, "b")], regions, marks })],
          facts: [["key", o.key != null ? num(o.key) : "none yet", "accent"], ["comparisons", comparisons], ["shifts", shifts]]
        };
      };
      S.step("Start with a sorted prefix of one", SIG, { nums: nums.slice() }, {
        note: n > 1 ? `nums[0..1) = [${num(nums[0])}] is sorted on its own. Each pass of the loop inserts one more value into the sorted prefix.` : n ? "One value is already sorted: the loop never runs." : "nums is empty: there is nothing to sort.",
        view: view({})
      });
      const opts = ["shift `nums[j]` one place right", "drop the key at `j + 1`"];
      for (let i = 1; i < n; i++) {
        const key = nums[i];
        let j = i - 1;
        S.step("Lift out the next key", at(SIG, "int j = i - 1;"), { i, j, key, nums: nums.slice() }, {
          ask: ask.number(`i = ${i}. Which value is \`key\` now?`, key, `key = nums[${i}]: the first value right of the sorted prefix.`),
          note: `key = ${num(key)} is lifted out of nums[${i}]; j = ${j} points at the last value of the sorted prefix.`,
          view: view({ i, j, key })
        });
        const prompt = jj => (jj >= 0 ? `\`nums[j]\` = ${num(nums[jj])} with j = ${jj}, and \`key\` = ${num(key)}. What happens next?` : `j = −1: every value before the key was bigger. What happens next?`);
        while (j >= 0 && (comparisons++, nums[j] > key)) {
          const jj = j, moved = nums[j];
          nums[j + 1] = nums[j];
          j--;
          shifts++;
          S.step("Shift bigger values right", at(SIG, "j--;"), { i, j, key, nums: nums.slice() }, {
            ask: ask.choice(prompt(jj), opts, opts[0], `${num(moved)} > ${num(key)}, so it moves one place right to make room.`),
            note: `${num(moved)} shifts from [${jj}] to [${jj + 1}]; the gap is now at [${j + 1}].`,
            view: view({ i, j, key, gap: j + 1 })
          });
        }
        const pr = prompt(j);
        nums[j + 1] = key;
        S.step("Drop the key into the gap", at(SIG, "nums[j + 1] = key;"), { i, j, key, nums: nums.slice() }, {
          ask: ask.choice(pr, opts, opts[1], j >= 0 ? `${num(nums[j])} <= ${num(key)}, so the loop stops: the key belongs right after it.${nums[j] === key ? " Equal values do not pass each other." : ""}` : "j >= 0 fails: the key is the smallest so far and goes to the front."),
          note: `key = ${num(key)} drops into nums[${j + 1}]. nums[0..${i + 1}) is sorted: ${list(nums.slice(0, i + 1))}.${i === n - 1 ? ` Done: ${comparisons} comparisons and ${shifts} shifts (at most n(n − 1)/2 = ${n * (n - 1) / 2} each).` : ""}`,
          view: view({ i: i + 1, j, key, dropped: j + 1 })
        });
      }
    }
  });

  // ------------------------------------------------------------ merge (bottom-up)
  W.engine("sorting", "merge", {
    title: "Bottom-up merge sort with comparison counts",
    code: CODE.merge,
    example: { nums: [5, 2, 4, 7, 1, 3, 2, 6] },
    limits: { len: 12, abs: 99 },
    run(input, S) {
      const nums = input.nums.slice(), n = nums.length;
      const at = lineFinder(CODE.merge);
      const SIG = "static int mergeSort(";
      const buf = new Array(n).fill(0);
      let comparisons = 0, merges = 0;
      S.set({ invariant: "Before a pass with run width w, nums is a row of sorted runs of w values (the last one may be shorter). Each merge turns two neighbouring runs into one sorted run of up to 2w values, so after about log2 n passes one run is left." });
      const runs = w => { const out = []; for (let s = 0; s < n; s += w) out.push([s, Math.min(s + w, n) - 1]); return out; };
      const view = (o) => {
        o = o || {};
        let regions = [];
        if (o.merged) regions = region(o.lo, o.hi - 1, "merged run", "solid");
        else if (o.lo != null) regions = [...region(o.lo, o.mid - 1, "left run", "hatch"), ...region(o.mid, o.hi - 1, "right run", "dots")];
        const w = o.width || 1;
        const marks = n > 1 ? runs(o.merged ? Math.min(2 * w, n) : w).filter(([s]) => !(o.lo != null && s > o.lo && s < o.hi)).map(([s]) => ({ at: s, text: "run", tone: "muted" })) : [];
        return {
          strips: [numsStrip(nums, { caption: "sorted runs side by side", pointers: [...ptr("lo", o.lo, "a"), ...ptr("mid", o.mid, "c"), ...ptr("hi", o.hi, "b")], regions, marks })],
          facts: [["run width", o.width != null ? o.width : n > 1 ? 1 : "none"], ["comparisons", comparisons, "accent"], ["merges so far", merges], ["n log2 n", n > 1 ? Math.round(n * Math.log2(n) * 10) / 10 : 0]]
        };
      };
      S.step("Start with runs of one value", at(SIG, "int comparisons = 0;"), { nums: nums.slice(), comparisons }, {
        note: n > 1 ? `Every single value is a sorted run of width 1. The passes merge runs of width 1, 2, 4, … until one run is left.` : "With fewer than two values there is nothing to merge.",
        view: view({ width: 1 })
      });
      for (let width = 1; width < n; width *= 2) {
        for (let lo = 0; lo < n - width; lo += 2 * width) {
          const mid = lo + width;
          const hi = Math.min(lo + 2 * width, n);
          S.step("Pick two neighbouring runs", at(SIG, "int hi = Math.min(lo + 2 * width, n);"), { width, lo, mid, hi, nums: nums.slice(), comparisons }, {
            ask: ask.number(`width = ${width} and lo = ${lo}. Where does the right run end? What is \`hi\`?`, hi, `hi = Math.min(lo + 2 * width, n) = Math.min(${lo + 2 * width}, ${n}) = ${hi}${lo + 2 * width > n ? ": the last run is shorter" : ""}.`),
            note: `The left run is nums[${lo}..${mid}) and the right run nums[${mid}..${hi}). Both are sorted already.`,
            view: view({ width, lo, mid, hi })
          });
          const before = comparisons;
          let i = lo, j = mid, k = lo;
          while (i < mid && j < hi) {
            comparisons++;
            if (nums[i] <= nums[j]) buf[k++] = nums[i++]; else buf[k++] = nums[j++];
          }
          while (i < mid) buf[k++] = nums[i++];
          while (j < hi) buf[k++] = nums[j++];
          for (let t = lo; t < hi; t++) nums[t] = buf[t];
          merges++;
          const c = comparisons - before;
          S.step("Merge them into one sorted run", at(SIG, "System.arraycopy(buf, lo, nums, lo, hi - lo);"), { width, lo, mid, hi, nums: nums.slice(), comparisons }, {
            ask: ask.number("Merge the two runs. What is `comparisons` after this merge?", comparisons, `This merge compared ${c} ${c === 1 ? "time" : "times"} (one per value taken while both runs still had values; the rest is copied without a comparison): ${before} + ${c} = ${comparisons}.`),
            note: `nums[${lo}..${hi}) = ${list(nums.slice(lo, hi))}, one sorted run. ${c} of at most ${hi - lo - 1} possible comparisons; on a tie the left run goes first, which keeps the sort stable.`,
            view: view({ width, lo, mid, hi, merged: true })
          });
        }
      }
      S.step("Return the comparison count", at(SIG, "return comparisons;"), { nums: nums.slice(), comparisons }, {
        ask: ask.number("The last pass is done. What does `mergeSort` return?", comparisons, `It returns comparisons: ${comparisons} for n = ${n}.`),
        note: n > 1 ? `nums = ${list(nums)}. ${comparisons} comparisons; merge sort never needs more than about n log2 n = ${Math.round(n * Math.log2(n) * 10) / 10}, whatever the input, at the cost of an extra buffer of n values.` : "No comparisons were needed.",
        view: view({})
      });
    }
  });

  // ------------------------------------------------------------ the Lomuto partition, shared by quick and quickselect
  /**
   * partition(nums, lo, hi) as the mirrors write it, recording its steps. cnt: { swaps, comparisons }
   * (the swap count is a recorded variable in quick only). base(): extra variables of the caller's
   * view; viewOf(o) builds the view from { lo, hi, i, j, pivot, phase }.
   */
  function partition(S, at, SIG, nums, lo, hi, cnt, recSwaps, viewOf) {
    const pivot = nums[hi];
    let i = lo;
    const v = extra => Object.assign({ lo, hi, pivot, i, nums: nums.slice() }, recSwaps ? { swaps: cnt.swaps } : {}, extra || {});
    S.step("Take the last value as the pivot", at(SIG, "int i = lo;"), v(), {
      ask: ask.number(`\`partition(nums, ${lo}, ${hi})\` starts. Which value is the pivot?`, pivot, `pivot = nums[hi] = nums[${hi}]: Lomuto takes the last value of the range.`),
      note: `pivot = ${num(pivot)}. i = ${lo} marks where the next value smaller than the pivot goes.`,
      view: viewOf({ lo, hi, i, pivot, phase: "pick" })
    });
    const opts = ["`nums[j] < pivot`: swap it to index i, then i++", "`nums[j] >= pivot`: leave it where it is"];
    for (let j = lo; j < hi; j++) {
      cnt.comparisons++;
      const x = nums[j];
      const prompt = `\`nums[j]\` = ${num(x)} with j = ${j}, and \`pivot\` = ${num(pivot)}. What happens?`;
      if (x >= pivot) {
        S.step("Scan: smaller values go left of i", at(SIG, "if (nums[j] < pivot) {"), v({ i, j }), {
          ask: ask.choice(prompt, opts, opts[1], `${num(x)} >= ${num(pivot)}: it stays in the part that is >= the pivot.`),
          note: `${num(x)} stays at [${j}]; i stays at ${i}.`,
          view: viewOf({ lo, hi, i, j, pivot, phase: "scan" })
        });
      } else {
        const t = nums[i]; nums[i] = nums[j]; nums[j] = t; cnt.swaps++;
        const from = i;
        i++;
        S.step("Scan: smaller values go left of i", at(SIG, "i++;"), v({ i, j }), {
          ask: ask.choice(prompt, opts, opts[0], `${num(x)} < ${num(pivot)}: it joins the part left of i.`),
          note: from === j ? `${num(x)} is already at [${from}] = i, so the swap leaves it in place (Lomuto swaps anyway). i moves to ${i}.` : `${num(x)} swaps with ${num(t)} at [${from}]; i moves to ${i}.`,
          view: viewOf({ lo, hi, i, j, pivot, phase: "scan", swapped: [from, j] })
        });
      }
    }
    const t = nums[i]; nums[i] = nums[hi]; nums[hi] = t; cnt.swaps++;
    S.step("Put the pivot between the parts", at(SIG, "swap(nums, i, hi);"), v({ i }), {
      ask: ask.number("The scan is done. At which index does the pivot land?", i, `At i = ${i}: everything left of i is smaller than the pivot and everything from i on is >= it.`),
      note: `The pivot ${num(pivot)} swaps into [${i}], its final place: nums[${lo}..${i}) < ${num(pivot)} <= nums(${i}..${hi}].`,
      view: viewOf({ lo, hi, i, pivot, phase: "placed" })
    });
    return i;
  }
  /** The view of a partition step. fixed: indices whose value is final; o: { lo, hi, i, j, pivot, phase, swapped }. */
  function lomutoStrip(nums, o, fixed, extra) {
    const regions = [], marks = [];
    if (o.phase === "pick") {
      regions.push(...region(o.lo, o.hi - 1, "not scanned", "plain"));
      marks.push({ at: o.hi, text: "pivot", tone: "accent" });
    } else if (o.phase === "scan") {
      regions.push(...region(o.lo, o.i - 1, "< pivot", "hatch"), ...region(o.i, o.j, ">= pivot", "dots"), ...region(o.j + 1, o.hi - 1, "not scanned", "plain"));
      marks.push({ at: o.hi, text: "pivot", tone: "accent" });
      if (o.swapped && o.swapped[0] !== o.swapped[1]) marks.push({ at: o.swapped[0], text: "swapped", tone: "warn" }, { at: o.swapped[1], text: "swapped", tone: "warn" });
    } else if (o.phase === "placed") {
      regions.push(...region(o.lo, o.i - 1, "< pivot", "hatch"), ...region(o.i + 1, o.hi, ">= pivot", "dots"));
      marks.push({ at: o.i, text: "in place", tone: "ok" });
    }
    const below = [];
    for (const k of fixed) if (!(o.phase === "placed" && k === o.i)) below.push({ at: k, text: "final", tone: "ok" });
    if (extra && extra.target != null) below.push({ at: extra.target, text: "target", tone: "bad" });
    const outside = [];
    if (extra && extra.keep) { if (extra.keep[0] > 0) outside.push(...region(0, extra.keep[0] - 1, "dropped", "cross")); if (extra.keep[1] < nums.length - 1) outside.push(...region(extra.keep[1] + 1, nums.length - 1, "dropped", "cross")); }
    return numsStrip(nums, { caption: extra && extra.caption, pointers: [...ptr("i", o.i, "a"), ...ptr("j", o.j, "b")], regions: outside.concat(regions), marks, below, belowLabel: below.length ? "final: the value is in its sorted place" : "" });
  }

  // ------------------------------------------------------------ quick
  W.engine("sorting", "quick", {
    title: "Quicksort with the Lomuto partition (counting swaps)",
    code: CODE.quick,
    example: { nums: [2, 8, 7, 1, 3, 5, 6, 4] },
    limits: { len: 12, abs: 99 },
    run(input, S) {
      const nums = input.nums.slice(), n = nums.length;
      const at = lineFinder(CODE.quick);
      const TOP = "static int sort(", PART = "static int partition(";
      const cnt = { swaps: 0, comparisons: 0 };
      const fixed = new Set();
      const calls = [];                                     // the quickSort ranges waiting, bottom first
      let deepest = 0;
      S.set({ invariant: "During a partition of nums[lo..hi], nums[lo..i) < pivot and nums[i..j) >= pivot, and the pivot waits at hi. When the scan ends the pivot swaps into i, its final place, and quickSort sorts the two sides on their own. A range of 0 or 1 values is already sorted." });
      const viewOf = o => ({
        strips: [lomutoStrip(nums, o, fixed, { caption: o.lo != null ? `partition(nums, ${o.lo}, ${o.hi})` : "" })],
        facts: [["swaps", cnt.swaps, "accent"], ["comparisons", cnt.comparisons], ["quickSort calls waiting", calls.length ? calls.map(([a, b]) => `[${a}, ${b}]`).join(" ") : "none"], ["deepest recursion", deepest]]
      });
      S.step("Start the sort", at(TOP, "swaps = 0;"), { nums: nums.slice(), swaps: 0 }, {
        note: n > 1 ? `quickSort(nums, 0, ${n - 1}) sorts the whole array. Each partition puts one pivot into its final place.` : "With fewer than two values, quickSort returns at once.",
        view: viewOf({})
      });
      (function quickSort(lo, hi, depth) {
        if (lo >= hi) { if (lo === hi) fixed.add(lo); return; }
        calls.push([lo, hi]);
        deepest = Math.max(deepest, depth);
        const p = partition(S, at, PART, nums, lo, hi, cnt, true, viewOf);
        fixed.add(p);
        calls.pop();
        calls.push([p + 1, hi]);                            // the right side waits while the left side runs
        quickSort(lo, p - 1, depth + 1);
        calls.pop();
        quickSort(p + 1, hi, depth + 1);
      })(0, n - 1, 1);
      for (let k = 0; k < n; k++) fixed.add(k);
      S.step("Return the swap count", at(TOP, "return swaps;"), { nums: nums.slice(), swaps: cnt.swaps }, {
        ask: ask.number("Every range is sorted. What does `sort` return?", cnt.swaps, `swaps counts every call of swap: ${cnt.swaps}.`),
        note: n > 1 ? `nums = ${list(nums)}. ${cnt.swaps} swaps and ${cnt.comparisons} comparisons. Lomuto swaps more than it has to (even a value with itself); on already sorted input every pivot is the maximum and the recursion goes n deep: O(n²).` : "Nothing to sort.",
        view: viewOf({})
      });
    }
  });

  // ------------------------------------------------------------ quickselect (LeetCode 215)
  W.engine("sorting", "quickselect", {
    title: "Quickselect: the kth largest value, one side at a time",
    code: CODE.quickselect,
    example: { nums: [3, 2, 1, 5, 6, 4], k: 2 },
    limits: { len: 12, abs: 99 },
    validate: input => (input.nums.length === 0 ? { field: "nums", message: "nums needs at least one value." } : input.k < 1 || input.k > input.nums.length ? { field: "k", message: `k must be from 1 to ${input.nums.length} (1 is the largest value).` } : null),
    run(input, S) {
      const nums = input.nums.slice(), n = nums.length, k = input.k;
      const at = lineFinder(CODE.quickselect);
      const TOP = "static int findKthLargest(", PART = "static int partition(";
      const cnt = { swaps: 0, comparisons: 0 };
      const fixed = new Set();
      const target = n - k;
      let lo = 0, hi = n - 1;
      S.set({ invariant: "The kth largest value is the one that sorted order puts at index n − k (the target). After each partition the pivot sits in its final place p; the target is in nums[lo..hi], so only the side of p that holds it is kept." });
      const viewOf = o => ({
        strips: [lomutoStrip(nums, o, fixed, { target, keep: [lo, hi], caption: `the target is index n − k = ${n} − ${k} = ${target}` })],
        facts: [["k", k], ["target index", target, "accent"], ["kept range", `[${lo}, ${hi}]`], ["swaps", cnt.swaps], ["comparisons", cnt.comparisons]]
      });
      S.step("Aim at index n - k", at(TOP, "int lo = 0, hi = nums.length - 1;"), { lo, hi, k, target, nums: nums.slice() }, {
        note: `The ${k === 1 ? "largest value" : `${k}${k === 2 ? "nd" : k === 3 ? "rd" : "th"} largest value`} is the one that belongs at index ${target} in sorted order. Quickselect partitions until a pivot lands there, without sorting the rest.`,
        view: viewOf({})
      });
      const opts = ["return `nums[p]`: the pivot is the answer", "`lo = p + 1`: the target is right of p", "`hi = p - 1`: the target is left of p"];
      while (lo < hi) {
        const p = partition(S, at, PART, nums, lo, hi, cnt, false, viewOf);
        fixed.add(p);
        const vars = () => ({ lo, hi, p, k, target, nums: nums.slice() });
        const prompt = `The pivot landed at p = ${p} and the target is index ${target}. What happens?`;
        if (p === target) {
          S.step("Keep only the side with the target", at(TOP, "return nums[p];"), vars(), {
            ask: ask.choice(prompt, opts, opts[0], "p is the target: the pivot is in its sorted place, so it is the answer."),
            note: `nums[${p}] = ${num(nums[p])} is the ${k === 1 ? "largest" : "kth largest"} value. The values on either side are not sorted, and need not be.`,
            view: viewOf({ lo, hi, i: p, pivot: nums[p], phase: "placed" })
          });
          return;
        }
        if (p < target) {
          lo = p + 1;
          S.step("Keep only the side with the target", at(TOP, "lo = p + 1;"), vars(), {
            ask: ask.choice(prompt, opts, opts[1], `${p} < ${target}: the target is in the right part.`),
            note: `Only nums[${lo}..${hi}] is kept: the left side, with the pivot, is dropped for good.`,
            view: viewOf({})
          });
        } else {
          hi = p - 1;
          S.step("Keep only the side with the target", at(TOP, "hi = p - 1;"), vars(), {
            ask: ask.choice(prompt, opts, opts[2], `${p} > ${target}: the target is in the left part.`),
            note: `Only nums[${lo}..${hi}] is kept: the right side, with the pivot, is dropped for good.`,
            view: viewOf({})
          });
        }
      }
      fixed.add(lo);
      S.step("One value is left: the answer", at(TOP, "return nums[lo];"), { lo, hi, k, target, nums: nums.slice() }, {
        ask: ask.number(`lo = hi = ${lo}: one value is left. What is the answer?`, nums[lo], `nums[${lo}] = ${num(nums[lo])}: every value right of it is bigger or equal, every value left of it smaller or equal.`),
        note: `The answer is ${num(nums[lo])}. Each partition kept one side only: about n + n/2 + n/4 + … = 2n comparisons on average, O(n), against O(n log n) for sorting first.`,
        view: viewOf({})
      });
    }
  });

  // ------------------------------------------------------------ heap (heapsort)
  W.engine("sorting", "heap", {
    title: "Heapsort: heapify, then repeated extraction",
    code: CODE.heap,
    example: { nums: [4, 10, 3, 5, 1] },
    limits: { len: 12, abs: 99 },
    run(input, S) {
      const nums = input.nums.slice(), n = nums.length;
      const at = lineFinder(CODE.heap);
      const HS = "static void heapSort(", SD = "static void siftDown(";
      let comparisons = 0, swaps = 0, end = n;
      S.set({ invariant: "nums[0..end) is a max-heap once heapify is done: every parent is >= its children (the children of i are 2i + 1 and 2i + 2), so nums[0] is the largest. nums[end..n) holds the largest values in sorted order. Heapify sifts each parent down from the last one, n / 2 − 1, to the root." });
      /** o: { i, child, swapWith, moving } */
      const view = (o) => {
        o = o || {};
        const regions = [...region(0, end - 1, o.heapify ? "being heapified" : "max-heap", "plain"), ...region(end, n - 1, "sorted", "cross")];
        const marks = [];
        if (o.moving != null) marks.push({ at: o.moving, text: o.stop ? "stays" : "moving", tone: "accent" });
        if (o.swapWith != null && o.swapWith !== o.moving) marks.push({ at: o.swapWith, text: "swapped", tone: "warn" });
        const nodes = nums.map((v, k) => {
          let state = k < end ? "plain" : "hidden", tag = "";
          if (k < end && k === o.moving) { state = "active"; tag = o.stop ? "stays" : "moving"; }
          else if (k < end && k === o.swapWith) { state = "mark"; tag = "swapped"; }
          else if (k < end && k === o.child) { state = "path"; tag = "bigger child"; }
          return { id: "h" + k, parent: k ? "h" + idiv(k - 1, 2) : null, side: k % 2 ? "L" : "R", label: num(v), sub: `[${k}]`, state, tag };
        });
        return {
          strips: [numsStrip(nums, { caption: "the heap on the left, the sorted end on the right", pointers: [...ptr("i", o.i, "a"), ...ptr("child", o.child, "c"), ...(o.showEnd && end < n ? ptr("end", end, "b") : [])], regions, marks })],
          trees: [{ name: "heap as a tree", layout: "binary", nodes, caption: "nums[0..end): the children of index i are 2i + 1 and 2i + 2", legend: [["active", "the value sifting down"], ["path", "its bigger child"], ["mark", "just swapped"]], emptyText: "The heap is empty." }],
          facts: [["end", end], ["comparisons", comparisons], ["swaps", swaps]]
        };
      };
      S.step("Start with the array as a tree", at(HS, "int n = nums.length;"), { nums: nums.slice() }, {
        note: n > 1 ? `Read as a tree, nums is a complete binary tree. Heapify starts at the last parent, index ${idiv(n, 2) - 1}, and works back to the root.` : "With fewer than two values the array is sorted already.",
        view: view({ heapify: n > 1 })
      });
      function siftDown(i, end_) {
        const goal = end_ === n ? "Heapify: sift each parent down" : "Sift the new root down";
        while (2 * i + 1 < end_) {
          let child = 2 * i + 1;
          const l = child, r = child + 1;
          if (child + 1 < end_) { comparisons++; if (nums[child + 1] > nums[child]) child++; }
          const v = nums[i];
          const kids = r < end_ ? `its children are ${num(nums[l])} at [${l}] and ${num(nums[r])} at [${r}]` : `its only child is ${num(nums[l])} at [${l}]`;
          comparisons++;
          if (nums[i] >= nums[child]) {
            S.step(goal, at(SD, "return;"), { end: end_, i, child, nums: nums.slice() }, {
              ask: ask.number(`${num(v)} sits at [${i}], and ${kids}. Where does ${num(v)} end up after this step? Type its index.`, i, `The bigger child is ${num(nums[child])}${r < end_ && nums[l] === nums[r] ? " (a tie goes to the left child)" : ""}, and ${num(v)} >= ${num(nums[child])}: it stays at [${i}].`),
              note: `${num(v)} >= ${num(nums[child])}, so the sift stops: this part of the tree is a max-heap.`,
              view: view({ i, child, moving: i, stop: true, heapify: end_ === n })
            });
            return;
          }
          const t = nums[i]; nums[i] = nums[child]; nums[child] = t; swaps++;
          const from = i;
          i = child;
          S.step(goal, at(SD, "i = child;"), { end: end_, i, child, nums: nums.slice() }, {
            ask: ask.number(`${num(v)} sits at [${from}], and ${kids}. Where does ${num(v)} end up after this step? Type its index.`, child, `The bigger child is ${num(nums[from])} at [${child}], and it is bigger than ${num(v)}: they swap, so the bigger value moves up.`),
            note: `${num(v)} swaps down with ${num(nums[from])}: ${num(nums[from])} moves up to [${from}] and ${num(v)} to [${child}].`,
            view: view({ i, moving: i, swapWith: from, heapify: end_ === n })
          });
        }
      }
      for (let i = idiv(n, 2) - 1; i >= 0; i--) siftDown(i, n);
      for (end = n - 1; end > 0; end--) {
        const top = nums[0];
        const t = nums[0]; nums[0] = nums[end]; nums[end] = t; swaps++;
        S.step("Swap the largest to the end", at(HS, "swap(nums, 0, end);"), { end, nums: nums.slice() }, {
          ask: ask.number(`end = ${end}. Which value moves to nums[end]?`, top, "The root, nums[0], is the largest value in the heap."),
          note: `${num(top)} joins the sorted end at [${end}]; the last heap value, ${num(nums[0])}, moves to the root and must sift down.${end === 1 ? " One value is left in the heap: the array is sorted." : ""}`,
          view: view({ moving: 0, swapWith: end, showEnd: true })
        });
        siftDown(0, end);
      }
    }
  });

  // ------------------------------------------------------------ counting
  W.engine("sorting", "counting", {
    title: "Counting sort with prefix counts (stable)",
    code: CODE.counting,
    example: { nums: [2, 5, 3, 0, 2, 3, 0, 3] },
    limits: { len: 12, abs: 9 },
    validate: input => { const i = input.nums.findIndex(x => x < 0 || x > 9); return i >= 0 ? { field: "nums", message: `Counting sort here takes small values from 0 to 9 (nums[${i}] = ${input.nums[i]}).` } : null; },
    run(input, S) {
      const nums = input.nums.slice(), n = nums.length;
      const at = lineFinder(CODE.counting);
      const SIG = "static int[] countingSort(";
      let max = 0;
      for (const x of nums) max = Math.max(max, x);
      const count = new Array(max + 1).fill(0);
      const out = new Array(n).fill(0), from = new Array(n).fill(null);
      S.set({ invariant: "First count[v] is how many times v occurs; after the prefix sums it is how many values are <= v, which is one past the last index the value v takes in out. Placing from the right end of nums, each value goes to --count[x], so equal values keep their input order: the sort is stable. No two values are ever compared." });
      const view = (o) => {
        o = o || {};
        return {
          strips: [
            { name: "nums", caption: "the input, read twice", values: nums.slice(), pointers: ptr("i", o.i, "a"), regions: o.read != null ? region(o.read, n - 1, "placed", "cross") : [], marks: [], emptyText: "nums is empty." },
            { name: "count", caption: o.phase === "prefix" || o.phase === "place" ? "after the prefix sums: how many values are <= v" : "how many times each value occurs", base: 0, values: count.slice(), pointers: [...ptr("x", o.x, "c"), ...ptr("v", o.v, "b")], regions: [], marks: [], belowLabel: "index = the value" },
            { name: "out", caption: "the sorted copy; under each value: the nums index it came from", values: out.map((x, k) => (from[k] == null ? "" : x)), pointers: ptr("count[x]", o.put, "d"), regions: [], marks: [], below: from.map((f, k) => (f == null ? null : { at: k, text: `[${f}]`, tone: "muted" })).filter(Boolean), emptyText: "out is empty." }
          ],
          facts: [["max", max], ["comparisons between values", 0, "accent"], ["passes over nums", o.phase === "place" ? 2 : 1]]
        };
      };
      S.step("Make one counter per value", at(SIG, "int[] count = new int[max + 1];"), { max, count: count.slice() }, {
        note: n ? `max = ${max}, so count has ${max + 1} cells, one for each value from 0 to ${max}. The cost is O(n + max): fine for small values, useless for values up to 10⁹.` : "nums is empty: max stays 0 and count has one cell.",
        view: view({})
      });
      nums.forEach((x, idx) => {
        count[x]++;
        S.step("Count each value", at(SIG, "count[x]++;"), { x, count: count.slice() }, {
          ask: ask.number(`x = ${x}. What is \`count[${x}]\` after \`count[x]++\`?`, count[x], `${x} has now been seen ${plural(count[x], "time")}.`),
          note: `count[${x}] = ${count[x]}.`,
          view: view({ i: idx, x })
        });
      });
      for (let v = 1; v <= max; v++) {
        count[v] += count[v - 1];
        S.step("Turn the counts into end positions", at(SIG, "count[v] += count[v - 1];"), { v, count: count.slice() }, {
          ask: ask.number(`v = ${v}. What is \`count[${v}]\` after \`count[v] += count[v - 1]\`?`, count[v], `It adds the running total ${count[v - 1]} of the values below ${v}.`),
          note: `count[${v}] = ${count[v]}: ${plural(count[v], "value")} are <= ${v}, so the values equal to ${v} end just before index ${count[v]}.`,
          view: view({ v, phase: "prefix" })
        });
      }
      for (let i = n - 1; i >= 0; i--) {
        const x = nums[i];
        count[x]--;
        out[count[x]] = x;
        from[count[x]] = i;
        S.step("Place the values from the right", at(SIG, "out[count[x]] = x;"), { i, x, count: count.slice(), out: out.slice() }, {
          ask: ask.number(`i = ${i} and x = nums[${i}] = ${x}. At which index of \`out\` does it go?`, count[x], `count[x] is decremented first, to ${count[x]}: the last free place for the value ${x}.`),
          note: `out[${count[x]}] = ${x}. Reading nums from the right fills each value's places from the right, so equal values keep their input order.`,
          view: view({ i, x, put: count[x], read: i, phase: "place" })
        });
      }
      S.step("Return the sorted copy", at(SIG, "return out;"), { count: count.slice(), out: out.slice() }, {
        ask: n ? ask.number("Which value ends up at `out[0]`?", out[0], "The smallest value.") : ask.number("How many values does `out` hold?", 0, "nums is empty."),
        note: n ? `out = ${list(out)}, built in O(n + max) time with no comparison: below the n log n bound that holds only for sorts that compare.` : "out is empty.",
        view: view({ phase: "place", read: 0 })
      });
    }
  });

  // ------------------------------------------------------------ stability
  W.engine("sorting", "stability", {
    title: "Stable or not: records that share a key",
    code: CODE.stability,
    example: { records: [[2, "a"], [1, "b"], [2, "c"], [1, "d"]] },
    limits: { items: 8, abs: 99 },
    validate: input => {
      for (let i = 0; i < input.records.length; i++) {
        const [key, label] = input.records[i];
        if (!Number.isInteger(key)) return { field: "records", message: `records[${i}][0] must be a whole number: the key.` };
        if (typeof label !== "string" || !label.length || label.length > 3) return { field: "records", message: `records[${i}][1] must be a short label in quotes, 1 to 3 characters, such as 'a'.` };
      }
      return null;
    },
    run(input, S) {
      const recs = input.records.map(([key, label]) => ({ key, label }));
      const n = recs.length;
      const at = lineFinder(CODE.stability);
      const CMP = "static void compare(", INS = "static void insertionSort(", SEL = "static void selectionSort(";
      const keys = Array.from(new Set(recs.map(r => r.key))).sort((a, b) => a - b);
      const shadeOf = k => keys.indexOf(k);
      const rank = new Map(recs.map((r, i) => [r, i]));            // input order of each record
      const rows = a => a.map(r => [r.key, r.label]);
      /** Marks records that come after an equal-key record from later in the input. */
      const flips = a => { let bad = 0; const out = a.map(() => null); for (let x = 0; x < a.length; x++) for (let y = x + 1; y < a.length; y++) if (a[x].key === a[y].key && rank.get(a[x]) > rank.get(a[y])) { bad++; out[x] = out[y] = true; } return { bad, marks: out }; };
      const groups = keys.filter(k => recs.filter(r => r.key === k).length > 1);
      S.set({ invariant: "A sort is stable when records with equal keys leave in the order they came in. The labels record the input order. Insertion sort only moves a record past strictly bigger keys, so it is stable; selection sort swaps the smallest key forward over a long distance, which can carry a record past an equal one." });
      const row = (name, a, o) => {
        o = o || {};
        const f = o.check ? flips(a) : { marks: [] };
        return { name, caption: o.caption || "", shadeOf, items: a.map((r, i) => ({ key: r.key, label: r.label, mark: o.check ? (f.marks[i] ? "flipped" : groups.includes(r.key) ? "in order" : "") : "", tone: f.marks[i] ? "bad" : "ok" })), pointers: o.pointers || [] };
      };
      const facts = extra => [["records", n], ["keys shared by 2 or more records", groups.length ? groups.map(num).join(", ") : "none"]].concat(extra || []);
      const inputRow = row("input", recs, { caption: "the pattern shows the key, the label the input order" });
      S.step("Start with the records", CMP, { records: rows(recs) }, {
        note: groups.length ? `Records with the key ${groups.map(num).join(" or ")} share it. Watch whether each sort keeps their labels in input order.` : "No two records share a key here, so every sort gives the same order: stability cannot show.",
        view: { records: [inputRow], facts: facts() }
      });
      const stable = recs.slice();
      for (let i = 1; i < n; i++) {
        const cur = stable[i];
        let j = i - 1;
        while (j >= 0 && stable[j].key > cur.key) { stable[j + 1] = stable[j]; j--; }
        stable[j + 1] = cur;
        S.step("Insertion sort: insert each record", at(INS, "records[j + 1] = cur;"), { i, j, records: rows(stable) }, {
          ask: ask.number(`Insertion sort takes (${num(cur.key)}, ${cur.label}) from index ${i}. At which index does it land?`, j + 1, `It moves left past every record with a key bigger than ${num(cur.key)}, and stops at the first key <= ${num(cur.key)}${j >= 0 && stable[j].key === cur.key ? `: (${num(stable[j].key)}, ${stable[j].label}) has the same key, so it stays in front` : ""}.`),
          note: `(${num(cur.key)}, ${cur.label}) lands at index ${j + 1}. It never passes an equal key.`,
          view: { records: [inputRow, row("records (insertion sort)", stable, { pointers: [{ name: "j + 1", at: j + 1, kind: "a" }] })], facts: facts() }
        });
      }
      const fs = flips(stable);
      const yes = ["yes: every shared key keeps its input order", "no: some records with equal keys swapped places"];
      S.step("Check the stable result", at(CMP, "insertionSort(stable);"), { stable: rows(stable) }, {
        ask: ask.choice("Insertion sort is done. Do the records with equal keys keep their input order?", yes, fs.bad ? yes[1] : yes[0], "Insertion sort only shifts strictly bigger keys, so equal keys keep their order."),
        note: `stable = ${stable.map(r => `(${num(r.key)}, ${r.label})`).join(" ")}. ${groups.length ? "Every group of equal keys reads in input order." : ""}`,
        view: { records: [inputRow, row("stable", stable, { check: true })], facts: facts([["pairs out of input order", fs.bad, fs.bad ? "bad" : "ok"]]) }
      });
      const unstable = recs.slice();
      for (let i = 0; i < n - 1; i++) {
        let min = i;
        for (let j = i + 1; j < n; j++) if (unstable[j].key < unstable[min].key) min = j;
        const a = unstable[i], b = unstable[min];
        unstable[i] = b; unstable[min] = a;
        S.step("Selection sort: swap the smallest forward", at(SEL, "records[min] = t;"), { i, min, records: rows(unstable) }, {
          ask: ask.number(`Selection sort, i = ${i}: which index holds the smallest key from index ${i} on (\`min\`)?`, min, `The first record with the smallest key wins: the test is records[j].key() < records[min].key(), so a later equal key does not replace it.`),
          note: min === i ? `(${num(a.key)}, ${a.label}) is already the smallest: it swaps with itself.` : `(${num(b.key)}, ${b.label}) swaps forward to index ${i}, and (${num(a.key)}, ${a.label}) jumps back to index ${min}${unstable.slice(i + 1, min).some(r => r.key === a.key) ? `, past a record with the same key: that is the step that breaks stability` : ""}.`,
          view: { records: [inputRow, row("records (selection sort)", unstable, { pointers: [{ name: "i", at: i, kind: "a" }, ...(min !== i ? [{ name: "min", at: min, kind: "c" }] : [])] })], facts: facts() }
        });
      }
      const fu = flips(unstable);
      S.step("Check the unstable result", at(CMP, "selectionSort(unstable);"), { stable: rows(stable), unstable: rows(unstable) }, {
        ask: ask.choice("Selection sort is done. Do the records with equal keys keep their input order?", yes, fu.bad ? yes[1] : yes[0], fu.bad ? `${plural(fu.bad, "pair")} of equal keys came out in the wrong order.` : "This time no swap carried a record past an equal key: selection sort is not stable in general, but an input can be lucky."),
        note: fu.bad ? `Both results are sorted by key, but only insertion sort kept the input order of equal keys. Java's Arrays.sort for objects (TimSort) and Collections.sort are stable; Arrays.sort for an int[] does not need to be.` : "Both results agree here. Try records such as [[2, 'a'], [2, 'b'], [1, 'c']] to see selection sort break the order.",
        view: { records: [inputRow, row("stable", stable, { check: true, caption: "insertion sort" }), row("unstable", unstable, { check: true, caption: "selection sort" })], facts: facts([["pairs out of input order", `${fs.bad} (insertion), ${fu.bad} (selection)`, fu.bad ? "bad" : "ok"]]) }
      });
    }
  });
})();
