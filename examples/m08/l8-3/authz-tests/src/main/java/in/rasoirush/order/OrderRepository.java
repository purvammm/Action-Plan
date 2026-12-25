package in.rasoirush.order;

import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Repository;

// Stand-in for the orders table: order number -> owner (the token's subject).
@Repository
public class OrderRepository {

    private final Map<String, String> owners = Map.of(
            "RR-PNQ-2027-000123", "ananya",
            "RR-BLR-2027-000456", "rohan",
            "RR-HYD-2027-000789", "meera");

    public Optional<String> ownerOf(String orderNumber) {
        return Optional.ofNullable(owners.get(orderNumber));
    }
}
