package in.rasoirush.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** The HTTP contract of POST /stores/{storeCode}/reservations and GET .../stock/{sku}. */
@InventoryTest
class ReservationApiTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    @BeforeEach
    void twoPacksAtHsrLayout() {
        jdbc.sql("delete from reservation where store_code = 'BLR-HSR'").update();
        jdbc.sql("""
                insert into stock (store_code, sku, on_hand, reserved) values ('BLR-HSR', 'RR-SKU-0042', 2, 0)
                on conflict (store_code, sku) do update set on_hand = 2, reserved = 0""").update();
    }

    @Test
    void reservationIsCreated() {
        MvcTestResult result = reserve(2).exchange();

        assertThat(result)
                .hasStatus(HttpStatus.CREATED)
                .hasHeader("Location", "/reservations/" + lastReservationId())
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"storeCode": "BLR-HSR", "sku": "RR-SKU-0042", "quantity": 2, "availableAfter": 0}""");
    }

    @Test
    void soldOutIsAProblemDetailWithStatus409() {
        assertThat(reserve(2)).hasStatus(HttpStatus.CREATED);

        assertThat(reserve(1))
                .hasStatus(HttpStatus.CONFLICT)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/insufficient-stock", "title": "Not enough stock",
                         "status": 409, "requested": 1, "available": 0}""");
    }

    @Test
    void zeroQuantityIsRejectedWith400() {
        assertThat(reserve(0)).hasStatus(HttpStatus.BAD_REQUEST).hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
    }

    @Test
    void stockLevelCanBeRead() {
        assertThat(reserve(1)).hasStatus(HttpStatus.CREATED);

        assertThat(mvc.get().uri("/stores/BLR-HSR/stock/RR-SKU-0042"))
                .hasStatusOk()
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"storeCode": "BLR-HSR", "sku": "RR-SKU-0042", "onHand": 2, "reserved": 1, "available": 1}""");
    }

    @Test
    void unknownSkuIs404() {
        assertThat(mvc.get().uri("/stores/BLR-HSR/stock/RR-SKU-9999"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
    }

    private MockMvcTester.MockMvcRequestBuilder reserve(int quantity) {
        return mvc.post().uri("/stores/BLR-HSR/reservations")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"sku": "RR-SKU-0042", "quantity": %d, "orderRef": "RR-BLR-2027-000456"}""".formatted(quantity));
    }

    private long lastReservationId() {
        return jdbc.sql("select max(id) from reservation where store_code = 'BLR-HSR'").query(Long.class).single();
    }
}
