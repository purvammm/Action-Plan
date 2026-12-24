package in.rasoirush.order;

import java.math.BigDecimal;
import org.springframework.data.jpa.domain.PredicateSpecification;

/** Reusable filters for the order search screen; combine them with and() / or(). */
final class OrderSpecs {
    private OrderSpecs() {}

    static PredicateSpecification<Order> inStore(String storeCode) {
        return (from, cb) -> cb.equal(from.get("storeCode"), storeCode);
    }

    static PredicateSpecification<Order> totalAtLeast(BigDecimal rupees) {
        return (from, cb) -> cb.greaterThanOrEqualTo(from.get("total"), rupees);
    }
}
