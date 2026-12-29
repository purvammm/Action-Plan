package in.rasoirush.order;

import java.net.URI;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import in.rasoirush.order.DeliverySlotApi.SlotList;
import in.rasoirush.order.DeliverySlotApi.SlotReservation;
import in.rasoirush.order.DeliverySlotApi.SlotReservationRequest;
import in.rasoirush.order.DeliverySlotApi.SlotView;
import in.rasoirush.order.validation.PinCode;

/** The two operations of openapi.yaml: listDeliverySlots and reserveDeliverySlot. */
@RestController
@RequestMapping("/stores/{storeCode}")
class DeliverySlotController {

    private final SlotBook book;

    DeliverySlotController(SlotBook book) {
        this.book = book;
    }

    @GetMapping("/delivery-slots")
    SlotList listDeliverySlots(
            @PathVariable @Pattern(regexp = DeliverySlotApi.STORE_CODE, message = DeliverySlotApi.STORE_CODE_MESSAGE) String storeCode,
            @RequestParam @PinCode String pinCode) {
        return new SlotList(storeCode, pinCode, this.book.slotsToday(storeCode, pinCode).stream().map(SlotView::of).toList());
    }

    @PostMapping("/slot-reservations")
    ResponseEntity<SlotReservation> reserveDeliverySlot(
            @PathVariable @Pattern(regexp = DeliverySlotApi.STORE_CODE, message = DeliverySlotApi.STORE_CODE_MESSAGE) String storeCode,
            @Valid @RequestBody SlotReservationRequest request) {
        SlotBook.Reservation reservation = this.book.reserve(storeCode, request.slotId(), request.orderId(),
                request.deliverTo().line1(), request.deliverTo().pinCode());
        URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}")
                .buildAndExpand(reservation.reservationId()).toUri();
        return ResponseEntity.created(location).body(SlotReservation.of(reservation));
    }
}
