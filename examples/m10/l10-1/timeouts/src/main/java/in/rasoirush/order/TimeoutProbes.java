package in.rasoirush.order;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder;
import org.springframework.boot.http.client.HttpClientSettings;
import org.springframework.http.client.ClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
class TimeoutProbes implements ApplicationRunner {

    private static final String STOCK = "/stock/PNQ-BANER/RR-SKU-0042";

    private final ObjectProvider<RestClient.Builder> builders;   // prototype: a new builder per call
    private final ClientHttpRequestFactoryBuilder<?> factoryBuilder;
    private final HttpClientSettings settings;                   // from spring.http.clients.*
    private final String baseUrl;

    TimeoutProbes(ObjectProvider<RestClient.Builder> builders, ClientHttpRequestFactoryBuilder<?> factoryBuilder,
            HttpClientSettings settings, @Value("${inventory.base-url}") String baseUrl) {
        this.builders = builders;
        this.factoryBuilder = factoryBuilder;
        this.settings = settings;
        this.baseUrl = baseUrl;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        RestClient inventory = builders.getObject().baseUrl(baseUrl).build();
        System.out.println("request factory: " + factoryBuilder.build(settings).getClass().getSimpleName()
                + "  connectTimeout=" + settings.connectTimeout() + "  readTimeout=" + settings.readTimeout());

        delay(inventory, 3000);
        time("GET /stock while inventory takes 3,000 ms", () -> status(inventory, STOCK));

        if (settings.readTimeout() == null) {
            delay(inventory, 1000);
            compareLibraries();
        } else {
            RestClient blackHole = builders.getObject().baseUrl("http://10.255.255.1").build();
            time("GET http://10.255.255.1/stock (packets dropped)", () -> status(blackHole, STOCK));

            // A per-client override: its own connect and read timeouts
            ClientHttpRequestFactory own = ClientHttpRequestFactoryBuilder.jdk()
                    .build(HttpClientSettings.defaults().withTimeouts(Duration.ofSeconds(1), Duration.ofSeconds(4)));
            RestClient partner = builders.getObject().requestFactory(own).build();
            time("client with connect 1 s, read 4 s: GET http://10.255.255.1/stock",
                    () -> status(partner, "http://10.255.255.1" + STOCK));
            time("client with connect 1 s, read 4 s: GET /stock while inventory takes 3,000 ms",
                    () -> status(partner, baseUrl + STOCK));
        }
        delay(inventory, 0);
    }

    private void compareLibraries() throws Exception {
        System.out.println("10 parallel GETs, inventory takes 1,000 ms each:");
        Map<String, ClientHttpRequestFactory> factories = new LinkedHashMap<>();
        factories.put("JDK HttpClient", ClientHttpRequestFactoryBuilder.jdk().build());
        factories.put("Apache HttpClient 5, Boot defaults", ClientHttpRequestFactoryBuilder.httpComponents().build());
        factories.put("Apache HttpClient 5, 20 per route", ClientHttpRequestFactoryBuilder.httpComponents()
                .withConnectionManagerCustomizer(pool -> pool.setMaxConnPerRoute(20).setMaxConnTotal(50))
                .build());
        for (var entry : factories.entrySet()) {
            RestClient client = builders.getObject().baseUrl(baseUrl).requestFactory(entry.getValue()).build();
            long start = System.nanoTime();
            try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
                List<Future<String>> calls = new ArrayList<>();
                for (int i = 0; i < 10; i++) {
                    calls.add(executor.submit(() -> status(client, STOCK)));
                }
                for (Future<String> call : calls) {
                    call.get();
                }
            }
            System.out.printf("  %-36s all 10 answered after %.1f s%n", entry.getKey(), seconds(start));
        }
    }

    private static String status(RestClient client, String uri) {
        return client.get().uri(uri).retrieve().toBodilessEntity().getStatusCode().toString();
    }

    private static void delay(RestClient inventory, long ms) {
        inventory.post().uri("/admin/delay/{ms}", ms).retrieve().toBodilessEntity();
    }

    private static void time(String label, Callable<String> call) {
        long start = System.nanoTime();
        try {
            String result = call.call();
            System.out.printf("%s%n  -> %s after %.1f s%n", label, result, seconds(start));
        } catch (Exception e) {
            // The message ends with the JDK's reason, which varies for cancelled requests; keep the stable part
            String message = e.getMessage().substring(0, e.getMessage().lastIndexOf(": "));
            System.out.printf("%s%n  -> %s after %.1f s: %s%n     cause: %s%n", label, e.getClass().getSimpleName(),
                    seconds(start), message, e.getCause().getClass().getName());
        }
    }

    private static double seconds(long start) {
        return (System.nanoTime() - start) / 1e9;
    }
}
