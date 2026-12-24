public class TrConstraint1 {
    // Platform temperatures are whole degrees from -20 to 50.
    static int mostCommon(int[] temps) {
        int[] count = new int[51];
        int best = temps[0];
        for (int t : temps) {
            count[t]++;
            if (count[t] > count[best]) best = t;
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(mostCommon(new int[]{31, 12, 31, 7}));
        try {
            System.out.println(mostCommon(new int[]{4, -3, -3}));
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("crash: " + e.getMessage());
        }
    }
}
