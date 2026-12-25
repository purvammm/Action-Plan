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
@Order(5)
class CancellationApiTest {

    @Autowired MockMvcTester mvc;
    @Autowired CallbackPoller poller;
    @MockitoBean PaySetuClient paySetuClient;   // same type, different field name: a different key

    @Test
    void readsAnOrder() {
        Probe.order(mvc, poller, this, 15.00);
    }
}
