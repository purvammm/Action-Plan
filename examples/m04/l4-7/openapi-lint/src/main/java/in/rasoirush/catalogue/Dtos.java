package in.rasoirush.catalogue;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

final class Dtos {
    private Dtos() {}

    record ProductView(String sku, String name, BigDecimal price) {}

    // springdoc turns these constraints into JSON Schema keywords in the contract.
    record CreateProduct(
            @NotNull @Pattern(regexp = "RR-SKU-[0-9]{4}") String sku,
            @NotBlank @Size(max = 80) String name,
            @NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal price) {}
}
