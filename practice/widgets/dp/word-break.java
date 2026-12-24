// Mirror of the dp/word-break engine (src/app/widgets/dp.js): word break (LeetCode 139).
// can[i] is true when the prefix s[0..i) splits into dictionary words; the last word of a split
// is s[j..i) for some j with can[j] true, tried from the shortest last word up (as in the
// reference solution of P0139). One step per cell: where a split is found, or at the end of the
// inner loop when none is.
// Check: node tools/verify-widgets.mjs --only dp/word-break
import java.util.*;

class WordBreak {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> wordBreak(in.str("s"), Arrays.asList(in.strings("dict"))));
    }

    // @code-start
    static boolean wordBreak(String s, List<String> dict) {
        Set<String> words = new HashSet<>(dict);
        int n = s.length();
        Steps.after("Read the input", "n", n, "words", words); // @step
        boolean[] can = new boolean[n + 1];
        Steps.after("Name the state", "n", n, "can", can); // @step
        can[0] = true;
        Steps.after("Set the base case", "n", n, "can", can); // @step
        for (int i = 1; i <= n; i++) {
            for (int j = i - 1; j >= 0; j--) {
                String word = s.substring(j, i);
                if (can[j] && words.contains(word)) {
                    can[i] = true;
                    Steps.after("Fill the table", "i", i, "j", j, "word", word, "can", can); // @step
                    break;
                }
            }
            if (!can[i]) Steps.after("Fill the table", "i", i, "can", can); // @step
        }
        Steps.before("Return the answer", "n", n, "can", can); // @step
        return can[n];
    }
    // @code-end
}
