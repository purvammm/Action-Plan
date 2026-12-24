import java.util.*;

// Lesson 21.2 · Six crew members must be split evenly between training in Mumbai and in Delhi;
// fares[i] = {Mumbai fare, Delhi fare} in rupees. Exchange argument: sort by (Mumbai - Delhi), the
// extra cost of sending that person to Mumbai, and send the first half to Mumbai.
public class CrewCities {
    static int bySaving(int[][] fares) {
        int[][] people = fares.clone();
        Arrays.sort(people, Comparator.comparingInt(f -> f[0] - f[1]));   // |difference| < 10^4: no overflow
        int half = people.length / 2, total = 0;
        for (int i = 0; i < people.length; i++) total += i < half ? people[i][0] : people[i][1];
        return total;
    }

    static int cheapestMumbaiFirst(int[][] fares) {       // the tempting rule
        int[][] people = fares.clone();
        Arrays.sort(people, Comparator.comparingInt(f -> f[0]));
        int half = people.length / 2, total = 0;
        for (int i = 0; i < people.length; i++) total += i < half ? people[i][0] : people[i][1];
        return total;
    }

    static int bruteForce(int[][] fares) {               // every way to choose who goes to Mumbai
        int n = fares.length, best = Integer.MAX_VALUE;
        for (int mask = 0; mask < (1 << n); mask++) {
            if (Integer.bitCount(mask) != n / 2) continue;
            int total = 0;
            for (int i = 0; i < n; i++) total += (mask >> i & 1) == 1 ? fares[i][0] : fares[i][1];
            best = Math.min(best, total);
        }
        return best;
    }

    public static void main(String[] args) {
        int[][] fares = {{2100, 4300}, {3900, 2600}, {1800, 1700}, {4500, 3000}, {2600, 2900}, {3100, 5200}};
        StringBuilder sb = new StringBuilder();
        for (int[] f : fares) sb.append(" ").append(Arrays.toString(f));
        System.out.println("fares (Mumbai, Delhi):" + sb);
        int[][] sorted = fares.clone();
        Arrays.sort(sorted, Comparator.comparingInt(f -> f[0] - f[1]));
        StringBuilder d = new StringBuilder();
        for (int[] f : sorted) d.append(" ").append(f[0] - f[1]);
        System.out.println("sorted by Mumbai - Delhi:" + d);
        System.out.println("first 3 to Mumbai, the rest to Delhi: Rs " + bySaving(fares));
        System.out.println("best of all 20 splits: Rs " + bruteForce(fares));
        System.out.println("the 3 cheapest Mumbai fares to Mumbai: Rs " + cheapestMumbaiFirst(fares));
    }
}
