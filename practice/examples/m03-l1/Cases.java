// Lesson 3.1 · Best, worst and average cases of one method. A linear search for a train number
// in the day's list counts its comparisons, so the three cases can be read off the output.
// Run: java --source 21 Cases.java
public class Cases {
    static long comparisons;

    // Returns the position of train number target, or -1 if it does not run today.
    static int find(int[] trains, int target) {
        for (int i = 0; i < trains.length; i++) {
            comparisons++;
            if (trains[i] == target) return i;
        }
        return -1;
    }

    public static void main(String[] args) {
        int n = 1000;
        int[] trains = new int[n];
        for (int i = 0; i < n; i++) trains[i] = 12001 + 2 * i;      // train numbers 12001, 12003, ...

        comparisons = 0;
        find(trains, 12001);
        System.out.println("best case (first train): " + comparisons + " comparison");
        comparisons = 0;
        find(trains, 99999);
        System.out.println("worst case (not in the list): " + comparisons + " comparisons");

        comparisons = 0;
        for (int target : trains) find(trains, target);                 // every position once
        System.out.println("average over the " + n + " trains in the list: " + (double) comparisons / n + " comparisons");
        System.out.println("(n + 1) / 2 = " + (n + 1) / 2.0);
    }
}
