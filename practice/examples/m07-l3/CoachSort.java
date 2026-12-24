import java.util.Arrays;

// Stable counting sort of Rail Saathi passengers by coach number (lesson 7.3). Coach numbers
// are small (0 to 5), so counting them is cheaper than comparing them.
public class CoachSort {
    record Passenger(String name, int coach) {
        @Override public String toString() { return name + "/" + coach; }
    }

    static Passenger[] sortByCoach(Passenger[] in, int maxCoach) {
        int[] count = new int[maxCoach + 1];
        for (Passenger p : in) count[p.coach()]++;                 // how many in each coach
        System.out.println("counts:        " + Arrays.toString(count));
        for (int c = 1; c <= maxCoach; c++) count[c] += count[c - 1];
        // now count[c] = how many passengers are in coaches 0..c = one past the last slot of coach c
        System.out.println("end positions: " + Arrays.toString(count));
        Passenger[] out = new Passenger[in.length];
        for (int i = in.length - 1; i >= 0; i--) {                  // right to left keeps it stable
            Passenger p = in[i];
            out[--count[p.coach()]] = p;
        }
        return out;
    }

    public static void main(String[] args) {
        Passenger[] booked = {                                      // in booking order
            new Passenger("Asha", 3), new Passenger("Ravi", 1), new Passenger("Meera", 3),
            new Passenger("Kabir", 0), new Passenger("Neha", 1), new Passenger("Imran", 5),
            new Passenger("Divya", 3)};
        Passenger[] sorted = sortByCoach(booked, 5);
        System.out.println("by coach:      " + Arrays.toString(sorted));
    }
}
