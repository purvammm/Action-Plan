package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class OrderNumbersTest {

    OrderNumbers numbers = new OrderNumbers(123);   // JUnit creates a new instance, and so a new counter, per test

    @Test
    void firstNumberOfTheDayIs000123() {
        assertThat(numbers.next("PNQ")).isEqualTo("RR-PNQ-2027-000123");
    }

    @Test
    void numbersNeverRepeat() {
        assertThat(numbers.next("PNQ")).isNotEqualTo(numbers.next("PNQ"));
    }
}
