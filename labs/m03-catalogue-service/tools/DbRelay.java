import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/**
 * A TCP relay that plays the network between catalogue-service and PostgreSQL. verify.sh points
 * the service at the relay, stops the relay to make the database unreachable (every connection
 * breaks and new ones are refused, as in a network partition or a database restart), then starts
 * it again on the same port. PostgreSQL itself keeps running throughout.
 *
 *   java tools/DbRelay.java LISTEN_PORT DATABASE_HOST DATABASE_PORT [PORT_FILE]
 *
 * LISTEN_PORT 0 picks a free port; the chosen port is printed and written to PORT_FILE.
 */
public class DbRelay {

    public static void main(String[] args) throws IOException {
        if (args.length < 3) {
            System.err.println("usage: java DbRelay.java LISTEN_PORT DATABASE_HOST DATABASE_PORT [PORT_FILE]");
            System.exit(2);
        }
        int listenPort = Integer.parseInt(args[0]);
        String host = args[1];
        int port = Integer.parseInt(args[2]);
        try (ServerSocket server = new ServerSocket()) {
            server.setReuseAddress(true);   // the restarted relay can take the same port at once
            server.bind(new InetSocketAddress(InetAddress.getLoopbackAddress(), listenPort));
            if (args.length > 3) {
                Path file = Path.of(args[3]);
                Path partial = Path.of(args[3] + ".partial");
                Files.writeString(partial, server.getLocalPort() + System.lineSeparator());
                Files.move(partial, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            }
            System.out.println("DbRelay: localhost:" + server.getLocalPort() + " -> " + host + ":" + port);
            while (true) {
                Socket client = server.accept();
                Thread.ofVirtual().start(() -> relay(client, host, port));
            }
        }
    }

    private static void relay(Socket client, String host, int port) {
        try (client; Socket database = new Socket()) {
            database.connect(new InetSocketAddress(host, port), 2000);
            Thread upstream = Thread.ofVirtual().start(() -> pump(client, database));
            pump(database, client);
            upstream.join();
        }
        catch (IOException | InterruptedException e) {
            // The database refused or the client left: this connection ends, the relay goes on.
        }
    }

    /** Copies bytes one way; when either side ends, both sockets close. */
    private static void pump(Socket from, Socket to) {
        try {
            from.getInputStream().transferTo(to.getOutputStream());
        }
        catch (IOException e) {
            // A closed socket ends the copy.
        }
        finally {
            closeQuietly(from);
            closeQuietly(to);
        }
    }

    private static void closeQuietly(Socket socket) {
        try {
            socket.close();
        }
        catch (IOException e) {
            // Already closed.
        }
    }
}
