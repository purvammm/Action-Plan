package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SearchTextTest {

    @Test
    void dropsAccentsCaseAndPunctuation() {
        assertThat(SearchText.normalise("Café  Pahadi Jalapeño nachos (150 g)")).isEqualTo("cafe pahadi jalapeno nachos 150 g");
    }

    @Test
    void addsHinglishSynonymsAndTheCategory() {
        var terms = SearchText.terms(new Product("RR-SKU-0311", "Curd 400 g", "dairy", 4500));
        assertThat(terms).containsExactly("curd 400 g", "curd", "dahi", "400", "g", "dairy");
        assertThat(SearchText.matches(terms, "dah")).isTrue();
        assertThat(SearchText.matches(terms, "milk")).isFalse();
    }
}
