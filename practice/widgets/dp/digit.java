// Mirror of the dp/digit engine (src/app/widgets/dp.js): numbers at most n built from a digit set
// (LeetCode 902), as in the reference solution of P0902. Every number shorter than n counts; then,
// walking n's digits while the number built so far still equals n's prefix (tight), a smaller
// digit adds d^(positions left) numbers, the equal digit keeps it tight, and a bigger digit ends
// the scan (the digits are sorted). n itself counts when the walk stays tight to the end.
// Check: node tools/verify-widgets.mjs --only dp/digit
class Digit {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> atMostNGivenDigitSet(in.strings("digits"), in.integer("n")));
    }

    // @code-start
    static int atMostNGivenDigitSet(String[] digits, int n) {
        String s = String.valueOf(n);
        int k = s.length(), d = digits.length;
        Steps.after("Read the input", "s", s, "k", k, "d", d); // @step
        int count = 0;
        for (int len = 1; len < k; len++) {
            count += (int) Math.pow(d, len);
            if (len == k - 1) Steps.after("Count the shorter numbers", "len", len, "count", count); // @step
        }
        boolean tight = true;
        Steps.after("Name the state", "count", count, "tight", tight); // @step
        for (int pos = 0; pos < k && tight; pos++) {
            char limit = s.charAt(pos);
            tight = false;
            for (String digit : digits) {
                char c = digit.charAt(0);
                if (c < limit) {
                    count += (int) Math.pow(d, k - 1 - pos);
                    Steps.after("Walk the digits of n", "pos", pos, "digit", digit, "tight", tight, "count", count); // @step
                } else if (c == limit) {
                    tight = true;
                    Steps.after("Walk the digits of n", "pos", pos, "digit", digit, "tight", tight, "count", count); // @step
                } else {
                    Steps.before("Walk the digits of n", "pos", pos, "digit", digit, "tight", tight, "count", count); // @step
                    break;
                }
            }
        }
        if (tight) {
            count++;
            Steps.after("Count n itself", "tight", tight, "count", count); // @step
        }
        Steps.before("Return the answer", "tight", tight, "count", count); // @step
        return count;
    }
    // @code-end
}
