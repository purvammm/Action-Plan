/* binary-search.js · the "Binary search lab" family: lower bound on [lo, hi), the closed
 * search on [lo, hi], first and last occurrence, the learner's own LeetCode 34 midpoint bug,
 * a rotated array and binary search on the answer. Views show lo, mid and hi as labelled
 * arrows, the interval still being searched, the predicate row where the search has one, and
 * a meter of how much is left. Each engine records the steps of the Java method in
 * practice/widgets/binary-search/<engine>.java (tools/verify-widgets.mjs checks that they
 * match). Reference: docs/WIDGETS.md. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask, idiv } = W;
  const { num } = W._h;

  W.renderer("binary-search", {
    render: (step, ctx) => `<div class="wg-bs">${W.parts.view(step.view, ctx)}</div>`,
    describe: step => W.parts.describe(step.view)
  });

  // ------------------------------------------------------------ view helpers
  const KINDS = { lo: "a", left: "a", hi: "b", right: "b", mid: "c" };
  const region = (from, to, label, shade) => ({ from, to, label, shade });
  function strip(name, values, ptr, o) {
    const pointers = Object.keys(ptr || {}).filter(k => ptr[k] != null).map(k => ({ name: k, at: ptr[k], kind: KINDS[k] || "a" }));
    return Object.assign({ name, values: values.slice(), pointers, regions: [], marks: [] }, o || {});
  }
  /** The meter of the interval: how many candidates are left, with the history of sizes. */
  function meter(left, total, sizes, what) {
    return { label: "Left to search", value: Math.max(0, left), max: Math.max(1, total), text: `${Math.max(0, left)} of ${total} ${what || "candidates"}${sizes.length > 1 ? ` (sizes so far: ${sizes.join(", ")})` : ""}` };
  }
  /** Regions for the closed interval [lo, hi] of an array of length n. */
  function closedRegions(lo, hi, n) {
    const r = [];
    if (lo > 0) r.push(region(0, Math.min(lo, n) - 1, "ruled out", "cross"));
    if (hi >= lo) r.push(region(lo, hi, "search space", "plain"));
    if (hi < n - 1) r.push(region(Math.max(hi + 1, lo, 0), n - 1, "ruled out", "cross"));
    return r;
  }
  const sortedCheck = input => {
    const a = input.nums;
    for (let i = 1; i < a.length; i++) if (a[i] < a[i - 1]) return { field: "nums", message: "nums must be sorted from smallest to largest" };
    return null;
  };
  const midNote = (lo, hi, mid, nums, names) => `${names[2]} = ${names[0]} + (${names[1]} − ${names[0]}) / 2 = ${lo} + ${hi - lo} / 2 = ${mid}${nums.length > mid && mid >= 0 ? `, and nums[${mid}] = ${num(nums[mid])}` : ""}. Integer division rounds down, so ${names[2]} never passes ${names[1]}.`;

  // ------------------------------------------------------------ lower-bound
  W.engine("binary-search", "lower-bound", {
    title: "Lower bound: the first index with nums[i] >= target",
    code: `static int lowerBound(int[] nums, int target) {
    int lo = 0, hi = nums.length;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (nums[mid] >= target) {
            hi = mid;
        } else {
            lo = mid + 1;
        }
    }
    return lo;
}`,
    example: { nums: [2, 4, 4, 7, 9, 11, 13], target: 8 },
    limits: { len: 16, abs: 999 },
    validate: sortedCheck,
    run(input, S) {
      const nums = input.nums, t = input.target, n = nums.length;
      const sizes = [n];
      const view = (lo, hi, mid) => {
        const regions = [];
        if (lo > 0) regions.push(region(0, lo - 1, "< target", "cross"));
        if (hi > lo) regions.push(region(lo, hi - 1, "unknown", "plain"));
        if (hi < n) regions.push(region(hi, n - 1, ">= target", "hatch"));
        const below = nums.map((v, i) => ({ at: i, text: i < lo ? "F" : i >= hi ? "T" : "?", tone: i < lo ? "bad" : i >= hi ? "ok" : "muted" }));
        return {
          strips: [strip("nums", nums, { lo, mid, hi }, { extra: 1, regions, below, belowLabel: "Under each index: is `nums[i] >= target`? T = yes, F = no, ? = not known yet. The cell after the end stands for index n." })],
          meter: meter(hi - lo, n, sizes, "indices unknown"),
          facts: [["target", t]].concat(mid != null && mid < n ? [["nums[mid]", num(nums[mid])]] : [])
        };
      };
      S.set({ invariant: "nums[i] < target for every i < lo, and nums[i] >= target for every i >= hi. So the answer, the first index with nums[i] >= target, lies in [lo, hi]." });
      let lo = 0, hi = n;
      S.step("Set up the bounds", "int lo = 0, hi = nums.length;", { lo, hi }, {
        note: `hi = n = ${n} is one past the last index: the answer is n when every value is smaller than target. Nothing is known yet, so [lo, hi) covers every index.`,
        view: view(lo, hi, null)
      });
      while (lo < hi) {
        const mid = lo + idiv(hi - lo, 2);
        S.step("Pick the middle", "int mid = lo + (hi - lo) / 2;", { lo, hi, mid, "nums[mid]": nums[mid] }, {
          ask: ask.number(`lo = ${lo} and hi = ${hi}. Which index is \`mid\`?`, mid),
          note: midNote(lo, hi, mid, nums, ["lo", "hi", "mid"]),
          view: view(lo, hi, mid)
        });
        const opts = ["`hi = mid`", "`lo = mid + 1`"];
        const prompt = `\`nums[mid]\` = ${num(nums[mid])} and target = ${num(t)}. Which bound changes?`;
        if (nums[mid] >= t) {
          hi = mid;
          sizes.push(hi - lo);
          S.step("Halve the interval", "hi = mid;", { lo, hi, mid }, {
            ask: ask.choice(prompt, opts, opts[0], "`nums[mid] >= target` is true, so mid could be the answer. hi = mid keeps it in [lo, hi] and marks everything from mid on as >= target."),
            note: `${num(nums[mid])} >= ${num(t)}: every index from ${mid} on holds a value >= target (the array is sorted), so hi = ${hi}.`,
            view: view(lo, hi, mid)
          });
        } else {
          lo = mid + 1;
          sizes.push(hi - lo);
          S.step("Halve the interval", "lo = mid + 1;", { lo, hi, mid }, {
            ask: ask.choice(prompt, opts, opts[1], "`nums[mid] >= target` is false, so mid and everything left of it are too small. lo = mid + 1 skips them all."),
            note: `${num(nums[mid])} < ${num(t)}: indices up to ${mid} are all below target, so lo = ${lo}.`,
            view: view(lo, hi, mid)
          });
        }
      }
      S.step("Return the answer", "return lo;", { lo, hi }, {
        ask: ask.number("The loop has ended. What does `lowerBound` return?", lo),
        note: lo < n ? `lo = hi = ${lo}: the first index with nums[i] >= ${num(t)} (nums[${lo}] = ${num(nums[lo])}).` : `lo = hi = ${n} = n: every value is smaller than ${num(t)}.`,
        view: view(lo, hi, null)
      });
    }
  });

  // ------------------------------------------------------------ closed-search (LeetCode 704)
  W.engine("binary-search", "closed-search", {
    title: "Binary search on the closed interval [lo, hi]",
    code: `static int search(int[] nums, int target) {
    int lo = 0, hi = nums.length - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (nums[mid] == target) {
            return mid;
        } else if (nums[mid] < target) {
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    return -1;
}`,
    example: { nums: [-4, 0, 3, 5, 9, 12, 20], target: 9 },
    limits: { len: 16, abs: 999 },
    validate: sortedCheck,
    run(input, S) {
      const nums = input.nums, t = input.target, n = nums.length;
      const sizes = [n];
      const view = (lo, hi, mid, marks) => ({
        strips: [strip("nums", nums, { lo, mid, hi }, { regions: closedRegions(lo, hi, n), marks: marks || [] })],
        meter: meter(hi - lo + 1, n, sizes),
        facts: [["target", num(t)]].concat(mid != null && mid >= 0 && mid < n ? [["nums[mid]", num(nums[mid])]] : [])
      });
      S.set({ invariant: "If target is in nums, it lies in nums[lo..hi]. Everything outside [lo, hi] has been ruled out." });
      let lo = 0, hi = n - 1;
      S.step("Set up the bounds", "int lo = 0, hi = nums.length - 1;", { lo, hi }, {
        note: n ? `The closed interval [lo, hi] = [0, ${n - 1}] covers the whole array.` : "The array is empty, so hi = −1 and the loop never runs.",
        view: view(lo, hi, null)
      });
      const opts = ["`return mid`", "`lo = mid + 1`", "`hi = mid - 1`"];
      while (lo <= hi) {
        const mid = lo + idiv(hi - lo, 2);
        S.step("Pick the middle", "int mid = lo + (hi - lo) / 2;", { lo, hi, mid, "nums[mid]": nums[mid] }, {
          ask: ask.number(`lo = ${lo} and hi = ${hi}. Which index is \`mid\`?`, mid),
          note: midNote(lo, hi, mid, nums, ["lo", "hi", "mid"]),
          view: view(lo, hi, mid)
        });
        const prompt = `\`nums[mid]\` = ${num(nums[mid])} and target = ${num(t)}. What happens?`;
        if (nums[mid] === t) {
          S.step("Compare with the target", "return mid;", { lo, hi, mid }, {
            ask: ask.choice(prompt, opts, opts[0], "The middle value is the target, so the search is over."),
            note: `nums[${mid}] = ${num(t)}: the method returns ${mid}.`,
            view: view(lo, hi, mid, [{ at: mid, text: "target", tone: "ok" }])
          });
          return;
        } else if (nums[mid] < t) {
          lo = mid + 1;
          sizes.push(Math.max(0, hi - lo + 1));
          S.step("Compare with the target", "lo = mid + 1;", { lo, hi, mid }, {
            ask: ask.choice(prompt, opts, opts[1], "The middle value is too small, and so is everything left of it: the target can only be to the right."),
            note: `${num(nums[mid])} < ${num(t)}, so nums[${lo - 1}] and everything before it are ruled out: lo = ${lo}.`,
            view: view(lo, hi, mid)
          });
        } else {
          hi = mid - 1;
          sizes.push(Math.max(0, hi - lo + 1));
          S.step("Compare with the target", "hi = mid - 1;", { lo, hi, mid }, {
            ask: ask.choice(prompt, opts, opts[2], "The middle value is too large, and so is everything right of it: the target can only be to the left."),
            note: `${num(nums[mid])} > ${num(t)}, so nums[${hi + 1}] and everything after it are ruled out: hi = ${hi}.`,
            view: view(lo, hi, mid)
          });
        }
      }
      const end = ["The loop runs once more", "The loop ends and `search` returns -1"];
      S.step("Return the answer", "return -1;", { lo, hi }, {
        ask: ask.choice(`lo = ${lo} and hi = ${hi}. What happens now?`, end, end[1], "`lo <= hi` is false: the search space is empty, so target is not in nums."),
        note: "Every index has been ruled out, so the method returns −1.",
        view: view(lo, hi, null)
      });
    }
  });

  // ------------------------------------------------------------ first-last (LeetCode 34)
  W.engine("binary-search", "first-last", {
    title: "First or last position: record a match and keep searching",
    code: `static int findBound(int[] nums, int target, boolean first) {
    int left = 0, right = nums.length - 1, found = -1;
    while (left <= right) {
        int mid = left + (right - left) / 2;
        if (nums[mid] == target) {
            found = mid;
            if (first) {
                right = mid - 1;
            } else {
                left = mid + 1;
            }
        } else if (nums[mid] < target) {
            left = mid + 1;
        } else {
            right = mid - 1;
        }
    }
    return found;
}`,
    example: { nums: [1, 3, 3, 3, 5, 8], target: 3, first: true },
    limits: { len: 16, abs: 999 },
    validate: sortedCheck,
    run(input, S) {
      const nums = input.nums, t = input.target, first = input.first, n = nums.length;
      const sizes = [n];
      const side = first ? "first" : "last";
      const view = (left, right, mid, found) => ({
        strips: [strip("nums", nums, { left, mid, right }, { regions: closedRegions(left, right, n), marks: found >= 0 ? [{ at: found, text: "found", tone: "ok" }] : [] })],
        meter: meter(right - left + 1, n, sizes),
        facts: [["target", num(t)], ["first", String(first)], ["found", found]]
      });
      S.set({ invariant: first ? "found is the leftmost match seen so far (−1 if none), and any match further left lies in nums[left..right]." : "found is the rightmost match seen so far (−1 if none), and any match further right lies in nums[left..right]." });
      let left = 0, right = n - 1, found = -1;
      S.step("Set up the bounds", "int left = 0, right = nums.length - 1, found = -1;", { left, right, found }, {
        note: `found = −1 means no match yet. A match does not end the search: the ${side} position may lie further ${first ? "left" : "right"}.`,
        view: view(left, right, null, found)
      });
      const opts = [first ? "`found = mid`, then `right = mid - 1`" : "`found = mid`, then `left = mid + 1`", "`left = mid + 1`", "`right = mid - 1`"];
      while (left <= right) {
        const mid = left + idiv(right - left, 2);
        S.step("Pick the middle", "int mid = left + (right - left) / 2;", { left, right, mid, "nums[mid]": nums[mid], found }, {
          ask: ask.number(`left = ${left} and right = ${right}. Which index is \`mid\`?`, mid),
          note: midNote(left, right, mid, nums, ["left", "right", "mid"]),
          view: view(left, right, mid, found)
        });
        const prompt = `\`nums[mid]\` = ${num(nums[mid])} and target = ${num(t)} (first = ${first}). What happens?`;
        if (nums[mid] === t) {
          found = mid;
          if (first) right = mid - 1; else left = mid + 1;
          sizes.push(Math.max(0, right - left + 1));
          S.step("Compare and keep searching", first ? ["right = mid - 1;", 1] : ["left = mid + 1;", 1], { left, right, mid, found }, {
            ask: ask.choice(prompt, opts, opts[0], first ? "A match: record it, then keep looking left for an earlier copy." : "A match: record it, then keep looking right for a later copy."),
            note: `found = ${mid}. The ${side} copy can only be further ${first ? "left" : "right"}, so ${first ? `right = ${right}` : `left = ${left}`}.`,
            view: view(left, right, mid, found)
          });
        } else if (nums[mid] < t) {
          left = mid + 1;
          sizes.push(Math.max(0, right - left + 1));
          S.step("Compare and keep searching", ["left = mid + 1;", 2], { left, right, mid, found }, {
            ask: ask.choice(prompt, opts, opts[1], "Too small: every copy of target is to the right."),
            note: `${num(nums[mid])} < ${num(t)}, so left = ${left}.`,
            view: view(left, right, mid, found)
          });
        } else {
          right = mid - 1;
          sizes.push(Math.max(0, right - left + 1));
          S.step("Compare and keep searching", ["right = mid - 1;", 2], { left, right, mid, found }, {
            ask: ask.choice(prompt, opts, opts[2], "Too large: every copy of target is to the left."),
            note: `${num(nums[mid])} > ${num(t)}, so right = ${right}.`,
            view: view(left, right, mid, found)
          });
        }
      }
      S.step("Return the answer", "return found;", { left, right, found }, {
        ask: ask.number("The loop has ended. What does `findBound` return?", found),
        note: found >= 0 ? `The ${side} position of ${num(t)} is ${found}.` : `${num(t)} does not occur, so found is still −1.`,
        view: view(left, right, null, found)
      });
    }
  });

  // ------------------------------------------------------------ midpoint-bug (the learner's LeetCode 34 line)
  W.engine("binary-search", "midpoint-bug", {
    title: "Bug replay: int mid = left = (right - left) / 2;",
    code: `static int findFirst(int[] nums, int target) {
    int left = 0, right = nums.length - 1, found = -1;
    while (left <= right) {
        int mid = left = (right - left) / 2;
        if (nums[mid] == target) {
            found = mid;
            right = mid - 1;
        } else if (nums[mid] < target) {
            left = mid + 1;
        } else {
            right = mid - 1;
        }
    }
    return found;
}`,
    example: { nums: [1, 3, 5, 7], target: 7 },
    limits: { len: 12, abs: 999 },
    validate: sortedCheck,
    run(input, S) {
      const nums = input.nums, t = input.target, n = nums.length;
      const heads = [];
      let wrongShown = false;
      const list = (repeat) => ({ caption: "States at the loop header (left, right, found)", items: heads.map(h => ({ text: `step ${h.step + 1}: left = ${h.left}, right = ${h.right}, found = ${h.found}`, mark: repeat && repeat.key === h.key ? "seen again" : "", tone: repeat && repeat.key === h.key ? "bad" : "" })) });
      const view = (left, right, mid, found, o) => ({
        strips: [strip("nums", nums, { left, mid, right }, { regions: right >= left ? [region(Math.max(0, left), Math.min(n - 1, right), "left to right", "plain")] : [], marks: found >= 0 ? [{ at: found, text: "found", tone: "ok" }] : [] })],
        facts: [["target", num(t)], ["found", found]],
        list: list(o && o.repeat),
        callout: o && o.callout
      });
      S.set({ invariant: "What the search needs: found is the leftmost match seen so far, any earlier match lies in nums[left..right], and left only ever moves right. The midpoint line below breaks the last part." });
      let left = 0, right = n - 1, found = -1;
      S.step("Set up the bounds", "int left = 0, right = nums.length - 1, found = -1;", { left, right, found }, {
        note: "This is the search for the first position from your LeetCode 34 attempt, with your midpoint line exactly as typed. Watch what that line does to left.",
        view: view(left, right, null, found)
      });
      const opts = ["`found = mid`, then `right = mid - 1`", "`left = mid + 1`", "`right = mid - 1`"];
      while (left <= right) {
        const key = `${left},${right},${found}`;
        const again = heads.find(h => h.key === key);
        if (again) {
          const fate = ["The range narrows and the loop ends", "The same steps repeat forever"];
          S.step("The loop repeats a state", "while (left <= right) {", { left, right, found }, {
            ask: ask.choice(`The loop is back at its header with left = ${left}, right = ${right} and found = ${found}. What happens next?`, fate, fate[1], `The header saw exactly this state at step ${again.step + 1}. The loop body depends only on left, right and found, so the program cycles through the same steps for ever: on LeetCode this is Time Limit Exceeded.`),
            note: `The replay stops here; the real program would never stop. The fix is one character: int mid = left + (right - left) / 2;`,
            mark: { tone: "bad", label: "The loop repeats a state", text: `left = ${left}, right = ${right}, found = ${found} was already seen at step ${again.step + 1}.` },
            view: view(left, right, null, found, { repeat: again })
          });
          return;
        }
        heads.push({ key, left, right, found, step: S.count });
        const before = left;
        const intended = before + idiv(right - before, 2);
        const mid = (left = idiv(right - left, 2));
        const wrong = !wrongShown && (mid < before || mid > right || left < before);
        if (wrong) wrongShown = true;
        const callout = mid === intended
          ? { tone: "info", title: "Your line:", text: `mid = left = ${mid}. Intended: left + (right − left) / 2 = ${intended}. The same value this time${left !== before ? `, but left was overwritten too (from ${before} to ${left})` : ""}.` }
          : { tone: "warn", title: "Your line:", text: `mid = left = ${mid}. Intended: left + (right − left) / 2 = ${before} + (${right} − ${before}) / 2 = ${intended}.` };
        S.step("Run the midpoint line", "int mid = left = (right - left) / 2;", { left, right, mid, "nums[mid]": nums[mid], found }, {
          ask: ask.number(`left = ${before} and right = ${right}. The line \`int mid = left = (right - left) / 2;\` runs. What is \`mid\`?`, mid, `\`(right - left) / 2\` = (${right} − ${before}) / 2 = ${mid}, and the line stores it in left as well as in mid. It is half the width of the range, not a position inside it.`),
          note: `mid = ${mid} and left = ${left}${left < before ? ` (left moved back from ${before})` : left > before ? ` (left moved from ${before})` : ""}. nums[mid] = ${num(nums[mid])}.`,
          mark: wrong ? { tone: "bad", label: "First wrong state", text: `mid = ${mid} lies outside [${before}, ${right}], the range still being searched${left < before ? `, and left has jumped back from ${before} to ${left}` : ""}. The invariant says left only moves right, so from here on the loop can revisit old states.` } : null,
          view: view(left, right, mid, found, { callout })
        });
        const prompt = `\`nums[mid]\` = ${num(nums[mid])} and target = ${num(t)}. What happens?`;
        if (nums[mid] === t) {
          found = mid;
          right = mid - 1;
          S.step("Compare and keep searching", ["right = mid - 1;", 1], { left, right, mid, found }, {
            ask: ask.choice(prompt, opts, opts[0], "A match: record it and keep looking left for an earlier copy."),
            note: `found = ${mid} and right = ${right}.`,
            view: view(left, right, mid, found)
          });
        } else if (nums[mid] < t) {
          left = mid + 1;
          S.step("Compare and keep searching", "left = mid + 1;", { left, right, mid, found }, {
            ask: ask.choice(prompt, opts, opts[1], "Too small: the code moves left past mid."),
            note: `${num(nums[mid])} < ${num(t)}, so left = ${left}.`,
            view: view(left, right, mid, found)
          });
        } else {
          right = mid - 1;
          S.step("Compare and keep searching", ["right = mid - 1;", 2], { left, right, mid, found }, {
            ask: ask.choice(prompt, opts, opts[2], "Too large: the code moves right below mid."),
            note: `${num(nums[mid])} > ${num(t)}, so right = ${right}.`,
            view: view(left, right, mid, found)
          });
        }
      }
      S.step("Return the answer", "return found;", { left, right, found }, {
        ask: ask.number("The loop has ended. What does `findFirst` return?", found),
        note: wrongShown ? `The loop ended this time, but the midpoint line still moved left backwards on the way: the answer ${found} is luck, not a proof.` : `On this input the bad line happened to give the right midpoints. Try [1, 3, 5, 7] with target 7 to see it loop.`,
        view: view(left, right, null, found)
      });
    }
  });

  // ------------------------------------------------------------ rotated (LeetCode 33)
  W.engine("binary-search", "rotated", {
    title: "Rotated sorted array: which half is sorted?",
    code: `static int search(int[] nums, int target) {
    int lo = 0, hi = nums.length - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (nums[mid] == target) {
            return mid;
        }
        if (nums[lo] <= nums[mid]) {
            if (nums[lo] <= target && target < nums[mid]) {
                hi = mid - 1;
            } else {
                lo = mid + 1;
            }
        } else {
            if (nums[mid] < target && target <= nums[hi]) {
                lo = mid + 1;
            } else {
                hi = mid - 1;
            }
        }
    }
    return -1;
}`,
    example: { nums: [6, 8, 9, 12, 1, 3, 4], target: 3 },
    limits: { len: 16, abs: 999 },
    validate(input) {
      const a = input.nums;
      if (new Set(a).size !== a.length) return { field: "nums", message: "nums must hold distinct values" };
      let drops = 0;
      for (let i = 1; i < a.length; i++) if (a[i] < a[i - 1]) drops++;
      if (drops > 1 || (drops === 1 && a[a.length - 1] > a[0])) return { field: "nums", message: "nums must be a sorted list rotated once, for example [6, 8, 9, 1, 3]" };
      return null;
    },
    run(input, S) {
      const nums = input.nums, t = input.target, n = nums.length;
      const sizes = [n];
      const pivot = nums.findIndex((v, i) => i > 0 && v < nums[i - 1]);
      const view = (lo, hi, mid, half, marks) => {
        let regions = closedRegions(lo, hi, n).filter(r => r.label !== "search space");
        if (half === "left") regions = regions.concat([region(lo, mid, "sorted half", "hatch")], mid < hi ? [region(mid + 1, hi, "other half", "plain")] : []);
        else if (half === "right") regions = regions.concat(mid > lo ? [region(lo, mid - 1, "other half", "plain")] : [], [region(mid, hi, "sorted half", "hatch")]);
        else if (hi >= lo) regions.push(region(lo, hi, "search space", "plain"));
        const m = (marks || []).concat(pivot > 0 ? [{ at: pivot, text: "smallest", tone: "muted" }] : []);
        return {
          strips: [strip("nums", nums, { lo, mid, hi }, { regions, marks: m })],
          meter: meter(hi - lo + 1, n, sizes),
          facts: [["target", num(t)]]
        };
      };
      S.set({ invariant: "If target is in nums, it lies in nums[lo..hi]. At least one of the halves nums[lo..mid] and nums[mid..hi] is sorted, and a sorted half answers \"could target be here?\" with two comparisons." });
      let lo = 0, hi = n - 1;
      S.step("Set up the bounds", "int lo = 0, hi = nums.length - 1;", { lo, hi }, {
        note: n ? `The array is sorted and then rotated${pivot > 0 ? `: it climbs to ${num(nums[pivot - 1])}, drops to ${num(nums[pivot])} and climbs again` : " by zero places, so it is fully sorted"}.` : "The array is empty, so the loop never runs.",
        view: view(lo, hi, null, null)
      });
      const decide = ["`nums[mid] == target`: return mid", "`nums[lo] <= nums[mid]`: the left half is sorted", "Otherwise: the right half is sorted"];
      const moves = ["`hi = mid - 1`", "`lo = mid + 1`"];
      while (lo <= hi) {
        const mid = lo + idiv(hi - lo, 2);
        S.step("Pick the middle", "int mid = lo + (hi - lo) / 2;", { lo, hi, mid, "nums[mid]": nums[mid] }, {
          ask: ask.number(`lo = ${lo} and hi = ${hi}. Which index is \`mid\`?`, mid),
          note: midNote(lo, hi, mid, nums, ["lo", "hi", "mid"]),
          view: view(lo, hi, mid, null)
        });
        const prompt = `\`nums[lo]\` = ${num(nums[lo])}, \`nums[mid]\` = ${num(nums[mid])}, \`nums[hi]\` = ${num(nums[hi])} and target = ${num(t)}. What does the loop decide next?`;
        if (nums[mid] === t) {
          S.step("Return the answer", "return mid;", { lo, hi, mid }, {
            ask: ask.choice(prompt, decide, decide[0], "The middle value is the target."),
            note: `nums[${mid}] = ${num(t)}, so the method returns ${mid}.`,
            view: view(lo, hi, mid, null, [{ at: mid, text: "target", tone: "ok" }])
          });
          return;
        }
        if (nums[lo] <= nums[mid]) {
          S.step("Find the sorted half", "if (nums[lo] <= nums[mid]) {", { lo, hi, mid, "nums[lo]": nums[lo], "nums[hi]": nums[hi] }, {
            ask: ask.choice(prompt, decide, decide[1], "nums[lo] <= nums[mid], so no drop lies between lo and mid: that half climbs steadily."),
            note: `${num(nums[lo])} <= ${num(nums[mid])}: nums[${lo}..${mid}] is sorted.`,
            view: view(lo, hi, mid, "left")
          });
          const inside = nums[lo] <= t && t < nums[mid];
          const p2 = `The sorted half nums[${lo}..${mid}] runs from ${num(nums[lo])} to ${num(nums[mid])}, and target = ${num(t)}. Which bound changes?`;
          if (inside) {
            hi = mid - 1;
            sizes.push(Math.max(0, hi - lo + 1));
            S.step("Keep the half that can hold target", ["hi = mid - 1;", 1], { lo, hi, mid }, {
              ask: ask.choice(p2, moves, moves[0], "target lies between nums[lo] and nums[mid], so it can only be in the sorted left half."),
              note: `${num(nums[lo])} <= ${num(t)} < ${num(nums[mid])}, so hi = ${hi}.`,
              view: view(lo, hi, mid, null)
            });
          } else {
            lo = mid + 1;
            sizes.push(Math.max(0, hi - lo + 1));
            S.step("Keep the half that can hold target", ["lo = mid + 1;", 1], { lo, hi, mid }, {
              ask: ask.choice(p2, moves, moves[1], "target is outside the range of the sorted left half, so it can only be on the right."),
              note: `${num(t)} is not in [${num(nums[lo])}, ${num(nums[mid])}), so lo = ${lo}.`,
              view: view(lo, hi, mid, null)
            });
          }
        } else {
          S.step("Find the sorted half", ["} else {", 2], { lo, hi, mid, "nums[lo]": nums[lo], "nums[hi]": nums[hi] }, {
            ask: ask.choice(prompt, decide, decide[2], "nums[lo] > nums[mid], so the drop lies between lo and mid. The right half, from mid to hi, climbs steadily."),
            note: `${num(nums[lo])} > ${num(nums[mid])}: the drop is on the left, so nums[${mid}..${hi}] is sorted.`,
            view: view(lo, hi, mid, "right")
          });
          const inside = nums[mid] < t && t <= nums[hi];
          const p2 = `The sorted half nums[${mid}..${hi}] runs from ${num(nums[mid])} to ${num(nums[hi])}, and target = ${num(t)}. Which bound changes?`;
          if (inside) {
            lo = mid + 1;
            sizes.push(Math.max(0, hi - lo + 1));
            S.step("Keep the half that can hold target", ["lo = mid + 1;", 2], { lo, hi, mid }, {
              ask: ask.choice(p2, moves, moves[1], "target lies between nums[mid] and nums[hi], so it can only be in the sorted right half."),
              note: `${num(nums[mid])} < ${num(t)} <= ${num(nums[hi])}, so lo = ${lo}.`,
              view: view(lo, hi, mid, null)
            });
          } else {
            hi = mid - 1;
            sizes.push(Math.max(0, hi - lo + 1));
            S.step("Keep the half that can hold target", ["hi = mid - 1;", 2], { lo, hi, mid }, {
              ask: ask.choice(p2, moves, moves[0], "target is outside the range of the sorted right half, so it can only be on the left."),
              note: `${num(t)} is not in (${num(nums[mid])}, ${num(nums[hi])}], so hi = ${hi}.`,
              view: view(lo, hi, mid, null)
            });
          }
        }
      }
      const end = ["The loop runs once more", "The loop ends and `search` returns -1"];
      S.step("Return the answer", "return -1;", { lo, hi }, {
        ask: ask.choice(`lo = ${lo} and hi = ${hi}. What happens now?`, end, end[1], "`lo <= hi` is false: nothing is left to search."),
        note: "target is not in nums, so the method returns −1.",
        view: view(lo, hi, null, null)
      });
    }
  });

  // ------------------------------------------------------------ on-answer (LeetCode 875)
  W.engine("binary-search", "on-answer", {
    title: "Binary search on the answer: the slowest speed that is fast enough",
    code: `static int minEatingSpeed(int[] piles, int h) {
    int lo = 1, hi = Arrays.stream(piles).max().getAsInt();
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        long hours = hoursAt(piles, mid);
        if (hours <= h) {
            hi = mid;
        } else {
            lo = mid + 1;
        }
    }
    return lo;
}

static long hoursAt(int[] piles, int k) {
    long hours = 0;
    for (int p : piles) {
        hours += (p + k - 1) / k;
    }
    return hours;
}`,
    example: { piles: [4, 9, 2, 7], h: 6 },
    limits: { len: 10, abs: 9999 },
    validate(input) {
      const p = input.piles;
      if (!p.length) return { field: "piles", message: "piles needs at least one pile" };
      if (p.some(x => x < 1)) return { field: "piles", message: "every pile needs at least 1 item" };
      if (input.h < p.length) return { field: "h", message: `h must be at least the number of piles (${p.length}); otherwise no speed is fast enough` };
      if (input.h > 1000000) return { field: "h", message: "h can be at most 1,000,000" };
      return null;
    },
    run(input, S) {
      const piles = input.piles, h = input.h;
      const hoursAt = k => piles.reduce((a, p) => a + idiv(p + k - 1, k), 0);
      const top = Math.max(...piles);
      const sizes = [top];
      const view = (lo, hi, mid, o) => {
        o = o || {};
        const known = s => (s < lo ? "F" : s >= hi ? "T" : "?");
        const strips = [];
        let line = null;
        if (top <= 30) {
          const speeds = Array.from({ length: top }, (_, i) => known(i + 1));
          const regions = [];
          if (lo > 1) regions.push(region(0, lo - 2, "too slow", "cross"));
          if (hi > lo) regions.push(region(lo - 1, hi - 2, "unknown", "plain"));
          regions.push(region(hi - 1, top - 1, "fast enough", "hatch"));
          strips.push(strip("speed", speeds, { lo: lo - 1, mid: mid == null ? null : mid - 1, hi: hi - 1 }, { base: 1, regions, caption: "each cell: does this speed finish in h hours?", belowLabel: "T = yes, F = no, ? = not known yet. The numbers under the cells are the speeds; the arrows point at speeds, not indices." }));
        } else {
          line = { name: "speed", caption: "the answer range", min: 1, max: top, pointers: [{ name: "lo", at: lo, kind: "a" }].concat(mid == null ? [] : [{ name: "mid", at: mid, kind: "c" }], [{ name: "hi", at: hi, kind: "b" }]), regions: [{ from: 1, to: lo - 1, label: "too slow", shade: "cross" }, { from: hi, to: top, label: "fast enough", shade: "hatch" }] };
        }
        strips.push(strip("piles", piles, {}, mid != null && o.hours ? { below: piles.map((p, i) => ({ at: i, text: `${idiv(p + mid - 1, mid)} h`, tone: "muted" })), belowLabel: `Hours for each pile at speed ${mid}: ceil(p / ${mid}).` } : {}));
        return {
          strips, line,
          meter: meter(hi - lo + 1, top, sizes, "speeds"),
          facts: [["h", h]].concat(mid != null ? [["mid", mid]] : [], o.hours ? [["hours", o.hours]] : [])
        };
      };
      S.set({ invariant: "Every speed below lo is too slow and speed hi is fast enough. Being fast enough is monotonic: if a speed works, every faster speed works too, so the answer lies in [lo, hi]." });
      let lo = 1, hi = top;
      S.step("Set up the answer range", "int lo = 1, hi = Arrays.stream(piles).max().getAsInt();", { lo, hi }, {
        note: `Speed 1 is the slowest possible. Speed max(piles) = ${top} clears any pile in one hour, so it needs ${piles.length} hours, which is at most h = ${h}: hi always works.`,
        view: view(lo, hi, null)
      });
      const opts = ["`hi = mid`", "`lo = mid + 1`"];
      while (lo < hi) {
        const mid = lo + idiv(hi - lo, 2);
        S.step("Try the middle speed", "int mid = lo + (hi - lo) / 2;", { lo, hi, mid }, {
          ask: ask.number(`lo = ${lo} and hi = ${hi}. Which speed does \`mid\` test?`, mid),
          note: `mid = ${lo} + (${hi} − ${lo}) / 2 = ${mid}.`,
          view: view(lo, hi, mid)
        });
        const hours = hoursAt(mid);
        S.step("Test the predicate", "long hours = hoursAt(piles, mid);", { lo, hi, mid, hours }, {
          ask: ask.number(`At speed ${mid}, how many hours do all the piles take? A pile of p takes ceil(p / ${mid}) hours.`, hours),
          note: `hours = ${piles.map(p => `ceil(${p} / ${mid})`).join(" + ")} = ${piles.map(p => idiv(p + mid - 1, mid)).join(" + ")} = ${hours}. In integer arithmetic (p + k − 1) / k is ceil(p / k).`,
          view: view(lo, hi, mid, { hours })
        });
        const prompt = `hours = ${hours} and h = ${h}. Which bound changes?`;
        if (hours <= h) {
          hi = mid;
          sizes.push(hi - lo + 1);
          S.step("Halve the range", "hi = mid;", { lo, hi, mid, hours }, {
            ask: ask.choice(prompt, opts, opts[0], `${hours} <= ${h}: speed ${mid} is fast enough, so the answer is at most ${mid}. hi = mid keeps it.`),
            note: `Speed ${mid} works, so hi = ${hi}.`,
            view: view(lo, hi, mid, { hours })
          });
        } else {
          lo = mid + 1;
          sizes.push(hi - lo + 1);
          S.step("Halve the range", "lo = mid + 1;", { lo, hi, mid, hours }, {
            ask: ask.choice(prompt, opts, opts[1], `${hours} > ${h}: speed ${mid} is too slow, and so is every slower speed. lo = mid + 1.`),
            note: `Speed ${mid} is too slow, so lo = ${lo}.`,
            view: view(lo, hi, mid, { hours })
          });
        }
      }
      S.step("Return the answer", "return lo;", { lo, hi }, {
        ask: ask.number("lo == hi. What does `minEatingSpeed` return?", lo),
        note: `Speed ${lo} is fast enough and speed ${lo - 1} ${lo > 1 ? "is not" : "does not exist"}, so ${lo} is the answer. The search tried about log2(${top}) speeds instead of all ${top}.`,
        view: view(lo, hi, null)
      });
    }
  });
})();
