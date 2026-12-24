import java.util.Arrays;

public class FirstTrain {
    // Departures from Vadodara Junction on one Rail Saathi timetable, in minutes after midnight.
    static final int[] DEPARTS = {330, 345, 410, 465, 525, 600, 615, 790};

    static String hhmm(int minutes) {
        return String.format("%02d:%02d", minutes / 60, minutes % 60);
    }

    // The one template: the first index whose departure is at or after t (DEPARTS.length if none).
    // Invariant: departs[i] < t for every i < lo, and departs[i] >= t for every i >= hi.
    static int firstAtOrAfter(int[] departs, int t) {
        int lo = 0, hi = departs.length, iterations = 0;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            boolean atOrAfter = departs[mid] >= t;
            iterations++;
            System.out.printf("  lo=%d hi=%d width=%d mid=%d  %s >= %s? %-5b -> %s%n", lo, hi, hi - lo, mid,
                    hhmm(departs[mid]), hhmm(t), atOrAfter, atOrAfter ? "hi = " + mid : "lo = " + (mid + 1));
            if (atOrAfter) hi = mid;
            else lo = mid + 1;
        }
        System.out.printf("  stop: lo = hi = %d after %d iterations%n", lo, iterations);
        return lo;
    }

    // The closed convention, for "is there a departure at exactly t?".
    // Invariant: if t is in departs, it lies in departs[lo..hi].
    static int indexOf(int[] departs, int t) {
        int lo = 0, hi = departs.length - 1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            System.out.printf("  lo=%d hi=%d mid=%d  %s%n", lo, hi, mid, hhmm(departs[mid]));
            if (departs[mid] == t) return mid;
            if (departs[mid] < t) lo = mid + 1;
            else hi = mid - 1;
        }
        return -1;
    }

    public static void main(String[] args) {
        System.out.println("Departures: " + Arrays.toString(Arrays.stream(DEPARTS).mapToObj(FirstTrain::hhmm).toArray()));
        for (int t : new int[]{500, 300, 840}) {
            System.out.println("First train at or after " + hhmm(t) + ":");
            int i = firstAtOrAfter(DEPARTS, t);
            System.out.println("  answer: " + (i < DEPARTS.length ? "index " + i + ", " + hhmm(DEPARTS[i]) : "index " + i + " = n, no train left today"));
        }
        for (int t : new int[]{600, 605}) {
            System.out.println("A departure at exactly " + hhmm(t) + "?");
            System.out.println("  answer: " + indexOf(DEPARTS, t));
        }
    }
}
