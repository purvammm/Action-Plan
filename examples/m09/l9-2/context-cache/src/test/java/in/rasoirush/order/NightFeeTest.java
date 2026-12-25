package in.rasoirush.order;

import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest(properties = "rasoi.fees.night-surcharge=20.00")   // different properties: a different key
@AutoConfigureMockMvc
@Order(6)
class NightFeeTest {

    @Autowired MockMvcTester mvc;
    @Autowired CallbackPoller poller;

    @Test
    void readsAnOrder() {
        Probe.order(mvc, poller, this, 20.00);
    }
}
