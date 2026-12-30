package com.example.pravah.desk.triage;

import com.example.pravah.desk.DeskSettings.ModelSettings;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.chat.request.ResponseFormat;
import dev.langchain4j.model.chat.request.ResponseFormatType;
import dev.langchain4j.model.chat.request.json.JsonRawSchema;
import dev.langchain4j.model.chat.request.json.JsonSchema;
import dev.langchain4j.model.ollama.OllamaChatModel;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;
import java.time.Duration;
import java.util.List;

/**
 * Triage with LangChain4j: an AI Service with the same system prompt and user turn, and the same JSON Schema sent to
 * Ollama. LangChain4j's own generator would derive another schema from a record (fields optional, no nullable string),
 * which is what gave {@code "PRV"} and {@code ""} instead of null in lesson 14.3; so the desk sends the contract file as
 * a raw schema and parses the answer in code.
 */
public final class LangChain4jTriager implements Triager {

    /** The AI Service: LangChain4j implements it; the answer is the model's JSON text, constrained by the schema. */
    interface TriageAssistant {
        @UserMessage("Ticket {{id}}:\n{{text}}")
        String triage(@V("id") String id, @V("text") String text);
    }

    /** The answer as LangChain4j's side reads it, with Jackson 2 (the JSON library LangChain4j itself uses). */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Reply(String intent, String urgency, List<String> errorCodes, String vehicleId, Boolean needsHuman) {

        TriageFields fields() {
            return new TriageFields(intent, urgency, errorCodes, vehicleId, Boolean.TRUE.equals(needsHuman));
        }
    }

    private final TriageAssistant assistant;
    private final ObjectMapper json = new ObjectMapper();

    public LangChain4jTriager(ModelSettings s) {
        ChatModel model = OllamaChatModel.builder()
                .baseUrl(s.baseUrl())
                .modelName(s.model())
                .temperature(s.temperature())
                .seed(s.seed())
                .numPredict(s.numPredict())
                .think(false)
                .responseFormat(contractFormat())
                .timeout(s.timeout() != null ? s.timeout() : Duration.ofMinutes(5))
                .maxRetries(1)
                .build();
        this.assistant = AiServices.builder(TriageAssistant.class)
                .chatModel(model)
                .systemMessageProvider(memoryId -> TriageContract.systemPrompt())
                .build();
    }

    /**
     * Step 2: the response format that makes LangChain4j send the contract's JSON Schema, unchanged.
     *
     * <p>Build a {@code ResponseFormat} of type JSON whose {@code JsonSchema} (name "TicketTriage") has as its root
     * element {@code JsonRawSchema.from(TriageContract.schema())}. LangChain4j's Ollama client then puts that schema,
     * parsed but otherwise untouched, into the request's {@code format} field, exactly as Spring AI does.
     */
    public static ResponseFormat contractFormat() {
        // STEP 2 BEGIN
        return ResponseFormat.builder()
                .type(ResponseFormatType.JSON)
                .jsonSchema(JsonSchema.builder()
                        .name("TicketTriage")
                        .rootElement(JsonRawSchema.from(TriageContract.schema()))
                        .build())
                .build();
        // STEP 2 END
    }

    @Override
    public String engine() {
        return "langchain4j";
    }

    @Override
    public DeskServiceRequest triage(Ticket t) {
        String text = assistant.triage(t.id(), t.text());
        try {
            return TriageNormaliser.normalise(t.id(), json.readValue(text, Reply.class).fields());
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("the model's triage of " + t.id() + " is not JSON: " + text, e);
        }
    }
}
