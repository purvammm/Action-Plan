// Mirror of the array/difference-array engine (src/app/widgets/array.js): range updates marked
// in a difference array, then rebuilt with a running sum (lesson 5.4).
// Check: node tools/verify-widgets.mjs --only array/difference-array
class DifferenceArray {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> applyUpdates(in.integer("n"), in.intRows("updates")));
    }

    // @code-start
    static int[] applyUpdates(int n, int[][] updates) {
        int[] diff = new int[n + 1];
        Steps.after("Set up the difference array", "diff", diff); // @step
        for (int[] u : updates) {
            diff[u[0]] += u[2];
            diff[u[1] + 1] -= u[2];
            Steps.after("Mark a range update", "u", u, "diff", diff); // @step
        }
        int[] result = new int[n];
        int running = 0;
        for (int i = 0; i < n; i++) {
            running += diff[i];
            result[i] = running;
            Steps.after("Rebuild with a running sum", "i", i, "running", running, "diff", diff, "result", result); // @step
        }
        Steps.before("Return the answer", "diff", diff, "result", result); // @step
        return result;
    }
    // @code-end
}
