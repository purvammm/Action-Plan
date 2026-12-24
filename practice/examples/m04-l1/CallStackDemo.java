public class CallStackDemo {
    // fareFrom(fares, i) returns the total fare of the segments i, i + 1, ..., fares.length - 1.
    // Each call prints one line when it starts and one when it returns, indented by its depth.
    static int fareFrom(int[] fares, int i) {
        String pad = "  ".repeat(i);                   // the frame for i sits i levels above the first
        System.out.println(pad + "call fareFrom(i = " + i + ")");
        if (i == fares.length) {                       // the smallest input: no segments left
            System.out.println(pad + "return 0 (no segments left)");
            return 0;
        }
        int rest = fareFrom(fares, i + 1);             // this frame waits here, keeping its own i
        int total = fares[i] + rest;
        System.out.println(pad + "return " + fares[i] + " + " + rest + " = " + total);
        return total;
    }

    public static void main(String[] args) {
        // Rail Saathi fares in rupees: Mumbai-Surat, Surat-Vadodara, Vadodara-Ahmedabad.
        int[] fares = {120, 85, 60};
        int total = fareFrom(fares, 0);
        System.out.println("total fare = " + total);
    }
}
