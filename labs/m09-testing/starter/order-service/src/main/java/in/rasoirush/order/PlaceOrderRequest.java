package in.rasoirush.order;

import java.math.BigDecimal;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;

import in.rasoirush.order.domain.Checkout.Cart;
import in.rasoirush.order.domain.Checkout.CartLine;

/** POST /orders. Validated at the edge, so the domain only ever sees well-formed carts. */
record PlaceOrderRequest(
        @NotBlank String customer,
        @Pattern(regexp = "(PNQ|BLR|HYD)-[A-Z]+") String storeCode,
        @Pattern(regexp = "[a-z0-9.\\-]+@[a-z]+") String upiVpa,
        @NotEmpty List<@Valid Line> lines) {

    record Line(@Pattern(regexp = "RR-SKU-[0-9]{4}") String sku, @NotBlank String name, @Positive int quantity,
                @DecimalMin("0.01") BigDecimal unitPrice) {
    }

    Cart toCart() {
        return new Cart(customer, storeCode, upiVpa,
                lines.stream().map(l -> new CartLine(l.sku(), l.name(), l.quantity(), l.unitPrice())).toList());
    }
}
