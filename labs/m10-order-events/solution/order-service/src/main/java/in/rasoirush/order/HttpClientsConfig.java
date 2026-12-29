package in.rasoirush.order;

import java.net.http.HttpClient;

import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.web.client.support.RestClientHttpServiceGroupConfigurer;
import org.springframework.web.service.registry.ImportHttpServices;
import tools.jackson.databind.json.JsonMapper;

// One group per downstream. Base URL, timeouts and the X-Caller header come from
// spring.http.serviceclient.inventory.* in application.properties; the error mapping is code.
@Configuration(proxyBeanMethods = false)
@ImportHttpServices(group = "inventory", types = InventoryClient.class)
class HttpClientsConfig {

    record InventoryProblem(String detail, Integer available) {}

    // Pin the HTTP library for every auto-configured client. Boot would pick Apache HttpClient 5 as soon
    // as some jar brings it (WireMock does, in the tests), and that client's default retry strategy
    // resends a POST that was answered 503 with Retry-After. HTTP/1.1 skips the JDK client's h2c upgrade.
    @Bean
    ClientHttpRequestFactoryBuilder<?> httpClientLibrary() {
        return ClientHttpRequestFactoryBuilder.jdk().withHttpClientCustomizer(client -> client.version(HttpClient.Version.HTTP_1_1));
    }

    @Bean
    RestClientHttpServiceGroupConfigurer inventoryErrors(JsonMapper json) {
        return groups -> groups.filterByName("inventory").forEachGroup((group, client, proxyFactory) -> client
                // 409 insufficient-stock: a business "no", never retried
                .defaultStatusHandler(status -> status.value() == 409, (request, response) -> {
                    InventoryProblem problem = json.readValue(response.getBody(), InventoryProblem.class);
                    throw new OutOfStockException(problem.detail(), problem.available());
                })
                // 5xx: inventory is unavailable; the caller may try again later
                .defaultStatusHandler(HttpStatusCode::is5xxServerError, (request, response) -> {
                    throw new InventoryUnavailableException("inventory-service answered " + response.getStatusCode().value(),
                            response.getHeaders().getFirst(HttpHeaders.RETRY_AFTER));
                }));
    }
}
