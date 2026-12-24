// Mirror of the range/sparse-table engine (src/app/widgets/range.js): a sparse table for static
// range minimum queries. table[j][i] is the minimum of the 2^j values starting at i, built from
// two halves in row j - 1. A query [l, r] takes k = floor(log2(length)) and the minimum of two
// blocks of length 2^k that overlap and together cover [l, r]: O(1) per query, because min does
// not mind counting a value twice. Unused cells of table stay 0.
// Check: node tools/verify-widgets.mjs --only range/sparse-table
import java.util.*;

class SparseTable {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> rangeMin(in.ints("nums"), in.intRows("queries")));
    }

    // @code-start
    static int[] rangeMin(int[] nums, int[][] queries) {
        int n = nums.length;
        int levels = 1;
        while ((1 << levels) <= n) {
            levels++;
        }
        int[][] table = new int[levels][n];
        table[0] = nums.clone();
        Steps.after("Row 0 is the array itself", "levels", levels, "table", table); // @step
        for (int j = 1; j < levels; j++) {
            for (int i = 0; i + (1 << j) <= n; i++) {
                table[j][i] = Math.min(table[j - 1][i], table[j - 1][i + (1 << (j - 1))]);
                Steps.after("Fill row j from two halves in row j - 1", "j", j, "i", i, "table", table); // @step
            }
        }
        int[] answers = new int[queries.length];
        for (int q = 0; q < queries.length; q++) {
            int l = queries[q][0], r = queries[q][1];
            int k = 31 - Integer.numberOfLeadingZeros(r - l + 1);
            Steps.after("Answer a query with two overlapping blocks", "l", l, "r", r, "k", k, "table", table); // @step
            int answer = Math.min(table[k][l], table[k][r - (1 << k) + 1]);
            answers[q] = answer;
            Steps.after("Answer a query with two overlapping blocks", "l", l, "r", r, "k", k, "answer", answer, "table", table); // @step
        }
        Steps.before("Return the answers", "answers", answers, "table", table); // @step
        return answers;
    }
    // @code-end
}
