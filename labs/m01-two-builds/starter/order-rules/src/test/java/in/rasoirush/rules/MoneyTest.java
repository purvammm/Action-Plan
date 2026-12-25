package in.rasoirush.rules;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class MoneyTest {

    @Test
    void keepsTwoDecimalPlacesAndRoundsHalfEven() {
        assertThat(Money.of("30")).hasToString("₹30.00");
        assertThat(Money.of("30.10").times(new BigDecimal("0.05"))).isEqualTo(Money.of("1.50"));
    }

    @Test
    void isNeverNegative() {
        assertThatThrownBy(() -> Money.of("-0.01")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void equalAmountsAreEqualWhateverTheScale() {
        assertThat(Money.of("30.0")).isEqualTo(Money.of("30.00")).hasSameHashCodeAs(Money.of("30.00"));
    }
}
