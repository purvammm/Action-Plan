import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

// Rail Saathi sells combo vouchers: one voucher pays for exactly two journeys whose fares add up
// to the voucher's value. The fares on sale are sorted from cheapest to dearest.
public class ComboFares {

    // Every distinct pair of fare values that adds up to exactly voucher, each listed once.
    // Invariant: every pair with an index outside [left, right] is either recorded or impossible.
    static List<String> distinctPairs(int[] fares, int voucher) {
        List<String> pairs = new ArrayList<>();
        int left = 0, right = fares.length - 1;
        while (left < right) {
            int sum = fares[left] + fares[right];
            if (sum < voucher) {
                System.out.printf("  %d + %d = %d < %d: drop %d, too cheap even with the dearest fare left%n",
                        fares[left], fares[right], sum, voucher, fares[left]);
                left++;
            } else if (sum > voucher) {
                System.out.printf("  %d + %d = %d > %d: drop %d, too dear even with the cheapest fare left%n",
                        fares[left], fares[right], sum, voucher, fares[right]);
                right--;
            } else {
                int low = fares[left], high = fares[right];
                System.out.printf("  %d + %d = %d: record it, then move past every copy of %d and of %d%n",
                        low, high, sum, low, high);
                pairs.add(low + " + " + high);
                while (left < right && fares[left] == low) left++;     // skip copies after using them
                while (left < right && fares[right] == high) right--;
            }
        }
        return pairs;
    }

    // How many index pairs i < j have fares[i] + fares[j] <= budget.
    static long countWithin(int[] fares, int budget, int[] steps) {
        long count = 0;
        int left = 0, right = fares.length - 1;
        while (left < right) {
            steps[0]++;
            if (fares[left] + fares[right] <= budget) {
                count += right - left;    // fares[left] fits with every index in (left, right]
                left++;
            } else {
                right--;                  // fares[right] fits with nobody who is left
            }
        }
        return count;
    }

    static long countBrute(int[] fares, int budget, int[] checks) {
        long count = 0;
        for (int i = 0; i < fares.length; i++)
            for (int j = i + 1; j < fares.length; j++) {
                checks[0]++;
                if (fares[i] + fares[j] <= budget) count++;
            }
        return count;
    }

    public static void main(String[] args) {
        int[] fares = {90, 120, 150, 150, 200, 260, 300, 350, 350, 420};
        System.out.println("fares = " + Arrays.toString(fares));
        System.out.println("voucher 500:");
        System.out.println("pairs = " + distinctPairs(fares, 500));

        int[] steps = {0}, checks = {0};
        long fast = countWithin(fares, 400, steps);
        long slow = countBrute(fares, 400, checks);
        System.out.println("index pairs within a budget of 400: " + fast + " in " + steps[0]
                + " steps (brute force: " + slow + " in " + checks[0] + " checks)");
    }
}
