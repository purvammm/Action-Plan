package in.rasoirush.catalogue.validation;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** The check-character arithmetic on its own: no Spring, no database, milliseconds. */
class GstinValidatorTest {

    private final GstinValidator validator = new GstinValidator();

    @Test
    void theSuppliersInTheCatalogueHaveValidGstins() {
        for (String gstin : new String[] { "27AABFM2027Q1Z3", "29AAGCR4375J1ZU", "27AAICS1830B1ZQ", "27AACFV7795K1ZC",
                "33AAECK4521M1ZK" }) {
            assertThat(GstinValidator.checkCharacter(gstin)).as(gstin).isEqualTo(gstin.charAt(14));
        }
    }

    @Test
    void changingOneCharacterBreaksTheCheck() {
        assertThat(GstinValidator.checkCharacter("27AABFM2027Q1Z3")).isEqualTo('3');
        assertThat(GstinValidator.checkCharacter("27AABFM2028Q1Z3")).as("one digit of the PAN changed").isNotEqualTo('3');
    }

    @Test
    void nullIsLeftToNotNull() {
        assertThat(this.validator.isValid(null, null)).isTrue();
    }
}
