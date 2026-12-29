package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import in.rasoirush.order.PaySetuApi.CollectResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.client.HttpClientErrorException;

/** Retries: only what is safe to repeat, and a repeated collect must be the same collect. */
class RetryTest extends OrderServiceTest {

    @Autowired
    PaySetuClient paySetu;

    @Test
    void aLostAnswerIsRetriedAsTheSameCollect() {
        downstream.failNextCollectAfterCreating.set(true);       // PaySetu creates the collect, then answers 503
        CollectResponse response = paySetu.collect("RR-PNQ-2027-000901", 3000, "meera@paysetu");
        System.out.printf(">> PaySetu answered 503 after creating the collect: %d requests, keys %s, collects created: %d, answer %s%n",
                downstream.collectRequests.get(), downstream.idempotencyKeys, downstream.collectsCreated.get(), response.collectRef());
        assertThat(downstream.collectRequests).as("requests to PaySetu").hasValue(2);
        assertThat(downstream.idempotencyKeys).as("Idempotency-Key of each attempt")
                .containsExactly("RR-PNQ-2027-000901", "RR-PNQ-2027-000901");
        assertThat(downstream.collectsCreated).as("collect requests in Meera's UPI app").hasValue(1);
    }

    @Test
    void aRejectedSignatureIsNotRetried() {
        downstream.rejectEverySignature.set(true);
        assertThatThrownBy(() -> paySetu.collect("RR-PNQ-2027-000902", 3000, "meera@paysetu"))
                .isInstanceOf(HttpClientErrorException.Unauthorized.class);
        assertThat(downstream.collectRequests).as("requests to PaySetu for a 401, which no retry can fix").hasValue(1);
    }
}
