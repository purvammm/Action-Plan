package in.rasoirush.catalogue;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import org.jspecify.annotations.Nullable;

/**
 * An opaque keyset cursor (lesson 4.5): the category it was issued for and the (name, sku) of the
 * last row the client received. The next page starts strictly after that row.
 */
record Cursor(String category, String name, String sku) {

    private static final int MAX_LENGTH = 400;

    static Cursor after(@Nullable String category, ProductRow last) {
        return new Cursor(category == null ? "" : category, last.name(), last.sku());
    }

    String encode() {
        String key = this.category + "\n" + this.name + "\n" + this.sku;
        return Base64.getUrlEncoder().withoutPadding().encodeToString(key.getBytes(StandardCharsets.UTF_8));
    }

    /** A cursor is client input: decode it defensively and bind it to the filter it was issued for. */
    static Cursor decode(String token, @Nullable String category) {
        String[] parts;
        try {
            if (token.length() > MAX_LENGTH) {
                throw new IllegalArgumentException("too long");
            }
            parts = new String(Base64.getUrlDecoder().decode(token), StandardCharsets.UTF_8).split("\n", -1);
        }
        catch (IllegalArgumentException e) {
            throw new InvalidCursorException("The cursor is not one this API issued");
        }
        if (parts.length != 3 || parts[1].isEmpty() || !parts[2].matches("RR-SKU-[0-9]{4}")) {
            throw new InvalidCursorException("The cursor is not one this API issued");
        }
        String expected = category == null ? "" : category;
        if (!parts[0].equals(expected)) {
            throw new InvalidCursorException("The cursor belongs to another listing; start again without a cursor");
        }
        return new Cursor(parts[0], parts[1], parts[2]);
    }
}
