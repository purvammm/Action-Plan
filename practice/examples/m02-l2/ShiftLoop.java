// Lesson 2.2 · counting set bits by shifting: >> copies the sign bit, so for a negative x the
// loop never reaches 0; >>> shifts in zeros and stops after at most 32 steps.
public class ShiftLoop {
    static int countWith(int x, boolean unsigned) {
        int count = 0, steps = 0;
        while (x != 0 && steps < 40) {          // the step cap exists only for this demonstration
            count += x & 1;
            x = unsigned ? x >>> 1 : x >> 1;
            steps++;
        }
        return x == 0 ? count : -steps;         // negative: still running after 40 steps
    }
    public static void main(String[] args) {
        System.out.println(">>  on 44: " + countWith(44, false) + ", on -1: " + countWith(-1, false));
        System.out.println(">>> on 44: " + countWith(44, true) + ", on -1: " + countWith(-1, true));
        System.out.println("-1 >> 1 = " + (-1 >> 1) + ", -1 >>> 1 = " + (-1 >>> 1));
    }
}
