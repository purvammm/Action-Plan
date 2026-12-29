package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/** Logs: enough to follow an order, nothing that identifies the customer or could sign a payment. */
@ExtendWith(OutputCaptureExtension.class)
class LogPrivacyTest extends OrderServiceTest {

    @Test
    void checkoutLogsTheOrderButNotTheUpiId(CapturedOutput output) throws Exception {
        var result = post(ANANYA, UUID.randomUUID().toString()).exchange();
        String orderRef = JsonPath.read(result.getResponse().getContentAsString(), "$.orderRef");
        assertThat(output.getAll()).as("the log line of the checkout").contains(orderRef);
        assertThat(output.getAll()).as("Ananya's UPI ID in the log").doesNotContain("ananya@paysetu");
        assertThat(output.getAll()).as("a PaySetu signature in the log").doesNotContainPattern("[0-9a-f]{64}");
    }
}
