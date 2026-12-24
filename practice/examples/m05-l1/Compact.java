import java.util.Arrays;

public class Compact {
    // Keeps the fares of valid tickets (fare > 0) at the front of fares, in their original
    // order, and returns how many were kept. A cancelled ticket is stored as -1.
    static int keepValid(int[] fares) {
        int write = 0;                                  // the slot for the next kept fare
        // Invariant: fares[0..write) holds the valid fares of fares[0..read) in order, and
        // write <= read, so every write lands on a slot whose value has already been read.
        for (int read = 0; read < fares.length; read++) {
            if (fares[read] > 0) {
                fares[write] = fares[read];
                write++;
            }
        }
        return write;
    }

    public static void main(String[] args) {
        // One Rail Saathi booking counter's tickets for the day, -1 for a cancellation.
        int[] fares = {450, -1, 300, -1, -1, 820, 120};
        int kept = keepValid(fares);
        System.out.println("kept " + kept + ": " + Arrays.toString(Arrays.copyOf(fares, kept)));
        // Only the first `kept` slots are the answer; the rest still hold old values.
        System.out.println("whole array: " + Arrays.toString(fares));
    }
}
