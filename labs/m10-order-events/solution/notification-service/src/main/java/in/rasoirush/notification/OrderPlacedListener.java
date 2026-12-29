package in.rasoirush.notification;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
class OrderPlacedListener {

    private final NotificationService notifications;
    private final CrashSwitch crashSwitch;

    OrderPlacedListener(NotificationService notifications, CrashSwitch crashSwitch) {
        this.notifications = notifications;
        this.crashSwitch = crashSwitch;
    }

    // At-least-once: the container commits the offset only after this method returns. A crash in between
    // delivers the record again, so notifyCustomer must be safe to repeat. An exception goes to the
    // DefaultErrorHandler (KafkaErrorHandlingConfig).
    @KafkaListener(id = "sms", topics = "order-events", groupId = "notification-service", concurrency = "3")
    void onOrderPlaced(OrderPlaced event) {
        notifications.notifyCustomer(event);        // committed in PostgreSQL when this returns
        crashSwitch.maybeCrash(event);              // the outage drill can halt the JVM here, before the offset commit
    }
}
