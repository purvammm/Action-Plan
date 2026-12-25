package in.rasoirush.order;

import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest
@AutoConfigureMockMvc
@Order(3)
class CheckoutApiTest {

    @Autowired MockMvcTester mvc;
    @Autowired CallbackPoller poller;
    @MockitoBean PaySetuClient paySetu;   // a different set of bean overrides: a different cache key

    @Test
    void readsAnOrder() {
        Probe.order(mvc, poller, this, 15.00);
    }
}
