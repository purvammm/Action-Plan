package in.rasoirush.order;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.context.annotation.Import;
import org.wiremock.spring.EnableWireMock;

/**
 * The whole order-service on a random port, with a WireMock server on another random port standing in
 * for inventory-service. Every test class uses this one configuration, so Spring builds one context.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = {
        "spring.http.serviceclient.inventory.base-url=${wiremock.server.baseUrl}",
        "spring.main.banner-mode=off", "logging.level.root=WARN" })
@EnableWireMock
@Import({ TestcontainersConfiguration.class, OrderEventsProbe.class, WarmUp.class })
@interface OrderServiceTest {
}
