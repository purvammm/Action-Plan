import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.List;
import java.util.concurrent.*;

/**
 * Server-sent events with resume: a SangamPlay score stream on the JDK's HttpServer, and Arjun's phone,
 * which loses its connection twice. The server keeps the last 8 events: a reconnect with Last-Event-ID gets
 * the missed events replayed; a reconnect from further back gets a snapshot instead. Run: java LiveScores.java
 */
public class LiveScores {

    static final int BUFFER = 8, HEARTBEAT_MS = 300, RETRY_MS = 500;
    static final int[] RUNS = {4, 1, -1, 6, 1, 2, 0, 4, 1, 1, 6, -1, 2, 4, 1, 1, 2, 0, 4, 1, 1};  // -1 = wicket
    static final ArrayDeque<String[]> recent = new ArrayDeque<>();        // {id, type, data}, oldest first
    static final List<BlockingQueue<String>> streams = new CopyOnWriteArrayList<>();
    static int lastId = 0, runs = 141, wickets = 4, balls = 99;          // 16.3 overs bowled

    public static void main(String[] args) throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/v1/matches/t20-final/events", LiveScores::stream);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());   // one virtual thread per open stream
        server.start();
        System.out.println("T20 final: the Bengaluru Blasters need 183 to beat the Mumbai Mavericks");
        Phone phone = new Phone(URI.create("http://localhost:" + server.getAddress().getPort() + "/v1/matches/t20-final/events"));
        Thread.ofVirtual().start(phone);
        phone.await("heartbeat");                         // nothing to send yet: only ": hb" comments flow

        phone.dropAfter(3, "Wi-Fi to 4G handover");
        for (int i = 0; i < 3; i++) bowl();
        phone.awaitDrop();
        for (int i = 3; i < 6; i++) bowl();
        System.out.println("match:  balls #4 to #6 bowled while the phone was offline");
        phone.dropAfter(7, "the phone went into a lift");
        phone.networkBack();
        phone.await("6");
        bowl();
        phone.awaitDrop();
        for (int i = 7; i < 20; i++) bowl();
        System.out.println("match:  balls #8 to #20 bowled while the phone was offline");
        phone.networkBack();
        phone.await("20");
        bowl();
        phone.await("21");
        System.out.println("match:  the Bengaluru Blasters win by 4 wickets");
        System.exit(0);
    }

    /** Publishes the next delivery to the buffer and to every open stream. */
    static synchronized void bowl() {
        int r = RUNS[lastId];
        runs += Math.max(r, 0);
        wickets += r < 0 ? 1 : 0;
        balls++;
        String[] event = {String.valueOf(++lastId), r < 0 ? "wicket" : "ball", json()};
        recent.addLast(event);
        if (recent.size() > BUFFER) recent.removeFirst();
        for (BlockingQueue<String> q : streams) if (!q.offer(frame(event))) streams.remove(q);  // full: drop that client
    }

    static String json() {
        return String.format("{\"over\":\"%d.%d\",\"score\":\"BLR %d/%d\",\"need\":\"%d from %d\"}",
                balls / 6, balls % 6, runs, wickets, 183 - runs, 120 - balls);
    }

    static String frame(String[] e) {
        return "id: " + e[0] + "\nevent: " + e[1] + "\ndata: " + e[2] + "\n\n";
    }

    /** One open stream: a replay or a snapshot first, then live events, and a heartbeat comment when idle. */
    static void stream(HttpExchange ex) throws IOException {
        String resume = ex.getRequestHeaders().getFirst("Last-Event-ID");
        BlockingQueue<String> queue = new ArrayBlockingQueue<>(256);
        StringBuilder first = new StringBuilder("retry: " + RETRY_MS + "\n\n");
        synchronized (LiveScores.class) {                 // the same lock as bowl(): no event slips between
            int from = resume == null ? -1 : Integer.parseInt(resume);
            int oldest = recent.isEmpty() ? lastId + 1 : Integer.parseInt(recent.getFirst()[0]);
            String plan;
            if (from >= oldest - 1) {
                plan = "replay #" + (from + 1) + " to #" + lastId + " from the buffer";
                for (String[] e : recent) if (Integer.parseInt(e[0]) > from) first.append(frame(e));
            } else {
                plan = (resume == null ? "a new client" : "#" + resume + " is older than the buffer (#" + oldest + " to #" + lastId + ")")
                        + ", so send a snapshot";
                first.append(frame(new String[] {String.valueOf(lastId), "snapshot", json()}));
            }
            System.out.println("server: GET, Last-Event-ID " + (resume == null ? "absent" : resume) + ": " + plan);
            streams.add(queue);
        }
        ex.getResponseHeaders().set("Content-Type", "text/event-stream; charset=utf-8");
        ex.getResponseHeaders().set("Cache-Control", "no-store");
        ex.sendResponseHeaders(200, 0);                   // length 0: chunked, a body that never ends
        try (OutputStream out = ex.getResponseBody()) {
            for (String next = first.toString(); ; ) {
                out.write(next.getBytes(StandardCharsets.UTF_8));
                out.flush();
                next = queue.poll(HEARTBEAT_MS, TimeUnit.MILLISECONDS);
                if (next == null) next = ": hb\n\n";      // a comment line keeps proxies and NAT from timing out
            }
        } catch (IOException | InterruptedException gone) {
            streams.remove(queue);                        // the phone went away; this virtual thread ends
        }
    }

    /** Arjun's phone: parses the stream, and reconnects with Last-Event-ID after each drop. */
    static class Phone implements Runnable {
        final URI uri;
        final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        final BlockingQueue<String> seen = new LinkedBlockingQueue<>();
        final Semaphore network = new Semaphore(0), offline = new Semaphore(0);
        volatile String dropAfterId, dropReason;
        String lastEventId;
        long retry = 3_000;                               // until the server's retry: field says otherwise
        boolean heartbeatShown;

        Phone(URI uri) { this.uri = uri; }

        public void run() {
            try {
                while (true) {
                    HttpRequest.Builder req = HttpRequest.newBuilder(uri).header("Accept", "text/event-stream");
                    if (lastEventId != null) req.header("Last-Event-ID", lastEventId);
                    InputStream body = http.send(req.build(), HttpResponse.BodyHandlers.ofInputStream()).body();
                    read(new BufferedReader(new InputStreamReader(body, StandardCharsets.UTF_8)));
                    body.close();                         // simulate the drop: our side of the connection goes away
                    System.out.println("phone:  connection lost after #" + lastEventId + " (" + dropReason + ")");
                    offline.release();
                    network.acquire();
                    System.out.println("phone:  network back; after retry " + retry + " ms, reconnect with Last-Event-ID: " + lastEventId);
                    Thread.sleep(retry);
                }
            } catch (Exception e) { throw new RuntimeException(e); }
        }

        void read(BufferedReader in) throws IOException {
            String id = null, type = "message", data = null, line;
            while ((line = in.readLine()) != null) {
                if (line.startsWith("retry: ")) retry = Long.parseLong(line.substring(7));
                else if (line.startsWith("id: ")) id = line.substring(4);
                else if (line.startsWith("event: ")) type = line.substring(7);
                else if (line.startsWith("data: ")) data = line.substring(6);
                else if (line.startsWith(":")) {
                    if (!heartbeatShown) System.out.println("phone:  \": hb\" comment received: the idle stream is alive");
                    heartbeatShown = true;
                    seen.add("heartbeat");
                } else if (line.isEmpty() && data != null) {    // a blank line ends an event
                    lastEventId = id;
                    System.out.printf("phone:  #%s %s %s%n", id, type, data);
                    seen.add(id);
                    type = "message";
                    data = null;
                    if (id.equals(dropAfterId)) return;
                }
            }
        }

        void dropAfter(int id, String reason) { dropAfterId = String.valueOf(id); dropReason = reason; }
        void awaitDrop() throws InterruptedException { offline.acquire(); }
        void networkBack() { network.release(); }
        void await(String token) throws InterruptedException { while (!seen.take().equals(token)) { } }
    }
}
