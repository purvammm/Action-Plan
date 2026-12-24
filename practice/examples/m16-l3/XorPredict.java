// Lesson 16.3 · The largest XOR of two numbers from a small set, by brute force.
// Run: java --source 21 XorPredict.java
public class XorPredict {
    public static void main(String[] args) {
        int[] a = {5, 9, 12, 3};
        int best = -1, bi = 0, bj = 0;
        for (int i = 0; i < a.length; i++)
            for (int j = i + 1; j < a.length; j++)
                if ((a[i] ^ a[j]) > best) { best = a[i] ^ a[j]; bi = a[i]; bj = a[j]; }
        System.out.println(best + " = " + bi + " ^ " + bj);
    }
}
