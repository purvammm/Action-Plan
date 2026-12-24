package in.rasoirush.order;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

@SpringBootApplication
public class OpenInViewApp {

    public static void main(String[] args) {
        SpringApplication.run(OpenInViewApp.class, args).close();
    }

    /** Places one order, then calls the running server over real HTTP. */
    @Bean
    ApplicationRunner client(OrderService service, Environment env) {
        return args -> {
            service.place("RR-PNQ-2027-000123");
            String base = "http://localhost:" + env.getProperty("local.server.port");
            System.out.println(">> spring.jpa.open-in-view = " + env.getProperty("spring.jpa.open-in-view", "(not set, default true)"));
            HttpClient http = HttpClient.newHttpClient();
            for (String path : args.getNonOptionArgs()) {
                System.out.println(">> GET " + path);
                HttpResponse<String> r = http.send(HttpRequest.newBuilder(URI.create(base + path)).build(),
                        HttpResponse.BodyHandlers.ofString());
                System.out.println(">>   " + r.statusCode() + " " + r.body());
            }
        };
    }
}
