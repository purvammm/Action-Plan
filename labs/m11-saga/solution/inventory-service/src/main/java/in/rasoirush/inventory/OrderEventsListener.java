package in.rasoirush.inventory;

import in.rasoirush.inventory.Events.OrderPlaced;
import in.rasoirush.inventory.Events.OrderRef;
import in.rasoirush.outbox.Inbox;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/** inventory-service's part of the saga: it acts on the orchestrator's events, once per event. */
@Component
class OrderEventsListener {

    private final Inbox inbox;
    private final StockService stock;
    private final JsonMapper json;

    OrderEventsListener(Inbox inbox, StockService stock, JsonMapper json) {
        this.inbox = inbox;
        this.stock = stock;
        this.json = json;
    }

    @KafkaListener(id = "inventory", topics = "order-events", groupId = "inventory-service", concurrency = "3")
    @Transactional
    public void on(ConsumerRecord<String, String> record) {
        if (!inbox.firstTime("inventory-service", Inbox.eventId(record))) {
            return;                                                     // a redelivery or a copy: done already
        }
        switch (Inbox.eventType(record)) {
            case "OrderPlaced" -> stock.reserve(json.readValue(record.value(), OrderPlaced.class));
            case "OrderConfirmed" -> stock.confirm(json.readValue(record.value(), OrderRef.class).orderId());
            case "OrderCancelled" -> stock.release(json.readValue(record.value(), OrderRef.class).orderId());
            default -> { }                                              // events this service does not need
        }
    }
}
