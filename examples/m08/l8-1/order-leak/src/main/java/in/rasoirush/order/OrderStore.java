package in.rasoirush.order;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Component;

@Component
class OrderStore {

    private final Map<String, OrderEntity> orders = new LinkedHashMap<>();

    OrderStore() {
        add(new OrderEntity("RR-PNQ-2027-000123", "ananya", "Ananya", "+91 98220 41045",
                "Flat 4, Sus Road, Baner, Pune 411045", "PNQ-BANER", 6000, "PSU-7Q2X9", "+91 90110 22334"));
        add(new OrderEntity("RR-PNQ-2027-000124", "ananya", "Ananya", "+91 98220 41045",
                "Flat 4, Sus Road, Baner, Pune 411045", "PNQ-BANER", 3000, "PSU-7Q31K", "+91 90110 22334"));
        add(new OrderEntity("RR-BLR-2027-000456", "rohan", "Rohan", "+91 99000 60102",
                "27th Main, HSR Layout, Bengaluru 560102", "BLR-HSR", 9000, "PSU-8B4M2", "+91 80470 11223"));
        // Five thousand older orders from the Diwali sale, enough to make an unbounded list hurt
        for (int i = 1; i <= 5000; i++) {
            String who = i % 2 == 0 ? "meera" : "ananya";
            add(new OrderEntity("RR-HYD-2026-%06d".formatted(i), who, who.equals("meera") ? "Meera" : "Ananya",
                    "+91 90000 00000", "Gachibowli, Hyderabad 500032", "HYD-GACHI", 3000, "PSU-OLD", "+91 90000 00001"));
        }
    }

    private void add(OrderEntity order) {
        orders.put(order.getOrderNumber(), order);
    }

    Optional<OrderEntity> find(String orderNumber) {
        return Optional.ofNullable(orders.get(orderNumber));
    }

    List<OrderEntity> byCustomer(String customer, int limit) {
        return orders.values().stream().filter(o -> o.getCustomer().equals(customer)).limit(limit).toList();
    }
}
