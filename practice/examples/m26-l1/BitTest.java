public class BitTest {
    public static void main(String[] args) {
        int[] platforms = {4, 5, 6, 7, 12};             // bit 2 is set in every one of them
        int wrong = 0, right = 0;
        for (int x : platforms) {
            if ((x & (1 << 2)) == 1) wrong++;           // x & 4 is 0 or 4, never 1
            if ((x & (1 << 2)) != 0) right++;
        }
        System.out.println("== 1 counts " + wrong + ", != 0 counts " + right);

        int i = Integer.MAX_VALUE - 2, steps = 0;
        for (; i <= Integer.MAX_VALUE && steps < 5; i++) steps++;   // only the step guard stops it
        System.out.println("after " + steps + " steps i = " + i);
    }
}
