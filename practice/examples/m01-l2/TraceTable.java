// A loop worth tracing by hand: passengers on one Rail Saathi train after each station.
// Write your own trace table first (one row per iteration), then run this file and compare.
public class TraceTable {
    public static void main(String[] args) {
        int[] boarding  = {40, 25, 10, 30};
        int[] alighting = { 0, 15, 30, 10};
        int onBoard = 0, peak = 0, peakStation = -1;
        System.out.println("i | alight | board | onBoard | peak | peakStation");
        for (int i = 0; i < boarding.length; i++) {
            onBoard = onBoard - alighting[i] + boarding[i];   // people get off before others get on
            if (onBoard > peak) {                             // strictly greater: a tie keeps the earlier station
                peak = onBoard;
                peakStation = i;
            }
            System.out.println(i + " | " + alighting[i] + " | " + boarding[i] + " | " + onBoard + " | " + peak + " | " + peakStation);
        }
        int total = 0;
        for (int b : boarding) total += b;
        System.out.println("busiest after station " + peakStation + " with " + peak + " on board");
        System.out.println("average boarding per station: " + total / boarding.length);   // int / int
    }
}
