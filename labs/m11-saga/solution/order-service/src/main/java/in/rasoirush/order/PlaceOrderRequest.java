package in.rasoirush.order;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

// Simplified: one line per order, and the checkout app mints the order number.
public record PlaceOrderRequest(
        @NotBlank @Pattern(regexp = "RR-(PNQ|BLR|HYD)-\\d{4}-\\d{6}") String orderId,
        @NotBlank String customer,
        @NotBlank @Pattern(regexp = "[a-z0-9.]+@upi") String vpa,
        @NotBlank @Pattern(regexp = "PNQ-BANER|PNQ-KOTHRUD|BLR-HSR|HYD-GACHI") String store,
        @NotBlank @Pattern(regexp = "RR-SKU-\\d{4}") String sku,
        @Min(1) @Max(20) int quantity) {}
