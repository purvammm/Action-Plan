package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import org.junit.jupiter.api.Test;

class FlakyDispatchSlipTest {

    @Test
    void slipPromisesDeliveryBy1930() {   // written on a laptop set to IST
        assertThat(DispatchSlip.promisedByOnThisMachine(Instant.parse("2027-10-25T13:40:00Z"))).isEqualTo("19:30");
    }
}
