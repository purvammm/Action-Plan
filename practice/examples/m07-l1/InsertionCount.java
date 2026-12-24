// Counts the comparisons insertion sort makes on three small inputs (lesson 7.1, Try it).
public class InsertionCount {
    static int insertionComparisons(int[] nums) {
        int comparisons = 0;
        for (int i = 1; i < nums.length; i++) {
            int key = nums[i];
            int j = i - 1;
            while (j >= 0) {
                comparisons++;                   // one comparison of key with nums[j]
                if (nums[j] <= key) break;       // the gap is found: stop shifting
                nums[j + 1] = nums[j];
                j--;
            }
            nums[j + 1] = key;
        }
        return comparisons;
    }

    public static void main(String[] args) {
        System.out.println("sorted   [1, 2, 3, 4, 5, 6]: " + insertionComparisons(new int[]{1, 2, 3, 4, 5, 6}));
        System.out.println("reversed [6, 5, 4, 3, 2, 1]: " + insertionComparisons(new int[]{6, 5, 4, 3, 2, 1}));
        System.out.println("one swap [1, 2, 4, 3, 5, 6]: " + insertionComparisons(new int[]{1, 2, 4, 3, 5, 6}));
    }
}
