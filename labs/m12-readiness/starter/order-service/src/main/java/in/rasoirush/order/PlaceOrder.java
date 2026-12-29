package in.rasoirush.order;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** POST /orders. Only the four dark stores are accepted, which also keeps the store tag bounded. */
record PlaceOrder(
        @NotBlank @Size(max = 40) String customer,
        @NotBlank @Pattern(regexp = "PNQ-BANER|PNQ-KOTHRUD|BLR-HSR|HYD-GACHI") String storeCode,
        @NotBlank @Pattern(regexp = "[a-z0-9.\\-]{2,40}@[a-z]{2,20}") String upiId,
        @NotEmpty @Size(max = 40) List<@Valid Line> lines) {

    record Line(@NotBlank @Pattern(regexp = "RR-SKU-\\d{4}") String sku, @Min(1) @Max(20) int quantity) {
    }
}
