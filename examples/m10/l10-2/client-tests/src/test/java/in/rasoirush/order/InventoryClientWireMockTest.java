package in.rasoirush.order;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.getRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.http.Fault;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.web.client.ResourceAccessException;
import org.wiremock.spring.EnableWireMock;
import org.wiremock.spring.InjectWireMock;

// The same proxy and group, now over a real socket to a WireMock server on a random port.
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE,
        properties = "spring.http.serviceclient.inventory.base-url=${wiremock.server.baseUrl}")
@EnableWireMock
class InventoryClientWireMockTest {

    private static final String STOCK = """
            {"store":"HYD-GACHI","sku":"RR-SKU-0042","available":42}""";

    @Autowired InventoryClient inventory;
    @InjectWireMock WireMockServer wireMock;

    @Test
    @Order(1)
    void headersOnTheWire() {
        wireMock.stubFor(get("/stock/HYD-GACHI/RR-SKU-0042").withHeader("API-Version", equalTo("1"))
                .willReturn(okJson(STOCK)));

        assertThat(inventory.stock("HYD-GACHI", "RR-SKU-0042").available()).isEqualTo(42);
        wireMock.verify(getRequestedFor(urlEqualTo("/stock/HYD-GACHI/RR-SKU-0042"))
                .withHeader("X-Caller", equalTo("order-service")));
        System.out.println("# WireMock: the request on the wire carried API-Version=1 and X-Caller=order-service");
    }

    @Test
    @Order(2)
    void readTimeoutFiresOnARealSocket() {
        wireMock.stubFor(get("/stock/HYD-GACHI/RR-SKU-0042").willReturn(okJson(STOCK).withFixedDelay(3000)));

        long start = System.nanoTime();
        assertThatThrownBy(() -> inventory.stock("HYD-GACHI", "RR-SKU-0042"))
                .isInstanceOf(ResourceAccessException.class);
        System.out.printf("# WireMock: a 3 s answer with read-timeout=2s -> ResourceAccessException after %.1f s%n",
                (System.nanoTime() - start) / 1e9);
    }

    @Test
    @Order(3)
    void connectionResetIsAnIoError() {
        wireMock.stubFor(get("/stock/HYD-GACHI/RR-SKU-0042")
                .willReturn(aResponse().withFault(Fault.CONNECTION_RESET_BY_PEER)));

        assertThatThrownBy(() -> inventory.stock("HYD-GACHI", "RR-SKU-0042"))
                .isInstanceOf(ResourceAccessException.class)
                .satisfies(e -> System.out.println("# WireMock: connection reset -> ResourceAccessException caused by "
                        + e.getCause().getClass().getName()));
    }
}
