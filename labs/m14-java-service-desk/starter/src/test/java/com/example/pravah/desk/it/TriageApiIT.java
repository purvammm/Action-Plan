package com.example.pravah.desk.it;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.pravah.desk.support.RecordedTickets;
import com.example.pravah.desk.triage.DeskServiceRequest;
import com.example.pravah.desk.triage.Ticket;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Triage through the running service's API, with its real configuration (Spring AI's auto-configured client, the
 * LangChain4j beans). In a replayed run the answers come from fixtures/triage-recorded.jsonl, which only works if the
 * service sends exactly the requests the parity test recorded.
 */
class TriageApiIT extends DeskIT {

    @Test
    void theServiceTriagesTheSameWayThroughBothEngines() {
        for (Ticket t : RecordedTickets.load()) {
            if (!t.id().equals("TK-1371") && !t.id().equals("TK-1380")) {
                continue;
            }
            DeskServiceRequest a = triage("spring-ai", t);
            DeskServiceRequest b = triage("langchain4j", t);
            System.out.printf("POST /api/tickets/triage %s: spring-ai and langchain4j %s: %s %s %s%n", t.id(),
                    a.equals(b) ? "agree" : "DIFFER", a.issueCategory(), a.urgency(), a.vehicleId());
            assertThat(b).isEqualTo(a);
        }
        assertThat(DeskModelCalls.misses()).as("requests the recordings did not have").isEmpty();
    }

    private DeskServiceRequest triage(String engine, Ticket t) {
        return desk().post().uri(u -> u.path("/api/tickets/triage").queryParam("engine", engine).build())
                .contentType(MediaType.APPLICATION_JSON).body(Map.of("id", t.id(), "text", t.text()))
                .retrieve().body(DeskServiceRequest.class);
    }
}
