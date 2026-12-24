import java.util.Arrays;

public class TrContract1 {
    // The task: return the second-highest distinct fare, or -1 if there is none.
    static int secondHighest(int[] fares) {
        int[] sorted = fares.clone();
        Arrays.sort(sorted);
        return sorted.length >= 2 ? sorted[sorted.length - 2] : -1;
    }

    public static void main(String[] args) {
        System.out.println(secondHighest(new int[]{120, 450, 450, 300}));
        System.out.println(secondHighest(new int[]{75, 75}));
        System.out.println(secondHighest(new int[]{90}));
    }
}
