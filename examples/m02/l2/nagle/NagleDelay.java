import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.Arrays;

/**
 * Shows the classic interaction between Nagle's algorithm and delayed ACKs. A client sends a
 * small request as two writes (a 32-byte header, then a 32-byte body) and waits for a 1-byte
 * reply, 40 times, over the loopback interface, so the network itself costs microseconds.
 * With Nagle on (Java's default), the body waits until the header is acknowledged, and the
 * server's kernel delays that ACK, hoping to send it with a reply that cannot exist yet.
 * Run with: java NagleDelay.java
 */
public class NagleDelay {

    static final int MESSAGE = 64;              // header + body
    static final int ROUNDS = 40;

    public static void main(String[] args) throws Exception {
        try (ServerSocket server = new ServerSocket(0, 50, InetAddress.getLoopbackAddress())) {
            Thread.ofPlatform().daemon().start(() -> acceptLoop(server));
            int port = server.getLocalPort();
            System.out.printf("%d request/response exchanges of %d bytes over loopback%n%n", ROUNDS, MESSAGE);
            System.out.println("  client                               avg ms   p50 ms   max ms");
            double nagle = run(port, false, false, "two writes, Nagle on (Java default)");
            double nodelay = run(port, true, false, "two writes, TCP_NODELAY            ");
            double single = run(port, false, true, "one write,  Nagle on               ");
            System.out.printf("%nTwo small writes with Nagle on were %.0f times slower than with TCP_NODELAY.%n", nagle / nodelay);
            System.out.printf("Writing the whole request at once (%.3f ms) avoids the stall without TCP_NODELAY.%n", single);
        }
    }

    /** Runs ROUNDS exchanges on a fresh connection; prints and returns the average in ms. */
    static double run(int port, boolean noDelay, boolean oneWrite, String label) throws IOException {
        try (Socket socket = new Socket(InetAddress.getLoopbackAddress(), port)) {
            socket.setTcpNoDelay(noDelay);
            OutputStream out = socket.getOutputStream();
            InputStream in = socket.getInputStream();
            byte[] header = new byte[MESSAGE / 2], body = new byte[MESSAGE / 2], both = new byte[MESSAGE];
            long[] took = new long[ROUNDS];
            for (int i = 0; i < ROUNDS; i++) {
                long t0 = System.nanoTime();
                if (oneWrite) {
                    out.write(both);                // one segment carries the whole request
                } else {
                    out.write(header);              // goes out at once: nothing is in flight
                    out.write(body);                // Nagle holds it until the header is ACKed
                }
                if (in.read() < 0) throw new EOFException("server closed");
                took[i] = System.nanoTime() - t0;
            }
            Arrays.sort(took);
            double avg = Arrays.stream(took).average().orElse(0) / 1e6;
            System.out.printf("  %s %8.3f %8.3f %8.3f%n", label, avg, took[ROUNDS / 2] / 1e6, took[ROUNDS - 1] / 1e6);
            return avg;
        }
    }

    static void acceptLoop(ServerSocket server) {
        try {
            while (true) {
                Socket s = server.accept();
                Thread.ofPlatform().daemon().start(() -> serve(s));
            }
        } catch (IOException closed) {
            // the server socket was closed at the end of main
        }
    }

    /** Reads one whole request, then answers with one byte (the reply has TCP_NODELAY set). */
    static void serve(Socket s) {
        try (s) {
            s.setTcpNoDelay(true);
            InputStream in = s.getInputStream();
            OutputStream out = s.getOutputStream();
            byte[] buf = new byte[MESSAGE];
            while (true) {
                int got = 0;
                while (got < MESSAGE) {
                    int n = in.read(buf, got, MESSAGE - got);
                    if (n < 0) return;
                    got += n;
                }
                out.write(1);
            }
        } catch (IOException e) {
            // client went away
        }
    }
}
