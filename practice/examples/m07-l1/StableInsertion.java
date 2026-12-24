import java.util.Arrays;

// Insertion sort of bookings by fare: with > it is stable, with >= equal fares come out reversed
// (lesson 7.1, Try it).
public class StableInsertion {
    record Booking(String pnr, int fare) {
        @Override public String toString() { return pnr + ":" + fare; }
    }

    static void sort(Booking[] a, boolean strict) {
        for (int i = 1; i < a.length; i++) {
            Booking cur = a[i];
            int j = i - 1;
            while (j >= 0 && (strict ? a[j].fare() > cur.fare() : a[j].fare() >= cur.fare())) {
                a[j + 1] = a[j];
                j--;
            }
            a[j + 1] = cur;
        }
    }

    public static void main(String[] args) {
        Booking[] input = {new Booking("P1", 450), new Booking("P2", 300), new Booking("P3", 450),
                           new Booking("P4", 300), new Booking("P5", 450)};
        Booking[] strict = input.clone(), loose = input.clone();
        sort(strict, true);
        sort(loose, false);
        System.out.println("with >  : " + Arrays.toString(strict));
        System.out.println("with >= : " + Arrays.toString(loose));
    }
}
