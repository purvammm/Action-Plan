package in.rasoirush.rules;

import java.util.Objects;

/** The two kinds of coupon Rasoi Rush issues. */
public sealed interface Coupon {

    String code();

    /** A fixed amount off, for baskets of at least {@code minimumBasket}. */
    record FlatOff(String code, Money amount, Money minimumBasket) implements Coupon {
        public FlatOff {
            Objects.requireNonNull(code, "code");
            Objects.requireNonNull(amount, "amount");
            Objects.requireNonNull(minimumBasket, "minimumBasket");
        }
    }

    /** A percentage off the basket, never more than {@code cap}. */
    record PercentOff(String code, int percent, Money cap) implements Coupon {
        public PercentOff {
            Objects.requireNonNull(code, "code");
            Objects.requireNonNull(cap, "cap");
            if (percent < 1 || percent > 100) {
                throw new IllegalArgumentException("percent must be 1 to 100, was " + percent);
            }
        }
    }
}
