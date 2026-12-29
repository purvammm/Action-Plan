package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** What openapi.yaml says about every problem detail, whichever operation fails. */
@AcceptanceTest
class ProblemDetailsTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void everyProblemCarriesTheGatewaysCorrelationIdAsInstance() {
        for (String uri : new String[] { "/stores/PNQ-AUNDH/delivery-slots?pinCode=411007",
                "/stores/PNQ-BANER/delivery-slots?pinCode=41104", "/stores/PNQ-BANER/delivery-slots" }) {
            assertThat(this.mvc.get().uri(uri).header("X-Correlation-Id", "c-7f3a9c21-baner"))
                    .as(uri).bodyJson().extractingPath("$.instance").isEqualTo("urn:rasoirush:correlation:c-7f3a9c21-baner");
        }
    }

    @Test
    void aCorrelationIdThatIsUnsafeToEchoIsLeftOut() {
        assertThat(this.mvc.get().uri("/stores/PNQ-AUNDH/delivery-slots?pinCode=411007").header("X-Correlation-Id", "<script>"))
                .bodyJson().doesNotHavePath("$.instance");
    }

    @Test
    void noProblemShowsInternals() throws Exception {
        MvcTestResult[] failures = {
                this.mvc.get().uri("/stores/PNQ-AUNDH/delivery-slots?pinCode=411007").exchange(),
                this.mvc.get().uri("/stores/PNQ-BANER/delivery-slots").exchange(),
                this.mvc.post().uri("/stores/PNQ-BANER/slot-reservations").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"slotId\": ").exchange() };
        for (MvcTestResult failure : failures) {
            assertThat(failure).hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
            assertThat(failure.getResponse().getContentAsString()).doesNotContain("Exception", "at in.rasoirush", "trace");
        }
    }
}
