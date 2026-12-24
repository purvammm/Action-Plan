import java.util.ArrayDeque;
import java.util.Arrays;

// Lesson 11.3 · The monotonic stack. The stack holds the indices still waiting for an answer, in
// sorted order of value; an arriving value answers every waiting index it beats, and those are
// exactly the ones on top. Each index is pushed once and popped at most once: O(n) in total.
//
// Which comparison? (pop while nums[top] OP nums[i])
//   next greater         <      next greater or equal   <=
//   next smaller         >      next smaller or equal   >=
// For "previous" questions, pop with the opposite non-strict test and read the top after popping.
class MonotonicStack {

    // Next strictly greater element to the right: its INDEX, or -1.
    // Invariant: the stack holds every index before i with no greater value yet, latest on top;
    // their values never increase from the bottom to the top.
    static int[] nextGreaterIndex(int[] nums) {
        int n = nums.length;
        int[] next = new int[n];
        Arrays.fill(next, -1);                               // int[] starts at 0: set "none" explicitly
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < n; i++) {
            while (!stack.isEmpty() && nums[stack.peek()] < nums[i]) {   // while, not if
                int j = stack.pop();
                next[j] = i;                                 // what varies: i, nums[i] or i - j
            }
            stack.push(i);
        }
        return next;                                         // indices left on the stack keep -1
    }

    // Previous strictly greater element to the left: its INDEX, or -1. The answer for i is whatever
    // is on top after every index whose value is not greater than nums[i] has been popped.
    static int[] previousGreaterIndex(int[] nums) {
        int n = nums.length;
        int[] prev = new int[n];
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < n; i++) {
            while (!stack.isEmpty() && nums[stack.peek()] <= nums[i]) stack.pop();
            prev[i] = stack.isEmpty() ? -1 : stack.peek();
            stack.push(i);
        }
        return prev;
    }

    // Next strictly smaller element to the right: its INDEX, or -1 (the comparison flipped).
    static int[] nextSmallerIndex(int[] nums) {
        int n = nums.length;
        int[] next = new int[n];
        Arrays.fill(next, -1);
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < n; i++) {
            while (!stack.isEmpty() && nums[stack.peek()] > nums[i]) next[stack.pop()] = i;
            stack.push(i);
        }
        return next;
    }

    // Circular array: the element after the last is the first. Walk 2n steps, push only in the
    // first pass; returns the next greater VALUE, or -1.
    static int[] nextGreaterCircular(int[] nums) {
        int n = nums.length;
        int[] next = new int[n];
        Arrays.fill(next, -1);
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < 2 * n; i++) {
            int x = nums[i % n];
            while (!stack.isEmpty() && nums[stack.peek()] < x) next[stack.pop()] = x;
            if (i < n) stack.push(i);
        }
        return next;
    }
}
