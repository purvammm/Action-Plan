package in.rasoirush.orders;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class OrderIdTest {                       // *Test: run by Surefire in the "test" phase
    @Test void acceptsValidId() { assertEquals("RR-PNQ-2027-000123", new OrderId("RR-PNQ-2027-000123").value()); }
    @Test void rejectsUnknownCity() { assertThrows(IllegalArgumentException.class, () -> new OrderId("RR-DEL-2027-000123")); }
}
