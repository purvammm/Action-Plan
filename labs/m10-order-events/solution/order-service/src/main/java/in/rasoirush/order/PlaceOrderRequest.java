package in.rasoirush.order;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

// Simplified: the checkout app mints the order number and sends one line per order.
public record PlaceOrderRequest(
        @NotBlank @Pattern(regexp = "RR-(PNQ|BLR|HYD)-\\d{4}-\\d{6}") String orderId,
        @NotBlank String customer,
        @NotBlank String phone,
        @NotBlank @Pattern(regexp = "PNQ-BANER|PNQ-KOTHRUD|BLR-HSR|HYD-GACHI") String store,
        @NotBlank @Pattern(regexp = "RR-SKU-\\d{4}") String sku,
        @Min(1) @Max(20) int quantity) {}
