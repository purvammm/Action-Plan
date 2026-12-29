package in.rasoirush.order;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import in.rasoirush.order.validation.PinCode;

/** The records of openapi.yaml, one per schema: what the API reads and writes. */
final class DeliverySlotApi {

    private DeliverySlotApi() {
    }

    static final String STORE_CODE = "[A-Z]{3}-[A-Z]{2,10}";
    static final String STORE_CODE_MESSAGE = "must be a store code such as PNQ-BANER";

    record SlotView(String slotId, String start, String end, int available) {

        static SlotView of(SlotBook.Slot slot) {
            return new SlotView(slot.slotId(), slot.start().toString(), slot.end().toString(), slot.available());
        }
    }

    record SlotList(String storeCode, String pinCode, List<SlotView> slots) {
    }

    record Address(@NotBlank @Size(max = 100) String line1, @NotNull @PinCode String pinCode) {
    }

    record SlotReservationRequest(
            @NotBlank String slotId,
            @NotNull @Pattern(regexp = "RR-(PNQ|BLR|HYD)-[0-9]{4}-[0-9]{6}",
                    message = "must be an order ID such as RR-PNQ-2027-000123") String orderId,
            @NotNull @Valid Address deliverTo) {
    }

    record SlotReservation(String reservationId, String storeCode, String slotId, String orderId, String start,
            String end) {

        static SlotReservation of(SlotBook.Reservation r) {
            return new SlotReservation(r.reservationId(), r.storeCode(), r.slot().slotId(), r.orderId(),
                    r.slot().start().toString(), r.slot().end().toString());
        }
    }
}
