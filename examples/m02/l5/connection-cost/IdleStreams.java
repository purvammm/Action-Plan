import com.sun.net.httpserver.HttpServer;
import java.io.OutputStream;
import java.lang.management.ManagementFactory;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.ByteBuffer;
import java.nio.channels.SocketChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * What does an idle live-score connection cost a server? Opens 10,000 server-sent-event streams to the
 * JDK's HttpServer (one virtual thread per stream) and measures heap, process memory and kernel socket
 * memory per connection. Clients and server share this process; the clients are bare sockets.
 * The /proc lines work on Linux and WSL 2. Run with: java IdleStreams.java
 */
public class IdleStreams {

    static final int STREAMS = 10_000;

    public static void main(String[] args) throws Exception {
        AtomicInteger open = new AtomicInteger();
        CountDownLatch release = new CountDownLatch(1);
        HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 4096);
        server.createContext("/v1/matches/t20-final/events", ex -> {
            ex.getResponseHeaders().set("Content-Type", "text/event-stream");
            ex.sendResponseHeaders(200, 0);
            try (OutputStream out = ex.getResponseBody()) {
                out.write("retry: 3000\n\n: connected\n\n".getBytes(StandardCharsets.UTF_8));
                out.flush();
                open.incrementAndGet();
                release.await(60, TimeUnit.SECONDS);            // idle: in production, a heartbeat every 15-30 s
            } catch (InterruptedException ignored) { }
        });
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();

        long heap0 = heapUsed(), rss0 = rssKb(), sock0 = socketPages();
        byte[] get = ("GET /v1/matches/t20-final/events HTTP/1.1\r\nHost: localhost\r\nAccept: text/event-stream\r\n\r\n")
                .getBytes(StandardCharsets.US_ASCII);
        List<SocketChannel> phones = new ArrayList<>();
        for (int i = 0; i < STREAMS; i++) {
            SocketChannel ch = SocketChannel.open(server.getAddress());
            ch.write(ByteBuffer.wrap(get));                       // the phone never reads: the reply waits in its buffer
            phones.add(ch);
        }
        while (open.get() < STREAMS) Thread.sleep(50);
        Thread.sleep(500);
        long heap = heapUsed() - heap0, rss = rssKb() - rss0, sock = socketPages() - sock0;
        System.out.printf("%d open event streams, %d OS threads in the process%n", open.get(), osThreads());
        System.out.printf("  Java heap      %.1f KB per stream (HttpServer exchange, buffers, a parked virtual thread)%n", heap / 1024.0 / STREAMS);
        if (rss0 > 0) System.out.printf("  process RSS    %.1f KB per stream (heap pages plus native memory)%n", rss / (double) STREAMS);
        if (sock0 >= 0) System.out.printf("  kernel TCP     %.1f KB per stream (socket buffers, both ends of each loopback pair)%n", sock * 4.0 / STREAMS);
        System.out.printf("  file descriptors: 2 per stream here (client and server end); 1 on a real server%n");
        System.out.printf("At this cost, 1 million idle streams need about %.1f GB of heap on one server%n", heap / (double) STREAMS * 1_000_000 / 1e9);
        release.countDown();
        for (SocketChannel ch : phones) ch.close();
        server.stop(0);
        System.exit(0);
    }

    static long heapUsed() throws InterruptedException {
        for (int i = 0; i < 3; i++) { System.gc(); Thread.sleep(100); }
        return ManagementFactory.getMemoryMXBean().getHeapMemoryUsage().getUsed();
    }

    static int osThreads() {
        return ManagementFactory.getThreadMXBean().getThreadCount();
    }

    /** VmRSS of this process in KB, or 0 when /proc is missing. */
    static long rssKb() {
        try {
            for (String l : Files.readAllLines(Path.of("/proc/self/status"))) if (l.startsWith("VmRSS:")) return Long.parseLong(l.replaceAll("\\D", ""));
        } catch (Exception ignored) { }
        return 0;
    }

    /** Pages of memory the kernel has allocated to TCP sockets ("mem" in /proc/net/sockstat), or -1. */
    static long socketPages() {
        try {
            for (String l : Files.readAllLines(Path.of("/proc/net/sockstat"))) {
                if (l.startsWith("TCP:")) { String[] f = l.split("\\s+"); return Long.parseLong(f[f.length - 1]); }
            }
        } catch (Exception ignored) { }
        return -1;
    }
}
