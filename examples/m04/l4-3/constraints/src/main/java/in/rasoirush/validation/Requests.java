package in.rasoirush.validation;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Null;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

final class Requests {
    private Requests() {}

    interface OnCreate {}
    interface OnUpdate {}

    record Address(@NotBlank String line1, @NotBlank String city, @NotNull @PinCode String pinCode) {}

    record OrderLine(@NotNull @Pattern(regexp = "RR-SKU-[0-9]{4}") String sku, @Positive @Max(20) int quantity) {}

    record PlaceOrder(
            @NotNull @Valid Address deliverTo,                       // @Valid cascades into the record
            @NotEmpty @Size(max = 30) List<@Valid OrderLine> lines,  // and into every element
            List<@NotBlank @Size(max = 40) String> instructions) {}  // container element constraints

    record RegisterSupplier(@NotBlank String legalName, @NotNull @Gstin String gstin) {}

    record ProductForm(
            @Null(groups = OnCreate.class) @NotNull(groups = OnUpdate.class) Long id,
            @NotBlank(groups = { OnCreate.class, OnUpdate.class }) String name) {}
}
