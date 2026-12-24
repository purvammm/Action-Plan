import java.util.HashMap;
import java.util.Map;

public class TrUpdateOrder1 {
    // Indices of two different bookings whose fares add up to the voucher value.
    static String pair(int[] fares, int voucher) {
        Map<Integer, Integer> where = new HashMap<>();
        for (int i = 0; i < fares.length; i++) {
            where.put(fares[i], i);
            Integer j = where.get(voucher - fares[i]);
            if (j != null) return j + " " + i;
        }
        return "none";
    }

    public static void main(String[] args) {
        System.out.println(pair(new int[]{300, 450, 150}, 600));
        System.out.println(pair(new int[]{200, 500}, 700));
    }
}
