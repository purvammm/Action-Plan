package com.example.pravah.desk.rag;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.vectorstore.QuestionAnswerAdvisor;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.PromptTemplate;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.stereotype.Service;

/**
 * Answers from the policy documents with Spring AI: {@code QuestionAnswerAdvisor} retrieves the five nearest current
 * chunks from pgvector and adds them to the prompt; code then checks every citation against what was retrieved.
 * There are no tools on this client, so the advisor runs once per question.
 */
@Service
public class PolicyAnswers {

    public static final String VERSION = "desk-answer.v1";
    /** Superseded documents (warranty v1) never reach an answer: the M6 incident, prevented by metadata. */
    public static final String CURRENT = "status == 'current'";
    public static final String NOT_IN_DOCUMENTS = "Not in the documents.";
    /** The user turn: the question, then the retrieved passages (QuestionAnswerAdvisor fills both). */
    static final String USER_TURN = """
            {query}

            Policy context:
            ---------------------
            {question_answer_context}
            ---------------------
            """;
    private static final Pattern CITATION = Pattern.compile("\\[([A-Za-z0-9.\\-]+#[\\w\\-]+(?:/\\d+)?)\\]");
    /** The fixed refusal, and the way a small model rewords it (seen in the build: "The provided documents do not ..."). */
    private static final Pattern DECLINE = Pattern.compile("(?i)^(not in the documents|(the )?(provided )?(documents|context|"
            + "policy context|passages) (do|does) not (contain|state|say|mention|include|cover))");

    private final ChatClient chat;

    public PolicyAnswers(ChatClient.Builder builder, VectorStore store) {
        var retrieval = QuestionAnswerAdvisor.builder(store)
                .searchRequest(SearchRequest.builder().topK(5).filterExpression(CURRENT).build())
                .promptTemplate(new PromptTemplate(USER_TURN))     // the instructions live in the system prompt
                .build();
        this.chat = builder.clone()
                .defaultSystem(com.example.pravah.desk.Prompts.load(VERSION))
                .defaultAdvisors(retrieval)
                .build();
    }

    /** The desk's answer, with the chunks it used and the result of the citation check. */
    public record DeskAnswer(String question, String answer, String status, List<String> citations,
                             List<String> sources, @JsonProperty("prompt_version") String promptVersion) {
    }

    public DeskAnswer answer(String question) {
        ChatResponse r = chat.prompt().user(u -> u.text("{question}").param("question", question)).call().chatResponse();
        if (r == null || r.getResult() == null) {
            throw new IllegalStateException("no answer from the model");
        }
        List<Document> used = r.getMetadata().get(QuestionAnswerAdvisor.RETRIEVED_DOCUMENTS);
        List<String> sources = used == null ? List.of()
                : used.stream().map(d -> String.valueOf(d.getMetadata().get("chunk_id"))).toList();
        String text = r.getResult().getOutput().getText() == null ? "" : r.getResult().getOutput().getText().strip();
        List<String> cited = citations(text);
        return new DeskAnswer(question, text, status(text, cited, sources), cited, sources, VERSION);
    }

    /** The chunk ids an answer cites, in order, each once. */
    public static List<String> citations(String answer) {
        Set<String> out = new LinkedHashSet<>();
        Matcher m = CITATION.matcher(answer);
        while (m.find()) {
            out.add(m.group(1));
        }
        return new ArrayList<>(out);
    }

    /**
     * {@code not_in_documents} for the fixed refusal (or an answer that opens by saying the documents do not say),
     * {@code answered} when there is at least one citation and every
     * cited chunk was retrieved for this question, {@code unsupported} otherwise: the desk shows such an answer to
     * nobody, because a citation the model made up looks exactly like a real one.
     */
    public static String status(String answer, List<String> cited, List<String> sources) {
        if (DECLINE.matcher(answer.strip()).find()) {
            return "not_in_documents";
        }
        return !cited.isEmpty() && sources.containsAll(cited) ? "answered" : "unsupported";
    }
}
