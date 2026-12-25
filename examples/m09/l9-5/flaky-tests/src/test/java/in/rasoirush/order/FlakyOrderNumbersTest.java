package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class FlakyOrderNumbersTest {

    @Test
    void firstNumberOfTheDayIs000123() {
        assertThat(OrderNumbers.nextGlobal("PNQ")).isEqualTo("RR-PNQ-2027-000123");
    }

    @Test
    void numbersNeverRepeat() {
        assertThat(OrderNumbers.nextGlobal("PNQ")).isNotEqualTo(OrderNumbers.nextGlobal("PNQ"));
    }
}
