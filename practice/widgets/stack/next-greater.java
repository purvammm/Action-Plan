// Mirror of the stack/next-greater engine (src/app/widgets/stack.js): the next greater value to
// the right of each index, with a stack of indices whose values never increase from bottom to
// top (the LeetCode 739 pattern, as in the reference solution of P0739, storing the value).
// The deque is recorded as ArrayDeque iterates it: top first.
// Check: node tools/verify-widgets.mjs --only stack/next-greater
import java.util.*;

class NextGreater {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> nextGreater(in.ints("nums")));
    }

    // @code-start
    static int[] nextGreater(int[] nums) {
        int n = nums.length;
        int[] answer = new int[n];
        Arrays.fill(answer, -1);
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        Steps.after("Start with an empty stack", "answer", answer, "stack", stack); // @step
        for (int i = 0; i < n; i++) {
            while (!stack.isEmpty() && nums[stack.peek()] < nums[i]) {
                int j = stack.pop();
                answer[j] = nums[i];
                Steps.after("Pop what nums[i] answers, then push i", "i", i, "j", j, "answer", answer, "stack", stack); // @step
            }
            stack.push(i);
            Steps.after("Pop what nums[i] answers, then push i", "i", i, "answer", answer, "stack", stack); // @step
        }
        Steps.before("Return the answers", "answer", answer, "stack", stack); // @step
        return answer;
    }
    // @code-end
}
