package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@WebMvcTest
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class NestingLimitTest {

    static final String DEPTH_5 = "order.customer.address.country.region.name=Maharashtra";
    static final String DEPTH_6 = "order.customer.address.country.region.district.name=Pune";

    @Autowired
    MockMvcTester mvc;

    @Test
    @Order(1)
    void depthFiveBinds() throws Exception {
        assertThat(show("/reports?" + DEPTH_5)).hasStatus(200);
    }

    @Test
    @Order(2)
    void depthSixIsRejected() throws Exception {
        assertThat(show("/reports?" + DEPTH_6)).hasStatus(400);
    }

    @Test
    @Order(3)
    void initBinderRaisesTheLimit() throws Exception {
        assertThat(show("/deep-reports?" + DEPTH_6)).hasStatus(200);
    }

    @Test
    @Order(4)
    void constructorBindingHasItsOwnLimit() throws Exception {
        assertThat(show("/reports/by-constructor?" + DEPTH_6)).hasStatus(200);
    }

    private MvcTestResult show(String uri) throws Exception {
        MvcTestResult result = mvc.get().uri(uri).exchange();
        Exception resolved = result.getMvcResult().getResolvedException();
        System.out.println("> GET " + uri);
        System.out.println("< " + result.getResponse().getStatus() + " "
                + (resolved != null ? resolved.getClass().getSimpleName() + ": " + resolved.getMessage()
                        : result.getResponse().getContentAsString()));
        return result;
    }
}
