package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** openapi.yaml, operation reserveDeliverySlot: POST /stores/{storeCode}/slot-reservations */
@AcceptanceTest
class ReserveDeliverySlotTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    SlotBook book;

    @BeforeEach
    void emptySlots() {
        this.book.reset();
    }

    @Test
    void reservesAPlaceAndAnswers201WithItsLocation() {
        assertThat(reserve("PNQ-BANER", """
                {"slotId": "PNQ-BANER-1800", "orderId": "RR-PNQ-2027-000123",
                 "deliverTo": {"line1": "Flat 4, Sus Road, Baner", "pinCode": "411045"}}"""))
                .hasStatus(HttpStatus.CREATED)
                .hasHeader("Location", "http://localhost/stores/PNQ-BANER/slot-reservations/SR-000001")
                .bodyJson()
                .isStrictlyEqualTo("""
                        {"reservationId": "SR-000001", "storeCode": "PNQ-BANER", "slotId": "PNQ-BANER-1800",
                         "orderId": "RR-PNQ-2027-000123", "start": "18:00", "end": "18:30"}""");

        assertThat(this.mvc.get().uri("/stores/PNQ-BANER/delivery-slots?pinCode=411045"))
                .bodyJson().extractingPath("$.slots[0].available").isEqualTo(2);
    }

    @Test
    void everyInvalidFieldIsListedWithAJsonPointer() {
        assertThat(reserve("PNQ-BANER", """
                {"slotId": "PNQ-BANER-1800", "orderId": "PNQ-123", "deliverTo": {"line1": " ", "pinCode": "41104"}}"""))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isStrictlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/validation-failed", "title": "Request validation failed",
                         "status": 400, "detail": "3 field(s) are invalid",
                         "errors": [
                           {"pointer": "#/deliverTo/line1", "detail": "must not be blank"},
                           {"pointer": "#/deliverTo/pinCode", "detail": "must be a 6-digit PIN code"},
                           {"pointer": "#/orderId", "detail": "must be an order ID such as RR-PNQ-2027-000123"}]}""");
    }

    @Test
    void aMissingAddressIsReported() {
        assertThat(reserve("PNQ-BANER", """
                {"slotId": "PNQ-BANER-1800", "orderId": "RR-PNQ-2027-000123"}"""))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"detail": "1 field(s) are invalid",
                         "errors": [{"pointer": "#/deliverTo", "detail": "must not be null"}]}""");
    }

    @Test
    void anAddressLineLongerThan100CharactersIsReported() {
        assertThat(reserve("PNQ-BANER", """
                {"slotId": "PNQ-BANER-1800", "orderId": "RR-PNQ-2027-000123",
                 "deliverTo": {"line1": "%s", "pinCode": "411045"}}""".formatted("A".repeat(101))))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"errors": [{"pointer": "#/deliverTo/line1", "detail": "size must be between 0 and 100"}]}""");
    }

    @Test
    void aBodyThatIsNotJsonIsMalformed() {
        assertThat(reserve("PNQ-BANER", "slotId=PNQ-BANER-1800"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/malformed-body", "title": "Malformed request body",
                         "status": 400}""");
    }

    @Test
    void anUnknownSlotIs404() {
        assertThat(reserve("PNQ-BANER", """
                {"slotId": "PNQ-BANER-2300", "orderId": "RR-PNQ-2027-000123",
                 "deliverTo": {"line1": "Flat 4, Sus Road, Baner", "pinCode": "411045"}}"""))
                .hasStatus(HttpStatus.NOT_FOUND)
                .bodyJson()
                .isStrictlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/slot-not-found", "title": "Slot not found", "status": 404,
                         "detail": "Store PNQ-BANER has no slot PNQ-BANER-2300 today",
                         "storeCode": "PNQ-BANER", "slotId": "PNQ-BANER-2300"}""");
    }

    @Test
    void theFourthReservationOfASlotIs409() {
        for (int i = 1; i <= 3; i++) {
            assertThat(reserve("HYD-GACHI", body("HYD-GACHI-1930", "RR-HYD-2027-00012" + i, "500032")))
                    .hasStatus(HttpStatus.CREATED);
        }

        assertThat(reserve("HYD-GACHI", body("HYD-GACHI-1930", "RR-HYD-2027-000124", "500032")))
                .hasStatus(HttpStatus.CONFLICT)
                .bodyJson()
                .isStrictlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/slot-full", "title": "Slot full", "status": 409,
                         "detail": "Slot HYD-GACHI-1930 has no place left", "slotId": "HYD-GACHI-1930"}""");
    }

    @Test
    void anAddressTheStoreDoesNotServeIs422() {
        assertThat(reserve("PNQ-BANER", body("PNQ-BANER-1800", "RR-PNQ-2027-000125", "560102")))
                .hasStatus(HttpStatus.UNPROCESSABLE_CONTENT)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/delivery-not-available", "status": 422,
                         "storeCode": "PNQ-BANER", "pinCode": "560102"}""");
    }

    @Test
    void anUnknownStoreIs404ForReservationsToo() {
        assertThat(reserve("PNQ-AUNDH", body("PNQ-AUNDH-1800", "RR-PNQ-2027-000126", "411007")))
                .hasStatus(HttpStatus.NOT_FOUND)
                .bodyJson()
                .extractingPath("$.type").isEqualTo("https://api.rasoirush.in/problems/store-not-found");
    }

    private MockMvcTester.MockMvcRequestBuilder reserve(String storeCode, String json) {
        return this.mvc.post().uri("/stores/{storeCode}/slot-reservations", storeCode)
                .contentType(MediaType.APPLICATION_JSON).content(json);
    }

    private static String body(String slotId, String orderId, String pinCode) {
        return """
                {"slotId": "%s", "orderId": "%s", "deliverTo": {"line1": "Gachibowli", "pinCode": "%s"}}"""
                .formatted(slotId, orderId, pinCode);
    }
}
