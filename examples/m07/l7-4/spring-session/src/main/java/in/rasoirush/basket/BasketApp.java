package in.rasoirush.basket;

import java.net.CookieManager;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.web.server.context.WebServerApplicationContext;
import org.springframework.context.ConfigurableApplicationContext;

/** Two pods of the basket service share sessions through Redis; Ananya's app keeps one cookie jar. */
@SpringBootApplication
public class BasketApp {

    public static void main(String[] args) throws Exception {
        try (ConfigurableApplicationContext a = start("pod-a"); ConfigurableApplicationContext b = start("pod-b")) {
            HttpClient ananya = HttpClient.newBuilder().cookieHandler(new CookieManager()).build();
            String podA = "http://localhost:" + ((WebServerApplicationContext) a).getWebServer().getPort();
            String podB = "http://localhost:" + ((WebServerApplicationContext) b).getWebServer().getPort();

            HttpResponse<String> first = send(ananya, "POST", podA + "/basket/items/RR-SKU-0042");
            System.out.println("Set-Cookie: " + first.headers().firstValue("Set-Cookie").orElse("none"));
            send(ananya, "POST", podB + "/basket/items/RR-SKU-0107");
            send(ananya, "GET", podA + "/basket");
            send(ananya, "POST", podA + "/basket/items-in-place/RR-SKU-0311");
            send(ananya, "GET", podB + "/basket");
        }
    }

    static HttpResponse<String> send(HttpClient client, String method, String url) throws Exception {
        HttpResponse<String> response = client.send(HttpRequest.newBuilder(URI.create(url))
                .method(method, HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.ofString());
        System.out.printf("%-4s %-38s -> %d %s%n", method, URI.create(url).getPath(), response.statusCode(), response.body());
        return response;
    }

    static ConfigurableApplicationContext start(String pod) {
        return new SpringApplicationBuilder(BasketApp.class).properties("rr.pod=" + pod).run();
    }
}
