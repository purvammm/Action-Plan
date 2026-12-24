import java.util.Arrays;
import java.util.Comparator;
import java.util.Random;

// Why a comparator must never subtract (lesson 7.2). The values are daily net settlements of
// Rail Saathi stations in paise: ₹2 crore is 2 000 000 000 paise, which still fits in an int.
public class Overflow {
    static boolean isSorted(Integer[] a) {
        for (int i = 1; i < a.length; i++) if (a[i - 1] > a[i]) return false;
        return true;
    }

    public static void main(String[] args) {
        int credit = 2_000_000_000, debit = -2_000_000_000;
        System.out.println("credit - debit as int: " + (credit - debit));
        System.out.println("Integer.compare:       " + Integer.compare(credit, debit));

        Comparator<Integer> subtracting = (a, b) -> a - b;         // looks fine, is not
        Comparator<Integer> comparing = Integer::compare;           // or Comparator.naturalOrder()

        Integer[] three = {credit, debit, 0};
        Integer[] copy = three.clone();
        Arrays.sort(copy, subtracting);
        System.out.println("a - b:           " + Arrays.toString(copy));
        copy = three.clone();
        Arrays.sort(copy, comparing);
        System.out.println("Integer.compare: " + Arrays.toString(copy));

        // 2 000 random ints from the whole int range, sorted with each comparator.
        for (int seed : new int[]{0, 14}) {
            Integer[] values = new Random(seed).ints(2_000).boxed().toArray(Integer[]::new);
            Integer[] sub = values.clone();
            String outcome;
            try {
                Arrays.sort(sub, subtracting);
                outcome = "returned, sorted = " + isSorted(sub);
            } catch (IllegalArgumentException e) {
                outcome = "threw IllegalArgumentException: " + e.getMessage();
            }
            System.out.println("seed " + seed + ", a - b:           " + outcome);
            Integer[] cmp = values.clone();
            Arrays.sort(cmp, comparing);
            System.out.println("seed " + seed + ", Integer.compare: sorted = " + isSorted(cmp));
        }
    }
}
