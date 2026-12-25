package in.rasoirush.order;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;
import java.util.List;

public record PlaceOrderRequest(
        @NotBlank String customer,
        @NotNull @Pattern(regexp = "PNQ-BANER|PNQ-KOTHRUD|BLR-HSR|HYD-GACHI") String storeCode,
        @NotBlank @Pattern(regexp = "[a-z0-9.]+@[a-z]+") String upiVpa,
        @NotEmpty List<@Valid Line> lines) {

    public record Line(@NotBlank String sku, @Positive int quantity, @NotNull @Positive BigDecimal unitPrice) {
    }
}
