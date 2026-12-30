package com.example.pravah.desk.triage;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.pravah.desk.LabPaths;
import java.nio.file.Files;
import org.junit.jupiter.api.Test;
import org.springframework.ai.converter.BeanOutputConverter;
import tools.jackson.databind.json.JsonMapper;

/** The contract both desks send: one prompt file, one schema file, and a record that must agree with the schema. */
class TriageContractTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Test
    void theSchemaFileIsTheSchemaSpringAiDerivesFromTheRecord() {
        String derived = new BeanOutputConverter<>(TicketTriage.class).getJsonSchema();
        assertThat(JSON.readTree(TriageContract.schema()))
                .as("prompts/desk-triage.v1.schema.json must equal the schema of TicketTriage: change both, then"
                        + " record again (./verify.sh --record)")
                .isEqualTo(JSON.readTree(derived));
        System.out.println("contract: the schema file equals Spring AI's schema for TicketTriage ("
                + JSON.readTree(derived).path("required").size() + " required fields, vehicleId string or null)");
    }

    @Test
    void thePromptIsTheVersionedFileUnchanged() throws Exception {
        String file = Files.readString(LabPaths.lab().resolve("prompts/desk-triage.v1.st"));
        assertThat(TriageContract.systemPrompt()).isEqualTo(file);
        assertThat(file).startsWith("You triage tickets for the service desk of Pravah Electric")
                .doesNotContain("{").doesNotContain("}");     // braces would be template syntax in both frameworks
        assertThat(TriageContract.userMessage(Ticket.of("TK-1371", "E17 after rain")))
                .isEqualTo("Ticket TK-1371:\nE17 after rain");
    }
}
