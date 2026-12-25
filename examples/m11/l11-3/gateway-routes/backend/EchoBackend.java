import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;

// Stand-in for catalogue-service and order-service: answers with what it received
public class EchoBackend {
    static final List<String> SHOWN = List.of("Host", "X-Forwarded-For", "X-Forwarded-Host", "X-Forwarded-Port",
            "X-Forwarded-Proto", "X-Forwarded-Prefix", "Forwarded", "X-Request-Source", "X-Gateway-Instance",
            "X-Customer-Id", "Cookie");

    public static void main(String[] args) throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", Integer.parseInt(args[0])), 0);
        server.createContext("/", exchange -> {
            StringBuilder body = new StringBuilder("backend received " + exchange.getRequestMethod() + " "
                    + exchange.getRequestURI() + "\n");
            for (String name : SHOWN) {
                String value = exchange.getRequestHeaders().getFirst(name);
                if (value != null) {
                    body.append("  ").append(name).append(": ").append(value).append('\n');
                }
            }
            byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "text/plain");
            exchange.sendResponseHeaders(200, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
    }
}
