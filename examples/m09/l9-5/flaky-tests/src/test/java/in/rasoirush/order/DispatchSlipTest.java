package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class DispatchSlipTest {

    @Test
    void slipPromisesDeliveryBy1930StoreTime() {
        assertThat(DispatchSlip.promisedBy(Instant.parse("2027-10-25T13:40:00Z"), ZoneId.of("Asia/Kolkata")))
                .isEqualTo("19:30");
    }
}
