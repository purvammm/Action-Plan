package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** openapi.yaml, operation listDeliverySlots: GET /stores/{storeCode}/delivery-slots?pinCode=... */
@AcceptanceTest
class ListDeliverySlotsTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    SlotBook book;

    @BeforeEach
    void emptySlots() {
        this.book.reset();
    }

    @Test
    void listsTodaysSlotsInTimeOrder() {
        assertThat(this.mvc.get().uri("/stores/PNQ-BANER/delivery-slots?pinCode=411045"))
                .hasStatusOk()
                .hasContentType(MediaType.APPLICATION_JSON)
                .bodyJson()
                .isStrictlyEqualTo("""
                        {"storeCode": "PNQ-BANER", "pinCode": "411045", "slots": [
                          {"slotId": "PNQ-BANER-1800", "start": "18:00", "end": "18:30", "available": 3},
                          {"slotId": "PNQ-BANER-1830", "start": "18:30", "end": "19:00", "available": 3},
                          {"slotId": "PNQ-BANER-1900", "start": "19:00", "end": "19:30", "available": 3},
                          {"slotId": "PNQ-BANER-1930", "start": "19:30", "end": "20:00", "available": 3},
                          {"slotId": "PNQ-BANER-2000", "start": "20:00", "end": "20:30", "available": 3},
                          {"slotId": "PNQ-BANER-2030", "start": "20:30", "end": "21:00", "available": 3}]}""");
    }

    @Test
    void aSlotWithNoPlaceLeftIsStillListed() {
        for (int i = 1; i <= 3; i++) {
            this.book.reserve("BLR-HSR", "BLR-HSR-1800", "RR-BLR-2027-00012" + i, "HSR Layout", "560102");
        }

        assertThat(this.mvc.get().uri("/stores/BLR-HSR/delivery-slots?pinCode=560102"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.slots[0]")
                .isEqualTo(java.util.Map.of("slotId", "BLR-HSR-1800", "start", "18:00", "end", "18:30", "available", 0));
    }

    @Test
    void aPinCodeTheStoreDoesNotServeIs422() {
        assertThat(this.mvc.get().uri("/stores/PNQ-BANER/delivery-slots?pinCode=560102"))
                .hasStatus(HttpStatus.UNPROCESSABLE_CONTENT)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isStrictlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/delivery-not-available", "title": "Delivery not available",
                         "status": 422, "detail": "Store PNQ-BANER does not deliver to PIN code 560102",
                         "storeCode": "PNQ-BANER", "pinCode": "560102"}""");
    }

    @Test
    void anUnknownStoreIs404() {
        assertThat(this.mvc.get().uri("/stores/PNQ-AUNDH/delivery-slots?pinCode=411007"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isStrictlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/store-not-found", "title": "Store not found",
                         "status": 404, "detail": "No store with code PNQ-AUNDH", "storeCode": "PNQ-AUNDH"}""");
    }

    @Test
    void aMalformedPinCodeIs400() {
        assertThat(this.mvc.get().uri("/stores/PNQ-BANER/delivery-slots?pinCode=41104"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isStrictlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/validation-failed", "title": "Request validation failed",
                         "status": 400, "detail": "1 parameter(s) are invalid",
                         "errors": [{"parameter": "pinCode", "detail": "must be a 6-digit PIN code"}]}""");
    }

    @Test
    void aMissingPinCodeIs400() {
        assertThat(this.mvc.get().uri("/stores/PNQ-BANER/delivery-slots"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/validation-failed", "detail": "1 parameter(s) are invalid",
                         "errors": [{"parameter": "pinCode", "detail": "is required"}]}""");
    }

    @Test
    void aMalformedStoreCodeIs400() {
        assertThat(this.mvc.get().uri("/stores/baner/delivery-slots?pinCode=411045"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/validation-failed",
                         "errors": [{"parameter": "storeCode", "detail": "must be a store code such as PNQ-BANER"}]}""");
    }
}
