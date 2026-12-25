package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.BDDMockito.given;
import static org.mockito.BDDMockito.then;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@WebMvcTest(OrderController.class)   // MVC infrastructure + this controller; no services, no database
class OrderControllerTest {

    static final OrderView ANANYA = new OrderView("RR-PNQ-2027-000123", "Ananya", "PNQ-BANER",
            new BigDecimal("85.00"), "PLACED", Instant.parse("2027-10-25T13:40:00Z"));

    @Autowired MockMvcTester mvc;
    @MockitoBean OrderService orders;   // replaces the real bean in this context

    @Test
    void slice(@Autowired ApplicationContext context) {
        SliceReport.print("@WebMvcTest", context);
    }

    @Test
    void returnsTheOrderAsJson() {
        given(orders.find("RR-PNQ-2027-000123")).willReturn(Optional.of(ANANYA));

        assertThat(mvc.get().uri("/orders/{number}", "RR-PNQ-2027-000123"))
                .hasStatusOk()
                .bodyJson().isLenientlyEqualTo("""
                        {"orderNumber": "RR-PNQ-2027-000123", "total": 85.00, "status": "PLACED"}""");
    }

    @Test
    void unknownOrderIsAProblemDetail() throws Exception {
        given(orders.find("RR-PNQ-2027-000999")).willReturn(Optional.empty());

        MvcTestResult result = mvc.get().uri("/orders/RR-PNQ-2027-000999").exchange();

        assertThat(result).hasStatus(HttpStatus.NOT_FOUND).hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
        System.out.println(">> 404 body: " + result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    @Test
    void rejectsAnInvalidVpaBeforeCallingTheService() {
        assertThat(mvc.post().uri("/orders").contentType(MediaType.APPLICATION_JSON).content("""
                {"customer": "Ananya", "storeCode": "PNQ-BANER", "upiVpa": "not a vpa",
                 "lines": [{"sku": "RR-SKU-0042", "quantity": 2, "unitPrice": 30.00}]}"""))
                .hasStatus(HttpStatus.BAD_REQUEST);
        then(orders).shouldHaveNoInteractions();
    }
}
