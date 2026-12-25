package in.rasoirush.rules;

/** What the customer pays: total = subtotal - discount + gst + delivery. */
public record Bill(Money subtotal, Money discount, Money gst, Money delivery, Money total) {}
