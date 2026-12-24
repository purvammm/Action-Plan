import java.util.Arrays;

// Try-it snippet for lesson 1.2: a method meant to return new fares, which also changes the
// caller's array, and the one-line fix.
public class FeeBug {
    static int[] withFeeBuggy(int[] fares, int fee) {
        int[] out = fares;                       // copies the reference, not the array
        for (int i = 0; i < out.length; i++) out[i] += fee;
        return out;
    }

    static int[] withFee(int[] fares, int fee) {
        int[] out = fares.clone();               // a second array with the same values
        for (int i = 0; i < out.length; i++) out[i] += fee;
        return out;
    }

    public static void main(String[] args) {
        int[] fares = {200, 350};
        int[] a = withFeeBuggy(fares, 15);
        System.out.println("buggy: result " + Arrays.toString(a) + ", caller's fares " + Arrays.toString(fares));
        int[] fares2 = {200, 350};
        int[] b = withFee(fares2, 15);
        System.out.println("fixed: result " + Arrays.toString(b) + ", caller's fares " + Arrays.toString(fares2));
    }
}
