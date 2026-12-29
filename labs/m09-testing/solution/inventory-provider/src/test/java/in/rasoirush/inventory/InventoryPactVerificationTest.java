package in.rasoirush.inventory;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.TestTemplate;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;

import au.com.dius.pact.provider.junit5.HttpTestTarget;
import au.com.dius.pact.provider.junit5.PactVerificationContext;
import au.com.dius.pact.provider.junit5.PactVerificationInvocationContextProvider;
import au.com.dius.pact.provider.junitsupport.Provider;
import au.com.dius.pact.provider.junitsupport.State;
import au.com.dius.pact.provider.junitsupport.loader.PactFolder;

/**
 * Provider verification: every interaction that a consumer recorded for "inventory-service" is replayed
 * against this service on a random port. The pacts come from a folder that order-service's build fills
 * (no broker); in a pipeline, @PactBroker would fetch them instead.
 */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = "spring.main.banner-mode=off")
@Provider("inventory-service")
@PactFolder("../target/pacts")
class InventoryPactVerificationTest {

    @LocalServerPort
    int port;

    @Autowired
    StockBook stock;

    @BeforeEach
    void pointPactAtTheRunningService(PactVerificationContext context) {
        context.setTarget(new HttpTestTarget("localhost", port));
        stock.clear();
    }

    @TestTemplate
    @ExtendWith(PactVerificationInvocationContextProvider.class)
    void honoursEveryInteraction(PactVerificationContext context) {
        context.verifyInteraction();
    }

    @State("RR-SKU-0042 has 50 packs at PNQ-BANER")
    void fiftyPacks() {
        stock.stock("PNQ-BANER", "RR-SKU-0042", 50);
    }

    @State("RR-SKU-0042 is sold out at PNQ-BANER")
    void soldOut() {
        stock.stock("PNQ-BANER", "RR-SKU-0042", 0);
    }

    @State("RR-PNQ-2027-000123 holds a reservation at PNQ-BANER")
    void reserved() {
        stock.stock("PNQ-BANER", "RR-SKU-0042", 50);
        stock.reserve("PNQ-BANER", "RR-SKU-0042", 2, "RR-PNQ-2027-000123");
    }
}
