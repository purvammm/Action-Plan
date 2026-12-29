package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Idempotency: the app retries POST /orders with the same key after a timeout; Ananya pays once. */
class IdempotencyTest extends OrderServiceTest {

    @Autowired
    JdbcClient jdbc;

    private String orderRef(String key) throws Exception {
        var result = post(ANANYA, key).exchange();
        return JsonPath.read(result.getResponse().getContentAsString(), "$.orderRef");
    }

    private int rows(String key) {
        return jdbc.sql("select count(*) from orders where idempotency_key = :key").param("key", key).query(Integer.class).single();
    }

    @Test
    void aRetriedCheckoutReturnsTheSameOrder() throws Exception {
        String key = UUID.randomUUID().toString();
        String first = orderRef(key);
        String second = orderRef(key);
        assertThat(second).as("order of the retried POST /orders").isEqualTo(first);
        assertThat(rows(key)).as("orders stored for one Idempotency-Key").isEqualTo(1);
        assertThat(downstream.collectsCreated).as("collect requests in Ananya's UPI app").hasValue(1);
    }

    @Test
    void aCheckoutWhosePaymentFailedIsResumedNotDuplicated() throws Exception {
        String key = UUID.randomUUID().toString();
        downstream.failNextCollects.set(10);                       // every attempt of the first POST gets a 503
        assertThat(post(ANANYA, key)).hasStatus(502);
        downstream.failNextCollects.set(0);                        // PaySetu is back when the app retries
        String resumed = orderRef(key);
        assertThat(rows(key)).as("orders stored for one Idempotency-Key").isEqualTo(1);
        assertThat(downstream.collectsCreated).as("collect requests after the client's retry").hasValue(1);
        assertThat(resumed).startsWith("RR-PNQ-");
    }

    @Test
    void aCheckoutWithoutAKeyIsABadRequest() {
        assertThat(mvc.post().uri("/orders").contentType("application/json").content(ANANYA)).hasStatus(400);
    }
}
