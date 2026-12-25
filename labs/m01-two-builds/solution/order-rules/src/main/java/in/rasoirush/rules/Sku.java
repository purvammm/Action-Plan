package in.rasoirush.rules;

import java.util.Locale;
import java.util.Objects;
import java.util.regex.Pattern;

/** A Rasoi Rush stock-keeping unit such as RR-SKU-0042 (toned milk 500 ml). */
public record Sku(String code) {

    private static final Pattern FORMAT = Pattern.compile("RR-SKU-\\d{4}");

    public Sku {
        Objects.requireNonNull(code, "code");
        code = code.strip().toUpperCase(Locale.ROOT);
        if (!FORMAT.matcher(code).matches()) {
            throw new IllegalArgumentException("not a Rasoi Rush SKU: " + code);
        }
    }

    public static Sku of(String code) {
        return new Sku(code);
    }

    @Override
    public String toString() {
        return code;
    }
}
