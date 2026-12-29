package in.rasoirush.order;

import org.springframework.web.bind.annotation.RestController;

/**
 * The two operations of openapi.yaml, listDeliverySlots and reserveDeliverySlot, belong here.
 * SlotBook already holds the stores, the slots and the reservations.
 */
@RestController
class DeliverySlotController {

    private final SlotBook book;

    DeliverySlotController(SlotBook book) {
        this.book = book;
    }
}
