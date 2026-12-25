import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.ByteBuffer;
import java.nio.channels.SelectionKey;
import java.nio.channels.Selector;
import java.nio.channels.ServerSocketChannel;
import java.nio.channels.SocketChannel;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;

/**
 * Back-pressure at the socket: a score server pushes updates to a phone that has stopped reading
 * (an app in the background, or a phone in a lift with no signal).
 *   1. Non-blocking writes succeed until the kernel's buffers are full, then write() returns 0.
 *   2. The server keeps its own bounded queue per connection and conflates: a newer score replaces older ones.
 *   3. When the phone reads again, OP_WRITE fires and the server drains the queue.
 * Run with: java SlowPhone.java
 */
public class SlowPhone {

    static final int QUEUE_LIMIT = 50;                                // application-level cap per connection

    public static void main(String[] args) throws Exception {
        try (ServerSocketChannel server = ServerSocketChannel.open()
                     .bind(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0));
             SocketChannel phone = SocketChannel.open(server.getLocalAddress());
             SocketChannel conn = server.accept();
             Selector selector = Selector.open()) {
            conn.configureBlocking(false);                               // the server side never blocks

            // 1. Fill the pipe: 1 KB padded messages until the kernel refuses more.
            long accepted = 0;
            int seq = 0;
            while (true) {
                ByteBuffer msg = message(++seq, 1024);
                int n = conn.write(msg);
                accepted += n;
                if (msg.hasRemaining()) break;                           // partial write or 0: buffers are full
            }
            System.out.printf("1. the phone stopped reading; after %d messages (%d KB, held in the server's send buffer and the phone's receive buffer) write() took no more%n",
                    seq, accepted / 1024);
            SelectionKey key = conn.register(selector, SelectionKey.OP_WRITE);
            System.out.printf("   select() for OP_WRITE with a 300 ms time-out returned %d ready sockets%n", selector.select(300));

            // 2. Updates keep coming every ball; queue them, but never more than QUEUE_LIMIT.
            ArrayDeque<ByteBuffer> queue = new ArrayDeque<>();
            int dropped = 0;
            for (int i = 0; i < 1_000; i++) {
                if (queue.size() == QUEUE_LIMIT) { queue.pollFirst(); dropped++; } // the oldest score is stale anyway
                queue.addLast(message(++seq, 1024));
            }
            System.out.printf("2. 1000 more updates arrived: %d queued in the application, %d stale ones dropped%n",
                    queue.size(), dropped);

            // 3. The phone reads everything the kernel holds; the socket becomes writable again.
            Thread reader = Thread.ofVirtual().start(() -> drain(phone));
            int ready = selector.select(5_000);
            int sent = 0;
            while (!queue.isEmpty()) {
                if (selector.select(1_000) == 0 && !key.isWritable()) continue;
                selector.selectedKeys().clear();
                ByteBuffer head = queue.peekFirst();
                conn.write(head);
                if (!head.hasRemaining()) { queue.pollFirst(); sent++; }
            }
            System.out.printf("3. the phone read again: the socket became writable (%d ready), the queue drained (%d sent), last #%d%n",
                    ready, sent, seq);
            conn.shutdownOutput();
            reader.join();
        }
    }

    /** A score update padded to `size` bytes, like a JSON event with commentary. */
    static ByteBuffer message(int seq, int size) {
        byte[] b = new byte[size];
        byte[] head = ("{\"seq\":" + seq + ",\"score\":\"MUM 168/4\"}").getBytes(StandardCharsets.UTF_8);
        System.arraycopy(head, 0, b, 0, head.length);
        b[size - 1] = '\n';
        return ByteBuffer.wrap(b);
    }

    static void drain(SocketChannel phone) {
        ByteBuffer buf = ByteBuffer.allocate(64 * 1024);
        try {
            while (phone.read(buf) >= 0) buf.clear();
        } catch (Exception ignored) { }
    }
}
