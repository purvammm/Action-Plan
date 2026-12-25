package in.rasoirush.order;

import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
class BasketValidator {

    private static final Pattern SKU = Pattern.compile("RR-SKU-\\d{4}");
    private static final Pattern PINCODE = Pattern.compile("[1-9][0-9]{5}");
    private static final Pattern COUPON = Pattern.compile("(IPLFINAL|DIWALI|WELCOME|MONSOON|RAKHI)\\d{0,3}");

    private final boolean precompiled;

    BasketValidator(@Value("${checkout.validation}") String mode) {
        this.precompiled = mode.equals("precompiled");
    }

    boolean valid(Basket basket) {
        for (Basket.Line line : basket.lines()) {
            if (!(precompiled ? SKU.matcher(line.sku()).matches() : line.sku().matches("RR-SKU-\\d{4}"))) return false;
            if (!(precompiled ? PINCODE.matcher(basket.pincode()).matches() : basket.pincode().matches("[1-9][0-9]{5}"))) return false;
            if (!(precompiled ? COUPON.matcher(basket.coupon()).matches() : basket.coupon().matches("(IPLFINAL|DIWALI|WELCOME|MONSOON|RAKHI)\\d{0,3}"))) return false;
        }
        return true;
    }
}
