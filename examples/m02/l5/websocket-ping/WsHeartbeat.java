import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.CountDownLatch;

/**
 * A WebSocket from the wire up: a hand-written server (plain socket, RFC 6455 framing) and the JDK's
 * WebSocket client. It prints the HTTP upgrade, a score pushed by the server, the ping/pong heartbeat
 * (the client answers pings by itself) and the closing handshake. Run with: java WsHeartbeat.java
 */
public class WsHeartbeat {

    static final String GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";   // fixed by RFC 6455
    static final CountDownLatch pingPrinted = new CountDownLatch(1);         // keeps the transcript in order

    public static void main(String[] args) throws Exception {
        try (ServerSocket listener = new ServerSocket(0, 50, InetAddress.getLoopbackAddress())) {
            Thread server = Thread.ofVirtual().start(() -> serve(listener));
            CountDownLatch closed = new CountDownLatch(1);
            WebSocket ws = HttpClient.newHttpClient().newWebSocketBuilder()
                    .buildAsync(URI.create("ws://localhost:" + listener.getLocalPort() + "/v1/live"), new WebSocket.Listener() {
                        public CompletionStage<?> onText(WebSocket w, CharSequence text, boolean last) {
                            System.out.println("phone:  text message: " + text);
                            w.sendText("{\"type\":\"ack\",\"id\":1}", true);
                            w.request(1);
                            return null;
                        }
                        public CompletionStage<?> onPing(WebSocket w, java.nio.ByteBuffer msg) {
                            System.out.println("phone:  ping received; the client library sends the pong itself");
                            pingPrinted.countDown();
                            w.request(1);
                            return null;
                        }
                        public CompletionStage<?> onClose(WebSocket w, int code, String reason) {
                            System.out.println("phone:  close frame " + code + " (" + reason + "); closing our side");
                            closed.countDown();
                            return CompletableFuture.completedFuture(null);   // then the client echoes the close
                        }
                    }).join();
            closed.await();
            server.join();
            ws.abort();
        }
    }

    static void serve(ServerSocket listener) {
        try (Socket s = listener.accept(); InputStream in = s.getInputStream(); OutputStream out = s.getOutputStream()) {
            // 1. The opening handshake is an ordinary HTTP/1.1 GET that asks to switch protocols.
            String key = null;
            for (String line; !(line = readLine(in)).isEmpty(); ) {
                String lower = line.toLowerCase();
                if (lower.startsWith("get ") || lower.startsWith("upgrade:") || lower.startsWith("connection:")
                        || lower.startsWith("sec-websocket-version:")) System.out.println("  > " + line);
                if (lower.startsWith("sec-websocket-key:")) {
                    key = line.substring(18).trim();
                    System.out.println("  > Sec-WebSocket-Key: (16 random bytes, base64)");
                }
            }
            String accept = Base64.getEncoder().encodeToString(
                    MessageDigest.getInstance("SHA-1").digest((key + GUID).getBytes(StandardCharsets.US_ASCII)));
            String response = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                    + "Sec-WebSocket-Accept: " + accept + "\r\n\r\n";
            out.write(response.getBytes(StandardCharsets.US_ASCII));
            System.out.println("  < HTTP/1.1 101 Switching Protocols  (Sec-WebSocket-Accept = base64(SHA-1(key + GUID)))");
            System.out.println("  from here on the TCP connection carries WebSocket frames, not HTTP");

            // 2. Frames: the server pushes a score; the client acknowledges (client frames are always masked).
            send(out, 0x1, "{\"type\":\"score\",\"score\":\"BLR 145/4\",\"overs\":\"16.4\"}");
            DataInputStream data = new DataInputStream(in);
            Frame f = read(data);
            System.out.println("server: frame opcode 0x" + Integer.toHexString(f.opcode) + " (text), masked " + f.masked + ": " + f.text());

            // 3. Heartbeat: a ping every 25-30 s in production; a missing pong means the peer is gone.
            send(out, 0x9, "hb-1");
            f = read(data);
            pingPrinted.await();
            System.out.println("server: frame opcode 0x" + Integer.toHexString(f.opcode) + " (pong), payload " + f.text() + ": the phone is alive");

            // 4. Closing handshake: status 1001 "going away", as a server does when it drains for a deploy.
            byte[] reason = "server restarting".getBytes(StandardCharsets.UTF_8);
            byte[] body = new byte[2 + reason.length];
            body[0] = (byte) (1001 >> 8);
            body[1] = (byte) (1001 & 0xFF);
            System.arraycopy(reason, 0, body, 2, reason.length);
            sendBytes(out, 0x8, body);
            f = read(data);
            System.out.println("server: frame opcode 0x" + Integer.toHexString(f.opcode) + " (close) echoed: the connection can end");
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    record Frame(int opcode, boolean masked, byte[] payload) {
        String text() { return new String(payload, StandardCharsets.UTF_8); }
    }

    static void send(OutputStream out, int opcode, String text) throws IOException {
        sendBytes(out, opcode, text.getBytes(StandardCharsets.UTF_8));
    }

    /** A server frame: FIN bit + opcode, then the length (short payloads only here), no mask. */
    static void sendBytes(OutputStream out, int opcode, byte[] payload) throws IOException {
        out.write(0x80 | opcode);
        out.write(payload.length);                            // < 126 bytes fits in the 7-bit length
        out.write(payload);
        out.flush();
    }

    static Frame read(DataInputStream in) throws IOException {
        int b0 = in.readUnsignedByte(), b1 = in.readUnsignedByte();
        boolean masked = (b1 & 0x80) != 0;
        int len = b1 & 0x7F;
        if (len == 126) len = in.readUnsignedShort();
        byte[] mask = new byte[4];
        if (masked) in.readFully(mask);
        byte[] payload = new byte[len];
        in.readFully(payload);
        for (int i = 0; i < len && masked; i++) payload[i] ^= mask[i % 4];  // undo the client's XOR mask
        return new Frame(b0 & 0x0F, masked, payload);
    }

    static String readLine(InputStream in) throws IOException {
        StringBuilder sb = new StringBuilder();
        for (int c; (c = in.read()) != '\n'; ) if (c != '\r') sb.append((char) c);
        return sb.toString();
    }
}
