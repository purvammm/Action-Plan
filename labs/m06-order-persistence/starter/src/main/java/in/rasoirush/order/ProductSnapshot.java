package in.rasoirush.order;

import jakarta.persistence.Embeddable;
import jakarta.persistence.Embedded;

/** What the customer bought and paid, copied from the catalogue when the order was placed. */
@Embeddable
public record ProductSnapshot(String name, @Embedded Money unitPrice) {
}
