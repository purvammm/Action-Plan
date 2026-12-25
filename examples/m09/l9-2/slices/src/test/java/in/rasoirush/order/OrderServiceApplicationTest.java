package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;

import in.rasoirush.order.PaySetuClient.Collection;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.context.ApplicationContext;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.client.RestTestClient;

@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)   // the whole application on a real Tomcat port
@AutoConfigureRestTestClient                                  // a RestTestClient bound to that port
class OrderServiceApplicationTest {

    @Autowired RestTestClient http;
    @Autowired OrderRepository orders;
    @MockitoBean PaySetuClient paySetu;   // the one external dependency we do not call here

    @Test
    void slice(@Autowired ApplicationContext context) {
        SliceReport.print("@SpringBootTest", context);
    }

    @Test
    void placesAnOrderAndReadsItBackOverHttp() {
        given(paySetu.collect(eq("RR-PNQ-2027-000123"), any(), eq("ananya@paysetu")))
                .willReturn(new Collection("CAPTURED", "PS-7781"));

        http.post().uri("/orders").contentType(MediaType.APPLICATION_JSON)
                .body("""
                        {"customer": "Ananya", "storeCode": "PNQ-BANER", "upiVpa": "ananya@paysetu",
                         "lines": [{"sku": "RR-SKU-0042", "quantity": 2, "unitPrice": 30.00}]}""")
                .exchange()
                .expectStatus().isCreated()
                .expectHeader().location("/orders/RR-PNQ-2027-000123");

        http.get().uri("/orders/RR-PNQ-2027-000123").exchange()
                .expectStatus().isOk()
                .expectBody().jsonPath("$.total").isEqualTo(85.0);

        assertThat(orders.findByOrderNumber("RR-PNQ-2027-000123")).get()
                .extracting(Order::getStatus).isEqualTo(Order.Status.PLACED);
    }
}
