import java.util.ArrayList;
import java.util.List;

/**
 * Simulates head-of-line blocking (simplified model, no real network). Arjun's app opens the
 * match centre and asks for three responses on one connection: the live score (3 packets), the
 * commentary (8 packets) and a player photo (14 packets). The server interleaves them one packet
 * per stream in turn, 1 ms apart; the one-way delay is 20 ms (a 40 ms round trip). The first
 * packet of the photo is lost. Both transports detect the loss the same way (three later packets
 * acknowledged) and retransmit at once; the only difference is what the receiver may deliver.
 *   HTTP/2 over TCP:  one ordered byte stream, so nothing after the gap reaches the app.
 *   HTTP/3 over QUIC: each stream is ordered on its own, so only the photo waits.
 * Run with: java StreamStall.java
 */
public class StreamStall {

    record Packet(int seq, int stream, double sentMs) {}

    static final String[] NAMES = {"live score (score.json)", "commentary (commentary.json)", "player photo (photo.webp)"};
    static final int[] SIZES = {3, 8, 14};          // packets per response
    static final double ONE_WAY_MS = 20, GAP_MS = 1;

    public static void main(String[] args) {
        List<Packet> packets = interleave();
        System.out.printf("%d packets, 1 ms apart, %.0f ms round trip; packet %d (the photo's first) is lost%n%n",
                packets.size(), 2 * ONE_WAY_MS, 2);
        double[] none = simulate(packets, -1, false);
        double[] tcp = simulate(packets, 2, false);
        double[] quic = simulate(packets, 2, true);
        System.out.println("  response complete at (ms)       no loss   HTTP/2 over TCP   HTTP/3 over QUIC");
        for (int s = 0; s < NAMES.length; s++) {
            System.out.printf("  %-30s %8.0f %17.0f %18.0f%n", NAMES[s], none[s], tcp[s], quic[s]);
        }
        System.out.printf("%nOver TCP the score waited %.0f ms for a photo packet it did not need.%n", tcp[0] - none[0]);
        System.out.printf("Over QUIC only the photo paid for its own lost packet (+%.0f ms).%n", quic[2] - none[2]);
    }

    /** One packet per stream in turn, as a scheduler with equal priorities does. */
    static List<Packet> interleave() {
        List<Packet> out = new ArrayList<>();
        int[] left = SIZES.clone();
        int seq = 0;
        while (left[0] + left[1] + left[2] > 0) {
            for (int s = 0; s < left.length; s++) {
                if (left[s] > 0) { out.add(new Packet(seq, s, seq * GAP_MS)); seq++; left[s]--; }
            }
        }
        return out;
    }

    /** Returns, per stream, when its last byte is delivered to the application. */
    static double[] simulate(List<Packet> packets, int lost, boolean perStreamOrder) {
        int n = packets.size();
        double[] arrival = new double[n];
        for (Packet p : packets) arrival[p.seq()] = p.sentMs() + ONE_WAY_MS;
        if (lost >= 0) {
            // The sender learns that lost+1, lost+2 and lost+3 arrived one round trip after sending
            // lost+3, declares the gap lost (packet threshold 3) and sends the data again.
            double resentAt = packets.get(lost + 3).sentMs() + 2 * ONE_WAY_MS;
            arrival[lost] = resentAt + ONE_WAY_MS;
        }
        double[] delivered = new double[n];
        double[] lastInStream = new double[SIZES.length];
        double lastOverall = 0;
        double[] done = new double[SIZES.length];
        for (Packet p : packets) {
            double ready = perStreamOrder ? lastInStream[p.stream()] : lastOverall;
            delivered[p.seq()] = Math.max(arrival[p.seq()], ready);   // in order: wait for the gap
            lastInStream[p.stream()] = delivered[p.seq()];
            lastOverall = Math.max(lastOverall, delivered[p.seq()]);
            done[p.stream()] = Math.max(done[p.stream()], delivered[p.seq()]);
        }
        return done;
    }
}
