package in.rasoirush.rules;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;

class MoneyTest {

    @Test
    void normalisesTheScaleToPaise() {
        Money thirty = Money.of("30");
        assertThat(thirty.rupees().scale()).isEqualTo(2);
        assertThat(thirty).hasToString("₹30.00");
    }

    @Test
    void roundsHalfEven() {
        assertThat(Money.of("1.005").rupees()).isEqualByComparingTo("1.00");
        assertThat(Money.of("1.015").rupees()).isEqualByComparingTo("1.02");
        // 5% of 30.10 is 1.505: half-even gives 1.50 where half-up would give 1.51
        assertThat(Money.of("30.10").times(new BigDecimal("0.05"))).isEqualTo(Money.of("1.50"));
    }

    @Test
    void isNeverNegative() {
        assertThatThrownBy(() -> Money.of("-0.01")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Money.of("10.00").minus(Money.of("10.01")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void equalAmountsAreEqualWhateverTheScale() {
        assertThat(Money.of("30.0")).isEqualTo(Money.of("30.00"));
        assertThat(Money.of("30.0")).hasSameHashCodeAs(Money.of("30.00"));
        Set<Money> keys = new HashSet<>(List.of(Money.of("30.0"), Money.of("30.000"), Money.of("30.00")));
        assertThat(keys).hasSize(1);
    }

    @Test
    void addsAndMultiplies() {
        Money basket = Money.of("30.00").times(2).plus(Money.of("95.00"));
        assertThat(basket).isEqualTo(Money.of("155.00"));
        assertThat(basket.min(Money.of("199.00"))).isEqualTo(basket);
    }
}
