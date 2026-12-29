package in.rasoirush.order;

import java.net.http.HttpClient;

import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Every auto-configured RestClient uses the JDK's HttpClient, on HTTP/1.1. Pinning the library keeps
 * tests and production alike: WireMock puts Apache HttpClient and Jetty's client on the test classpath,
 * and Boot would pick one of them in tests only (lesson 9.4). Pinning the version matters too: the JDK
 * client prefers HTTP/2, and in this lab's runs WireMock's Jetty answered the reservation requests with
 * "Received RST_STREAM: Protocol error" until the client was set to HTTP/1.1.
 */
@Configuration(proxyBeanMethods = false)
class HttpClientConfig {

    @Bean
    ClientHttpRequestFactoryBuilder<?> clientHttpRequestFactoryBuilder() {
        return ClientHttpRequestFactoryBuilder.jdk()
                .withHttpClientCustomizer(client -> client.version(HttpClient.Version.HTTP_1_1));
    }
}
