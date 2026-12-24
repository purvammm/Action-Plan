// Lesson 21.3 · Try it: the smallest unpayable amount `miss` in an int and in a long.
public class PatchOverflow {
    public static void main(String[] args) {
        int[] nums = {1, 2, 31, 33};
        int n = Integer.MAX_VALUE;

        int missInt = 1, i = 0, patches = 0, steps = 0;
        while (missInt <= n && steps < 1000) {             // a guard, so the demo stops
            if (i < nums.length && nums[i] <= missInt) missInt += nums[i++];
            else { missInt += missInt; patches++; }
            steps++;
        }
        System.out.println("int miss:  " + (steps == 1000 ? "still looping after 1000 steps, miss = " + missInt : patches + " patches"));

        long missLong = 1;
        i = 0;
        patches = 0;
        while (missLong <= n) {
            if (i < nums.length && nums[i] <= missLong) missLong += nums[i++];
            else { missLong += missLong; patches++; }
        }
        System.out.println("long miss: " + patches + " patches");
    }
}
