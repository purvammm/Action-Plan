// Mirror of the array/jump-reach engine (src/app/widgets/array.js): the fewest jumps to the last
// index (LeetCode 45) by levels, as in the reference solution of P0045: indices 0..end are the
// ones reachable in `jumps` jumps, and reach is the farthest index one more jump can reach. When
// a level ends and reach has not passed end, nothing further is reachable (LeetCode 55 says
// false), so this version returns -1 there.
// Check: node tools/verify-widgets.mjs --only array/jump-reach
class JumpReach {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> jump(in.ints("nums")));
    }

    // @code-start
    static int jump(int[] nums) {
        int jumps = 0, end = 0, reach = 0;
        Steps.after("Start at index 0", "jumps", jumps, "end", end, "reach", reach); // @step
        for (int i = 0; i < nums.length - 1; i++) {
            reach = Math.max(reach, i + nums[i]);
            Steps.after("Extend the reach", "i", i, "reach", reach, "end", end, "jumps", jumps); // @step
            if (i == end) {
                if (reach == end) {
                    Steps.before("Close the level with one more jump", "i", i, "reach", reach, "end", end, "jumps", jumps); // @step
                    return -1;
                }
                jumps++;
                end = reach;
                Steps.after("Close the level with one more jump", "i", i, "reach", reach, "end", end, "jumps", jumps); // @step
            }
        }
        Steps.before("Return the number of jumps", "reach", reach, "end", end, "jumps", jumps); // @step
        return jumps;
    }
    // @code-end
}
