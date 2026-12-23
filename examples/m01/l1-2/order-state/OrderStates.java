import java.time.Duration;
import java.util.List;

public class OrderStates {

    // A closed set of states: the compiler knows every subtype.
    sealed interface OrderState permits Placed, Packed, OutForDelivery, Delivered, Cancelled {}
    record Placed(String orderId) implements OrderState {}
    record Packed(String orderId, String store) implements OrderState {}
    record OutForDelivery(String orderId, String rider, Duration eta) implements OrderState {}
    record Delivered(String orderId, Duration took) implements OrderState {}
    record Cancelled(String orderId, String reason) implements OrderState {}

    // Records are value objects: validate in the compact constructor.
    record Money(java.math.BigDecimal rupees) {
        Money {
            if (rupees.signum() < 0) throw new IllegalArgumentException("negative amount: " + rupees);
            rupees = rupees.setScale(2, java.math.RoundingMode.HALF_EVEN);
        }
    }

    static String describe(OrderState s) {
        return switch (s) {
            case Placed(var id) -> id + ": placed, waiting for a picker";
            case Packed(var id, var store) -> id + ": packed at " + store;
            case OutForDelivery(var id, var rider, var eta) when eta.toMinutes() > 20 ->
                    id + ": with " + rider + ", running late (" + eta.toMinutes() + " min)";
            case OutForDelivery(var id, var rider, _) -> id + ": with " + rider;
            case Delivered(var id, var took) -> id + ": delivered in " + took.toMinutes() + " min";
            case Cancelled(var id, var reason) -> id + ": cancelled (" + reason + ")";
        };   // no default: the switch is exhaustive over the sealed hierarchy
    }

    public static void main(String[] args) {
        List<OrderState> states = List.of(
                new Placed("RR-PNQ-2027-000123"),
                new Packed("RR-PNQ-2027-000123", "PNQ-BANER"),
                new OutForDelivery("RR-PNQ-2027-000123", "Imran", Duration.ofMinutes(12)),
                new OutForDelivery("RR-BLR-2027-000456", "Kavya", Duration.ofMinutes(26)),
                new Delivered("RR-PNQ-2027-000123", Duration.ofMinutes(18)),
                new Cancelled("RR-HYD-2027-000789", "payment failed"));
        states.forEach(s -> System.out.println(describe(s)));
        System.out.println(new Placed("A").equals(new Placed("A")) + " " + new Packed("A", "BLR-HSR"));
        System.out.println(new Money(new java.math.BigDecimal("30")));
        new Money(new java.math.BigDecimal("-1"));
    }
}
