package in.rasoirush.order;

import static in.rasoirush.order.Customers.ANANYA;
import static in.rasoirush.order.Customers.ROHAN;
import static in.rasoirush.order.Customers.signedIn;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** Written first, red on the starter (200): two users, one order, and only the owner may read it. */
@OrderServiceTest
class OrderOwnershipTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    @Test
    void rohanGets404ForAnanyasOrderWhileAnanyaGets200() {
        long ananyasOrder = jdbc.sql("select min(id) from orders where customer_id = ?").param(ANANYA).query(Long.class).single();

        assertThat(mvc.get().uri("/orders/{id}", ananyasOrder).with(signedIn(ANANYA))).hasStatusOk();
        assertThat(mvc.get().uri("/orders/{id}", ananyasOrder).with(signedIn(ROHAN)))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
    }

    @Test
    void rohansListHoldsOnlyHisOwnOrders() {
        assertThat(mvc.get().uri("/orders").with(signedIn(ROHAN)))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$[*].orderNumber").asArray()
                .containsExactly("RR-BLR-2027-000453", "RR-BLR-2027-000452", "RR-BLR-2027-000451");
    }
}
