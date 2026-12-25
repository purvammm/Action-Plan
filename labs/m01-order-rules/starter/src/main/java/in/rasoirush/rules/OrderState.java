package in.rasoirush.rules;

import java.time.Duration;

/**
 * The closed set of states an order can be in. Each state is a record that carries exactly
 * its own data, and the compiler knows every permitted subtype.
 */
public sealed interface OrderState {

    record Placed() implements OrderState {}

    record Confirmed(String upiRef) implements OrderState {}

    record Packed(String store) implements OrderState {}

    record OutForDelivery(String rider) implements OrderState {}

    record Delivered(Duration took, boolean onTime) implements OrderState {}

    record Cancelled(String reason) implements OrderState {}

    /**
     * Exhaustive over the sealed hierarchy and deliberately without a default branch:
     * add a seventh state and this switch stops compiling until you decide what it means.
     */
    default boolean isFinal() {
        return switch (this) {
            case Placed _, Confirmed _, Packed _, OutForDelivery _ -> false;
            case Delivered _, Cancelled _ -> true;
        };
    }
}
