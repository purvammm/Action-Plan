import java.util.Arrays;

public class SmallestFreeSeat {
    static int swaps = 0;

    // The smallest positive seat number that does not appear in booked. The array is used as
    // its own table: value v (1 <= v <= n) belongs at index v - 1.
    static int smallestFree(int[] booked) {
        int n = booked.length;
        for (int i = 0; i < n; i++) {
            // Keep placing whatever sits at i until it is out of range, already home,
            // or a copy of a value that is already home.
            while (booked[i] >= 1 && booked[i] <= n && booked[booked[i] - 1] != booked[i]) {
                int home = booked[i] - 1;
                int t = booked[home];
                booked[home] = booked[i];
                booked[i] = t;
                swaps++;
            }
        }
        // Now booked[v - 1] == v for every v in 1..n that occurs, so the first slot that
        // does not hold its own number names the answer.
        for (int i = 0; i < n; i++) {
            if (booked[i] != i + 1) return i + 1;
        }
        return n + 1;
    }

    public static void main(String[] args) {
        // Seat numbers sent by three counters: a duplicate, a failed scan (-2) and a seat in another coach (7).
        int[] booked = {4, 1, -2, 1, 7, 2};
        int answer = smallestFree(booked);
        System.out.println("after placement: " + Arrays.toString(booked));
        System.out.println("swaps: " + swaps);
        System.out.println("smallest free seat: " + answer);
    }
}
