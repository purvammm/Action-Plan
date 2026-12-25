package in.rasoirush.rules;

import java.util.List;

/** What the customer pays for a basket: total = subtotal + gst + delivery. */
public record Bill(List<OrderLine> lines, Money subtotal, Money gst, Money delivery, Money total) {

    public Bill {
        lines = List.copyOf(lines);
    }
}
