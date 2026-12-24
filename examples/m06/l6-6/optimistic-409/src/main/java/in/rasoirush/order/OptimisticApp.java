package in.rasoirush.order;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.concurrent.CompletableFuture;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

@SpringBootApplication
public class OptimisticApp {

    public static void main(String[] args) {
        SpringApplication.run(OptimisticApp.class, args).close();
    }

    static final String ORDER = "/orders/RR-PNQ-2027-000123";
    static final HttpClient http = HttpClient.newHttpClient();
    static String base;

    /** Two packers at the Baner dark store work on Ananya's order over real HTTP. */
    @Bean
    ApplicationRunner client(OrderRepository orders, Environment env) {
        return args -> {
            base = "http://localhost:" + env.getProperty("local.server.port");
            orders.save(new Order("RR-PNQ-2027-000123"));
            System.out.println("== 1. Both packers loaded version 0; packer 1 saves first");
            System.out.println(">> GET  -> " + get());
            System.out.println(">> packer 1 PATCH PACKED, version 0 -> " + patch("PACKED", 0, false).join());
            System.out.println(">> packer 2 PATCH CANCELLED, version 0 -> " + patch("CANCELLED", 0, false).join());

            orders.deleteAll();
            orders.save(new Order("RR-PNQ-2027-000123"));
            System.out.println("== 2. Two requests overlap inside the server: both pass the version check");
            CompletableFuture<String> packed = patch("PACKED", 0, true);
            CompletableFuture<String> cancelled = patch("CANCELLED", 0, true);
            System.out.println(">> request A (PACKED)    -> " + packed.join());
            OrderService.FIRST_COMMITTED.countDown();
            System.out.println(">> request B (CANCELLED) -> " + cancelled.join());
            System.out.println(">> GET  -> " + get());
        };
    }

    static String get() throws Exception {
        HttpResponse<String> r = http.send(HttpRequest.newBuilder(URI.create(base + ORDER)).build(),
                HttpResponse.BodyHandlers.ofString());
        return r.statusCode() + " " + r.body();
    }

    static CompletableFuture<String> patch(String status, long version, boolean overlap) {
        HttpRequest request = HttpRequest.newBuilder(URI.create(base + ORDER))
                .header("Content-Type", "application/json")
                .header("X-Demo-Overlap", String.valueOf(overlap))
                .method("PATCH", HttpRequest.BodyPublishers.ofString(
                        "{\"status\":\"" + status + "\",\"version\":" + version + "}"))
                .build();
        return http.sendAsync(request, HttpResponse.BodyHandlers.ofString())
                .thenApply(r -> r.statusCode() + " " + r.body());
    }
}
