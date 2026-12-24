/* array.js · the "Array and pointer stepper" family: two pointers, read/write indices, the
 * Dutch flag, trapping rain water, fixed and variable windows, prefix sums with a count map
 * and difference arrays. Each engine records the steps of the Java method in
 * practice/widgets/array/<engine>.java (tools/verify-widgets.mjs checks that they match).
 * Views use the shared parts: strips of cells with index labels, pointers as labelled arrows,
 * labelled and patterned regions, a map table and facts. Reference: docs/WIDGETS.md. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask, enc } = W;
  const { num } = W._h;

  // The shared parts of round 3 (matrix, bits, intervals in _framework.js), captured at load time
  // so that a later file cannot swap them under these engines. A view without view.bits,
  // view.intervals or view.matrix is drawn and described exactly as by W.parts.view.
  const { bits: drawBits, intervals: drawIntervals, matrix: drawMatrix, describeBits, describeIntervals, describeMatrix } = W.parts;
  const hasExtra = v => !!(v && (v.bits || v.intervals || v.matrix));
  W.renderer("array", {
    render(step, ctx) {
      const v = step.view;
      if (!hasExtra(v)) return W.parts.view(v, ctx);
      return `<div class="ar">${v.bits ? drawBits(v.bits, ctx) : ""}${v.intervals ? drawIntervals(v.intervals, ctx) : ""}${v.matrix ? drawMatrix(v.matrix, ctx) : ""}${W.parts.view(v, ctx)}</div>`;
    },
    describe(step) {
      const v = step.view;
      if (!hasExtra(v) || v.caption) return W.parts.describe(v);
      const out = [];
      if (v.bits) out.push(describeBits(v.bits));
      if (v.intervals) out.push(describeIntervals(v.intervals));
      if (v.matrix) out.push(describeMatrix(v.matrix));
      const rest = W.parts.describe(v);
      if (rest && rest !== ".") out.push(rest.replace(/\.$/, ""));
      return out.join(". ").replace(/`/g, "") + ".";
    }
  });

  // ------------------------------------------------------------ view helpers
  /** A strip of an int array with pointers ({ name: index }), regions and marks. */
  function strip(name, values, o) {
    o = o || {};
    const kinds = o.kinds || {};
    const pointers = Object.keys(o.ptr || {}).filter(k => o.ptr[k] != null).map(k => ({ name: k, at: o.ptr[k], kind: kinds[k] || "a" }));
    return Object.assign({ name, values: values.slice(), pointers, regions: o.regions || [], marks: o.marks || [] }, o.extra || {});
  }
  const region = (from, to, label, shade) => ({ from, to, label, shade });
  const sortedValidate = name => input => {
    const a = input[name];
    for (let i = 1; i < a.length; i++) if (a[i] < a[i - 1]) return { field: name, message: `${name} must be sorted from smallest to largest` };
    return null;
  };

  // ------------------------------------------------------------ pair-sum-sorted (LeetCode 167)
  W.engine("array", "pair-sum-sorted", {
    title: "Two pointers: a pair with a given sum",
    code: `static int[] twoSum(int[] nums, int target) {
    int left = 0, right = nums.length - 1;
    while (left < right) {
        int sum = nums[left] + nums[right];
        if (sum == target) {
            return new int[]{left + 1, right + 1};
        }
        if (sum < target) {
            left++;
        } else {
            right--;
        }
    }
    return new int[]{-1, -1};
}`,
    example: { nums: [1, 2, 4, 6, 8, 11], target: 10 },
    limits: { len: 16, abs: 9999 },
    run(input, S) {
      const nums = input.nums, target = input.target;
      const kinds = { left: "a", right: "b" };
      const view = (left, right, extra) => {
        const regions = [];
        if (left > 0) regions.push(region(0, Math.min(left, nums.length) - 1, "ruled out", "cross"));
        if (right >= left && nums.length) regions.push(region(left, right, "candidates", "solid"));
        if (right < nums.length - 1 && right >= -1) regions.push(region(Math.max(right + 1, left), nums.length - 1, "ruled out", "cross"));
        return { strips: [strip("nums", nums, Object.assign({ ptr: { left, right }, kinds, regions }, extra))], facts: [["target", target]] };
      };
      S.set({ invariant: "Every pair that uses an index outside [left, right] has been ruled out, so if a pair sums to target, it lies inside [left, right]." });
      let left = 0, right = nums.length - 1;
      S.step("Set up the pointers", "int left = 0, right = nums.length - 1;", { left, right }, {
        note: nums.length ? `left starts at the smallest value and right at the largest. Because nums is sorted, moving left raises the sum and moving right lowers it.` : "The array is empty, so right starts at −1.",
        view: view(left, right)
      });
      const options = ["Return the pair", "`left++`: try a larger value", "`right--`: try a smaller value"];
      while (left < right) {
        const sum = nums[left] + nums[right];
        const prompt = `\`nums[${left}] + nums[${right}]\` = ${num(nums[left])} + ${num(nums[right])} = ${num(sum)}, and target = ${num(target)}. What does the loop do?`;
        if (sum === target) {
          S.step("Return the answer", "return new int[]{left + 1, right + 1};", { left, right, sum }, {
            ask: ask.choice(prompt, options, options[0], "The sum equals the target, so this is the pair."),
            note: `LeetCode 167 numbers positions from 1, so the method returns [${left + 1}, ${right + 1}].`,
            view: view(left, right, { marks: [{ at: left, text: "pair", tone: "ok" }, { at: right, text: "pair", tone: "ok" }] })
          });
          return;
        }
        if (sum < target) {
          left++;
          S.step("Move one pointer", "left++;", { left, right, sum }, {
            ask: ask.choice(prompt, options, options[1], `${num(sum)} is below the target. Even with the largest value left, nums[right], the value nums[${left - 1}] is too small, so no pair can use it.`),
            note: `nums[${left - 1}] = ${num(nums[left - 1])} is ruled out and left moves to ${left}.`,
            view: view(left, right)
          });
        } else {
          right--;
          S.step("Move one pointer", "right--;", { left, right, sum }, {
            ask: ask.choice(prompt, options, options[2], `${num(sum)} is above the target. Even with the smallest value left, nums[left], the value nums[${right + 1}] is too large, so no pair can use it.`),
            note: `nums[${right + 1}] = ${num(nums[right + 1])} is ruled out and right moves to ${right}.`,
            view: view(left, right)
          });
        }
      }
      S.step("Return the answer", "return new int[]{-1, -1};", { left, right }, {
        ask: ask.choice(`left = ${left} and right = ${right}. What happens now?`, ["The loop compares nums[left] with itself", "The loop ends and the method returns [-1, -1]"], "The loop ends and the method returns [-1, -1]", "The condition `left < right` is false, so the loop stops: no pair sums to the target."),
        note: "Every pair has been ruled out, so the method reports that there is no answer.",
        view: view(left, right)
      });
    }
  });

  /** Regions outside [left, right], labelled as ruled out. */
  function outside(left, right, n, label) {
    const r = [];
    if (left > 0) r.push(region(0, Math.min(left, n) - 1, label || "ruled out", "cross"));
    if (right < n - 1) r.push(region(Math.max(right + 1, 0, left), n - 1, label || "ruled out", "cross"));
    return r;
  }

  // ------------------------------------------------------------ container (LeetCode 11)
  W.engine("array", "container", {
    title: "Two pointers: container with most water",
    code: `static int maxArea(int[] height) {
    int left = 0, right = height.length - 1, best = 0;
    while (left < right) {
        int area = (right - left) * Math.min(height[left], height[right]);
        best = Math.max(best, area);
        if (height[left] < height[right]) {
            left++;
        } else {
            right--;
        }
    }
    return best;
}`,
    example: { height: [2, 6, 3, 5, 4, 1] },
    limits: { len: 14, abs: 99 },
    validate: input => (input.height.some(h => h < 0) ? { field: "height", message: "Heights cannot be negative." } : null),
    run(input, S) {
      const h = input.height, n = h.length;
      const kinds = { left: "a", right: "b" };
      const view = (left, right, ov, facts) => ({ strips: [strip("height", h, { ptr: { left, right }, kinds, regions: outside(left, right, n), extra: { bars: true, overlay: ov || null } })], facts });
      S.set({ invariant: "Every pair of lines with an end outside [left, right] holds at most best: a container that keeps the line we dropped could only be narrower and no taller." });
      let left = 0, right = n - 1, best = 0;
      S.step("Set up the pointers", "int left = 0, right = height.length - 1, best = 0;", { left, right, best }, {
        note: n ? "The widest container uses the two outer lines. Every later container is narrower, so it can only win by being taller." : "There are no lines, so right starts at −1 and the loop never runs.",
        view: view(left, right)
      });
      while (left < right) {
        const width = right - left, low = Math.min(h[left], h[right]);
        const area = width * low;
        best = Math.max(best, area);
        S.step("Measure the container", "best = Math.max(best, area);", { left, right, area, best }, {
          ask: ask.number(`The container uses lines ${left} and ${right}. What is its \`area\` (width × the shorter height)?`, area),
          note: `area = (${right} − ${left}) × min(${h[left]}, ${h[right]}) = ${width} × ${low} = ${area}, so best = ${best}.`,
          view: view(left, right, { from: left, to: right, level: low, label: `area ${area}` }, [["area", area], ["best", best]])
        });
        const options = ["`left++`", "`right--`"];
        const prompt = `\`height[${left}]\` = ${h[left]} and \`height[${right}]\` = ${h[right]}. Which pointer moves?`;
        if (h[left] < h[right]) {
          left++;
          S.step("Move the shorter side", "left++;", { left, right, area, best }, {
            ask: ask.choice(prompt, options, options[0], "The left line is shorter. Any container that keeps it is no taller than it and narrower than this one, so none of them can beat this area."),
            note: `Line ${left - 1} is dropped and left moves to ${left}.`,
            view: view(left, right, null, [["best", best]])
          });
        } else {
          right--;
          S.step("Move the shorter side", "right--;", { left, right, area, best }, {
            ask: ask.choice(prompt, options, options[1], h[left] === h[right] ? "The lines are equally tall, and the code moves right on a tie. Neither line can do better with a closer partner, so dropping either is safe." : "The right line is shorter. Any container that keeps it is no taller than it and narrower than this one, so none of them can beat this area."),
            note: `Line ${right + 1} is dropped and right moves to ${right}.`,
            view: view(left, right, null, [["best", best]])
          });
        }
      }
      S.step("Return the answer", "return best;", { left, right, best }, {
        ask: ask.number(`${n > 1 ? "The pointers have met" : "The loop condition `left < right` is false at once"}. What does \`maxArea\` return?`, best),
        note: `Every pair has been measured or ruled out, so best = ${best} is the largest area.`,
        view: view(left, right, null, [["best", best]])
      });
    }
  });

  // ------------------------------------------------------------ read-write (LeetCode 283)
  W.engine("array", "read-write", {
    title: "Read and write indices: move the zeroes",
    code: `static void moveZeroes(int[] nums) {
    int write = 0;
    for (int read = 0; read < nums.length; read++) {
        if (nums[read] != 0) {
            int t = nums[write];
            nums[write] = nums[read];
            nums[read] = t;
            write++;
        }
    }
}`,
    example: { nums: [0, 5, 0, 3, 8] },
    limits: { len: 16, abs: 999 },
    run(input, S) {
      const nums = input.nums.slice(), n = nums.length;
      const kinds = { read: "a", write: "b" };
      const view = (read, write) => {
        const regions = [];
        if (read == null) { if (n) regions.push(region(0, n - 1, "unread", "plain")); }
        else {
          if (write > 0) regions.push(region(0, write - 1, "non-zeros", "hatch"));
          if (read >= write) regions.push(region(write, read, "zeros", "dots"));
          if (read < n - 1) regions.push(region(read + 1, n - 1, "unread", "plain"));
        }
        return { strips: [strip("nums", nums, { ptr: read == null ? { write } : { read, write }, kinds, regions })] };
      };
      S.set({ invariant: "nums[0..write) holds the non-zeros read so far, in their original order, and nums[write..read] holds only zeros." });
      let write = 0;
      S.step("Set up the indices", "int write = 0;", { write, nums }, {
        note: "write is the next free slot for a non-zero value. read will look at every element once, from left to right.",
        view: view(null, write)
      });
      const skip = ["Swap it into `nums[write]`, then `write++`", "Skip it; `write` does not move"];
      for (let read = 0; read < n; read++) {
        const v = nums[read];
        if (v === 0) S.step("Skip a zero", "if (nums[read] != 0) {", { read, write, nums }, {
          ask: ask.choice(`read = ${read}: \`nums[${read}]\` = 0. What happens?`, skip, skip[1], "A zero is never copied. It stays behind and will end up in the zero region after write."),
          note: `nums[${read}] is 0, so nothing is written and write stays at ${write}.`,
          view: view(read, write)
        });
        if (v !== 0) {
          const w = write, old = nums[w];
          const t = nums[write]; nums[write] = nums[read]; nums[read] = t;
          write++;
          S.step("Keep a non-zero", "write++;", { read, write, nums }, {
            ask: ask.number(`read = ${read}: \`nums[${read}]\` = ${num(v)}, which is not zero. Into which index is it swapped?`, w),
            note: w === read ? `nums[${read}] = ${num(v)} is already at the write slot (read == write), so the swap leaves it in place; write moves to ${write}.` : `nums[${read}] = ${num(v)} is swapped with nums[${w}] = ${num(old)}: the value goes to the first free slot and the zero moves back to index ${read}. write moves to ${write}.`,
            view: view(read, write)
          });
        }
      }
    }
  });

  // ------------------------------------------------------------ dedupe-sorted (LeetCode 26)
  W.engine("array", "dedupe-sorted", {
    title: "Read and write indices: remove duplicates",
    code: `static int removeDuplicates(int[] nums) {
    if (nums.length == 0) {
        return 0;
    }
    int write = 1;
    for (int read = 1; read < nums.length; read++) {
        if (nums[read] != nums[write - 1]) {
            nums[write] = nums[read];
            write++;
        }
    }
    return write;
}`,
    example: { nums: [1, 1, 2, 3, 3, 3, 4] },
    limits: { len: 16, abs: 999 },
    validate: sortedValidate("nums"),
    run(input, S) {
      const nums = input.nums.slice(), n = nums.length;
      const kinds = { read: "a", write: "b" };
      const view = (read, write) => {
        const regions = [];
        if (write > 0) regions.push(region(0, write - 1, "kept", "hatch"));
        if (read != null && read >= write) regions.push(region(write, read, "repeats", "dots"));
        const from = read == null ? write : read + 1;
        if (from <= n - 1) regions.push(region(from, n - 1, "unread", "plain"));
        return { strips: [strip("nums", nums, { ptr: read == null ? { write } : { read, write }, kinds, regions })] };
      };
      S.set({ invariant: "nums[0..write) holds each distinct value of nums[0..read) once, in order; nums[write − 1] is the last value kept." });
      if (n === 0) {
        S.step("Return the answer", "return 0;", { nums }, { note: "The array is empty, so there is nothing to keep: the method returns 0.", view: { strips: [strip("nums", nums)] } });
        return;
      }
      let write = 1;
      S.step("Set up the indices", "int write = 1;", { write, nums }, {
        note: "nums[0] is always kept, so write starts at 1. read starts at 1 too.",
        view: view(null, write)
      });
      const opts = ["Copy it to `nums[write]`, then `write++`", "Skip it; `write` does not move"];
      for (let read = 1; read < n; read++) {
        const v = nums[read], last = nums[write - 1];
        const prompt = `read = ${read}: \`nums[${read}]\` = ${num(v)}, and the last kept value \`nums[write - 1]\` = ${num(last)}.`;
        if (v === last) S.step("Skip a repeat", "if (nums[read] != nums[write - 1]) {", { read, write, nums }, {
          ask: ask.choice(`${prompt} What happens?`, opts, opts[1], "It equals the last kept value. In a sorted array every copy of a value is next to the others, so comparing with the last kept value is enough."),
          note: `${num(v)} repeats the last kept value, so it is skipped; write stays at ${write}.`,
          view: view(read, write)
        });
        if (v !== last) {
          const w = write;
          nums[write] = nums[read];
          write++;
          S.step("Keep a new value", "write++;", { read, write, nums }, {
            ask: ask.number(`${prompt} Into which index is it copied?`, w),
            note: `${num(v)} differs from ${num(last)}, so it is copied to nums[${w}] and write moves to ${write}.`,
            view: view(read, write)
          });
        }
      }
      S.step("Return the answer", "return write;", { write, nums }, {
        ask: ask.number("read has passed the end. What does `removeDuplicates` return?", write),
        note: `write = ${write}: nums[0..${write - 1}] holds the ${write} distinct values. What lies after them does not matter.`,
        view: view(n - 1, write)
      });
    }
  });

  // ------------------------------------------------------------ dutch-flag (LeetCode 75)
  W.engine("array", "dutch-flag", {
    title: "Three regions: the Dutch national flag",
    code: `static void sortColors(int[] nums) {
    int low = 0, mid = 0, high = nums.length - 1;
    while (mid <= high) {
        if (nums[mid] == 0) {
            swap(nums, low++, mid++);
        } else if (nums[mid] == 1) {
            mid++;
        } else {
            swap(nums, mid, high--);
        }
    }
}

static void swap(int[] a, int i, int j) {
    int t = a[i];
    a[i] = a[j];
    a[j] = t;
}`,
    example: { nums: [2, 0, 1, 2, 1, 0] },
    limits: { len: 16 },
    run(input, S) {
      const nums = input.nums.slice(), n = nums.length;
      const kinds = { low: "a", mid: "c", high: "b" };
      const swap = (a, i, j) => { const t = a[i]; a[i] = a[j]; a[j] = t; };
      const view = (low, mid, high, marks) => {
        const regions = [];
        if (low > 0) regions.push(region(0, low - 1, "0s", "hatch"));
        if (mid > low) regions.push(region(low, mid - 1, "1s", "dots"));
        if (high >= mid) regions.push(region(mid, high, "unknown", "plain"));
        if (high < n - 1) regions.push(region(high + 1, n - 1, "2s", "cross"));
        return { strips: [strip("nums", nums, { ptr: { low, mid, high }, kinds, regions, marks })] };
      };
      S.set({ invariant: "nums[0..low) are 0s, nums[low..mid) are 1s, nums[mid..high] are not examined yet, and nums(high..n − 1] are 2s." });
      let low = 0, mid = 0, high = n - 1;
      S.step("Set up the regions", "int low = 0, mid = 0, high = nums.length - 1;", { low, mid, high, nums }, {
        note: n ? "At the start nothing is examined: the 0s, 1s and 2s regions are empty and mid..high covers the whole array." : "The array is empty: high is −1, so the loop never runs.",
        view: view(low, mid, high)
      });
      const options = ["`swap(nums, low++, mid++)`", "`mid++`", "`swap(nums, mid, high--)`"];
      while (mid <= high) {
        const v = nums[mid];
        const prompt = `mid = ${mid} and \`nums[mid]\` = ${v}. Which branch runs?`;
        if (v === 0) {
          const a = low++, b = mid++;
          swap(nums, a, b);
          S.step("Place nums[mid]", "swap(nums, low++, mid++);", { low, mid, high, nums }, {
            ask: ask.choice(prompt, options, options[0], "A 0 belongs on the left. nums[low] is a 1 (or the same cell), so swapping and moving both pointers keeps every region correct."),
            note: a === b ? `nums[${b}] = 0 is already at low, so the swap changes nothing; low and mid both move right.` : `nums[${b}] = 0 is swapped with nums[${a}] = 1; low moves to ${low} and mid to ${mid}.`,
            view: view(low, mid, high, a === b ? [] : [{ at: a, text: "swap", tone: "accent" }, { at: b, text: "swap", tone: "accent" }])
          });
        } else if (v === 1) {
          mid++;
          S.step("Place nums[mid]", "mid++;", { low, mid, high, nums }, {
            ask: ask.choice(prompt, options, options[1], "A 1 is already in the middle region, which ends at mid. Moving mid right is enough."),
            note: `nums[${mid - 1}] = 1 joins the 1s; mid moves to ${mid}.`,
            view: view(low, mid, high)
          });
        } else {
          const a = mid, b = high--;
          swap(nums, a, b);
          S.step("Place nums[mid]", "swap(nums, mid, high--);", { low, mid, high, nums }, {
            ask: ask.choice(prompt, options, options[2], "A 2 belongs on the right. It is swapped with nums[high], and high moves left. mid stays, because the value that came from high has not been examined yet."),
            note: a === b ? `nums[${a}] = 2 is also at high, so the swap changes nothing; high moves to ${high}.` : `nums[${a}] = 2 is swapped with nums[${b}] = ${nums[a]}; high moves to ${high} and mid stays at ${mid} to examine the value that arrived.`,
            view: view(low, mid, high, a === b ? [] : [{ at: a, text: "swap", tone: "accent" }, { at: b, text: "swap", tone: "accent" }])
          });
        }
      }
    }
  });

  // ------------------------------------------------------------ trap-two-pointers (LeetCode 42)
  W.engine("array", "trap-two-pointers", {
    title: "Two pointers: trapping rain water",
    code: `static int trap(int[] height) {
    int left = 0, right = height.length - 1;
    int leftMax = 0, rightMax = 0, water = 0;
    while (left < right) {
        if (height[left] < height[right]) {
            leftMax = Math.max(leftMax, height[left]);
            water += leftMax - height[left];
            left++;
        } else {
            rightMax = Math.max(rightMax, height[right]);
            water += rightMax - height[right];
            right--;
        }
    }
    return water;
}`,
    example: { height: [3, 0, 2, 0, 4] },
    limits: { len: 14, abs: 99 },
    validate: input => (input.height.some(h => h < 0) ? { field: "height", message: "Heights cannot be negative." } : null),
    run(input, S) {
      const h = input.height, n = h.length;
      const kinds = { left: "a", right: "b" };
      const held = new Array(n).fill(0);
      const view = (left, right, facts) => ({
        strips: [strip("height", h, { ptr: { left, right }, kinds, regions: outside(left, right, n, "done"), extra: { bars: true, water: held.slice() } })],
        facts
      });
      S.set({ invariant: "leftMax is the tallest bar in height[0..left), rightMax the tallest in height(right..n − 1], and water holds the water above every bar outside [left, right]." });
      let left = 0, right = n - 1, leftMax = 0, rightMax = 0, water = 0;
      const v = () => ({ left, right, leftMax, rightMax, water });
      S.step("Set up the pointers", "int leftMax = 0, rightMax = 0, water = 0;", v(), {
        note: n ? "No bar has been processed yet, so both maxima and the water are 0." : "There are no bars, so the loop never runs.",
        view: view(left, right, [["leftMax", 0], ["rightMax", 0], ["water", 0]])
      });
      const sides = ["The left bar", "The right bar"];
      while (left < right) {
        const prompt = `\`height[${left}]\` = ${h[left]} and \`height[${right}]\` = ${h[right]}. Which side is processed next?`;
        if (h[left] < h[right]) {
          leftMax = Math.max(leftMax, h[left]);
          S.step("Pick the lower side", "leftMax = Math.max(leftMax, height[left]);", v(), {
            ask: ask.choice(prompt, sides, sides[0], "The lower side is processed. A bar at least as tall stands on the right, so on this side only leftMax decides the water level."),
            note: `height[${left}] < height[${right}], so bar ${left} is processed: leftMax = max(…, ${h[left]}) = ${leftMax}.`,
            view: view(left, right, [["leftMax", leftMax], ["rightMax", rightMax], ["water", water]])
          });
          const add = leftMax - h[left], i = left;
          water += add;
          held[i] = add;
          left++;
          S.step("Add its water and move", "left++;", v(), {
            ask: ask.number(`leftMax = ${leftMax}. How much water does bar ${i} (height ${h[i]}) hold?`, add),
            note: `leftMax − height[${i}] = ${leftMax} − ${h[i]} = ${add}, so water = ${water}; left moves to ${left}.`,
            view: view(left, right, [["leftMax", leftMax], ["rightMax", rightMax], ["water", water]])
          });
        } else {
          rightMax = Math.max(rightMax, h[right]);
          S.step("Pick the lower side", "rightMax = Math.max(rightMax, height[right]);", v(), {
            ask: ask.choice(prompt, sides, sides[1], h[left] === h[right] ? "On a tie the code processes the right side. A bar just as tall stands on the left, so only rightMax decides the level here." : "The lower side is processed. A bar at least as tall stands on the left, so on this side only rightMax decides the water level."),
            note: `height[${left}] >= height[${right}], so bar ${right} is processed: rightMax = max(…, ${h[right]}) = ${rightMax}.`,
            view: view(left, right, [["leftMax", leftMax], ["rightMax", rightMax], ["water", water]])
          });
          const add = rightMax - h[right], i = right;
          water += add;
          held[i] = add;
          right--;
          S.step("Add its water and move", "right--;", v(), {
            ask: ask.number(`rightMax = ${rightMax}. How much water does bar ${i} (height ${h[i]}) hold?`, add),
            note: `rightMax − height[${i}] = ${rightMax} − ${h[i]} = ${add}, so water = ${water}; right moves to ${right}.`,
            view: view(left, right, [["leftMax", leftMax], ["rightMax", rightMax], ["water", water]])
          });
        }
      }
      S.step("Return the answer", "return water;", { left, right, water }, {
        ask: ask.number(`${n > 1 ? "The pointers have met" : "The loop condition `left < right` is false at once"}. What does \`trap\` return?`, water),
        note: n > 1 ? `The bar where the pointers meet is the tallest, so it holds nothing. The total is ${water}.` : "With fewer than two bars no water can be held: the method returns 0.",
        view: view(left, right, [["water", water]])
      });
    }
  });

  // ------------------------------------------------------------ fixed-window (LeetCode 643)
  W.engine("array", "fixed-window", {
    title: "Fixed window: the best average of k values",
    code: `static double findMaxAverage(int[] nums, int k) {
    int sum = 0;
    for (int i = 0; i < k; i++) {
        sum += nums[i];
    }
    int best = sum;
    for (int i = k; i < nums.length; i++) {
        sum += nums[i] - nums[i - k];
        best = Math.max(best, sum);
    }
    return (double) best / k;
}`,
    example: { nums: [4, 2, 7, 1, 8, 3], k: 3 },
    limits: { len: 16, abs: 999 },
    validate: input => (input.k < 1 || input.k > input.nums.length ? { field: "k", message: `k must be between 1 and the length of nums (${input.nums.length})` } : null),
    run(input, S) {
      const nums = input.nums, k = input.k, n = nums.length;
      const view = (from, to, label, o) => ({
        strips: [strip("nums", nums, Object.assign({ regions: to >= from ? [region(from, to, label, "hatch")] : [] }, o))],
        facts: o && o.facts
      });
      S.set({ invariant: "sum is the total of the k values in the window, and best is the largest window total seen so far." });
      let sum = 0;
      S.step("Set up the sum", "int sum = 0;", { sum }, {
        note: `The window holds k = ${k} values. The first loop adds up nums[0..${k - 1}].`,
        view: view(0, k - 1, "first window", { facts: [["k", k]] })
      });
      for (let i = 0; i < k; i++) sum += nums[i];
      let best = sum;
      S.step("Build the first window", "int best = sum;", { sum, best }, {
        ask: ask.number(`The first loop adds \`nums[0]\` to \`nums[${k - 1}]\`. What is \`sum\` then?`, sum),
        note: `sum = ${nums.slice(0, k).map(num).join(" + ")} = ${num(sum)}, and best starts at the same value.`,
        view: view(0, k - 1, "first window", { facts: [["sum", num(sum)], ["best", num(best)]] })
      });
      for (let i = k; i < n; i++) {
        const before = sum, inV = nums[i], outV = nums[i - k];
        sum += nums[i] - nums[i - k];
        best = Math.max(best, sum);
        S.step("Slide the window", "best = Math.max(best, sum);", { i, sum, best }, {
          ask: ask.number(`The window slides one place to the right. What is \`sum\` now?`, sum),
          note: `nums[${i}] = ${num(inV)} enters and nums[${i - k}] = ${num(outV)} leaves: sum = ${num(before)} + ${num(inV)} − ${num(outV)} = ${num(sum)}, so best = ${num(best)}. Each slide costs O(1) instead of re-adding k values.`,
          view: view(i - k + 1, i, "window", { ptr: { i }, marks: [{ at: i, text: "in", tone: "ok" }, { at: i - k, text: "out", tone: "bad" }], facts: [["sum", num(sum)], ["best", num(best)]] })
        });
      }
      const avg = best / k;
      S.step("Return the answer", "return (double) best / k;", { sum, best }, {
        ask: ask.number(`Every window has been seen. What does \`findMaxAverage\` return? (two decimal places are enough)`, avg, "", 0.006),
        note: `It returns best / k = ${num(best)} / ${k} = ${num(avg)}. The cast to double makes the division exact instead of integer division.`,
        view: view(0, -1, "", { facts: [["best", num(best)], ["best / k", num(avg)]] })
      });
    }
  });

  // ------------------------------------------------------------ longest-distinct (LeetCode 3)
  W.engine("array", "longest-distinct", {
    title: "Variable window: the longest substring without a repeat",
    code: `static int lengthOfLongestSubstring(String s) {
    int[] count = new int[128];
    int left = 0, best = 0;
    for (int right = 0; right < s.length(); right++) {
        char c = s.charAt(right);
        count[c]++;
        while (count[c] > 1) {
            count[s.charAt(left)]--;
            left++;
        }
        best = Math.max(best, right - left + 1);
    }
    return best;
}`,
    example: { s: "abcbad" },
    limits: { str: 16 },
    chars: ["c"],
    validate: input => (/[^\x20-\x7e]/.test(input.s) ? { field: "s", message: "s may contain only plain ASCII letters, digits, punctuation and spaces (the count array has 128 slots)." } : null),
    run(input, S) {
      const s = input.s, n = s.length, chars = s.split("");
      const count = new Array(128).fill(0);
      const kinds = { left: "a", right: "b" };
      const table = hit => {
        const rows = enc.nonZero(count).$map;
        const marks = {};
        rows.forEach(([ch, c], i) => { if (ch === hit) marks[i] = { text: c > 1 ? "repeat" : "c", tone: c > 1 ? "bad" : "accent" }; });
        return { caption: "count: how often each character is in the window", head: ["char", "count"], rows: rows.map(([ch, c]) => [ch === " " ? "\u00b7" : ch, c]), marks, emptyText: "empty" };
      };
      const view = (left, right, o) => ({
        strips: [strip("s", chars, Object.assign({ ptr: right == null ? { left } : { left, right }, kinds, regions: right != null && right >= left ? [region(left, right, "window", "hatch")] : [] }, o))],
        table: table(o && o.hit),
        facts: o && o.facts
      });
      S.set({ invariant: "After the inner loop, s[left..right] has no repeated character, and count holds how often each character occurs in it." });
      let left = 0, best = 0;
      S.step("Set up the window", "int left = 0, best = 0;", { left, best, count: enc.nonZero(count) }, {
        note: n ? "The window s[left..right] starts empty. count has one slot per ASCII character." : "s is empty, so the loop never runs.",
        view: view(left, null, { facts: [["best", 0]] })
      });
      for (let right = 0; right < n; right++) {
        const c = s[right], code = s.charCodeAt(right);
        count[code]++;
        const rep = count[code] > 1;
        S.step("Expand the window", "count[c]++;", { right, c, left, best, count: enc.nonZero(count) }, {
          ask: ask.number(`right = ${right}: c = '${c}' enters the window. What is \`count['${c}']\` now?`, count[code]),
          note: rep ? `'${c}' was already in the window, so count['${c}'] = ${count[code]}: the window now has a repeat and must shrink.` : `'${c}' is new to the window, so count['${c}'] = 1 and no shrinking is needed.`,
          view: view(left, right, { hit: c, marks: rep ? [{ at: right, text: "repeat", tone: "bad" }, { at: s.lastIndexOf(c, right - 1), text: "repeat", tone: "bad" }] : [{ at: right, text: "in", tone: "ok" }], facts: [["best", best]] })
        });
        while (count[code] > 1) {
          const out = s[left];
          count[s.charCodeAt(left)]--;
          left++;
          S.step("Shrink from the left", "left++;", { right, c, left, best, count: enc.nonZero(count) }, {
            ask: ask.text(`\`count['${c}']\` is greater than 1, so the window shrinks. Which character leaves it?`, out, "The window always shrinks from the left: s[left] leaves, whatever it is, until the repeat is gone.", { exact: true }),
            note: `'${out}' at index ${left - 1} leaves and left moves to ${left}.${count[code] > 1 ? ` count['${c}'] is still ${count[code]}, so it keeps shrinking.` : ` Now count['${c}'] = 1 again.`}`,
            view: view(left, right, { hit: c, marks: [{ at: left - 1, text: "out", tone: "muted" }], facts: [["best", best]] })
          });
        }
        best = Math.max(best, right - left + 1);
        S.step("Record the length", "best = Math.max(best, right - left + 1);", { right, c, left, best, count: enc.nonZero(count) }, {
          ask: ask.number(`The window s[${left}..${right}] has no repeat. What is \`best\` now?`, best),
          note: `The window "${s.slice(left, right + 1)}" has length ${right - left + 1}, so best = ${best}.`,
          view: view(left, right, { facts: [["window", `"${s.slice(left, right + 1)}"`], ["best", best]] })
        });
      }
      S.step("Return the answer", "return best;", { left, best }, {
        ask: ask.number("right has passed the end of s. What does the method return?", best),
        note: `The longest window without a repeat had length ${best}. Each character entered once and left at most once, so the scan is O(n).`,
        view: view(left, n ? n - 1 : null, { facts: [["best", best]] })
      });
    }
  });

  // ------------------------------------------------------------ shortest-sum (LeetCode 209)
  const MAX = 2147483647;
  W.engine("array", "shortest-sum", {
    title: "Variable window: the shortest subarray with a large enough sum",
    code: `static int minSubArrayLen(int target, int[] nums) {
    int left = 0, sum = 0, best = Integer.MAX_VALUE;
    for (int right = 0; right < nums.length; right++) {
        sum += nums[right];
        while (sum >= target) {
            best = Math.min(best, right - left + 1);
            sum -= nums[left++];
        }
    }
    return best == Integer.MAX_VALUE ? 0 : best;
}`,
    example: { nums: [2, 1, 5, 2, 3], target: 7 },
    limits: { len: 16, abs: 999 },
    validate: input => (input.target < 1 ? { field: "target", message: "target must be at least 1" } : null),
    run(input, S) {
      const nums = input.nums, target = input.target, n = nums.length;
      const kinds = { left: "a", right: "b" };
      const shown = b => (b === MAX ? "none yet" : b);
      const view = (left, right, o) => ({
        strips: [strip("nums", nums, Object.assign({ ptr: right == null ? { left } : { left, right }, kinds, regions: right != null && right >= left ? [region(left, right, "window", "hatch")] : [] }, o))],
        facts: [["target", target]].concat((o && o.facts) || [])
      });
      S.set({ invariant: "sum = nums[left] + … + nums[right], and every start before left has already had its shortest valid window recorded." });
      let left = 0, sum = 0, best = MAX;
      S.step("Set up the window", "int left = 0, sum = 0, best = Integer.MAX_VALUE;", { left, sum, best }, {
        note: "best starts at Integer.MAX_VALUE, which means no valid window has been found yet.",
        view: view(left, null, { facts: [["sum", 0], ["best", shown(best)]] })
      });
      for (let right = 0; right < n; right++) {
        const before = sum;
        sum += nums[right];
        S.step("Expand the window", "sum += nums[right];", { right, left, sum, best }, {
          ask: ask.number(`right = ${right}: \`nums[${right}]\` = ${num(nums[right])} enters the window. What is \`sum\` now?`, sum),
          note: `sum = ${num(before)} + ${num(nums[right])} = ${num(sum)}${sum >= target ? `, which reaches target = ${target}: the window is valid.` : `, still below target = ${target}.`}`,
          view: view(left, right, { marks: [{ at: right, text: "in", tone: "ok" }], facts: [["sum", num(sum)], ["best", shown(best)]] })
        });
        while (sum >= target) {
          const len = right - left + 1, valid = sum;
          best = Math.min(best, len);
          const out = nums[left];
          sum -= nums[left++];
          S.step("Record, then shrink", "sum -= nums[left++];", { right, left, sum, best }, {
            ask: ask.number(`sum = ${num(valid)} >= target = ${target}, so the window nums[${left - 1}..${right}] is valid. What is \`best\` after this step?`, best),
            note: `Its length is ${right} − ${left - 1} + 1 = ${len}, so best = ${best}. Then nums[${left - 1}] = ${num(out)} leaves to look for a shorter window: sum = ${num(sum)}, left = ${left}.`,
            view: view(left, right, { marks: [{ at: left - 1, text: "out", tone: "bad" }], facts: [["sum", num(sum)], ["best", shown(best)]] })
          });
        }
      }
      const ret = best === MAX ? 0 : best;
      S.step("Return the answer", "return best == Integer.MAX_VALUE ? 0 : best;", { left, sum, best }, {
        ask: ask.number("right has passed the end. What does `minSubArrayLen` return?", ret),
        note: best === MAX ? "No window reached the target, so best is still Integer.MAX_VALUE and the method returns 0." : `The shortest valid window has length ${best}.`,
        view: view(left, null, { facts: [["best", shown(best)]] })
      });
    }
  });

  // ------------------------------------------------------------ prefix-count (LeetCode 560; lesson 5.4)
  W.engine("array", "prefix-count", {
    title: "Prefix sums with a count map",
    code: `static int subarraySum(int[] nums, int k) {
    Map<Integer, Integer> seen = new HashMap<>();
    seen.put(0, 1);
    int sum = 0, count = 0;
    for (int i = 0; i < nums.length; i++) {
        sum += nums[i];
        count += seen.getOrDefault(sum - k, 0);
        seen.merge(sum, 1, Integer::sum);
    }
    return count;
}`,
    example: { nums: [1, -1, 2, 1, -2], k: 1 },
    limits: { len: 12, abs: 999 },
    run(input, S) {
      const nums = input.nums, k = input.k, n = nums.length;
      const seen = new Map([[0, 1]]);
      const table = (key, tag, tone) => {
        const rows = enc.map(seen).$map;
        const marks = {};
        rows.forEach(([kk], i) => { if (key != null && kk === key) marks[i] = { text: tag, tone }; });
        return { caption: "seen: how often each prefix sum occurred", head: ["sum", "count"], rows, marks };
      };
      const view = (i, o) => ({
        strips: [strip("nums", nums, Object.assign({ ptr: i == null ? {} : { i }, regions: i == null ? [] : [region(0, i, "prefix", "hatch")] }, o))],
        table: table(o && o.key, o && o.tag, o && o.tone),
        facts: o && o.facts
      });
      S.set({ invariant: "Before index i is added, seen counts the prefix sums of nums[0..j) for every j <= i, the empty prefix included. A subarray ending at i sums to k exactly when an earlier prefix equals sum − k." });
      let sum = 0, count = 0;
      S.step("Set up the map", "int sum = 0, count = 0;", { sum, count, seen: enc.map(seen) }, {
        note: "seen starts as {0=1}: the empty prefix. Without it, subarrays that start at index 0 would never be counted.",
        view: view(null, { facts: [["k", k], ["sum", 0], ["count", 0]] })
      });
      for (let i = 0; i < n; i++) {
        const before = sum;
        sum += nums[i];
        S.step("Add nums[i] to the sum", "sum += nums[i];", { i, sum, count, seen: enc.map(seen) }, {
          ask: ask.number(`i = ${i}: \`nums[${i}]\` = ${num(nums[i])} is added. What is \`sum\` now?`, sum),
          note: `sum = ${num(before)} + ${num(nums[i])} = ${num(sum)}: the total of nums[0..${i}].`,
          view: view(i, { facts: [["k", k], ["sum", num(sum)], ["count", count]] })
        });
        const key = sum - k, got = seen.get(key) || 0;
        count += got;
        S.step("Count subarrays ending at i", "count += seen.getOrDefault(sum - k, 0);", { i, sum, "sum - k": key, count, seen: enc.map(seen) }, {
          ask: ask.number(`The loop looks up \`sum - k\` in seen. By how much does \`count\` grow?`, got),
          note: got ? `sum − k = ${num(sum)} − ${num(k)} = ${num(key)}, and seen holds ${num(key)} ${got === 1 ? "once" : got + " times"}: ${got === 1 ? "one subarray" : got + " subarrays"} ending at index ${i} ${got === 1 ? "sums" : "sum"} to k. count = ${count}.` : `sum − k = ${num(sum)} − ${num(k)} = ${num(key)}, which seen does not hold, so no subarray ending at index ${i} sums to k. count stays ${count}.`,
          view: view(i, { key, tag: `lookup: +${got}`, tone: "ok", facts: [["k", k], ["sum", num(sum)], ["sum − k", num(key)], ["count", count]] })
        });
        seen.set(sum, (seen.get(sum) || 0) + 1);
        S.step("Record the prefix sum", "seen.merge(sum, 1, Integer::sum);", { i, sum, count, seen: enc.map(seen) }, {
          ask: ask.number(`\`seen.merge(sum, 1, Integer::sum)\` runs with sum = ${num(sum)}. What is \`seen.get(${num(sum)})\` now?`, seen.get(sum)),
          note: `The prefix sum ${num(sum)} has now been seen ${seen.get(sum) === 1 ? "once" : seen.get(sum) + " times"}. It is recorded after the lookup, so it is never matched against itself (that matters when k = 0).`,
          view: view(i, { key: sum, tag: "+1", tone: "accent", facts: [["k", k], ["sum", num(sum)], ["count", count]] })
        });
      }
      S.step("Return the answer", "return count;", { sum, count, seen: enc.map(seen) }, {
        ask: ask.number("The loop has finished. What does `subarraySum` return?", count),
        note: `${count === 1 ? "One subarray sums" : count + " subarrays sum"} to k = ${num(k)}. Each was counted once, at its last index.`,
        view: view(null, { facts: [["k", k], ["count", count]] })
      });
    }
  });

  // ------------------------------------------------------------ difference-array (lesson 5.4)
  W.engine("array", "difference-array", {
    title: "Difference array: range updates, then one running sum",
    code: `static int[] applyUpdates(int n, int[][] updates) {
    int[] diff = new int[n + 1];
    for (int[] u : updates) {
        diff[u[0]] += u[2];
        diff[u[1] + 1] -= u[2];
    }
    int[] result = new int[n];
    int running = 0;
    for (int i = 0; i < n; i++) {
        running += diff[i];
        result[i] = running;
    }
    return result;
}`,
    example: { n: 8, updates: [[1, 4, 20], [3, 6, 15], [0, 2, 5]] },
    limits: { abs: 999, items: 8 },
    validate(input) {
      if (input.n < 1 || input.n > 16) return { field: "n", message: "n must be between 1 and 16" };
      for (let j = 0; j < input.updates.length; j++) {
        const [l, r] = input.updates[j];
        if (!(l >= 0 && l <= r && r < input.n)) return { field: "updates", message: `updates[${j}] = [${input.updates[j].join(", ")}] needs 0 <= l <= r < n (${input.n})` };
      }
      return null;
    },
    run(input, S) {
      const n = input.n, updates = input.updates;
      const diff = new Array(n + 1).fill(0);
      const list = cur => ({ caption: "updates [l, r, delta]", items: updates.map((u, j) => ({ text: `[${u.join(", ")}]: add ${num(u[2])} to indices ${u[0]}..${u[1]}`, mark: j === cur ? "now" : j < cur ? "done" : "", tone: j === cur ? "accent" : "" })) });
      S.set({ invariant: "diff[i] is how much the value changes from index i − 1 to index i; the running sum of diff[0..i] is the final value at index i." });
      S.step("Set up the difference array", "int[] diff = new int[n + 1];", { diff }, {
        note: `diff has n + 1 = ${n + 1} slots, so an update that ends at the last index can still cancel itself at index n.`,
        view: { strips: [Object.assign(strip("diff", diff), { caption: "(slot n is the extra one)" })], list: list(-1) }
      });
      updates.forEach((u, j) => {
        diff[u[0]] += u[2];
        diff[u[1] + 1] -= u[2];
        S.step("Mark a range update", "diff[u[1] + 1] -= u[2];", { u: u.slice(), diff }, {
          ask: ask.number(`Update [${u.join(", ")}] adds ${num(u[2])} to every index from ${u[0]} to ${u[1]}. Which index of diff gets \`-= ${num(u[2])}\`?`, u[1] + 1),
          note: `diff[${u[0]}] += ${num(u[2])} starts the change at index ${u[0]}, and diff[${u[1] + 1}] −= ${num(u[2])} cancels it after index ${u[1]}. Two writes, whatever the length of the range.`,
          view: { strips: [Object.assign(strip("diff", diff, { marks: [{ at: u[0], text: `+${num(u[2])}`, tone: "ok" }, { at: u[1] + 1, text: `\u2212${num(u[2])}`, tone: "bad" }] }), { caption: "(slot n is the extra one)" })], list: list(j) }
        });
      });
      const result = new Array(n).fill(0);
      let running = 0;
      for (let i = 0; i < n; i++) {
        const before = running;
        running += diff[i];
        result[i] = running;
        S.step("Rebuild with a running sum", "result[i] = running;", { i, running, diff, result }, {
          ask: ask.number(`\`running += diff[${i}]\` and \`result[${i}] = running\`. What is \`result[${i}]\`?`, running),
          note: `running = ${num(before)} + diff[${i}] (${num(diff[i])}) = ${num(running)}: the total of every update whose range covers index ${i}.`,
          view: { strips: [strip("diff", diff, { ptr: { i }, regions: [region(0, i, "summed", "hatch")] }), strip("result", result, { ptr: { i }, regions: [region(0, i, "rebuilt", "dots")] })] }
        });
      }
      const top = n ? Math.max(...result) : 0;
      S.step("Return the answer", "return result;", { diff, result }, {
        ask: ask.number("The rebuild has finished. What is the largest value in `result`?", top),
        note: `result is ready after O(n + number of updates) work. Its largest value is ${num(top)}, at index ${result.indexOf(top)}.`,
        view: { strips: [strip("result", result, { marks: [{ at: result.indexOf(top), text: "max", tone: "accent" }] })] }
      });
    }
  });

  // ================================================================ round 3: bits, intervals, jumps, strings, maps and grids
  // These engines also draw with the shared parts bits, intervals and matrix (_framework.js),
  // which the renderer at the top of this file draws before the strips (docs/WIDGETS.md §17).
  const MIN = -2147483648;
  const ivText = a => `[${num(a[0])}, ${num(a[1])}]`;
  const listText = a => "[" + a.map(x => (Array.isArray(x) ? listText(x) : typeof x === "string" ? `"${x}"` : num(x))).join(", ") + "]";
  const binary = v => (v >>> 0).toString(2);
  const popCount = v => { let c = 0; for (let t = v >>> 0; t; t &= t - 1) c++; return c; };
  const bitPos = low => Math.round(Math.log2(low));
  const asciiOnly = (name, s) => (/[^\x20-\x7e]/.test(s) ? { field: name, message: `${name} may contain only plain ASCII letters, digits, punctuation and spaces.` } : null);
  const quote = c => (c === "'" ? "'\\''" : `'${c}'`);

  // ------------------------------------------------------------ bit-ops (lessons 2.2 and 26.1)
  W.engine("array", "bit-ops", {
    title: "Bit tricks: x & (x − 1), x & −x and the subsets of a mask",
    code: `static int popcount(int x) {
    int count = 0;
    while (x != 0) {
        x = x & (x - 1);
        count++;
    }
    return count;
}

static List<Integer> lowBits(int x) {
    List<Integer> lows = new ArrayList<>();
    while (x != 0) {
        int low = x & -x;
        lows.add(low);
        x -= low;
    }
    return lows;
}

static List<Integer> subsets(int x) {
    List<Integer> subs = new ArrayList<>();
    int sub = x;
    while (sub > 0) {
        subs.add(sub);
        sub = (sub - 1) & x;
    }
    subs.add(0);
    return subs;
}`,
    example: { x: 44, op: "lowbit" },
    limits: { abs: 65535 },
    validate: input => {
      if (input.x < 0 || input.x > 65535) return { field: "x", message: "x must be from 0 to 65535, so that it fits in 16 bits." };
      if (input.op === "subsets" && popCount(input.x) > 5) return { field: "x", message: `subsets visits 2^k subsets for k one bits, so here x may have at most 5 one bits; ${input.x} has ${popCount(input.x)}.` };
      return null;
    },
    run(input, S) {
      const x0 = input.x;
      const width = Math.max(4, Math.ceil(binary(x0).length / 4) * 4);
      const pb = v => (v >>> 0).toString(2).padStart(width, "0").slice(-width);
      const view = (name, rows, o) => {
        o = o || {};
        const legend = [["solid", "a 1 bit"]].concat(o.marks ? [["ring", o.ring]] : []);
        return { bits: { name, caption: "bit 0 is on the right; each row is one value, written in binary", width, rows, marks: o.marks || [], legend }, facts: o.facts };
      };
      const ones = v => `${popCount(v)} one ${popCount(v) === 1 ? "bit" : "bits"}`;
      if (input.op === "popcount") {
        S.set({ invariant: "count is the number of 1 bits cleared so far, and x holds the 1 bits not counted yet. x & (x − 1) clears exactly the lowest 1 bit, so the loop runs once per 1 bit, not once per bit position (Kernighan's count)." });
        let x = x0, count = 0;
        S.step("Start the count", "int count = 0;", { x, bits: binary(x), count }, {
          note: x ? `x = ${x0} is ${binary(x0)} in binary. Each pass of the loop clears the lowest 1 bit and counts it, and the loop stops when no 1 bit is left.` : "x = 0 has no 1 bits, so the loop will not run at all.",
          view: view("x in binary", [{ label: "x", value: x }], { facts: [["count", 0]] })
        });
        while (x !== 0) {
          const before = x, low = before & -before, pos = bitPos(low);
          x = x & (x - 1);
          count++;
          S.step("Clear the lowest set bit", "count++;", { x, bits: binary(x), count }, {
            ask: ask.number(`x = ${before}, which is ${pb(before)} in binary. What is x after \`x = x & (x - 1)\`? Type it in decimal.`, x, `x − 1 = ${pb(before - 1)}: subtracting 1 turns the lowest 1 (bit ${pos}) into 0 and the 0s below it into 1s. The & keeps only the bits that x and x − 1 share, so bit ${pos} is cleared and nothing else changes: ${pb(x)} = ${x}.`),
            note: `Bit ${pos} (worth ${low}) is cleared: x = ${x} and count = ${count}.${x ? "" : " x is 0: no 1 bit is left."}`,
            view: view("x in binary", [{ label: "x before", value: before }, { label: "x - 1", value: before - 1 }, { label: "x & (x - 1)", value: x, tone: "accent" }], { marks: [{ bit: pos, text: "cleared", tone: "accent" }], ring: "the lowest 1 bit of x before this pass", facts: [["count", count]] })
          });
        }
        S.step("Return the count", "return count;", { x, bits: binary(x), count }, {
          ask: ask.number(`${x0 ? "x is 0 now, so the loop stops." : "x is 0 from the start, so the loop never runs."} What does \`popcount\` return?`, count, x0 ? `Each pass cleared exactly one 1 bit, and ${x0} had ${count} of them.` : "No pass ran, so count is still 0."),
          note: `popcount(${x0}) = ${count}, the same answer as Integer.bitCount(${x0}). The loop ran ${count} ${count === 1 ? "time" : "times"}, not once per bit position.`,
          view: view("x in binary", [{ label: "x", value: x }], { facts: [["count", count]] })
        });
        return;
      }
      if (input.op === "lowbit") {
        S.set({ invariant: "lows holds the 1 bits already taken out of x, lowest first, each as its value (a power of two), and x holds the rest, so the values in lows plus x always add up to the original x. x & −x is the lowest 1 bit of x." });
        let x = x0;
        const lows = [];
        S.step("Start with an empty list", "List<Integer> lows = new ArrayList<>();", { x, bits: binary(x), lows: [] }, {
          note: x ? `x = ${x0} is ${binary(x0)} in binary, with ${ones(x0)}. Each pass takes out one of them, lowest first.` : "x = 0 has no 1 bits, so the loop will not run.",
          view: view("x in binary", [{ label: "x", value: x }], { facts: [["lows", "[]"]] })
        });
        while (x !== 0) {
          const low = x & -x, pos = bitPos(low);
          S.step("Isolate the lowest set bit", "int low = x & -x;", { x, bits: binary(x), low, lows: lows.slice() }, {
            ask: ask.number(`x = ${x}, which is ${pb(x)} in binary. What is \`low = x & -x\`? Type it in decimal.`, low, `In two's complement −x = ~x + 1: every bit of x flips, and the + 1 carries up through the flipped 0s until it reaches bit ${pos}, the lowest 1 of x. Above bit ${pos} x and −x differ in every bit, and below it both are 0, so the & keeps bit ${pos} alone: low = ${low}.`),
            note: `low = ${low} (${pb(low)}): bit ${pos} is the lowest 1 bit of x. A Fenwick tree moves by exactly this amount.`,
            view: view("x and -x in binary", [{ label: "x", value: x }, { label: "-x", value: -x }, { label: "x & -x", value: low, tone: "accent" }], { marks: [{ bit: pos, text: "lowest 1", tone: "accent" }], ring: "the lowest 1 bit of x", facts: [["low", low], ["lows", listText(lows)]] })
          });
          lows.push(low);
          const before = x;
          x -= low;
          S.step("Remove it from x", "x -= low;", { x, bits: binary(x), low, lows: lows.slice() }, {
            ask: ask.number(`low = ${low} goes into lows, then \`x -= low\` runs on x = ${before}. What is x now?`, x, `low is one of x's own 1 bits, so subtracting it clears that bit and borrows from no other: ${before} − ${low} = ${x}.`),
            note: x ? `x = ${x} (${pb(x)}) still has ${ones(x)}.` : "x = 0: every 1 bit has been taken out.",
            view: view("x in binary", [{ label: "x before", value: before }, { label: "low", value: low }, { label: "x - low", value: x, tone: "accent" }], { marks: [{ bit: pos, text: "taken out", tone: "accent" }], ring: "the bit taken out", facts: [["low", low], ["lows", listText(lows)]] })
          });
        }
        S.step("Return the set bits", "return lows;", { x, bits: binary(x), lows: lows.slice() }, {
          ask: ask.number(`${x0 ? "x is 0 now" : "x is 0 from the start"}, so the loop stops. How many values does \`lowBits\` return?`, lows.length, `One value per 1 bit of ${x0}.`),
          note: x0 ? `lows = ${listText(lows)}: the 1 bits of ${x0} as powers of two, lowest first. Together they add up to ${x0}.` : "lows = []: 0 has no 1 bits.",
          view: view("x in binary", [{ label: "x", value: x }], { facts: [["lows", listText(lows)]] })
        });
        return;
      }
      const k = popCount(x0), total = Math.pow(2, k);
      S.set({ invariant: "Every value of sub is a subset of the mask x (sub & x == sub), and they come in decreasing order: (sub − 1) & x is the largest subset of x below sub. subs holds the subsets visited so far." });
      let sub = x0;
      const subs = [];
      const sv = (rows, facts) => view("sub and the mask x", rows, { facts });
      S.step("Start with the whole mask", "int sub = x;", { x: x0, sub, bits: binary(sub), subs: [] }, {
        note: `The mask x = ${x0} (${pb(x0)}) has ${ones(x0)}, so it has 2^${k} = ${total} subsets, the empty one included. sub starts at x itself, the largest of them.`,
        view: sv([{ label: "x (mask)", value: x0 }, { label: "sub", value: sub, tone: "accent" }], [["subsets so far", 0]])
      });
      while (sub > 0) {
        subs.push(sub);
        const before = sub;
        sub = (sub - 1) & x0;
        S.step("Step down to the next subset", "sub = (sub - 1) & x;", { x: x0, sub, bits: binary(sub), subs: subs.slice() }, {
          ask: ask.number(`sub = ${before} (${pb(before)}) goes into subs. What is \`sub = (sub - 1) & x\` with x = ${x0} (${pb(x0)})? Type it in decimal.`, sub, `sub − 1 = ${pb(before - 1)}: the lowest 1 of sub becomes 0 and the bits below it become 1s. The & x keeps only the bits that belong to the mask: ${pb(sub)} = ${sub}, the next smaller subset of x.`),
          note: sub ? `sub = ${sub} (${pb(sub)}): ${subs.length} of the ${total} subsets visited.` : "sub = 0, the empty subset. The loop condition sub > 0 fails, so the empty subset is added after the loop.",
          view: sv([{ label: "x (mask)", value: x0 }, { label: "sub - 1", value: before - 1 }, { label: "(sub - 1) & x", value: sub, tone: "accent" }], [["subsets so far", subs.length], ["subs", listText(subs)]])
        });
      }
      subs.push(0);
      S.step("Add the empty subset", "subs.add(0);", { x: x0, sub, bits: binary(sub), subs: subs.slice() }, {
        ask: ask.number("sub is 0, so the loop stops and `subs.add(0)` adds the empty subset. How many subsets does subs hold now?", subs.length, `Each subset keeps or drops each of the ${k} one bits of x: 2^${k} = ${total}.`),
        note: `subs = ${listText(subs)}: every subset of ${x0} exactly once, largest first. Bitmask DP walks the subsets of a mask this way: 2^${k} steps, not 2^${width}.`,
        view: sv([{ label: "x (mask)", value: x0 }, { label: "sub", value: 0 }], [["subsets", subs.length], ["subs", listText(subs)]])
      });
    }
  });

  // ------------------------------------------------------------ interval helpers
  const intervalsValidate = input => {
    for (let i = 0; i < input.intervals.length; i++) {
      const [a, b] = input.intervals[i];
      if (a > b) return { field: "intervals", message: `intervals[${i}] = [${a}, ${b}]: the start must not be after the end.` };
    }
    return null;
  };
  const span = rows => { const all = [].concat(...rows); return all.length ? { min: Math.min(...all), max: Math.max(...all) } : { min: 0, max: 10 }; };
  /** Up to four distinct intervals of the input, in input order, with the answer among them. */
  function firstChoice(rows, answer) {
    const opts = [];
    for (const r of rows) { const t = ivText(r); if (!opts.includes(t)) opts.push(t); }
    const out = opts.slice(0, 4), a = ivText(answer);
    if (!out.includes(a)) out[out.length - 1] = a;
    return out;
  }
  const sortAsk = (rows, sorted, key, word) => {
    const n = rows.length;
    if (n < 2 || firstChoice(rows, sorted[0]).length < 2) return ask.number(`\`Arrays.sort\` orders the copy by ${word}. How many intervals does it hold?`, n, n ? "Sorting cannot add or drop rows." : "The copy is empty.");
    const tie = sorted[1][key] === sorted[0][key];
    return ask.choice(`\`Arrays.sort\` orders the copy by ${word}. Which interval comes first?`, firstChoice(rows, sorted[0]), ivText(sorted[0]), `It has the smallest ${word}, ${num(sorted[0][key])}${tie ? `. Intervals with the same ${word} keep their input order, because Java sorts objects with a stable sort` : ""}.`);
  };

  // ------------------------------------------------------------ merge-intervals (LeetCode 56)
  W.engine("array", "merge-intervals", {
    title: "Merging intervals: sort by start, then extend or start a new one",
    code: `static int[][] merge(int[][] intervals) {
    int[][] byStart = intervals.clone();
    Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));
    List<int[]> merged = new ArrayList<>();
    for (int i = 0; i < byStart.length; i++) {
        int[] cur = byStart[i];
        if (!merged.isEmpty() && cur[0] <= merged.getLast()[1]) {
            int[] last = merged.getLast();
            last[1] = Math.max(last[1], cur[1]);
        } else {
            merged.add(new int[]{cur[0], cur[1]});
        }
    }
    return merged.toArray(new int[0][]);
}`,
    example: { intervals: [[5, 7], [1, 3], [8, 10], [2, 4], [7, 8], [9, 9]] },
    limits: { items: 8, abs: 99 },
    validate: intervalsValidate,
    run(input, S) {
      const intervals = input.intervals, n = intervals.length;
      const { min, max } = span(intervals);
      const byStart = intervals.slice();
      const merged = [];
      let cur = -1, sorted = false;
      const copy = rows => rows.map(r => r.slice());
      const view = facts => {
        const items = byStart.map((r, i) => ({ from: r[0], to: r[1], label: ivText(r), state: !sorted ? "plain" : i < cur ? "done" : i === cur ? "active" : "plain", tag: sorted && i < cur ? "merged in" : sorted && i === cur ? "cur" : "", tone: i === cur ? "accent" : "muted" }));
        const groups = [{ label: sorted ? "byStart, sorted by start" : "byStart, a copy in input order", items, emptyText: "no intervals" }];
        if (sorted) groups.push({ label: "merged", items: merged.map((r, i) => ({ from: r[0], to: r[1], label: ivText(r), state: "merged", tag: i === merged.length - 1 && cur < n ? "last" : "final", tone: i === merged.length - 1 && cur < n ? "accent" : "muted" })), emptyText: "empty" });
        const last = merged.length ? merged[merged.length - 1] : null;
        return {
          intervals: { name: "intervals", caption: "closed: both ends belong to the interval", min, max, groups, marks: last && cur < n ? [{ at: last[1], text: `last end ${num(last[1])}` }] : [], legend: [["plain", "not merged yet"], ["active", "cur"], ["done", "merged in"], ["merged", "a merged interval"]] },
          facts
        };
      };
      S.set({ invariant: "merged holds the union of byStart[0..i) as disjoint intervals sorted by start, with a gap between neighbours. Only the last one can still grow: every interval still to come starts at or after cur[0]." });
      S.step("Copy the intervals", "int[][] byStart = intervals.clone();", { byStart: copy(byStart) }, {
        note: n ? "clone() copies the array of rows, so sorting the copy leaves the caller's array in its order. merge never changes a row: merged gets new arrays." : "There are no intervals, so the copy is empty.",
        view: view()
      });
      byStart.sort((a, b) => a[0] - b[0]);
      sorted = true;
      S.step("Sort by start", "Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));", { byStart: copy(byStart) }, {
        ask: sortAsk(intervals, byStart, 0, "start"),
        note: n ? `Sorted by start: ${byStart.map(ivText).join(", ")}. Every interval still to come starts at or after the current one, so none can reach back to the left.` : "Nothing to sort.",
        view: view()
      });
      const OPTS = ["start a new merged interval: `merged.add(...)`", "extend the last merged interval to end at `cur[1]`", "leave the last merged interval as it is: `cur` lies inside it"];
      for (let i = 0; i < n; i++) {
        cur = i;
        const c = byStart[i];
        const last = merged.length ? merged[merged.length - 1] : null;
        const prompt = last ? `\`cur\` = ${ivText(c)}, and the last merged interval is ${ivText(last)}. What happens?` : `\`cur\` = ${ivText(c)}, and merged is empty. What happens?`;
        if (last && c[0] <= last[1]) {
          const end0 = last[1];
          last[1] = Math.max(last[1], c[1]);
          const grew = last[1] > end0;
          S.step("Extend the last interval or start a new one", "last[1] = Math.max(last[1], cur[1]);", { i, cur: c.slice(), merged: copy(merged) }, {
            ask: ask.choice(prompt, OPTS, grew ? OPTS[1] : OPTS[2], grew ? `cur starts at ${num(c[0])} <= ${num(end0)}, the last end, so the two overlap${c[0] === end0 ? `: they touch at ${num(end0)}, and closed intervals that touch share that point` : ""}. The end becomes Math.max(${num(end0)}, ${num(c[1])}) = ${num(last[1])}.` : `cur starts at ${num(c[0])} <= ${num(end0)}, so it overlaps, but it ends at ${num(c[1])} <= ${num(end0)}: Math.max keeps ${num(end0)}. Writing last[1] = cur[1] here would shrink the interval.`),
            note: grew ? `The last merged interval grows to ${ivText(last)}.` : `The last merged interval stays ${ivText(last)}: ${ivText(c)} adds no new point.`,
            view: view([["merged", merged.length]])
          });
        } else {
          merged.push([c[0], c[1]]);
          S.step("Extend the last interval or start a new one", "merged.add(new int[]{cur[0], cur[1]});", { i, cur: c.slice(), merged: copy(merged) }, {
            ask: ask.choice(prompt, OPTS, OPTS[0], last ? `cur starts at ${num(c[0])}, after the last end ${num(last[1])}: there is a gap. No later interval can close it, because they all start at ${num(c[0])} or later.` : "There is nothing to extend yet, so cur starts the first merged interval."),
            note: last ? `${ivText(c)} starts a new merged interval, and ${ivText(last)} is final: nothing still to come can reach it.` : `merged = [${ivText(c)}]. merged gets a new array, so the input row is never changed.`,
            view: view([["merged", merged.length]])
          });
        }
      }
      cur = n;
      S.step("Return the merged intervals", "return merged.toArray(new int[0][]);", { merged: copy(merged) }, {
        ask: ask.number("The loop has finished. How many intervals does `merge` return?", merged.length, merged.length ? `merged = ${merged.map(ivText).join(", ")}.` : "There were no intervals."),
        note: n ? `${n} intervals became ${merged.length}: ${merged.map(ivText).join(", ")}. The sort costs O(n log n) and the pass O(n).` : "merge returns an empty array.",
        view: view([["merged", merged.length]])
      });
    }
  });

  // ------------------------------------------------------------ interval-schedule (LeetCode 435)
  W.engine("array", "interval-schedule", {
    title: "Non-overlapping intervals: sort by end and keep greedily",
    code: `static int eraseOverlapIntervals(int[][] intervals) {
    int[][] byEnd = intervals.clone();
    Arrays.sort(byEnd, Comparator.comparingInt(iv -> iv[1]));
    int end = Integer.MIN_VALUE;
    int kept = 0, removed = 0;
    for (int i = 0; i < byEnd.length; i++) {
        if (byEnd[i][0] >= end) {
            kept++;
            end = byEnd[i][1];
        } else {
            removed++;
        }
    }
    return removed;
}`,
    example: { intervals: [[1, 4], [2, 3], [3, 5], [5, 7], [4, 8], [6, 9]] },
    limits: { items: 8, abs: 99 },
    validate: intervalsValidate,
    run(input, S) {
      const intervals = input.intervals, n = intervals.length;
      const { min, max } = span(intervals);
      const byEnd = intervals.slice();
      const fate = [];
      let cur = -1, sorted = false, end = MIN, kept = 0, removed = 0;
      const copy = rows => rows.map(r => r.slice());
      const endText = () => (end === MIN ? "Integer.MIN_VALUE" : num(end));
      const view = () => {
        const items = byEnd.map((r, i) => ({ from: r[0], to: r[1], label: ivText(r), state: fate[i] || (i === cur ? "active" : "plain"), current: i === cur, tag: fate[i] ? (fate[i] === "kept" ? "kept" : "removed") : "", tone: fate[i] === "kept" ? "ok" : fate[i] === "removed" ? "bad" : "muted" }));
        return {
          intervals: { name: "intervals", caption: "a kept interval may start exactly where the last kept one ends", min, max, groups: [{ label: sorted ? "byEnd, sorted by end" : "byEnd, a copy in input order", items, emptyText: "no intervals" }], marks: end !== MIN ? [{ at: end, text: `end ${num(end)}`, tone: "ok" }] : [], legend: [["plain", "not decided yet"], ["kept", "kept"], ["removed", "removed"]] },
          facts: [["end", endText()], ["kept", kept], ["removed", removed]]
        };
      };
      S.set({ invariant: "The kept intervals do not overlap, end is the end of the last one kept, and no choice from byEnd[0..i) keeps more intervals or ends earlier. Keeping the interval that ends first leaves the most room for the rest." });
      S.step("Copy the intervals", "int[][] byEnd = intervals.clone();", { byEnd: copy(byEnd) }, {
        note: n ? "clone() copies the array of rows, so the caller's order is kept." : "There are no intervals, so the copy is empty.",
        view: view()
      });
      byEnd.sort((a, b) => a[1] - b[1]);
      sorted = true;
      S.step("Sort by end", "Arrays.sort(byEnd, Comparator.comparingInt(iv -> iv[1]));", { byEnd: copy(byEnd) }, {
        ask: sortAsk(intervals, byEnd, 1, "end"),
        note: n ? `Sorted by end: ${byEnd.map(ivText).join(", ")}. Of all the intervals, the one that ends first frees the line soonest.` : "Nothing to sort.",
        view: view()
      });
      const START = ["`Integer.MIN_VALUE`: below every start, so the first interval is always kept", "`0`: nothing has been kept yet", "the end of the first interval"];
      S.step("Start with nothing kept", "int kept = 0, removed = 0;", { end, kept, removed }, {
        ask: ask.choice("Which value does `end`, the end of the last kept interval, start with?", START, START[0], "Nothing has been kept, so end must not block any start, even a negative one. Integer.MIN_VALUE is below every int."),
        note: "end = Integer.MIN_VALUE, kept = 0 and removed = 0.",
        view: view()
      });
      const OPTS = ["keep it: `kept++` and `end` moves to its end", "remove it: `removed++`"];
      for (let i = 0; i < n; i++) {
        cur = i;
        const r = byEnd[i];
        const prompt = `${ivText(r)} starts at ${num(r[0])}, and end = ${endText()}. What happens?`;
        if (r[0] >= end) {
          const was = endText();
          kept++;
          end = r[1];
          fate[i] = "kept";
          S.step("Keep or remove the next interval", "end = byEnd[i][1];", { i, end, kept, removed }, {
            ask: ask.choice(prompt, OPTS, OPTS[0], `${num(r[0])} >= ${was}: it starts at or after the last kept end, so it overlaps nothing kept. Among the rest it ends first, so keeping it is never worse.`),
            note: `${ivText(r)} is kept: end = ${num(end)} and kept = ${kept}.`,
            view: view()
          });
        } else {
          removed++;
          fate[i] = "removed";
          S.step("Keep or remove the next interval", "removed++;", { i, end, kept, removed }, {
            ask: ask.choice(prompt, OPTS, OPTS[1], `${num(r[0])} < ${num(end)}: it overlaps the last kept interval, which ends no later than it does (the list is sorted by end). Removing this one leaves at least as much room.`),
            note: `${ivText(r)} is removed: removed = ${removed}.`,
            view: view()
          });
        }
      }
      cur = n;
      S.step("Return the number removed", "return removed;", { end, kept, removed }, {
        ask: ask.number("The loop has finished. What does `eraseOverlapIntervals` return?", removed, `${kept} intervals are kept, so ${n} − ${kept} = ${removed} are removed.`),
        note: `${removed} ${removed === 1 ? "removal is" : "removals are"} the fewest possible: the greedy choice keeps ${kept}, the most that can stay. O(n log n) for the sort, O(n) for the pass.`,
        view: view()
      });
    }
  });

  // ------------------------------------------------------------ jump-reach (LeetCode 55 and 45)
  W.engine("array", "jump-reach", {
    title: "Jump game: the farthest reach and the levels of the fewest jumps",
    code: `static int jump(int[] nums) {
    int jumps = 0, end = 0, reach = 0;
    for (int i = 0; i < nums.length - 1; i++) {
        reach = Math.max(reach, i + nums[i]);
        if (i == end) {
            if (reach == end) {
                return -1;
            }
            jumps++;
            end = reach;
        }
    }
    return jumps;
}`,
    example: { nums: [2, 3, 1, 1, 2, 0, 1] },
    limits: { len: 12, abs: 20 },
    validate: input => {
      if (!input.nums.length) return { field: "nums", message: "nums needs at least one value: the start is also an index." };
      const i = input.nums.findIndex(v => v < 0);
      return i >= 0 ? { field: "nums", message: `nums[${i}] = ${input.nums[i]}: a jump length cannot be negative.` } : null;
    },
    run(input, S) {
      const nums = input.nums, n = nums.length;
      let jumps = 0, end = 0, reach = 0, levelStart = 0;
      const view = i => {
        const regions = [region(levelStart, Math.min(end, n - 1), `level ${jumps}: ${jumps} ${jumps === 1 ? "jump" : "jumps"}`, "hatch")];
        if (reach > end && end + 1 <= n - 1) regions.push(region(end + 1, Math.min(reach, n - 1), "next level so far", "dots"));
        const below = [];
        if (i != null) for (let k = 0; k <= i; k++) below.push({ at: k, text: String(k + nums[k]), tone: k + nums[k] === reach ? "ok" : "muted" });
        const ptr = i == null ? {} : { i };
        ptr.end = Math.min(end, n - 1);
        ptr.reach = Math.min(reach, n - 1);
        return {
          strips: [strip("nums", nums, { ptr, kinds: { i: "a", end: "b", reach: "d" }, regions, extra: { below, belowLabel: "Under each index read so far: i + nums[i], the farthest index one jump from it can reach." } })],
          facts: [["jumps", jumps], ["end", end], ["reach", reach + (reach > n - 1 ? " (past the last index)" : "")]]
        };
      };
      S.set({ invariant: "Indices 0..end are exactly the ones reachable in at most `jumps` jumps, and reach is the farthest index that one more jump can reach from the indices read so far. When i reaches end, its whole level has been read, so one more jump is needed and the next level ends at reach." });
      S.step("Start at index 0", "int jumps = 0, end = 0, reach = 0;", { jumps, end, reach }, {
        note: n > 1 ? `Level 0 is index 0 alone: standing there takes no jump. The loop reads every index except the last one, ${n - 1}, because no jump has to start at the goal.` : "There is only one index, so the goal is reached with 0 jumps and the loop never runs.",
        view: view(null)
      });
      const OPTS = ["`jumps++` and `end = reach`: the next level ends at reach", "`return -1`: reach did not get past end"];
      for (let i = 0; i < n - 1; i++) {
        const before = reach;
        reach = Math.max(reach, i + nums[i]);
        S.step("Extend the reach", "reach = Math.max(reach, i + nums[i]);", { i, reach, end, jumps }, {
          ask: ask.number(`i = ${i} and \`nums[${i}]\` = ${nums[i]}. What is \`reach\` after \`reach = Math.max(reach, i + nums[i])\`?`, reach, `i + nums[i] = ${i} + ${nums[i]} = ${i + nums[i]}, and reach was ${before}: the larger is ${reach}.`),
          note: i + nums[i] > before ? `One jump from index ${i} reaches index ${i + nums[i]}, farther than before: reach = ${reach}.` : `One jump from index ${i} reaches only index ${i + nums[i]}, not past ${before}: reach stays ${reach}.`,
          view: view(i)
        });
        if (i === end) {
          const prompt = `i = end = ${end}: all of level ${jumps} has been read, and reach = ${reach}. What happens?`;
          if (reach === end) {
            S.step("Close the level with one more jump", "return -1;", { i, reach, end, jumps }, {
              ask: ask.choice(prompt, OPTS, OPTS[1], `No index from 0 to ${end} jumps past ${end}, so index ${end + 1} and everything after it can never be reached.`),
              note: `The last index, ${n - 1}, cannot be reached, so Jump Game (LeetCode 55) would answer false. This version returns −1.`,
              mark: { tone: "warn", label: "Stuck", text: `reach = end = ${end}: no jump leaves indices 0 to ${end}.` },
              view: view(i)
            });
            return;
          }
          const old = end;
          jumps++;
          end = reach;
          levelStart = old + 1;
          S.step("Close the level with one more jump", "end = reach;", { i, reach, end, jumps }, {
            ask: ask.choice(prompt, OPTS, OPTS[0], `The level has been read, and the farthest any of its indices reaches is ${reach} > ${old}. One more jump reaches every index up to ${reach}, so the next level is ${old + 1} to ${Math.min(reach, n - 1)}.`),
            note: `jumps = ${jumps}: indices ${old + 1} to ${Math.min(end, n - 1)} need exactly ${jumps} ${jumps === 1 ? "jump" : "jumps"}.${end >= n - 1 ? ` That level includes the last index, ${n - 1}.` : ""}`,
            view: view(i)
          });
        }
      }
      S.step("Return the number of jumps", "return jumps;", { reach, end, jumps }, {
        ask: ask.number(`${n > 1 ? `The loop stops before the last index, ${n - 1}.` : "The loop never ran."} What does \`jump\` return?`, jumps, n > 1 ? `The last index lies in level ${jumps}, so ${jumps} ${jumps === 1 ? "jump is" : "jumps are"} enough, and no fewer can do.` : "Standing on the only index needs no jump."),
        note: n > 1 ? `${jumps} ${jumps === 1 ? "jump" : "jumps"}. Like BFS on the indices, but each level is a range, so the scan is O(n) with O(1) memory. Jump Game (LeetCode 55) would answer true.` : "0 jumps: the start is the goal.",
        view: view(null)
      });
    }
  });

  // ------------------------------------------------------------ kmp-prefix (LeetCode 28 and 1392)
  W.engine("array", "kmp-prefix", {
    title: "The KMP prefix function and its fallback chain",
    code: `static int[] prefixFunction(String s) {
    int[] pi = new int[s.length()];
    int k = 0;
    for (int i = 1; i < s.length(); i++) {
        while (k > 0 && s.charAt(i) != s.charAt(k)) {
            k = pi[k - 1];
        }
        if (s.charAt(i) == s.charAt(k)) {
            k++;
        }
        pi[i] = k;
    }
    return pi;
}`,
    example: { s: "abacabab" },
    limits: { str: 14 },
    validate: input => asciiOnly("s", input.s),
    run(input, S) {
      const s = input.s, n = s.length, chars = s.split("");
      const pi = new Array(n).fill(0);
      const view = (i, k, o) => {
        o = o || {};
        const regions = [];
        if (o.match > 0) {
          regions.push(region(0, o.match - 1, "prefix", "hatch"));
          regions.push(region(o.end - o.match + 1, o.end, "the same characters", "dots"));
        }
        const ptr = {};
        if (i != null) ptr.i = i;
        if (k != null && k < n) ptr.k = k;
        return {
          strips: [
            strip("s", chars, { ptr, kinds: { i: "a", k: "b" }, regions, extra: { emptyText: "s is empty." } }),
            strip("pi", pi, { ptr: i != null ? { i } : {}, marks: o.piMarks || [], extra: { caption: "pi[i]: the longest proper prefix of s[0..i] that is also its suffix", emptyText: "pi is empty." } })
          ],
          facts: [["k", k == null ? "-" : k]]
        };
      };
      S.set({ invariant: "Before s[i] is compared, k is the length of the longest proper prefix of s that also ends at s[i − 1]: s[0..k) equals s[i − k..i). On a mismatch the next candidate is the longest such prefix of s[0..k) itself, pi[k − 1], so k falls back along that chain." });
      let k = 0;
      S.step("Start with k = 0", "int k = 0;", { k, pi: pi.slice() }, {
        note: n ? "pi[0] = 0: one character has no proper prefix that is also a suffix. The loop starts at i = 1 with k = 0." : "s is empty, so pi is empty and the loop never runs.",
        view: view(null, n ? 0 : null)
      });
      for (let i = 1; i < n; i++) {
        while (k > 0 && s[i] !== s[k]) {
          const old = k;
          k = pi[k - 1];
          S.step("Fall back along the chain", "k = pi[k - 1];", { i, k, pi: pi.slice() }, {
            ask: ask.number(`i = ${i}: s[${i}] = ${quote(s[i])} and s[k] = s[${old}] = ${quote(s[old])} differ, and k = ${old} > 0. What is k after \`k = pi[k - 1]\`?`, k, `pi[${old - 1}] = ${k}: the longest proper prefix of s[0..${old - 1}] that is also its suffix. Any shorter match that still ends at s[${i - 1}] has to be one of these, so the next try is length ${k}.`),
            note: k ? `The prefix of length ${k}, "${s.slice(0, k)}", also ends at s[${i - 1}]. Next, s[${i}] is compared with s[${k}].` : "k = 0: no shorter match is left. Next, s[i] is compared with s[0].",
            view: view(i, k, { match: k, end: i - 1, piMarks: [{ at: old - 1, text: "read", tone: "accent" }] })
          });
        }
        const k0 = k, matched = s[i] === s[k];
        if (matched) k++;
        pi[i] = k;
        S.step("Extend the match and set pi[i]", "pi[i] = k;", { i, k, pi: pi.slice() }, {
          ask: ask.number(`i = ${i}: s[${i}] = ${quote(s[i])} and s[k] = s[${k0}] = ${quote(s[k0])}, with k = ${k0}. What is pi[${i}]?`, k, matched ? `They match, so the match grows by one: k = ${k0} + 1 = ${k}.` : `They differ and k is already 0, so no proper prefix ends at s[${i}]: pi[${i}] = 0.`),
          note: k ? `pi[${i}] = ${k}: "${s.slice(0, k)}" is both a prefix of s and the suffix of s[0..${i}].` : `pi[${i}] = 0: no proper prefix of s[0..${i}] is also its suffix.`,
          view: view(i, k, { match: k, end: i })
        });
      }
      const last = n ? pi[n - 1] : 0;
      S.step("Return pi", "return pi;", { k, pi: pi.slice() }, {
        ask: n ? ask.number(`The loop has finished. What is pi[${n - 1}], the length of the longest proper prefix of s that is also its suffix?`, last, `The last value pi[${n - 1}] = ${last} measures the whole string.`) : ask.number("s is empty. How many values does pi hold?", 0, "pi has one value per character of s."),
        note: n ? `pi = ${listText(pi)}. LeetCode 1392 returns s.substring(0, pi[n − 1]) = "${s.slice(0, last)}". The loop is O(n): k grows by at most 1 per character, and every fallback makes it smaller.` : "pi = [].",
        view: view(null, null, { match: last, end: n - 1 })
      });
    }
  });

  // ------------------------------------------------------------ reservoir (LeetCode 382)
  W.engine("array", "reservoir", {
    title: "Reservoir sampling: keep one item with fair odds",
    code: `static int pick(int[] nums, int[] draws) {
    int sample = 0;
    for (int i = 0; i < nums.length; i++) {
        int j = draws[i];    // stands for rand.nextInt(i + 1): 0 to i, each with chance 1 / (i + 1)
        if (j == 0) {
            sample = nums[i];
        }
    }
    return sample;
}`,
    example: { nums: [4, 7, 1, 9, 3], draws: [0, 1, 0, 2, 3] },
    limits: { len: 10, abs: 999 },
    validate: input => {
      const n = input.nums.length;
      if (!n) return { field: "nums", message: "nums needs at least one value." };
      if (input.draws.length !== n) return { field: "draws", message: `draws needs one draw per value of nums: ${n} of them.` };
      for (let i = 0; i < n; i++) if (!(input.draws[i] >= 0 && input.draws[i] <= i)) return { field: "draws", message: `draws[${i}] = ${input.draws[i]}: it stands for rand.nextInt(${i + 1}), so it must be from 0 to ${i}.` };
      return null;
    },
    run(input, S) {
      const nums = input.nums, draws = input.draws, n = nums.length;
      let from = -1;
      const view = (seen, done) => {
        const below = [];
        for (let t = 0; t < seen; t++) below.push({ at: t, text: `1/${seen}`, tone: t === from ? "ok" : "muted" });
        const i = seen && !done ? seen - 1 : null;
        return {
          strips: [
            strip("nums", nums, { ptr: i == null ? {} : { i }, regions: seen ? [region(0, seen - 1, "seen", "hatch")] : [], marks: from >= 0 ? [{ at: from, text: "sample", tone: "ok" }] : [], extra: { below, belowLabel: "Under each value seen: the chance that it is the sample now." } }),
            strip("draws", draws, { ptr: i == null ? {} : { i }, marks: i == null ? [] : [{ at: i, text: draws[i] === 0 ? "j = 0" : `j = ${draws[i]}`, tone: draws[i] === 0 ? "ok" : "muted" }], extra: { caption: "draws[i] stands for rand.nextInt(i + 1)" } })
          ],
          facts: [["sample", from >= 0 ? num(nums[from]) : "none yet"], ["values seen", seen]]
        };
      };
      S.set({ invariant: "After the draw for index i, each of nums[0..i] is the sample with chance 1 / (i + 1): the newest directly, and an older one only if it was picked and then survived every later draw." });
      let sample = 0;
      S.step("Start with no sample", "int sample = 0;", { sample }, {
        note: "sample = 0 is only a placeholder: the first draw, rand.nextInt(1), can only be 0, so nums[0] always replaces it. The loop never needs to know n in advance, which is why this works on a stream.",
        view: view(0)
      });
      for (let i = 0; i < n; i++) {
        const j = draws[i], old = sample;
        const prompt = `i = ${i}: \`nums[${i}]\` = ${num(nums[i])}, and the draw is j = ${j}, a whole number from 0 to ${i}. What is \`sample\` after this step?`;
        if (j !== 0) {
          S.step("Draw j and replace the sample when j == 0", "if (j == 0) {", { i, j, sample }, {
            ask: ask.number(prompt, sample, `j = ${j} is not 0, which happens with chance ${i}/${i + 1}, so the sample stays ${num(old)}.`),
            note: `The sample stays ${num(sample)}. It survives this draw with chance ${i}/${i + 1}, which brings its overall chance down to 1/${i + 1}, the same as every other value seen.`,
            view: view(i + 1)
          });
        } else {
          sample = nums[i];
          from = i;
          S.step("Draw j and replace the sample when j == 0", "sample = nums[i];", { i, j, sample }, {
            ask: ask.number(prompt, sample, i ? `j == 0, which happens with chance 1/${i + 1}, so nums[${i}] = ${num(nums[i])} replaces the sample.` : "rand.nextInt(1) is always 0, so the first value is always taken."),
            note: i ? `nums[${i}] = ${num(nums[i])} is the sample now, with chance 1/${i + 1}, as fair as it should be.` : `sample = nums[0] = ${num(nums[0])}: with one value seen, it is the sample for certain.`,
            view: view(i + 1)
          });
        }
      }
      S.step("Return the sample", "return sample;", { sample }, {
        ask: ask.number("Every value has been seen. What does `pick` return?", sample, `The last replacement was at index ${from}.`),
        note: `pick returns ${num(sample)}. Over all possible draws each of the ${n} values comes back with chance 1/${n}, using O(1) memory and one pass.`,
        view: view(n, true)
      });
    }
  });

  // ------------------------------------------------------------ sieve (LeetCode 204)
  W.engine("array", "sieve", {
    title: "The sieve of Eratosthenes: cross out multiples from p × p",
    code: `static List<Integer> primesBelow(int n) {
    boolean[] composite = new boolean[n];
    for (int p = 2; p * p < n; p++) {
        if (composite[p]) {
            continue;
        }
        for (int m = p * p; m < n; m += p) {
            composite[m] = true;
        }
    }
    List<Integer> primes = new ArrayList<>();
    for (int p = 2; p < n; p++) {
        if (!composite[p]) {
            primes.add(p);
        }
    }
    return primes;
}`,
    example: { n: 30 },
    limits: { abs: 120 },
    validate: input => (input.n < 2 || input.n > 120 ? { field: "n", message: "n must be from 2 to 120, so that the grid stays readable." } : null),
    run(input, S) {
      const n = input.n;
      const composite = new Array(n).fill(false);
      const crossedList = () => composite.map((c, t) => (c ? t : -1)).filter(t => t >= 0);
      const crossed = () => enc.set(crossedList());
      let shown = new Set(), finished = false;
      const view = o => {
        o = o || {};
        const fresh = new Set(crossedList().filter(t => !shown.has(t)));
        shown = new Set(crossedList());
        const rows = [], cells = [];
        for (let r = 0; r * 10 < n; r++) {
          const row = [], crow = [];
          for (let c = 0; c < 10 && r * 10 + c < n; c++) {
            const t = r * 10 + c;
            let cell = {};
            if (t < 2) cell = { muted: true };
            else if (composite[t]) cell = { shade: "cross", strike: true, tone: fresh.has(t) ? "accent" : null };
            else if (finished || (o.p != null && t <= o.p && !composite[o.p]) || (o.p != null && t < o.p)) cell = { shade: "solid" };
            if (t === o.p) cell = Object.assign({}, cell, { ring: true, sub: "p" });
            if (t === o.m) cell = Object.assign({}, cell, { sub: "m" });
            row.push(t);
            crow.push(cell);
          }
          rows.push(row);
          cells.push(crow);
        }
        const primesSoFar = [];
        for (let t = 2; t < n; t++) if (!composite[t] && (finished || (o.p != null && (t < o.p || (t === o.p && !composite[o.p]))))) primesSoFar.push(t);
        const list = crossedList();
        return {
          matrix: {
            name: `0 to ${n - 1}`, caption: "ten numbers per row", rows, cells, noLabels: true,
            legend: [["cross", "crossed out: composite[k] is true"], ["solid", "known to be prime"], ["ring", "p"], ["plain", "not decided yet (0 and 1 are never prime)"]],
            describe: `Crossed out: ${list.length ? list.join(", ") : "none"}. Known primes: ${primesSoFar.length ? primesSoFar.join(", ") : "none yet"}.${o.p != null ? ` p = ${o.p}.` : ""}${o.m != null ? ` m = ${o.m}.` : ""}`
          },
          facts: [["p", o.p == null ? "-" : o.p], ["crossed out", list.length], ["new this step", fresh.size]].concat(o.facts || [])
        };
      };
      S.set({ invariant: "When the outer loop reaches p, every composite number below n with a prime factor smaller than p is crossed out. So if p is not crossed out, it is prime, and its multiples below p × p are crossed out already." });
      S.step("Start with nothing crossed out", "boolean[] composite = new boolean[n];", { composite: crossed() }, {
        note: `composite has n = ${n} slots, 0 to ${n - 1}, all false. 0 and 1 are not prime; the method simply never counts them.`,
        view: view({})
      });
      const firstAsk = p => ask.number(`The outer loop moves to p = ${p}. Which number does it cross out first? Type 0 if it crosses out nothing.`, composite[p] ? 0 : p * p, composite[p] ? `${p} is crossed out, so it is composite: \`continue\` skips it. Every multiple of ${p} is a multiple of a smaller prime and is crossed out already.` : p === 2 ? "2 is not crossed out, so it is prime. m starts at p × p = 4: the only smaller multiple, 2 × 1, is 2 itself." : `${p} is not crossed out, so it is prime. m starts at p × p = ${p * p}: every smaller multiple ${p} × q with q < ${p} has a prime factor smaller than ${p} and is crossed out already.`);
      let p;
      for (p = 2; p * p < n; p++) {
        if (composite[p]) {
          S.step("Skip a number that is crossed out", "continue;", { p, composite: crossed() }, {
            ask: firstAsk(p),
            note: `${p} is skipped: it is composite, and its multiples are handled by its prime factors.`,
            view: view({ p })
          });
          continue;
        }
        const a = firstAsk(p);
        for (let m = p * p; m < n; m += p) {
          composite[m] = true;
          if (m === p * p) S.step("Cross out the multiples of p from p * p", ["composite[m] = true;", 1], { p, m, composite: crossed() }, {
            ask: a,
            note: m + p >= n ? `${m} is crossed out, and it is the only multiple of ${p} from ${p * p} below n = ${n}.` : `${m} = ${p} × ${p} is crossed out. Next, m goes up by p = ${p} at a time.`,
            view: view({ p, m })
          });
          if (m !== p * p && m + p >= n) S.step("Cross out the multiples of p from p * p", ["composite[m] = true;", 1], { p, m, composite: crossed() }, {
            ask: ask.number(`p = ${p} crosses out every ${p === 2 ? "second" : p === 3 ? "third" : `${p}th`} number from ${p * p} while m < n = ${n}. Which is the last number it crosses out?`, m, `The largest multiple of ${p} below ${n} is ${m}; the next one, ${m + p}, is not below n.`),
            note: `p = ${p} has crossed out ${Math.floor((m - p * p) / p) + 1} numbers, ${p * p} to ${m}${p > 2 ? ", some of them crossed out before by a smaller prime" : ""}.`,
            view: view({ p, m })
          });
        }
      }
      const stopP = p;
      finished = true;
      const STOP = ["no: every composite k < n has a prime factor q with q × q <= k, so q was handled", "yes: the primes above the last p still have multiples to cross out"];
      const primes = [];
      S.step("Stop once p * p >= n", "List<Integer> primes = new ArrayList<>();", { composite: crossed(), primes: [] }, {
        ask: ask.choice(`p = ${stopP} and ${stopP} × ${stopP} = ${stopP * stopP} >= n = ${n}, so the outer loop ends. Is any composite number below n still not crossed out?`, STOP, STOP[0], `A composite k = a × b with a <= b has a × a <= k < n, so its smallest prime factor q also has q × q < n, and the loop crossed out k when it handled q.`),
        note: "Every number from 2 that is not crossed out is prime. The second loop collects them.",
        view: view({ facts: [["stopped at", `p = ${stopP}`]] })
      });
      for (let t = 2; t < n; t++) if (!composite[t]) primes.push(t);
      S.step("Collect the primes", "return primes;", { composite: crossed(), primes: primes.slice() }, {
        ask: ask.number(`The second loop collects every number from 2 to ${n - 1} that is not crossed out. How many primes are below ${n}?`, primes.length, `primes = ${listText(primes)}.`),
        note: `${primes.length} primes below ${n}: ${primes.join(", ")}. LeetCode 204 returns this count. The sieve costs O(n log log n) time and O(n) memory.`,
        view: view({ facts: [["primes", primes.length]] })
      });
    }
  });

  // ------------------------------------------------------------ paren-range (LeetCode 678)
  W.engine("array", "paren-range", {
    title: "Valid parenthesis string: the range of open counts",
    code: `static boolean checkValidString(String s) {
    int lo = 0, hi = 0;
    for (int i = 0; i < s.length(); i++) {
        char c = s.charAt(i);
        if (c == '(') {
            lo++;
            hi++;
        } else if (c == ')') {
            lo--;
            hi--;
        } else {
            lo--;
            hi++;
        }
        if (hi < 0) {
            return false;
        }
        lo = Math.max(lo, 0);
    }
    return lo == 0;
}`,
    example: { s: "(*)*)(*" },
    limits: { str: 14 },
    chars: ["c"],
    validate: input => (/[^()*]/.test(input.s) ? { field: "s", message: "s may contain only the characters ( ) and *." } : null),
    run(input, S) {
      const s = input.s, n = s.length, chars = s.split("");
      const view = (i, lo, hi) => ({
        strips: [strip("s", chars, { ptr: i == null ? {} : { i }, regions: i == null ? [] : [region(0, i, "read", "hatch")], extra: { emptyText: "s is empty." } })],
        line: { name: "open count", caption: "the numbers of unclosed '(' that some choice for the stars reaches", min: Math.min(0, lo), max: Math.max(n, 1), pointers: [{ name: "lo", at: lo, kind: "a" }, { name: "hi", at: hi, kind: "b" }], regions: hi >= 0 && hi >= lo ? [{ from: Math.max(lo, 0), to: hi, label: "reachable", shade: "hatch" }] : [] },
        facts: [["lo", lo], ["hi", hi]]
      });
      const range = (a, b) => `[lo, hi] = [${num(a)}, ${num(b)}]`;
      const FAIL = "`return false`: more ')' than any choice of stars can close";
      /** Three range options at most (the right one among them) and the early return, in a fixed order. */
      const rangeAsk = (i, c, lo0, hi0) => {
        const rlo = c === "(" ? lo0 + 1 : lo0 - 1, rhi = c === ")" ? hi0 - 1 : hi0 + 1;
        const failed = rhi < 0;
        const cand = [];
        const add = (a, b) => { if (b >= 0 && a <= b && !cand.some(x => x[0] === a && x[1] === b)) cand.push([a, b]); };
        if (!failed) add(Math.max(rlo, 0), rhi);
        if (rlo < 0) add(rlo, rhi);
        if (c === "*") { add(lo0, hi0); add(Math.max(lo0 - 1, 0), hi0); add(lo0, hi0 + 1); }
        else if (c === "(") { add(lo0, hi0 + 1); add(lo0, hi0); }
        else { add(Math.max(lo0 - 1, 0), hi0); add(lo0, hi0); add(0, 0); }
        const opts = cand.slice(0, 3).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => range(x[0], x[1])).concat([FAIL]);
        const answer = failed ? FAIL : range(Math.max(rlo, 0), rhi);
        const what = c === "(" ? "'(' opens one more, so both ends go up by 1" : c === ")" ? "')' closes one, so both ends go down by 1" : "'*' may be ')', nothing or '(', so lo goes down by 1 and hi up by 1";
        const why = failed ? `${what}: hi = ${rhi} < 0. Even if every star so far were '(', too many ')' have come, so the string can never be balanced.` : `${what}: [${num(rlo)}, ${num(rhi)}]${rlo < 0 ? `, and lo = Math.max(${num(rlo)}, 0) = 0, because an open count below 0 is not a valid prefix` : ""}.`;
        return ask.choice(`i = ${i}: c = ${quote(c)}, and the range was [${num(lo0)}, ${num(hi0)}]. What happens?`, opts, answer, why);
      };
      S.set({ invariant: "After each character, the open counts that some choice for the stars read so far can reach, without the count ever going below 0, are exactly the whole numbers from lo to hi." });
      let lo = 0, hi = 0;
      S.step("Start with no open brackets", "int lo = 0, hi = 0;", { lo, hi }, {
        note: n ? "Before any character, the only possible open count is 0: [lo, hi] = [0, 0]." : "s is empty, so the loop never runs, and the empty string is balanced.",
        view: view(null, lo, hi)
      });
      for (let i = 0; i < n; i++) {
        const c = s[i], lo0 = lo, hi0 = hi;
        if (c === "(") { lo++; hi++; }
        else if (c === ")") { lo--; hi--; }
        else { lo--; hi++; }
        if (hi < 0) {
          S.step("Update the range of open counts", "return false;", { i, c, lo, hi }, {
            ask: rangeAsk(i, c, lo0, hi0),
            note: `hi = ${hi}: the string fails at index ${i}, before the rest is read.`,
            mark: { tone: "bad", label: "Too many ')'", text: `No choice of stars keeps the open count at 0 or more after s[${i}].` },
            view: view(i, lo, hi)
          });
          return;
        }
        const raw = lo;
        lo = Math.max(lo, 0);
        S.step("Update the range of open counts", "lo = Math.max(lo, 0);", { i, c, lo, hi }, {
          ask: rangeAsk(i, c, lo0, hi0),
          note: `[lo, hi] = [${lo}, ${hi}]${raw < 0 ? `: lo would be ${num(raw)}, but a count below 0 means a ')' with nothing to close, so those choices are dropped` : ""}.`,
          view: view(i, lo, hi)
        });
      }
      const RET = ["`true`: some choice of stars closes every '('", "`false`: some '(' can never be closed"];
      S.step("Check that 0 open is reachable", "return lo == 0;", { lo, hi }, {
        ask: ask.choice(`The whole string is read: [lo, hi] = [${lo}, ${hi}]. What does \`checkValidString\` return?`, RET, lo === 0 ? RET[0] : RET[1], lo === 0 ? "lo == 0: 0 is in the range, so some choice leaves no '(' open." : `lo = ${lo} > 0: every choice leaves at least ${lo} '(' open.`),
        note: `checkValidString returns ${lo === 0}. One pass and two counters: O(n) time and O(1) memory, instead of trying 3^stars choices.`,
        view: view(null, lo, hi)
      });
    }
  });

  // ------------------------------------------------------------ atoi (LeetCode 8)
  W.engine("array", "atoi", {
    title: "String to integer with the overflow check first",
    code: `static int myAtoi(String s) {
    int n = s.length(), i = 0;
    while (i < n && s.charAt(i) == ' ') {
        i++;
    }
    int sign = 1;
    if (i < n && (s.charAt(i) == '+' || s.charAt(i) == '-')) {
        if (s.charAt(i) == '-') {
            sign = -1;
        }
        i++;
    }
    int result = 0;
    while (i < n && s.charAt(i) >= '0' && s.charAt(i) <= '9') {
        int digit = s.charAt(i) - '0';
        if (result > Integer.MAX_VALUE / 10
                || (result == Integer.MAX_VALUE / 10 && digit > Integer.MAX_VALUE % 10)) {
            return sign == 1 ? Integer.MAX_VALUE : Integer.MIN_VALUE;
        }
        result = result * 10 + digit;
        i++;
    }
    return sign * result;
}`,
    example: { s: "  -42x7" },
    limits: { str: 20 },
    validate: input => asciiOnly("s", input.s),
    run(input, S) {
      const s = input.s, n = s.length, chars = s.split("");
      const MAXV = 2147483647, TOP = W.idiv(MAXV, 10), LAST = MAXV % 10;
      let i = 0, sign = 1, result = 0, spaces = 0, signAt = -1, digitsFrom = -1, digitsTo = -1, stopped = false;
      const view = facts => {
        const regions = [];
        if (spaces) regions.push(region(0, spaces - 1, "spaces", "plain"));
        if (signAt >= 0) regions.push(region(signAt, signAt, "sign", "dots"));
        if (digitsFrom >= 0 && digitsTo >= digitsFrom) regions.push(region(digitsFrom, digitsTo, "digits", "hatch"));
        if (stopped && i < n) regions.push(region(i, n - 1, "not read", "cross"));
        return { strips: [strip("s", chars, { ptr: { i }, regions, extra: { emptyText: "s is empty." } })], facts: [["sign", sign], ["result", result]].concat(facts || []) };
      };
      S.set({ invariant: "s[0..i) has been read. result is the value of the digits read so far, and result <= Integer.MAX_VALUE: each new digit is checked before the multiplication that could overflow." });
      S.step("Start at index 0", "int n = s.length(), i = 0;", { i }, {
        note: n ? `s has ${n} characters. Shown as a cell, a space is a dot.` : "s is empty: every loop stops at once and the method returns 0.",
        view: view()
      });
      while (i < n && s[i] === " ") i++;
      spaces = i;
      S.step("Skip the leading spaces", "int sign = 1;", { i }, {
        ask: ask.number("The first loop skips spaces. Which index does i stop at?", i, i ? `s starts with ${i} ${i === 1 ? "space" : "spaces"}, so i stops at ${i}${i < n ? `, on ${quote(s[i])}` : ", the end of s"}.` : `s[0] = ${n ? quote(s[0]) : "nothing"} is not a space, so i stays 0.`),
        note: i ? `${i} leading ${i === 1 ? "space is" : "spaces are"} skipped. Only ' ' is skipped: a tab or a letter stops the loop.` : "There is no leading space.",
        view: view()
      });
      const signText = i < n ? `s[${i}] = ${quote(s[i])}` : "the string has ended";
      const at = i;
      if (i < n && (s[i] === "+" || s[i] === "-")) {
        if (s[i] === "-") sign = -1;
        signAt = i;
        i++;
      }
      S.step("Read at most one sign", "int result = 0;", { i, sign }, {
        ask: ask.number(`i = ${at} and ${signText}. What is \`sign\` after the sign check?`, sign, signAt >= 0 ? (sign < 0 ? "A '-' sets sign = −1, and i moves past it." : "A '+' leaves sign = 1, and i moves past it.") : "There is no sign here, so sign stays 1 and i does not move."),
        note: signAt >= 0 ? `sign = ${num(sign)}, and i = ${i}. A second sign would not be read: "+-12" gives 0.` : `sign = 1. i stays at ${i}.`,
        view: view()
      });
      const OPTS = ["it fits: `result = result * 10 + digit`", "it would overflow: return `Integer.MAX_VALUE` or `Integer.MIN_VALUE`"];
      while (i < n && s[i] >= "0" && s[i] <= "9") {
        const digit = s.charCodeAt(i) - 48;
        if (digitsFrom < 0) digitsFrom = i;
        const near = result >= 100000000;
        const prompt = `s[${i}] = ${quote(s[i])}, so digit = ${digit}, and result = ${result}. Integer.MAX_VALUE / 10 = ${TOP} and Integer.MAX_VALUE % 10 = ${LAST}. What happens?`;
        if (result > TOP || (result === TOP && digit > LAST)) {
          const clamp = sign === 1 ? MAXV : -MAXV - 1;
          S.step("Check for overflow, then add the digit", "return sign == 1 ? Integer.MAX_VALUE : Integer.MIN_VALUE;", { i, sign, digit, result }, {
            ask: ask.choice(prompt, OPTS, OPTS[1], result > TOP ? `${result} > ${TOP}, so result * 10 alone would pass Integer.MAX_VALUE.` : `result = ${TOP} and digit = ${digit} > ${LAST}, so result * 10 + digit would be ${TOP}${digit} > ${MAXV}.`),
            note: `The method clamps and returns ${sign === 1 ? "Integer.MAX_VALUE" : "Integer.MIN_VALUE"} = ${num(clamp)}. Testing after the multiplication would be too late: the int would already have wrapped around to a negative number.`,
            mark: { tone: "warn", label: "Overflow caught before it happens", text: `result * 10 + digit does not fit in an int, so nothing is multiplied.` },
            view: view([["returns", num(clamp)]])
          });
          return;
        }
        const r0 = result;
        result = result * 10 + digit;
        i++;
        digitsTo = i - 1;
        S.step("Check for overflow, then add the digit", ["i++;", 3], { i, sign, digit, result }, {
          ask: near ? ask.choice(prompt, OPTS, OPTS[0], r0 < TOP ? `${r0} < ${TOP}, so result * 10 + digit <= ${TOP - 1} × 10 + 9 < Integer.MAX_VALUE: it fits.` : `result = ${TOP} and digit = ${digit} <= ${LAST}, so result * 10 + digit = ${result} <= Integer.MAX_VALUE: it fits, just.`)
            : ask.number(`s[${i - 1}] = ${quote(s[i - 1])}, so digit = ${digit}, and result = ${r0}. What is \`result\` after this step?`, result, `result * 10 + digit = ${r0} × 10 + ${digit} = ${result}. It is far below Integer.MAX_VALUE / 10 = ${TOP}, so the check passes.`),
          note: `result = ${result}, and i moves to ${i}.`,
          view: view()
        });
      }
      stopped = true;
      const ret = sign * result;
      S.step("Return sign * result", "return sign * result;", { i, sign, result }, {
        ask: ask.number(`${i < n ? `s[${i}] = ${quote(s[i])} is not a digit, so the loop stops.` : "The string has ended."} What does \`myAtoi\` return?`, ret, `sign × result = ${sign} × ${result} = ${num(ret)}${result === 0 && digitsFrom < 0 ? ": no digit was read" : ""}.`),
        note: `myAtoi returns ${num(ret)}. sign × result cannot overflow: result <= Integer.MAX_VALUE, and −Integer.MAX_VALUE is a valid int.${i < n ? ` The rest, "${s.slice(i)}", is ignored.` : ""}`,
        view: view([["returns", num(ret)]])
      });
    }
  });

  // ------------------------------------------------------------ expand-centre (LeetCode 5)
  W.engine("array", "expand-centre", {
    title: "Longest palindromic substring: expand around every centre",
    code: `static String longestPalindrome(String s) {
    String best = "";
    for (int centre = 0; centre < s.length(); centre++) {
        String odd = expand(s, centre, centre);
        String even = expand(s, centre, centre + 1);
        String longer = odd.length() >= even.length() ? odd : even;
        if (longer.length() > best.length()) {
            best = longer;
        }
    }
    return best;
}

static String expand(String s, int left, int right) {
    while (left >= 0 && right < s.length() && s.charAt(left) == s.charAt(right)) {
        left--;
        right++;
    }
    return s.substring(left + 1, right);
}`,
    example: { s: "babad" },
    limits: { str: 10 },
    validate: input => asciiOnly("s", input.s),
    run(input, S) {
      const s = input.s, n = s.length, chars = s.split("");
      let best = "", bestAt = -1, centre = null, kind = null;
      const view = o => {
        o = o || {};
        const regions = [];
        if (o.pal && o.pal.to >= o.pal.from) regions.push(region(o.pal.from, o.pal.to, "palindrome", "hatch"));
        if (best.length) regions.push(region(bestAt, bestAt + best.length - 1, "best", "dots"));
        const marks = centre == null ? [] : [{ at: centre, text: kind === "even" ? "centre: gap after" : "centre", tone: "accent" }];
        const ptr = o.left != null ? { left: o.left, right: o.right } : {};
        return {
          strips: [strip("s", chars, { ptr, kinds: { left: "a", right: "b" }, regions, marks, extra: { emptyText: "s is empty." } })],
          facts: [["centre", centre == null ? "none yet" : `${centre} (${kind})`], ["best", `"${best}"`]].concat(o.facts || [])
        };
      };
      const OPTS = ["expand: `left--` and `right++`", "stop: return the palindrome between them"];
      const expand = (l, r) => {
        let left = l, right = r;
        const facts = () => (left < 0 ? `left = ${left} is past the start of s.` : right >= n ? `right = ${right} is past the end of s.` : left === right ? `left = right = ${left}: one character always matches itself.` : s[left] === s[right] ? `s[${left}] = ${quote(s[left])} and s[${right}] = ${quote(s[right])} match.` : `s[${left}] = ${quote(s[left])} and s[${right}] = ${quote(s[right])} differ.`);
        const prompt = () => `${kind === "odd" ? "Odd" : "Even"} centre ${centre}: left = ${left} and right = ${right}${left >= 0 && right < n ? `, so s[${left}] = ${quote(s[left])} and s[${right}] = ${quote(s[right])}` : ""}. What does the loop in \`expand\` do?`;
        while (left >= 0 && right < n && s[left] === s[right]) {
          const p = prompt(), w = facts();
          left--;
          right++;
          S.step("Expand while both ends match", "right++;", { left, right }, {
            ask: ask.choice(p, OPTS, OPTS[0], `${w} Both ends move outwards.`),
            note: `s[${left + 1}..${right - 1}] = "${s.slice(left + 1, right)}" is a palindrome.`,
            view: view({ left, right, pal: { from: left + 1, to: right - 1 } })
          });
        }
        const p = prompt(), w = facts(), got = s.slice(left + 1, right);
        S.step("Expand while both ends match", "return s.substring(left + 1, right);", { left, right, returns: got }, {
          ask: ask.choice(p, OPTS, OPTS[1], `${w} So expand returns s.substring(${left + 1}, ${right}) = "${got}".`),
          note: got ? `expand returns "${got}", the longest palindrome with this centre.` : `expand returns "": s[${l}] and s[${r}] ${r >= n ? "do not both exist" : "differ"}, so no even palindrome has this centre.`,
          view: view({ left, right, pal: { from: left + 1, to: right - 1 } })
        });
        return [got, left + 1];
      };
      S.set({ invariant: "best is the longest palindrome centred before the current centre, odd or even. Inside expand, s[left + 1..right − 1] is always a palindrome, and it grows by one character at each end while the ends match." });
      S.step("Start with no palindrome", 'String best = "";', { best }, {
        note: n ? `s = "${s}" has ${n} odd centres (the characters) and ${n} even ones (the gaps after them; the last one is past the end). Each palindrome has exactly one centre, so trying all of them finds the longest.` : "s is empty, so the loop never runs and the method returns \"\".",
        view: view({})
      });
      for (let c = 0; c < n; c++) {
        centre = c;
        kind = "odd";
        const [odd, oddAt] = expand(c, c);
        kind = "even";
        const [even, evenAt] = expand(c, c + 1);
        const longer = odd.length >= even.length ? odd : even, at = odd.length >= even.length ? oddAt : evenAt;
        const before = best;
        const grows = longer.length > best.length;
        if (grows) { best = longer; bestAt = at; }
        S.step("Keep the longest so far", grows ? "best = longer;" : "if (longer.length() > best.length()) {", { centre: c, odd, even, best }, {
          ask: ask.text(`expand returned "${odd}" for centre ${c} and "${even}" for the gap after it, and best is "${before}". What is \`best\` now? Type it without quotes.`, best, grows ? `"${longer}" has ${longer.length} characters, more than the ${before.length} of "${before}", so it becomes best.` : `Neither is longer than "${before}" (${before.length} characters), so best stays.`),
          note: grows ? `best = "${best}".` : `best stays "${best}".`,
          view: view({ facts: [["odd", `"${odd}"`], ["even", `"${even}"`]] })
        });
      }
      centre = null;
      S.step("Return the longest palindrome", "return best;", { best }, {
        ask: ask.number("Every centre has been tried. How many characters long is the palindrome that `longestPalindrome` returns?", best.length, n ? `best = "${best}".` : "s is empty, so best is \"\"."),
        note: n ? `The method returns "${best}". 2n − 1 real centres, each expanded in O(n): O(n²) time and O(1) extra memory.` : "The method returns \"\".",
        view: view({})
      });
    }
  });

  // ------------------------------------------------------------ at-most-k (LeetCode 992)
  W.engine("array", "at-most-k", {
    title: "Subarrays with at most k distinct values",
    code: `static int atMostK(int[] nums, int k) {
    Map<Integer, Integer> freq = new HashMap<>();
    int left = 0, distinct = 0, count = 0;
    for (int right = 0; right < nums.length; right++) {
        if (freq.merge(nums[right], 1, Integer::sum) == 1) {
            distinct++;
        }
        while (distinct > k) {
            if (freq.merge(nums[left], -1, Integer::sum) == 0) {
                freq.remove(nums[left]);
                distinct--;
            }
            left++;
        }
        count += right - left + 1;
    }
    return count;
}`,
    example: { nums: [1, 2, 1, 2, 3], k: 2 },
    limits: { len: 10, abs: 99 },
    validate: input => (input.k < 0 ? { field: "k", message: "k must be 0 or more." } : null),
    run(input, S) {
      const nums = input.nums, k = input.k, n = nums.length;
      const freq = new Map();
      const table = hit => {
        const rows = enc.map(freq).$map;
        const marks = {};
        rows.forEach(([v], idx) => { if (v === hit) marks[idx] = { text: "changed", tone: "accent" }; });
        return { caption: "freq: how often each value is in the window", head: ["value", "count"], rows, marks, emptyText: "empty" };
      };
      const view = (left, right, o) => {
        o = o || {};
        return {
          strips: [strip("nums", nums, { ptr: right == null ? { left } : { left, right }, kinds: { left: "a", right: "b" }, regions: right != null && right >= left ? [region(left, right, "window", "hatch")] : [], marks: o.marks || [], extra: { emptyText: "nums is empty." } })],
          table: table(o.hit),
          facts: [["k", k], ["distinct", o.distinct], ["count", o.count]]
        };
      };
      const vars = (right, left, distinct, count) => (right == null ? { left, distinct, count, freq: enc.map(freq) } : { right, left, distinct, count, freq: enc.map(freq) });
      S.set({ invariant: "After the inner loop, nums[left..right] holds at most k distinct values, and left is as small as that allows. So the subarrays ending at right with at most k distinct values are exactly the ones starting at left..right: right − left + 1 of them." });
      let left = 0, distinct = 0, count = 0;
      S.step("Start with an empty window", "int left = 0, distinct = 0, count = 0;", vars(null, left, distinct, count), {
        note: `k = ${k}. The window nums[left..right] grows by one value per pass and shrinks from the left only while it holds more than k distinct values.`,
        view: view(left, null, { distinct, count })
      });
      for (let right = 0; right < n; right++) {
        const v = nums[right], d0 = distinct;
        freq.set(v, (freq.get(v) || 0) + 1);
        if (freq.get(v) === 1) distinct++;
        S.step("Add nums[right] to the window", "while (distinct > k) {", vars(right, left, distinct, count), {
          ask: ask.number(`right = ${right}: \`nums[${right}]\` = ${num(v)} enters the window. What is \`distinct\` now?`, distinct, distinct > d0 ? `${num(v)} was not in the window, so freq.merge returns 1 and distinct grows to ${distinct}.` : `${num(v)} is already in the window (freq now says ${freq.get(v)}), so distinct stays ${distinct}.`),
          note: distinct > k ? `distinct = ${distinct} > k = ${k}: the window must shrink.` : `distinct = ${distinct} <= k = ${k}: no shrinking is needed.`,
          view: view(left, right, { hit: v, distinct, count, marks: [{ at: right, text: "in", tone: "ok" }] })
        });
        while (distinct > k) {
          const out = nums[left];
          const d1 = distinct;
          freq.set(out, freq.get(out) - 1);
          if (freq.get(out) === 0) { freq.delete(out); distinct--; }
          left++;
          S.step("Shrink while more than k are distinct", "left++;", vars(right, left, distinct, count), {
            ask: ask.number(`distinct = ${d1} > k = ${k}, so \`nums[left]\` = ${num(out)} leaves (left = ${left - 1}). What is \`distinct\` now?`, distinct, distinct < d1 ? `That was the last ${num(out)} in the window: its count falls to 0, it leaves freq, and distinct = ${distinct}.` : `Another ${num(out)} is still in the window, so its count only falls to ${freq.get(out)} and distinct stays ${distinct}.`),
            note: distinct > k ? `left = ${left}, and the window still has ${distinct} distinct values.` : `left = ${left}: the window nums[${left}..${right}] has ${distinct} distinct ${distinct === 1 ? "value" : "values"} again.`,
            view: view(left, right, { hit: out, distinct, count, marks: [{ at: left - 1, text: "out", tone: "bad" }] })
          });
        }
        const c0 = count;
        count += right - left + 1;
        S.step("Count the subarrays that end at right", "count += right - left + 1;", vars(right, left, distinct, count), {
          ask: ask.number(`The window is nums[${left}..${right}], and count = ${c0}. What is \`count\` after \`count += right - left + 1\`?`, count, `Every subarray that ends at ${right} and starts from ${left} to ${right} has at most k distinct values: ${right - left + 1} of them, so ${c0} + ${right - left + 1} = ${count}.`),
          note: `${right - left + 1} subarrays end at ${right}: they start at ${left === right ? left : `${left} to ${right}`}. count = ${count}.`,
          view: view(left, right, { distinct, count })
        });
      }
      S.step("Return the count", "return count;", vars(null, left, distinct, count), {
        ask: ask.number("The loop has finished. What does `atMostK` return?", count, `count added the subarrays ending at each index: ${count} in all.`),
        note: `${count} subarrays have at most ${k} distinct ${k === 1 ? "value" : "values"}. Each index enters and leaves the window once, so this is O(n). LeetCode 992 counts exactly k as atMostK(k) − atMostK(k − 1).`,
        view: view(left, null, { distinct, count })
      });
    }
  });

  // ------------------------------------------------------------ two-sum-map (LeetCode 1)
  W.engine("array", "two-sum-map", {
    title: "Two sum with a hash map: query before insert",
    code: `static int[] twoSum(int[] nums, int target) {
    Map<Integer, Integer> seen = new HashMap<>();
    for (int i = 0; i < nums.length; i++) {
        int need = target - nums[i];
        Integer j = seen.get(need);
        if (j != null) {
            return new int[]{j, i};
        }
        seen.put(nums[i], i);
    }
    return new int[]{-1, -1};
}`,
    example: { nums: [3, 1, 5, 7, 2], target: 9 },
    limits: { len: 10, abs: 999 },
    run(input, S) {
      const nums = input.nums, target = input.target, n = nums.length;
      const seen = new Map();
      const view = (i, o) => {
        o = o || {};
        const rows = enc.map(seen).$map;
        const marks = {};
        rows.forEach(([v], idx) => { if (o.key != null && v === o.key) marks[idx] = { text: o.tag, tone: o.tone }; });
        return {
          strips: [strip("nums", nums, { ptr: i == null ? {} : { i }, regions: i == null || i === 0 ? [] : [region(0, i - 1, "in seen", "hatch")], marks: o.marks || [], extra: { emptyText: "nums is empty." } })],
          table: { caption: "seen: value to its index", head: ["value", "index"], rows, marks, emptyText: "empty" },
          facts: [["target", target]].concat(o.facts || [])
        };
      };
      S.set({ invariant: "When index i is reached, seen maps every value of nums[0..i) to an index where it occurs. Only earlier values are in the map, so nums[i] can never pair with itself." });
      S.step("Start with an empty map", "Map<Integer, Integer> seen = new HashMap<>();", { seen: enc.map(seen) }, {
        note: `For each value, the partner it needs is target − nums[i]. A map answers "have I seen that partner, and where?" in O(1) on average.`,
        view: view(null)
      });
      for (let i = 0; i < n; i++) {
        const need = target - nums[i];
        S.step("Work out the partner value", "int need = target - nums[i];", { i, need, seen: enc.map(seen) }, {
          ask: ask.number(`i = ${i}: \`nums[${i}]\` = ${num(nums[i])} and target = ${num(target)}. What is \`need = target - nums[i]\`?`, need, `${num(target)} − ${num(nums[i])} = ${num(need)}.`),
          note: `nums[${i}] pairs with an earlier ${num(need)}, if there is one.`,
          view: view(i, { facts: [["need", num(need)]] })
        });
        const j = seen.has(need) ? seen.get(need) : null;
        const prompt = `need = ${num(need)}. What does \`seen.get(need)\` return? Type the index, or null.`;
        if (j != null) {
          S.step("Query before inserting", "return new int[]{j, i};", { i, need, j, seen: enc.map(seen), returns: [j, i] }, {
            ask: ask.text(prompt, String(j), `seen holds ${num(need)} at index ${j}: nums[${j}] + nums[${i}] = ${num(need)} + ${num(nums[i])} = ${num(target)}.`),
            note: `j = ${j} is not null, so twoSum returns [${j}, ${i}]. The answer comes as soon as its second value is reached.`,
            view: view(i, { key: need, tag: "found", tone: "ok", marks: [{ at: j, text: "pair", tone: "ok" }, { at: i, text: "pair", tone: "ok" }], facts: [["need", num(need)], ["returns", `[${j}, ${i}]`]] })
          });
          return;
        }
        seen.set(nums[i], i);
        S.step("Query before inserting", "seen.put(nums[i], i);", { i, need, j: null, seen: enc.map(seen) }, {
          ask: ask.text(prompt, "null", `${num(need)} is not a key of seen: no earlier value pairs with nums[${i}].`, { accept: ["none"] }),
          note: `j is null, so nums[${i}] = ${num(nums[i])} goes into seen with index ${i}, after the query. Inserting first would let a value pair with itself when need == nums[i].`,
          view: view(i, { key: nums[i], tag: "put", tone: "accent", facts: [["need", num(need)]] })
        });
      }
      const OPTS = ["`[-1, -1]`: no two values add up to target", "`[0, 1]`: the first two indices", "`null`"];
      S.step("Report that no pair exists", "return new int[]{-1, -1};", { seen: enc.map(seen), returns: [-1, -1] }, {
        ask: ask.choice("Every index has been tried without a match. What does `twoSum` return?", OPTS, OPTS[0], "No partner was ever found, and this version reports that with [-1, -1]. (LeetCode promises a pair, so its version never gets here.)"),
        note: "No pair adds up to target. One pass, O(n) time on average and O(n) memory for the map.",
        view: view(null, { facts: [["returns", "[-1, -1]"]] })
      });
    }
  });

  // ------------------------------------------------------------ spiral (LeetCode 54)
  W.engine("array", "spiral", {
    title: "Spiral order with four shrinking bounds",
    code: `static List<Integer> spiralOrder(int[][] matrix) {
    List<Integer> out = new ArrayList<>();
    int top = 0, bottom = matrix.length - 1;
    int left = 0, right = matrix[0].length - 1;
    while (top <= bottom && left <= right) {
        for (int c = left; c <= right; c++) {
            out.add(matrix[top][c]);
        }
        top++;
        for (int r = top; r <= bottom; r++) {
            out.add(matrix[r][right]);
        }
        right--;
        if (top <= bottom) {
            for (int c = right; c >= left; c--) {
                out.add(matrix[bottom][c]);
            }
            bottom--;
        }
        if (left <= right) {
            for (int r = bottom; r >= top; r--) {
                out.add(matrix[r][left]);
            }
            left++;
        }
    }
    return out;
}`,
    example: { matrix: [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]] },
    limits: { len: 6, abs: 99 },
    validate: input => {
      const m = input.matrix;
      if (!m.length || !m[0].length) return { field: "matrix", message: "matrix needs at least one row with at least one value." };
      const bad = m.findIndex(r => r.length !== m[0].length);
      return bad >= 0 ? { field: "matrix", message: `matrix[${bad}] has ${m[bad].length} values, but row 0 has ${m[0].length}: every row needs the same length.` } : null;
    },
    run(input, S) {
      const matrix = input.matrix, R = matrix.length, C = matrix[0].length;
      const out = [], listed = matrix.map(r => r.map(() => 0));
      let top = 0, bottom = R - 1, left = 0, right = C - 1, pass = [];
      const vars = () => ({ top, bottom, left, right, out: out.slice() });
      const view = () => {
        const fresh = new Map(pass.map(([r, c], idx) => [r + "," + c, idx + 1]));
        const cells = matrix.map((row, r) => row.map((_, c) => {
          const f = fresh.get(r + "," + c);
          if (f) return { shade: "solid", tone: "accent", sub: `#${out.length - pass.length + f}` };
          return listed[r][c] ? { shade: "cross", muted: true } : {};
        }));
        const regions = top <= bottom && left <= right ? [{ top, bottom, left, right, label: "not listed yet" }] : [];
        return {
          matrix: {
            name: "matrix", caption: "rows top..bottom and columns left..right are not listed yet",
            rows: matrix.map(r => r.slice()), cells, regions,
            rowPointers: [{ name: "top", at: top, kind: "a" }, { name: "bottom", at: bottom, kind: "b" }],
            colPointers: [{ name: "left", at: left, kind: "a" }, { name: "right", at: right, kind: "b" }],
            legend: [["solid", "listed by this pass (#: its place in out)"], ["cross", "listed before"], ["box", "not listed yet"]]
          },
          strips: [strip("out", out, { marks: pass.map((_, idx) => ({ at: out.length - pass.length + idx, text: "new", tone: "accent" })), extra: { emptyText: "out is empty." } })]
        };
      };
      const walk = cellsOf => { pass = cellsOf; for (const [r, c] of cellsOf) { out.push(matrix[r][c]); listed[r][c] = 1; } };
      const many = k => `${k} ${k === 1 ? "value" : "values"}`;
      S.set({ invariant: "The values not listed yet are exactly rows top..bottom and columns left..right. Each pass lists one side of that rectangle and moves the matching bound inwards by one." });
      S.step("Set the four bounds", "int left = 0, right = matrix[0].length - 1;", vars(), {
        note: `The matrix has ${R} ${R === 1 ? "row" : "rows"} and ${C} ${C === 1 ? "column" : "columns"}. Nothing is listed yet, so the bounds frame the whole matrix.`,
        view: view()
      });
      while (top <= bottom && left <= right) {
        const t0 = top;
        let cells = [];
        for (let c = left; c <= right; c++) cells.push([top, c]);
        walk(cells);
        top++;
        S.step("Walk the top row, left to right", "top++;", vars(), {
          ask: ask.number(`The top row is row top = ${t0}, from column left = ${left} to right = ${right}. How many values does this pass add to \`out\`?`, cells.length, `right − left + 1 = ${right} − ${left} + 1 = ${cells.length}.`),
          note: `${many(cells.length)} listed, left to right: ${cells.map(([r, c]) => num(matrix[r][c])).join(", ")}. top moves down to ${top}.`,
          view: view()
        });
        const r0 = right;
        cells = [];
        for (let r = top; r <= bottom; r++) cells.push([r, right]);
        walk(cells);
        right--;
        S.step("Walk the right column, downwards", "right--;", vars(), {
          ask: ask.number(`The right column is column right = ${r0}, from row top = ${top} down to bottom = ${bottom}. How many values does this pass add to \`out\`?`, cells.length, top <= bottom ? `bottom − top + 1 = ${bottom} − ${top} + 1 = ${cells.length}.` : `top = ${top} > bottom = ${bottom}: the loop for r has no rows to visit, so the pass adds nothing.`),
          note: cells.length ? `${many(cells.length)} listed, downwards: ${cells.map(([r, c]) => num(matrix[r][c])).join(", ")}. right moves left to ${right}.` : `Nothing is listed: the rows are used up. right still moves, to ${right}.`,
          view: view()
        });
        const SKIP = ["skip this side: the rectangle has no row or column left for it", "walk it anyway"];
        if (top > bottom) {
          pass = [];
          S.step("Walk the bottom row, right to left", "if (top <= bottom) {", vars(), {
            ask: ask.choice(`top = ${top} and bottom = ${bottom}. What does \`if (top <= bottom)\` do?`, SKIP, SKIP[0], "top > bottom: every row has been listed. Without the check, the bottom row would be listed a second time."),
            note: "The bottom row is skipped: it was already listed as a top row.",
            view: view()
          });
        } else {
          const b0 = bottom;
          cells = [];
          for (let c = right; c >= left; c--) cells.push([bottom, c]);
          walk(cells);
          bottom--;
          S.step("Walk the bottom row, right to left", "bottom--;", vars(), {
            ask: ask.number(`The bottom row is row bottom = ${b0}, from column right = ${right} back to left = ${left}. How many values does this pass add to \`out\`?`, cells.length, left <= right ? `right − left + 1 = ${right} − ${left} + 1 = ${cells.length}.` : `right = ${right} < left = ${left}: the loop for c has no columns to visit.`),
            note: cells.length ? `${many(cells.length)} listed, right to left: ${cells.map(([r, c]) => num(matrix[r][c])).join(", ")}. bottom moves up to ${bottom}.` : `Nothing is listed. bottom moves up to ${bottom}.`,
            view: view()
          });
        }
        if (left > right) {
          pass = [];
          S.step("Walk the left column, upwards", "if (left <= right) {", vars(), {
            ask: ask.choice(`left = ${left} and right = ${right}. What does \`if (left <= right)\` do?`, SKIP, SKIP[0], "left > right: every column has been listed. Without the check, the left column would be listed a second time."),
            note: "The left column is skipped: it was already listed as a right column.",
            view: view()
          });
        } else {
          const l0 = left;
          cells = [];
          for (let r = bottom; r >= top; r--) cells.push([r, left]);
          walk(cells);
          left++;
          S.step("Walk the left column, upwards", "left++;", vars(), {
            ask: ask.number(`The left column is column left = ${l0}, from row bottom = ${bottom} up to top = ${top}. How many values does this pass add to \`out\`?`, cells.length, top <= bottom ? `bottom − top + 1 = ${bottom} − ${top} + 1 = ${cells.length}.` : `bottom = ${bottom} < top = ${top}: the loop for r has no rows to visit, so the pass adds nothing.`),
            note: cells.length ? `${many(cells.length)} listed, upwards: ${cells.map(([r, c]) => num(matrix[r][c])).join(", ")}. left moves right to ${left}.` : `Nothing is listed. left still moves, to ${left}.`,
            view: view()
          });
        }
      }
      pass = [];
      S.step("Return the order", "return out;", vars(), {
        ask: ask.number(`top = ${top}, bottom = ${bottom}, left = ${left} and right = ${right}: the bounds have crossed, so the loop ends. How many values does \`out\` hold?`, out.length, `Every cell is listed exactly once: ${R} × ${C} = ${R * C}.`),
        note: `out = ${listText(out)}. Each cell is visited once: O(rows × columns) time, and no visited[][] array is needed.`,
        view: view()
      });
    }
  });
})();
