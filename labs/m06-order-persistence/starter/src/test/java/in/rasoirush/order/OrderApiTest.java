package in.rasoirush.order;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.client.RestTestClient;

/** The HTTP contract of GET /orders, GET /orders/{orderNumber} and PATCH /orders/{orderNumber}. */
@OrderTest
class OrderApiTest {

    @Autowired
    RestTestClient http;

    @Autowired
    DiwaliOrders diwali;

    @Test
    void listsTheNewestOrdersWithCustomerLinesAndPrices() {
        diwali.fiftyOrders();

        http.get().uri("/orders?limit=2").exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.length()").isEqualTo(2)
                .json("""
                        [{"orderNumber": "RR-BLR-2027-000172", "storeCode": "BLR-HSR", "status": "PLACED",
                          "customer": "Rohan", "total": 585.00,
                          "lines": [{"sku": "RR-SKU-0107", "name": "Paneer 200 g", "quantity": 1, "paid": 95.00, "priceNow": 95.00},
                                    {"sku": "RR-SKU-0518", "name": "Whole wheat atta 5 kg", "quantity": 2, "paid": 490.00, "priceNow": 245.00}]},
                         {"orderNumber": "RR-PNQ-2027-000171", "customer": "Ananya"}]""");
    }

    @Test
    void showsOneOrderWithItsDeliveryAddressAndVersion() {
        String order = diwali.oneOrder();

        http.get().uri("/orders/{orderNumber}", order).exchange()
                .expectStatus().isOk()
                .expectBody()
                .json("""
                        {"orderNumber": "RR-PNQ-2027-000123", "status": "PLACED", "version": 0, "customer": "Ananya",
                         "deliverTo": {"locality": "Baner", "city": "Pune", "pinCode": "411045"}, "total": 30.00}""");
    }

    @Test
    void aStatusChangeBumpsTheVersion() {
        String order = diwali.oneOrder();

        http.patch().uri("/orders/{orderNumber}", order).contentType(MediaType.APPLICATION_JSON)
                .body("""
                        {"status": "PACKED", "version": 0}""")
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .json("""
                        {"orderNumber": "RR-PNQ-2027-000123", "status": "PACKED", "version": 1}""");
    }

    @Test
    void anEditOfAStaleVersionIs409WithAProblemDetail() {
        String order = diwali.oneOrder();
        http.patch().uri("/orders/{orderNumber}", order).contentType(MediaType.APPLICATION_JSON)
                .body("""
                        {"status": "PACKED", "version": 0}""")
                .exchange()
                .expectStatus().isOk();

        // The support agent's screen still shows version 0.
        http.patch().uri("/orders/{orderNumber}", order).contentType(MediaType.APPLICATION_JSON)
                .body("""
                        {"status": "CANCELLED", "version": 0}""")
                .exchange()
                .expectStatus().isEqualTo(409)
                .expectHeader().contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .expectBody()
                .json("""
                        {"type": "https://api.rasoirush.in/problems/order-version-conflict",
                         "title": "Order version conflict", "status": 409}""");

        http.get().uri("/orders/{orderNumber}", order).exchange()
                .expectBody().jsonPath("$.status").isEqualTo("PACKED");
    }

    @Test
    void anUnknownOrderIs404() {
        diwali.oneOrder();

        http.get().uri("/orders/RR-PNQ-2027-999999").exchange()
                .expectStatus().isNotFound()
                .expectHeader().contentType(MediaType.APPLICATION_PROBLEM_JSON);
    }
}
