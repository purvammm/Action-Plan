// A new state was added to the sealed interface, but one switch was not
// updated. The compiler finds it; with `default ->` it would not.
public class Missing {
    sealed interface OrderState permits Placed, Packed, Returned {}
    record Placed(String id) implements OrderState {}
    record Packed(String id) implements OrderState {}
    record Returned(String id) implements OrderState {}   // new in this release

    static String label(OrderState s) {
        return switch (s) {
            case Placed p -> "placed";
            case Packed p -> "packed";
        };
    }
    public static void main(String[] args) { System.out.println(label(new Placed("x"))); }
}
