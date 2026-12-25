package in.rasoirush.checkout.order;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Sends the customer an SMS for every placed order. Simplified: the "SMS" is kept in memory. */
@Component
public class OrderNotifications {

    public record Sms(String to, String text, String thread) {}

    private final List<Sms> sent = new CopyOnWriteArrayList<>();

    // STEP 5b: a listener for OrderPlacedEvent; it runs in the publisher's thread
    @EventListener
    public void onOrderPlaced(OrderPlacedEvent event) {
        sent.add(new Sms(event.customer(),
                event.orderId() + " placed, ₹" + event.amount().toPlainString() + " paid, UPI ref " + event.upiRef(),
                Thread.currentThread().getName()));
    }

    public List<Sms> sent() {
        return List.copyOf(sent);
    }
}
