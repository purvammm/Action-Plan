package com.example.pravah.desk.it;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.pravah.desk.rag.PolicyAnswers.DeskAnswer;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/** Answers through the desk's API, from pgvector and the local model, with the citation check in code. */
class AnswerIT extends DeskIT {

    private DeskAnswer ask(String question) {
        long t0 = System.nanoTime();
        DeskAnswer a = desk().post().uri("/api/answers").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("question", question)).retrieve().body(DeskAnswer.class);
        System.out.printf("answer (%s, %.0f s): %s%n  sources %s%n", a.status(), (System.nanoTime() - t0) / 1e9,
                a.answer(), a.sources());
        return a;
    }

    @Test
    void answersFromTheCurrentPolicyWithCheckedCitations() {
        DeskAnswer a = ask("How long is the battery of a Swift Pro covered?");
        assertThat(a.status()).isEqualTo("answered");
        assertThat(a.sources()).as("retrieval filters out the superseded warranty v1").noneMatch(s -> s.startsWith("warranty-v1"));
        assertThat(a.sources()).containsAll(a.citations());
        assertThat(a.answer()).containsPattern("(?i)(5|five) years");
    }

    @Test
    void declinesWhatTheDocumentsDoNotSay() {
        DeskAnswer a = ask("What is the ex-showroom price of the Swift Pro in Pune?");     // RQ-026, unanswerable
        assertThat(a.status()).isEqualTo("not_in_documents");
    }
}
