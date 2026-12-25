package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.net.URI;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import in.rasoirush.catalogue.Dtos.CreateProduct;
import in.rasoirush.catalogue.Dtos.ProductView;

@RestController
@RequestMapping("/v1/products")
@Tag(name = "products", description = "The product catalogue")
class ProductController {

    @GetMapping("/{sku}")
    @Operation(operationId = "getProduct", summary = "Read one product",
            description = "Returns the product with its current price.")
    @ApiResponse(responseCode = "200", description = "The product")
    @ApiResponse(responseCode = "404", description = "No product with this SKU",
            content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    ProductView get(@PathVariable String sku) {
        return new ProductView(sku, "Toned milk 500 ml", new BigDecimal("30.00"));
    }

    @PostMapping
    @Operation(operationId = "createProduct", summary = "Add a product",
            description = "Creates a product and returns it with its location.")
    @ApiResponse(responseCode = "201", description = "Created")
    @ApiResponse(responseCode = "400", description = "The request is invalid",
            content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    ResponseEntity<ProductView> create(@Valid @RequestBody CreateProduct product) {
        ProductView view = new ProductView(product.sku(), product.name(), product.price());
        return ResponseEntity.created(URI.create("/v1/products/" + product.sku())).body(view);
    }
}
