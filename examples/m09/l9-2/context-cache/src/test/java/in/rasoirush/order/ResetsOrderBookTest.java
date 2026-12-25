package in.rasoirush.order;

import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest
@DirtiesContext   // close this context after the class and remove it from the cache
@AutoConfigureMockMvc
@Order(8)
class ResetsOrderBookTest {

    @Autowired MockMvcTester mvc;
    @Autowired CallbackPoller poller;

    @Test
    void readsAnOrder() {
        Probe.order(mvc, poller, this, 15.00);
    }
}
