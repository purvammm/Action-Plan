package in.rasoirush.inventory;

import org.apache.commons.lang3.StringUtils;
import org.apache.commons.lang3.Validate;

/** A Rasoi Rush stock-keeping unit such as RR-SKU-0042 (toned milk 500 ml). */
public record Sku(String code) {

    public Sku {
        code = StringUtils.upperCase(StringUtils.strip(code));
        Validate.matchesPattern(code, "RR-SKU-\\d{4}", "not a Rasoi Rush SKU: %s", code);
    }

    public static Sku of(String code) {
        return new Sku(code);
    }
}
