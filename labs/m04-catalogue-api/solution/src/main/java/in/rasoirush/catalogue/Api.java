package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.List;
import java.util.function.Function;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

import in.rasoirush.catalogue.validation.Gstin;
import in.rasoirush.catalogue.validation.Sku;

/** The records the API reads and writes: one per direction and version, never the table row. */
final class Api {

    private Api() {
    }

    static final String CATEGORY = "[a-z][a-z-]{1,29}";

    @Schema(description = "A product as version 1.0 returns it")
    record ProductV1(
            @Schema(example = "RR-SKU-0042") String sku,
            @Schema(example = "Toned milk 500 ml") String name,
            @Schema(example = "dairy") String category,
            @Schema(description = "Selling price in rupees", example = "30.00") BigDecimal price) {

        static ProductV1 of(ProductRow row) {
            return new ProductV1(row.sku(), row.name(), row.category(), row.price());
        }
    }

    /** Version 2.0 keeps every 1.0 field with its type and adds two: the v1 to v2 change is additive. */
    @Schema(description = "A product as version 2.0 returns it: every 1.0 field, plus pack size and MRP")
    record ProductV2(
            @Schema(example = "RR-SKU-0042") String sku,
            @Schema(example = "Toned milk 500 ml") String name,
            @Schema(example = "dairy") String category,
            @Schema(description = "Selling price in rupees", example = "30.00") BigDecimal price,
            @Schema(description = "Pack size as printed on the pack", example = "500 ml") @Nullable String packSize,
            @Schema(description = "Maximum retail price in rupees, printed on the pack", example = "32.00") @Nullable BigDecimal mrp) {

        static ProductV2 of(ProductRow row) {
            return new ProductV2(row.sku(), row.name(), row.category(), row.price(), row.packSize(), row.mrp());
        }
    }

    @Schema(description = "One page of products in name order; next is null on the last page")
    record ProductPageV1(List<ProductV1> items,
            @Schema(description = "Opaque cursor for the next page", nullable = true) @Nullable String next) {
    }

    @Schema(description = "One page of products in name order; next is null on the last page")
    record ProductPageV2(List<ProductV2> items,
            @Schema(description = "Opaque cursor for the next page", nullable = true) @Nullable String next) {
    }

    static <T> List<T> views(List<ProductRow> rows, Function<ProductRow, T> view) {
        return rows.stream().map(view).toList();
    }

    @Schema(description = "A new product for the catalogue")
    record CreateProduct(
            @NotNull @Sku String sku,
            @NotBlank @Size(max = 80) String name,
            @NotNull @Pattern(regexp = CATEGORY, message = "must be a lowercase category such as dairy") String category,
            @NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal price,
            @NotNull @Gstin String supplierGstin) {
    }

    @Schema(description = "The editable fields of a product; send them all")
    record UpdateProduct(
            @NotBlank @Size(max = 80) String name,
            @NotNull @Pattern(regexp = CATEGORY, message = "must be a lowercase category such as dairy") String category,
            @NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal price) {
    }
}
