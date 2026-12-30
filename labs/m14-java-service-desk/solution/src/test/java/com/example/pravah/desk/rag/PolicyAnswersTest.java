package com.example.pravah.desk.rag;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

/** The citation check in code: an answer is shown only when every chunk it cites was retrieved for the question. */
class PolicyAnswersTest {

    static final List<String> RETRIEVED = List.of("warranty-v2#coverage-periods", "warranty-v2#summary",
            "price-list-2026#parts/2");

    @Test
    void citesOnlyWhatWasRetrieved() {
        String good = "Five years or 50,000 km [warranty-v2#coverage-periods], whichever comes first [warranty-v2#summary].";
        assertThat(PolicyAnswers.citations(good)).containsExactly("warranty-v2#coverage-periods", "warranty-v2#summary");
        assertThat(PolicyAnswers.status(good, PolicyAnswers.citations(good), RETRIEVED)).isEqualTo("answered");

        String invented = "Three years [warranty-v1#coverage-periods].";       // superseded, never retrieved
        assertThat(PolicyAnswers.status(invented, PolicyAnswers.citations(invented), RETRIEVED)).isEqualTo("unsupported");
        assertThat(PolicyAnswers.status("Probably five years.", List.of(), RETRIEVED)).isEqualTo("unsupported");
        assertThat(PolicyAnswers.citations("A pad costs ₹650 [price-list-2026#parts/2].")).containsExactly("price-list-2026#parts/2");
    }

    @Test
    void theFixedRefusalIsNotAnUnsupportedAnswer() {
        assertThat(PolicyAnswers.status("Not in the documents.", List.of(), RETRIEVED)).isEqualTo("not_in_documents");
        String reworded = "The provided documents do not contain the ex-showroom price [price-list-2026#parts/2].";
        assertThat(PolicyAnswers.status(reworded, PolicyAnswers.citations(reworded), RETRIEVED)).isEqualTo("not_in_documents");
    }
}
