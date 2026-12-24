// Mirror of the array/reservoir engine (src/app/widgets/array.js): reservoir sampling of one item
// (LeetCode 382, on an array). Item i replaces the sample when a draw from 0 to i comes out 0,
// which has chance 1 / (i + 1). The draws come from the input (draws[i] stands for
// rand.nextInt(i + 1)), so every run is reproducible and the engine can repeat it exactly.
// Check: node tools/verify-widgets.mjs --only array/reservoir
class Reservoir {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> pick(in.ints("nums"), in.ints("draws")));
    }

    // @code-start
    static int pick(int[] nums, int[] draws) {
        int sample = 0;
        Steps.after("Start with no sample", "sample", sample); // @step
        for (int i = 0; i < nums.length; i++) {
            int j = draws[i];    // stands for rand.nextInt(i + 1): 0 to i, each with chance 1 / (i + 1)
            if (j != 0) Steps.before("Draw j and replace the sample when j == 0", "i", i, "j", j, "sample", sample); // @step
            if (j == 0) {
                sample = nums[i];
                Steps.after("Draw j and replace the sample when j == 0", "i", i, "j", j, "sample", sample); // @step
            }
        }
        Steps.before("Return the sample", "sample", sample); // @step
        return sample;
    }
    // @code-end
}
