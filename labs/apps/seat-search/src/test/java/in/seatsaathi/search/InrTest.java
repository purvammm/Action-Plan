package in.seatsaathi.search;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class InrTest {

    @Test
    void groupsDigitsTheIndianWay() {
        assertThat(Inr.format(0)).isEqualTo("₹0");
        assertThat(Inr.format(999)).isEqualTo("₹999");
        assertThat(Inr.format(1249)).isEqualTo("₹1,249");
        assertThat(Inr.format(12490)).isEqualTo("₹12,490");
        assertThat(Inr.format(124900)).isEqualTo("₹1,24,900");
        assertThat(Inr.format(12345678)).isEqualTo("₹1,23,45,678");
        assertThat(Inr.format(-1249)).isEqualTo("-₹1,249");
    }
}
