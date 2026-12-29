package in.rasoirush.order;

import in.rasoirush.outbox.Inbox;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/** The participants' answers. Each saga step records the event ID in the inbox in its own transaction. */
@Component
class SagaListeners {

    private final PlaceOrderSaga saga;

    SagaListeners(PlaceOrderSaga saga) {
        this.saga = saga;
    }

    @KafkaListener(id = "saga-inventory", topics = "inventory-events", groupId = "order-service", concurrency = "3")
    void inventory(ConsumerRecord<String, String> record) {
        switch (Inbox.eventType(record)) {
            case "StockReserved" -> saga.stockReserved(Inbox.eventId(record), record.key());
            case "StockReservationFailed" -> saga.stockReservationFailed(Inbox.eventId(record), record.key());
            default -> { }
        }
    }

    @KafkaListener(id = "saga-payment", topics = "payment-events", groupId = "order-service", concurrency = "3")
    void payment(ConsumerRecord<String, String> record) {
        if ("PaymentCaptured".equals(Inbox.eventType(record))) {
            saga.paymentCaptured(Inbox.eventId(record), record.key());
        }
    }
}
