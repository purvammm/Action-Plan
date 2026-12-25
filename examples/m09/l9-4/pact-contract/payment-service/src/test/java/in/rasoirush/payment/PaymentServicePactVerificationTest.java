package in.rasoirush.payment;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;

import au.com.dius.pact.provider.junit5.HttpTestTarget;
import au.com.dius.pact.provider.junit5.PactVerificationContext;
import au.com.dius.pact.provider.junit5.PactVerificationInvocationContextProvider;
import au.com.dius.pact.provider.junitsupport.Provider;
import au.com.dius.pact.provider.junitsupport.State;
import au.com.dius.pact.provider.junitsupport.loader.PactFolder;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.TestTemplate;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@Provider("payment-service")
@PactFolder("../order-service/target/pacts")   // in a pipeline: @PactBroker, fed by the consumer's build
class PaymentServicePactVerificationTest {

    @LocalServerPort int port;
    @MockitoBean PaySetuGateway paySetu;   // PaySetu itself is not part of this contract

    @BeforeEach
    void pointPactAtTheRunningService(PactVerificationContext context) {
        context.setTarget(new HttpTestTarget("localhost", port));
    }

    @TestTemplate
    @ExtendWith(PactVerificationInvocationContextProvider.class)
    void honoursEveryInteraction(PactVerificationContext context) {
        context.verifyInteraction();
    }

    @State("PaySetu will capture a UPI collect for ananya@paysetu")
    void paySetuCaptures() {
        given(paySetu.collect(eq("RR-PNQ-2027-000123"), any(), eq("ananya@paysetu"))).willReturn("CAPTURED");
    }
}
