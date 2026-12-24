import java.util.*;

public class BinarySearchReturn {
    static String explain(int r) {
        return r >= 0 ? "found at " + r : "missing, insertion point -(r + 1) = " + (-(r + 1)) + " (also ~r = " + (~r) + ")";
    }

    public static void main(String[] args) {
        int[] a = {10, 20, 30, 40};
        System.out.println("a = " + Arrays.toString(a));
        for (int key : new int[]{30, 25, 5, 45}) {
            int r = Arrays.binarySearch(a, key);
            System.out.println("  binarySearch(a, " + key + ") = " + r + ": " + explain(r));
        }

        // With duplicates the result is some matching index, not the first one.
        int[] same = {7, 7, 7, 7, 7, 7, 7};
        int[] dup = {1, 2, 2, 2, 3};
        System.out.println("binarySearch([7, 7, 7, 7, 7, 7, 7], 7) = " + Arrays.binarySearch(same, 7));
        System.out.println("binarySearch([1, 2, 2, 2, 3], 2) = " + Arrays.binarySearch(dup, 2) + " (the first 2 is at index 1)");

        // The range version searches a[from..to) but reports positions in the whole array.
        System.out.println("binarySearch(a, 1, 3, 35) = " + Arrays.binarySearch(a, 1, 3, 35) + ": " + explain(Arrays.binarySearch(a, 1, 3, 35)));

        // Lists follow the same contract.
        List<Integer> list = new ArrayList<>(List.of(10, 20, 30, 40));
        System.out.println("Collections.binarySearch(list, 25) = " + Collections.binarySearch(list, 25));

        // Unsorted input breaks the contract: the result is undefined, here a present key is "missing".
        System.out.println("binarySearch([30, 10, 20], 30) = " + Arrays.binarySearch(new int[]{30, 10, 20}, 30));
    }
}
