// Lesson 17.3 · N-Queens counted with bitmasks (the counting version, LeetCode 52). Bit c of a
// mask stands for column c of the current row. The masks are parameters, so every call gets
// its own copies and there is nothing to un-choose.
public class QueenCounts {
    static long calls;

    // cols: columns already taken; left and right: squares of this row attacked along the two
    // diagonal directions by the queens above.
    static int count(int n, int row, int cols, int left, int right) {
        calls++;
        if (row == n) return 1;                          // a queen in every row
        int total = 0;
        int free = ~(cols | left | right) & ((1 << n) - 1);   // the safe columns of this row
        while (free != 0) {
            int bit = free & -free;                      // the lowest safe column
            free -= bit;
            // Next row: a diagonal attack moves one column further in its own direction.
            total += count(n, row + 1, cols | bit, (left | bit) << 1, (right | bit) >> 1);
        }
        return total;
    }

    public static void main(String[] args) {
        System.out.println(" n  solutions        calls   n^n boards to test");
        for (int n = 1; n <= 12; n++) {
            calls = 0;
            int solutions = count(n, 0, 0, 0, 0);
            System.out.printf("%2d %10d %12d %20d%n", n, solutions, calls, (long) Math.pow(n, n));
        }
    }
}
