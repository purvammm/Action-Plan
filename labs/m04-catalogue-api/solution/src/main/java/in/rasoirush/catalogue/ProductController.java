package in.rasoirush.catalogue;

import java.net.URI;
import java.time.Duration;
import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.headers.Header;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import org.jspecify.annotations.Nullable;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import in.rasoirush.catalogue.Api.CreateProduct;
import in.rasoirush.catalogue.Api.ProductPageV1;
import in.rasoirush.catalogue.Api.ProductPageV2;
import in.rasoirush.catalogue.Api.ProductV1;
import in.rasoirush.catalogue.Api.ProductV2;
import in.rasoirush.catalogue.Api.UpdateProduct;
import in.rasoirush.catalogue.validation.Sku;

/**
 * The catalogue API. The version travels in the API-Version header (application.yaml); a mapping
 * with version "1.0" or "2.0" serves exactly that version, and "1.0+" is a baseline that serves
 * 1.0 and every later version (lesson 4.6).
 */
@RestController
@Tag(name = "products")
@ApiResponse(responseCode = "400", description = "The request is invalid: a field, a parameter, the cursor or the API version",
        content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
@ApiResponse(responseCode = "500", description = "An unexpected failure; quote the instance to support",
        content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
class ProductController {

    static final int MAX_LIMIT = 50;
    private static final CacheControl ONE_MINUTE = CacheControl.maxAge(Duration.ofSeconds(60));

    private final ProductRepository products;

    ProductController(ProductRepository products) {
        this.products = products;
    }

    @GetMapping(path = "/products/{sku}", version = "1.0")
    @Operation(operationId = "getProduct", summary = "Read one product",
            description = "Returns the product with its current price and a strong ETag. Send the ETag in "
                    + "If-None-Match to revalidate (304), or in If-Match to update it.")
    @ApiResponse(responseCode = "200", description = "The product",
            headers = @Header(name = "ETag", description = "Strong validator of this product version", schema = @Schema(type = "string")))
    @ApiResponse(responseCode = "304", description = "Not modified since the ETag in If-None-Match", content = @Content)
    @ApiResponse(responseCode = "404", description = "No product with this SKU",
            content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    ResponseEntity<ProductV1> productV1(@PathVariable @Sku String sku, WebRequest request) {
        return read(sku, request, ProductV1::of);
    }

    @GetMapping(path = "/products/{sku}", version = "2.0")
    @Operation(operationId = "getProduct", summary = "Read one product",
            description = "Returns the product with its current price, pack size and MRP, and a strong ETag. "
                    + "Send the ETag in If-None-Match to revalidate (304), or in If-Match to update it.")
    @ApiResponse(responseCode = "200", description = "The product",
            headers = @Header(name = "ETag", description = "Strong validator of this product version", schema = @Schema(type = "string")))
    @ApiResponse(responseCode = "304", description = "Not modified since the ETag in If-None-Match", content = @Content)
    @ApiResponse(responseCode = "404", description = "No product with this SKU",
            content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    ResponseEntity<ProductV2> productV2(@PathVariable @Sku String sku, WebRequest request) {
        return read(sku, request, ProductV2::of);
    }

    @GetMapping(path = "/products", version = "1.0")
    @Operation(operationId = "listProducts", summary = "List products",
            description = "Returns one page of products in name order. Pass next from the previous page as cursor; "
                    + "a cursor belongs to the category it was issued for.")
    @ApiResponse(responseCode = "200", description = "One page of products",
            headers = @Header(name = "Link", description = "The next page, rel=\"next\" (RFC 8288)", schema = @Schema(type = "string")))
    ResponseEntity<ProductPageV1> listV1(
            @Parameter(description = "Only this category, for example dairy") @RequestParam(required = false) @Pattern(regexp = Api.CATEGORY) @Nullable String category,
            @Parameter(description = "Page size, 1 to 50") @RequestParam(defaultValue = "20") @Min(1) @Max(MAX_LIMIT) int limit,
            @Parameter(description = "The next value of the previous page") @RequestParam(required = false) @Nullable String cursor) {
        Page page = page(category, limit, cursor);
        return withLink(page, new ProductPageV1(Api.views(page.rows(), ProductV1::of), page.next()));
    }

    @GetMapping(path = "/products", version = "2.0")
    @Operation(operationId = "listProducts", summary = "List products",
            description = "Returns one page of products, with pack size and MRP, in name order. Pass next from the "
                    + "previous page as cursor; a cursor belongs to the category it was issued for.")
    @ApiResponse(responseCode = "200", description = "One page of products",
            headers = @Header(name = "Link", description = "The next page, rel=\"next\" (RFC 8288)", schema = @Schema(type = "string")))
    ResponseEntity<ProductPageV2> listV2(
            @Parameter(description = "Only this category, for example dairy") @RequestParam(required = false) @Pattern(regexp = Api.CATEGORY) @Nullable String category,
            @Parameter(description = "Page size, 1 to 50") @RequestParam(defaultValue = "20") @Min(1) @Max(MAX_LIMIT) int limit,
            @Parameter(description = "The next value of the previous page") @RequestParam(required = false) @Nullable String cursor) {
        Page page = page(category, limit, cursor);
        return withLink(page, new ProductPageV2(Api.views(page.rows(), ProductV2::of), page.next()));
    }

    @PostMapping(path = "/products", version = "1.0+")
    @Operation(operationId = "createProduct", summary = "Add a product",
            description = "Creates a product; the response carries its location and its first ETag.")
    @ApiResponse(responseCode = "201", description = "Created",
            headers = { @Header(name = "Location", description = "The new product", schema = @Schema(type = "string")),
                    @Header(name = "ETag", description = "Strong validator of the first version", schema = @Schema(type = "string")) })
    @ApiResponse(responseCode = "409", description = "A product with this SKU exists",
            content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    ResponseEntity<Void> create(@Valid @RequestBody CreateProduct product) {
        ProductRow created;
        try {
            created = this.products.insert(product);
        }
        catch (DuplicateKeyException e) {
            throw new ProductExistsException(product.sku());
        }
        URI location = ServletUriComponentsBuilder.fromCurrentContextPath().path("/products/{sku}").build(created.sku());
        return ResponseEntity.created(location).eTag(created.etag()).build();
    }

    @PutMapping(path = "/products/{sku}", version = "1.0+")
    @Operation(operationId = "updateProduct", summary = "Change a product",
            description = "Replaces the name, category and price. Send If-Match with the ETag you read: an update "
                    + "from a stale copy gets 412 instead of overwriting a change you have not seen.")
    @ApiResponse(responseCode = "204", description = "Updated",
            headers = @Header(name = "ETag", description = "Strong validator of the new version", schema = @Schema(type = "string")))
    @ApiResponse(responseCode = "404", description = "No product with this SKU",
            content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    @ApiResponse(responseCode = "412", description = "The product changed since the ETag in If-Match",
            content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    @ApiResponse(responseCode = "428", description = "If-Match is missing",
            content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    ResponseEntity<Void> update(@PathVariable @Sku String sku,
            @Parameter(description = "The ETag from your last read, for example \"v3\"") @RequestHeader(name = HttpHeaders.IF_MATCH, required = false) @Nullable String ifMatch,
            @Valid @RequestBody UpdateProduct change, WebRequest request) {
        if (ifMatch == null) {
            throw new PreconditionRequiredException(sku);
        }
        ProductRow current = this.products.find(sku).orElseThrow(() -> new ProductNotFoundException(sku));
        // For an unsafe method, checkNotModified answers true when If-Match does not match (strong comparison).
        if (request.checkNotModified(current.etag())) {
            throw new PreconditionFailedException(sku, current.etag());
        }
        // The check above and the write must not interleave: the UPDATE compares the version again.
        long version = this.products.updateIfVersion(sku, change, current.version())
                .orElseThrow(() -> new PreconditionFailedException(sku,
                        this.products.find(sku).map(ProductRow::etag).orElse(null)));
        return ResponseEntity.noContent().eTag("\"v" + version + "\"").build();
    }

    private <T> ResponseEntity<T> read(String sku, WebRequest request, java.util.function.Function<ProductRow, T> view) {
        ProductRow row = this.products.find(sku).orElseThrow(() -> new ProductNotFoundException(sku));
        if (request.checkNotModified(row.etag())) {
            return null;   // 304 Not Modified, no body; Spring has set the status and the ETag
        }
        // One ETag per product version for both representations; Vary keeps caches from mixing them.
        return ResponseEntity.ok().eTag(row.etag()).cacheControl(ONE_MINUTE).varyBy("API-Version").body(view.apply(row));
    }

    private record Page(List<ProductRow> rows, @Nullable String next, @Nullable String category, int limit) {
    }

    private Page page(@Nullable String category, int limit, @Nullable String cursor) {
        Cursor after = cursor == null ? null : Cursor.decode(cursor, category);
        // One row more than the page shows tells whether a next page exists, without a count(*).
        List<ProductRow> rows = this.products.page(category, after, limit + 1);
        boolean more = rows.size() > limit;
        List<ProductRow> shown = more ? rows.subList(0, limit) : rows;
        String next = more ? Cursor.after(category, shown.getLast()).encode() : null;
        return new Page(List.copyOf(shown), next, category, limit);
    }

    private static <T> ResponseEntity<T> withLink(Page page, T body) {
        ResponseEntity.BodyBuilder response = ResponseEntity.ok().varyBy("API-Version");
        if (page.next() != null) {
            String link = ServletUriComponentsBuilder.fromCurrentRequest()
                    .replaceQueryParam("cursor", page.next())
                    .replaceQueryParam("limit", page.limit())
                    .build().toUriString();
            response.header(HttpHeaders.LINK, "<" + link + ">; rel=\"next\"");
        }
        return response.body(body);
    }
}
