package in.rasoirush.order;

import java.net.http.HttpClient;

import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// One group per downstream. Base URL, timeouts and the X-Caller header come from
// spring.http.serviceclient.inventory.* in application.properties; the error mapping is code.
//
// STEP 2: register InventoryClient in a group named "inventory" with @ImportHttpServices.
@Configuration(proxyBeanMethods = false)
class HttpClientsConfig {

    record InventoryProblem(String detail, Integer available) {}

    // Pin the HTTP library for every auto-configured client. Boot would pick Apache HttpClient 5 as soon
    // as some jar brings it (WireMock does, in the tests), and that client's default retry strategy
    // resends a POST that was answered 503 with Retry-After. HTTP/1.1 skips the JDK client's h2c upgrade.
    @Bean
    ClientHttpRequestFactoryBuilder<?> httpClientLibrary() {
        return ClientHttpRequestFactoryBuilder.jdk().withHttpClientCustomizer(client -> client.version(HttpClient.Version.HTTP_1_1));
    }

    // STEP 3: a RestClientHttpServiceGroupConfigurer bean for the "inventory" group with two default status
    // handlers: 409 -> OutOfStockException(detail, available), read from the problem detail with the
    // injected JsonMapper and the InventoryProblem record; 5xx -> InventoryUnavailableException with the
    // response's Retry-After header.
}
