import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.nio.ByteBuffer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.Security;
import java.util.ArrayList;
import java.util.List;

/**
 * Speaks DNS by hand: one UDP datagram to the recursive resolver, one back. It asks for
 * example.com's A records twice, three seconds apart, and prints each record's TTL, which the
 * resolver counts down while the answer sits in its cache. Then it times the JVM's own lookup
 * cache, which keeps answers for 30 seconds whatever the record's TTL says.
 * Run with: java DnsQuery.java            (asks the resolver in /etc/resolv.conf)
 *           java DnsQuery.java 1.1.1.1    (asks another resolver)
 */
public class DnsQuery {

    record Answer(String name, int type, long ttl, String data) {}

    public static void main(String[] args) throws Exception {
        String server = args.length > 0 ? args[0] : systemResolver();
        InetAddress resolver = InetAddress.getByName(server);
        System.out.println("Recursive resolver: " + server);
        for (int round = 1; round <= 2; round++) {
            long t0 = System.nanoTime();
            List<Answer> answers = query(resolver, "example.com", 1);   // type 1 = A (IPv4)
            double ms = (System.nanoTime() - t0) / 1e6;
            System.out.printf("Query %d for example.com A: %d answers in %.1f ms%n", round, answers.size(), ms);
            for (Answer a : answers) System.out.printf("  %-12s TTL %3d s  A %s%n", a.name(), a.ttl(), a.data());
            if (round == 1) Thread.sleep(3_000);                       // let the cached copy age
        }

        String ttl = Security.getProperty("networkaddress.cache.ttl");
        String neg = Security.getProperty("networkaddress.cache.negative.ttl");
        System.out.println();
        System.out.println("JVM cache: answers kept " + (ttl == null ? "30 s (the JDK default)" : ttl + " s")
                + ", failures kept " + neg + " s");
        time("InetAddress.getAllByName(\"example.com\"), first call ", "example.com");
        time("InetAddress.getAllByName(\"example.com\"), second call", "example.com");
        time("nosuchhost.sangam.example, first call                ", "nosuchhost.sangam.example");
        time("nosuchhost.sangam.example, second call               ", "nosuchhost.sangam.example");
    }

    /** Builds a query, sends it in one datagram and parses the answer section. */
    static List<Answer> query(InetAddress resolver, String name, int type) throws IOException {
        ByteBuffer q = ByteBuffer.allocate(512);
        int id = (int) (System.nanoTime() & 0xFFFF);
        q.putShort((short) id);
        q.putShort((short) 0x0100);                 // flags: a standard query, recursion desired (RD)
        q.putShort((short) 1).putShort((short) 0).putShort((short) 0).putShort((short) 0); // 1 question
        for (String label : name.split("\\.")) {   // QNAME: length-prefixed labels, then a zero byte
            q.put((byte) label.length()).put(label.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        }
        q.put((byte) 0).putShort((short) type).putShort((short) 1);   // QTYPE, QCLASS = IN

        byte[] buf = new byte[1232];
        try (DatagramSocket socket = new DatagramSocket()) {
            socket.setSoTimeout(3_000);
            socket.send(new DatagramPacket(q.array(), q.position(), resolver, 53));
            DatagramPacket reply = new DatagramPacket(buf, buf.length);
            socket.receive(reply);
        }
        ByteBuffer r = ByteBuffer.wrap(buf);
        if ((r.getShort(0) & 0xFFFF) != id) throw new IOException("reply for another query");
        int rcode = r.getShort(2) & 0x000F;         // 0 = NOERROR, 3 = NXDOMAIN
        if (rcode != 0) throw new IOException("resolver answered rcode " + rcode);
        int questions = r.getShort(4) & 0xFFFF, answers = r.getShort(6) & 0xFFFF;
        r.position(12);
        for (int i = 0; i < questions; i++) { readName(r); r.position(r.position() + 4); }
        List<Answer> out = new ArrayList<>();
        for (int i = 0; i < answers; i++) {
            String owner = readName(r);
            int rtype = r.getShort() & 0xFFFF;
            r.getShort();                           // class
            long ttl = r.getInt() & 0xFFFFFFFFL;    // seconds the resolver may still cache this record
            int len = r.getShort() & 0xFFFF;
            byte[] data = new byte[len];
            r.get(data);
            String text = rtype == 1 ? InetAddress.getByAddress(data).getHostAddress() : len + " bytes";
            out.add(new Answer(owner, rtype, ttl, text));
        }
        return out;
    }

    /** Reads a domain name, following compression pointers (two bytes starting 11xxxxxx). */
    static String readName(ByteBuffer r) {
        StringBuilder sb = new StringBuilder();
        int pos = r.position(), end = -1;
        while (true) {
            int len = r.get(pos) & 0xFF;
            if ((len & 0xC0) == 0xC0) {             // pointer to a name earlier in the message
                if (end < 0) end = pos + 2;
                pos = ((len & 0x3F) << 8) | (r.get(pos + 1) & 0xFF);
                continue;
            }
            if (len == 0) { if (end < 0) end = pos + 1; break; }
            if (!sb.isEmpty()) sb.append('.');
            for (int i = 1; i <= len; i++) sb.append((char) r.get(pos + i));
            pos += len + 1;
        }
        r.position(end);
        return sb.toString();
    }

    static void time(String label, String host) {
        long t0 = System.nanoTime();
        String result;
        try {
            result = InetAddress.getAllByName(host).length + " addresses";
        } catch (UnknownHostException e) {
            result = "unknown host";
        }
        System.out.printf("  %s %8.3f ms  %s%n", label, (System.nanoTime() - t0) / 1e6, result);
    }

    static String systemResolver() throws IOException {
        Path conf = Path.of("/etc/resolv.conf");
        if (Files.exists(conf)) {
            for (String line : Files.readAllLines(conf)) {
                String[] f = line.trim().split("\\s+");
                if (f.length >= 2 && f[0].equals("nameserver")) return f[1];
            }
        }
        return "1.1.1.1";                           // no resolv.conf (plain Windows): Cloudflare's resolver
    }
}
