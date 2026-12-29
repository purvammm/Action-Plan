package in.rasoirush.order;

import java.net.http.HttpClient;

import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.test.web.servlet.client.RestTestClient;

/**
 * A RestTestClient on the JDK HttpClient. The auto-configured one would use Apache HttpClient 5, which
 * WireMock brings onto the test classpath, and that client resends a POST answered 503 with Retry-After:
 * a test of POST /orders would then place the order twice.
 */
final class TestHttp {

    private TestHttp() {
    }

    static RestTestClient client(int port) {
        HttpClient jdk = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        return RestTestClient.bindToServer(new JdkClientHttpRequestFactory(jdk)).baseUrl("http://localhost:" + port).build();
    }
}
