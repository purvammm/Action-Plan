import java.io.*;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

// A minimal RESP2 client, enough for RankAtScale: a command is an array of bulk strings,
// a reply is a String, a Long, a List or null. send() queues a command (pipelining), read() returns one reply.
final class Valkey implements Closeable {
    private final Socket socket;
    private final InputStream in;
    private final OutputStream out;

    Valkey(String host, int port) throws IOException {
        socket = new Socket(host, port);
        socket.setTcpNoDelay(true);
        in = new BufferedInputStream(socket.getInputStream(), 1 << 16);
        out = new BufferedOutputStream(socket.getOutputStream(), 1 << 16);
    }

    static Valkey connect() throws IOException {
        String host = System.getenv().getOrDefault("VALKEY_HOST", "localhost");
        return new Valkey(host, Integer.parseInt(System.getenv().getOrDefault("VALKEY_PORT", "6379")));
    }

    void send(List<String> args) throws IOException {
        out.write(("*" + args.size() + "\r\n").getBytes(StandardCharsets.US_ASCII));
        for (String a : args) {
            byte[] b = a.getBytes(StandardCharsets.UTF_8);
            out.write(("$" + b.length + "\r\n").getBytes(StandardCharsets.US_ASCII));
            out.write(b);
            out.write(new byte[] { '\r', '\n' });
        }
    }

    Object read() throws IOException {
        out.flush();
        int type = in.read();
        String line = line();
        return switch (type) {
            case '+' -> line;
            case ':' -> Long.parseLong(line);
            case '-' -> throw new IOException(line);
            case '$' -> {
                int n = Integer.parseInt(line);
                if (n < 0) yield null;
                byte[] b = in.readNBytes(n);
                in.skipNBytes(2);
                yield new String(b, StandardCharsets.UTF_8);
            }
            case '*' -> {
                int n = Integer.parseInt(line);
                List<Object> list = new ArrayList<>();
                for (int i = 0; i < n; i++) list.add(read());
                yield n < 0 ? null : list;
            }
            default -> throw new IOException("unexpected reply type " + (char) type);
        };
    }

    Object call(String... args) throws IOException {
        send(List.of(args));
        return read();
    }

    // usec_per_call of one command from INFO commandstats (reset with CONFIG RESETSTAT)
    double usecPerCall(String cmd) throws IOException {
        for (String row : ((String) call("INFO", "commandstats")).split("\r\n"))
            if (row.startsWith("cmdstat_" + cmd + ":"))
                for (String f : row.substring(row.indexOf(':') + 1).split(","))
                    if (f.startsWith("usec_per_call=")) return Double.parseDouble(f.substring(14));
        return Double.NaN;
    }

    private String line() throws IOException {
        var sb = new StringBuilder();
        int c;
        while ((c = in.read()) != '\r') {
            if (c < 0) throw new EOFException("connection closed");
            sb.append((char) c);
        }
        in.read();
        return sb.toString();
    }

    @Override
    public void close() throws IOException { socket.close(); }
}
