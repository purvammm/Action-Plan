import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.ByteBuffer;
import java.nio.channels.*;
import java.util.Arrays;
import java.util.Queue;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/**
 * One echo service, four server designs, the same load: 5,000 connections that each send a 64-byte
 * message every 50 ms (100,000 echoes a second in total), 20 messages each.
 *   1. a reactor: ONE thread with a Selector (epoll on Linux, kqueue on macOS) watching every socket;
 *   2. one acceptor plus one event loop per core (the Netty and Nginx shape);
 *   3. thread per connection on virtual threads (blocking code; the JDK parks the threads on its own poller);
 *   4. thread per connection on platform threads (one OS thread per socket).
 * Client and server share one JVM and the same cores, so read the shape, not the exact numbers.
 * Run with: java EchoLoad.java
 */
public class EchoLoad {

    static final int CONNECTIONS = 5_000, MESSAGES = 20, SIZE = 64;
    static final long PERIOD_NS = 50_000_000;                         // each connection sends every 50 ms
    static final int CORES = Runtime.getRuntime().availableProcessors();
    static final AtomicLong selects = new AtomicLong(), readyKeys = new AtomicLong();

    public static void main(String[] args) throws Exception {
        System.out.printf("%d connections, one %d-byte message every 50 ms each (%d echoes/s), %d cores%n%n",
                CONNECTIONS, SIZE, CONNECTIONS * 20, CORES);
        run("reactor, 1 event loop", "1", s -> Thread.ofPlatform().daemon().start(() -> loop(s, null)));
        System.out.printf("    select() calls %d, ready sockets per call %.0f on average%n",
                selects.get(), readyKeys.get() / (double) Math.max(1, selects.get()));
        run("reactor, 1 event loop per core", String.valueOf(CORES), EchoLoad::acceptorAndLoops);
        run("thread per connection, virtual", "about " + CORES + " carriers", s -> perConnection(s, Thread.ofVirtual()));
        run("thread per connection, platform", String.valueOf(CONNECTIONS), s -> perConnection(s, Thread.ofPlatform().daemon()));
    }

    interface Server { Thread start(ServerSocketChannel s) throws IOException; }

    static void run(String label, String serverThreads, Server design) throws Exception {
        ServerSocketChannel server = ServerSocketChannel.open()
                .bind(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), CONNECTIONS);
        Thread main = design.start(server);
        long[] latencies = new long[CONNECTIONS * MESSAGES];
        AtomicInteger count = new AtomicInteger();
        CountDownLatch connected = new CountDownLatch(CONNECTIONS);
        try (ExecutorService clients = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int c = 0; c < CONNECTIONS; c++) {
                long offset = c * (PERIOD_NS / CONNECTIONS);           // spread the senders over the period
                clients.submit(() -> {
                    try (SocketChannel ch = SocketChannel.open(server.getLocalAddress())) {
                        connected.countDown();
                        connected.await();                             // every socket is open before traffic starts
                        ByteBuffer out = ByteBuffer.allocate(SIZE), in = ByteBuffer.allocate(SIZE);
                        long start = System.nanoTime() + offset;
                        for (int m = 0; m < MESSAGES; m++) {
                            long wait = start + m * PERIOD_NS - System.nanoTime();
                            if (wait > 0) Thread.sleep(wait / 1_000_000, (int) (wait % 1_000_000));
                            out.clear(); in.clear();
                            long t0 = System.nanoTime();
                            while (out.hasRemaining()) ch.write(out);
                            while (in.hasRemaining()) if (ch.read(in) < 0) throw new IOException("closed");
                            latencies[count.getAndIncrement()] = System.nanoTime() - t0;
                        }
                    }
                    return null;
                });
            }
        }
        int n = count.get();
        Arrays.sort(latencies, 0, n);
        System.out.printf("  %-34s p50 %.2f ms, p99 %.2f ms, server OS threads %s%n",
                label, latencies[n / 2] / 1e6, latencies[(int) (n * 0.99)] / 1e6, serverThreads);
        server.close();
        main.join(2_000);
    }

    /** Netty's shape: one thread accepts, then hands each socket to one of CORES event loops in turn. */
    static Thread acceptorAndLoops(ServerSocketChannel server) {
        @SuppressWarnings("unchecked") Queue<SocketChannel>[] inbox = new Queue[CORES];
        Selector[] selectors = new Selector[CORES];
        for (int i = 0; i < CORES; i++) {
            inbox[i] = new ConcurrentLinkedQueue<>();
            try { selectors[i] = Selector.open(); } catch (IOException e) { throw new RuntimeException(e); }
            Selector sel = selectors[i];
            Queue<SocketChannel> q = inbox[i];
            Thread.ofPlatform().daemon().start(() -> loop(server, new Object[] {sel, q}));
        }
        return Thread.ofPlatform().daemon().start(() -> {
            try {
                for (int i = 0; ; i++) {
                    SocketChannel ch = server.accept();              // blocking accept on its own thread
                    inbox[i % CORES].add(ch);
                    selectors[i % CORES].wakeup();                   // the loop registers it on its next turn
                }
            } catch (IOException closed) { }
        });
    }

    /** An event loop. With inbox == null it also accepts; otherwise it takes new sockets from its inbox. */
    @SuppressWarnings("unchecked")
    static void loop(ServerSocketChannel server, Object[] inbox) {
        try (Selector selector = inbox == null ? Selector.open() : (Selector) inbox[0]) {
            if (inbox == null) { server.configureBlocking(false); server.register(selector, SelectionKey.OP_ACCEPT); }
            while (server.isOpen()) {
                int ready = selector.select(200);                    // one epoll_wait for every socket it owns
                if (inbox == null) { selects.incrementAndGet(); readyKeys.addAndGet(ready); }
                else for (SocketChannel ch; (ch = ((Queue<SocketChannel>) inbox[1]).poll()) != null; ) register(ch, selector);
                for (var it = selector.selectedKeys().iterator(); it.hasNext(); ) {
                    SelectionKey key = it.next();
                    it.remove();
                    if (key.isValid() && key.isAcceptable()) {
                        for (SocketChannel ch; (ch = server.accept()) != null; ) register(ch, selector);
                    } else if (key.isValid() && key.isReadable()) {
                        SocketChannel ch = (SocketChannel) key.channel();
                        ByteBuffer buf = (ByteBuffer) key.attachment();
                        if (ch.read(buf) < 0) { key.cancel(); ch.close(); continue; }
                        buf.flip();
                        ch.write(buf);                               // never blocks: writes what fits now
                        if (buf.hasRemaining()) key.interestOps(SelectionKey.OP_WRITE);  // wait for space
                        else buf.clear();
                    } else if (key.isValid() && key.isWritable()) {
                        ByteBuffer buf = (ByteBuffer) key.attachment();
                        ((SocketChannel) key.channel()).write(buf);
                        if (!buf.hasRemaining()) { buf.clear(); key.interestOps(SelectionKey.OP_READ); }
                    }
                }
            }
        } catch (IOException e) {
            if (server.isOpen()) e.printStackTrace();
        }
    }

    static void register(SocketChannel ch, Selector selector) throws IOException {
        ch.configureBlocking(false);
        ch.register(selector, SelectionKey.OP_READ, ByteBuffer.allocate(256));
    }

    /** Blocking style: accept, then give each connection its own thread that reads and writes. */
    static Thread perConnection(ServerSocketChannel server, Thread.Builder threads) {
        return Thread.ofPlatform().daemon().start(() -> {
            try {
                while (true) {
                    SocketChannel ch = server.accept();
                    threads.start(() -> {
                        ByteBuffer buf = ByteBuffer.allocate(256);
                        try (ch) {
                            while (ch.read(buf) >= 0) {                  // this thread waits until bytes arrive
                                buf.flip();
                                while (buf.hasRemaining()) ch.write(buf);
                                buf.clear();
                            }
                        } catch (IOException ignored) { }
                    });
                }
            } catch (IOException closed) { }
        });
    }
}
