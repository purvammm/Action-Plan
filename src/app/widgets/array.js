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

  W.renderer("array", {
    render: (step, ctx) => W.parts.view(step.view, ctx),
    describe: step => W.parts.describe(step.view)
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
})();
