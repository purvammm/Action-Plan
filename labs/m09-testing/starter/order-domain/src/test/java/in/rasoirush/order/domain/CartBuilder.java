package in.rasoirush.order.domain;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import in.rasoirush.order.domain.Checkout.Cart;
import in.rasoirush.order.domain.Checkout.CartLine;

/** Test-data builder: sensible defaults, so each test states only what matters to it. */
final class CartBuilder {

    private String customer = "Ananya";
    private String storeCode = "PNQ-BANER";
    private String upiVpa = "ananya@paysetu";
    private final List<CartLine> lines = new ArrayList<>();

    static CartBuilder aCart() {
        return new CartBuilder();
    }

    CartBuilder forRohanInHsrLayout() {
        customer = "Rohan";
        storeCode = "BLR-HSR";
        upiVpa = "rohan@paysetu";
        return this;
    }

    CartBuilder with(int quantity, String sku, String name, String unitPrice) {
        lines.add(new CartLine(sku, name, quantity, new BigDecimal(unitPrice)));
        return this;
    }

    CartBuilder withTonedMilk(int packs) {
        return with(packs, "RR-SKU-0042", "Toned milk 500 ml", "30.00");
    }

    CartBuilder withPaneerTikkaKit() {
        return with(1, "RR-SKU-0725", "Paneer tikka meal kit (serves 2)", "249.00");
    }

    Cart build() {
        return new Cart(customer, storeCode, upiVpa, lines);
    }
}
