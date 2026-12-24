import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

public class FareVoucher {
    // Two tickets whose fares add up to the voucher exactly: their indices, or [-1, -1].
    static int[] pairForVoucher(int[] fares, int voucher) {
        Map<Integer, Integer> seen = new HashMap<>();   // before i: fare -> an index in fares[0..i)
        for (int i = 0; i < fares.length; i++) {
            Integer j = seen.get(voucher - fares[i]);    // query first: a ticket never pairs with itself
            if (j != null) return new int[]{j, i};
            seen.put(fares[i], i);                       // then insert
        }
        return new int[]{-1, -1};
    }

    // How many pairs i < j of tickets add up to the voucher.
    static long pairsForVoucher(int[] fares, int voucher) {
        Map<Integer, Integer> count = new HashMap<>();  // before i: fare -> how often it occurs in fares[0..i)
        long pairs = 0;                                 // up to n(n - 1)/2, so long
        for (int fare : fares) {
            pairs += count.getOrDefault(voucher - fare, 0);
            count.merge(fare, 1, Integer::sum);
        }
        return pairs;
    }

    public static void main(String[] args) {
        int[] fares = {450, 300, 820, 150, 300, 600};   // one booking counter's fares in rupees
        System.out.println("first pair for 600: " + Arrays.toString(pairForVoucher(fares, 600)));
        System.out.println("pairs that make 600: " + pairsForVoucher(fares, 600));
        System.out.println("first pair for 1200: " + Arrays.toString(pairForVoucher(fares, 1200)));
    }
}
