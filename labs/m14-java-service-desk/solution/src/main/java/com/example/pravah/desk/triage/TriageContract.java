package com.example.pravah.desk.triage;

import com.example.pravah.desk.Prompts;

/**
 * The triage contract both desks share, versioned together: the system prompt (prompts/desk-triage.v1.st, the text the
 * course's prompt library shows), the user turn and the JSON Schema of the answer (prompts/desk-triage.v1.schema.json,
 * the schema Spring AI derives from {@link TicketTriage}). Same prompt, same schema, same model settings: the two
 * engines send the same request, which is what lets one recording serve both.
 */
public final class TriageContract {

    public static final String VERSION = "desk-triage.v1";
    /** The user turn in Spring AI's template syntax; LangChain4j's {@code @UserMessage} writes it with {@code {{id}}}. */
    public static final String USER_TEMPLATE = "Ticket {id}:\n{text}";

    private static final String SYSTEM = Prompts.load(VERSION);
    private static final String SCHEMA = Prompts.resource("prompts/" + VERSION + ".schema.json");

    private TriageContract() {
    }

    /** The system prompt, exactly as in the prompt file. */
    public static String systemPrompt() {
        return SYSTEM;
    }

    /** The JSON Schema text of the answer, exactly as in the schema file. */
    public static String schema() {
        return SCHEMA;
    }

    /** The user turn for one ticket, as both engines render it. */
    public static String userMessage(Ticket t) {
        return "Ticket " + t.id() + ":\n" + t.text();
    }
}
