package in.rasoirush.orders;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class OrderFlowIT {                       // *IT: run by Failsafe in "integration-test", checked in "verify"
    @Test void slowEndToEndCheck() throws Exception { Thread.sleep(300); assertTrue(new OrderId("RR-BLR-2027-000456").value().startsWith("RR-BLR")); }
}
