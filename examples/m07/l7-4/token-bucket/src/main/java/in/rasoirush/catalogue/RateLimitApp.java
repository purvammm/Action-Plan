package in.rasoirush.catalogue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.web.server.context.WebServerApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
@RestController
public class RateLimitApp {

    public static void main(String[] args) {
        SpringApplication.run(RateLimitApp.class, args).close();
    }

    @GetMapping("/products/{sku}")
    String product(@PathVariable String sku) {
        return "{\"sku\":\"" + sku + "\",\"price\":\"25.00\"}";
    }

    @Bean
    ApplicationRunner traffic(WebServerApplicationContext context) {
        return args -> {
            HttpClient http = HttpClient.newHttpClient();
            URI uri = URI.create("http://localhost:" + context.getWebServer().getPort() + "/products/RR-SKU-0042");
            System.out.println("== scraper-01 sends 7 requests at once (bucket: 5 tokens, refill 1 per second)");
            for (int i = 1; i <= 7; i++) {
                call(http, uri, "scraper-01", i);
            }
            System.out.println("== ananya-app is a different client with its own bucket");
            call(http, uri, "ananya-app", 1);
            Thread.sleep(1_100);
            System.out.println("== scraper-01, 1.1 s later");
            call(http, uri, "scraper-01", 8);
        };
    }

    static void call(HttpClient http, URI uri, String client, int n) throws Exception {
        HttpResponse<String> response = http.send(HttpRequest.newBuilder(uri).header("X-Client-Id", client).build(),
                HttpResponse.BodyHandlers.ofString());
        System.out.printf("%s #%d -> %d  remaining=%s%s%n", client, n, response.statusCode(),
                response.headers().firstValue("X-RateLimit-Remaining").orElse("-"),
                response.headers().firstValue("Retry-After").map(s -> "  Retry-After: " + s).orElse(""));
    }
}
