package com.example.pravah.desk.booking;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.pravah.desk.support.Lab8Definitions;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Step 3: the model never sees, and never chooses, the idempotency key of a booking. */
class DeskMcpToolsTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Test
    void bookSlotIsShownWithoutTheKey() {
        var lab8 = Lab8Definitions.booking();
        String original = DeskMcpTools.definition(lab8, "book_slot").inputSchema();
        JsonNode shown = JSON.readTree(DeskMcpTools.withoutKey(original));
        assertThat(JSON.readTree(original).path("properties").has("idempotency_key")).isTrue();
        assertThat(shown.path("properties").has("idempotency_key")).isFalse();
        assertThat(shown.path("required").toString()).doesNotContain("idempotency_key").contains("slot_id");
        assertThat(shown.path("properties").path("service_type").path("enum").size()).isEqualTo(12);   // the rest as pinned
    }

    @Test
    void theDeskChoosesTheKeyAndReusesIt() {
        Map<String, Object> args = DeskMcpTools.withKey(
                "{\"slot_id\":\"BLR-WFD-20270118-0900\",\"vehicle_id\":\"PRVSW25A0001234\",\"service_type\":\"periodic_service\","
                        + "\"idempotency_key\":\"chosen-by-the-model\"}", "REQ-20270111-0042");
        assertThat(args).containsEntry("idempotency_key", "desk:REQ-20270111-0042:BLR-WFD-20270118-0900")
                .containsEntry("slot_id", "BLR-WFD-20270118-0900");
        assertThat(DeskMcpTools.withKey("{\"slot_id\":\"BLR-WFD-20270118-0900\"}", "REQ-20270111-0042"))
                .containsEntry("idempotency_key", args.get("idempotency_key"));      // a retry gets the same key
        System.out.println("tools: book_slot is shown without idempotency_key; the desk's key is "
                + args.get("idempotency_key"));
    }
}
