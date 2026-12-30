package com.example.pravah.desk.triage;

import org.springframework.ai.chat.client.ChatClient;

/**
 * Triage with Spring AI: {@code ChatClient} with the versioned system prompt, the answer mapped onto
 * {@link TicketTriage} by {@code entity(...)}, and the record's JSON Schema sent to Ollama as the response format
 * ({@code useProviderStructuredOutput()}), as in lesson 14.1.
 */
public final class SpringAiTriager implements Triager {

    private final ChatClient chat;

    /**
     * @param builder the auto-configured builder in the service, or {@code ChatClient.builder(model)} over
     *                {@code ModelClients.ollamaChatModel(...)} in tests; the model's options come from it
     */
    public SpringAiTriager(ChatClient.Builder builder) {
        this.chat = builder.clone().defaultSystem(TriageContract.systemPrompt()).build();
    }

    @Override
    public String engine() {
        return "spring-ai";
    }

    @Override
    public DeskServiceRequest triage(Ticket t) {
        TicketTriage reply = chat.prompt()
                .user(u -> u.text(TriageContract.USER_TEMPLATE).param("id", t.id()).param("text", t.text()))
                .call()
                .entity(TicketTriage.class, spec -> spec.useProviderStructuredOutput());
        if (reply == null) {
            throw new IllegalStateException("the model returned no triage for " + t.id());
        }
        return TriageNormaliser.normalise(t.id(), reply.fields());
    }
}
