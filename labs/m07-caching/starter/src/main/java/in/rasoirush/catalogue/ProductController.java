package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.WebRequest;

import in.rasoirush.catalogue.IdempotencyKeys.Claimed;
import in.rasoirush.catalogue.IdempotencyKeys.InProgress;
import in.rasoirush.catalogue.IdempotencyKeys.Mismatch;
import in.rasoirush.catalogue.IdempotencyKeys.Replay;
import in.rasoirush.catalogue.ProductRepository.Adjusted;
import in.rasoirush.catalogue.validation.Sku;

/** The product page, its update under If-Match (lab 4), and relative price adjustments with an Idempotency-Key. */
@RestController
class ProductController {

    record UpdateProduct(@NotBlank @Size(max = 80) String name,
            @NotNull @Pattern(regexp = "[a-z][a-z-]{1,29}") String category,
            @NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal price) {
    }

    record PriceAdjustment(@Min(-50) @Max(50) int percent, @NotBlank @Size(max = 80) String reason) {
    }

    record AdjustmentView(long adjustmentId, String sku, int percent, BigDecimal oldPrice, BigDecimal newPrice,
            long version) {
    }

    private static final CacheControl ONE_MINUTE = CacheControl.maxAge(Duration.ofSeconds(60));
    // A client sends a new UUID per adjustment, as a structured-field string: "8e03978e-...".
    private static final java.util.regex.Pattern KEY = java.util.regex.Pattern.compile("\"?([A-Za-z0-9-]{8,64})\"?");

    private final ProductPages pages;
    private final IdempotencyKeys keys;
    private final JsonMapper json;

    ProductController(ProductPages pages, IdempotencyKeys keys, JsonMapper json) {
        this.pages = pages;
        this.keys = keys;
        this.json = json;
    }

    @GetMapping("/products/{sku}")
    ResponseEntity<ProductPage> page(@PathVariable @Sku String sku, WebRequest request) {
        ProductPage page = this.pages.page(sku).orElseThrow(() -> new ProductNotFoundException(sku));
        if (request.checkNotModified(page.etag())) {
            return null;   // 304, no body
        }
        return ResponseEntity.ok().eTag(page.etag()).cacheControl(ONE_MINUTE).body(page);
    }

    @PutMapping("/products/{sku}")
    ResponseEntity<Void> update(@PathVariable @Sku String sku,
            @RequestHeader(name = HttpHeaders.IF_MATCH, required = false) @Nullable String ifMatch,
            @Valid @RequestBody UpdateProduct change, WebRequest request) {
        if (ifMatch == null) {
            throw new PreconditionRequiredException(sku);
        }
        ProductPage current = this.pages.page(sku).orElseThrow(() -> new ProductNotFoundException(sku));
        if (request.checkNotModified(current.etag())) {
            throw new PreconditionFailedException(sku, current.etag());
        }
        long version = this.pages.update(sku, change.name(), change.category(), change.price(), current.version())
                .orElseThrow(() -> new PreconditionFailedException(sku, null));
        return ResponseEntity.noContent().eTag("\"v" + version + "\"").build();
    }

    @PostMapping("/products/{sku}/price-adjustments")
    ResponseEntity<String> adjust(@PathVariable @Sku String sku,
            @RequestHeader(name = "Idempotency-Key", required = false) @Nullable String idempotencyKey,
            @Valid @RequestBody PriceAdjustment adjustment) {
        java.util.regex.Matcher key = KEY.matcher(idempotencyKey == null ? "" : idempotencyKey);
        if (!key.matches()) {
            throw new IdempotencyException(IdempotencyException.Kind.MISSING,
                    "Send an Idempotency-Key header with a new UUID for each adjustment, and the same one on a retry");
        }
        String fingerprint = fingerprint(sku + "|" + adjustment.percent() + "|" + adjustment.reason());
        return switch (this.keys.claim("price-adjustments", key.group(1), fingerprint)) {
            case Replay replay -> created(sku, replay.status(), replay.body());
            case InProgress inProgress -> throw new IdempotencyException(IdempotencyException.Kind.IN_PROGRESS,
                    "A request with this Idempotency-Key is still running; retry in a second");
            case Mismatch mismatch -> throw reused();
            case Claimed claimed -> apply(sku, key.group(1), adjustment, claimed);
        };
    }

    private ResponseEntity<String> apply(String sku, String key, PriceAdjustment adjustment, Claimed claimed) {
        Adjusted done;
        try {
            done = this.pages.adjustPrice(key, sku, adjustment.percent(), adjustment.reason());
        }
        catch (RuntimeException e) {
            this.keys.release(claimed);   // nothing changed, so the same key may be retried
            // At the same moment, another request took this key for a different product.
            throw (e instanceof DuplicateKeyException) ? reused() : e;
        }
        if (!done.sku().equals(sku) || done.percent() != adjustment.percent() || !done.reason().equals(adjustment.reason())) {
            this.keys.release(claimed);   // PostgreSQL remembered the key for a different adjustment
            throw reused();
        }
        String body = this.json.writeValueAsString(new AdjustmentView(done.adjustmentId(), sku, done.percent(),
                done.oldPrice(), done.newPrice(), done.version()));
        this.keys.complete(claimed, HttpStatus.CREATED.value(), body);
        return created(sku, HttpStatus.CREATED.value(), body);
    }

    private static IdempotencyException reused() {
        return new IdempotencyException(IdempotencyException.Kind.REUSED, "This Idempotency-Key was used for a different adjustment");
    }

    private ResponseEntity<String> created(String sku, int status, String body) {
        long id = this.json.readTree(body).get("adjustmentId").asLong();
        return ResponseEntity.status(status).location(URI.create("/products/" + sku + "/price-adjustments/" + id))
                .contentType(MediaType.APPLICATION_JSON).body(body);
    }

    private static String fingerprint(String request) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(request.getBytes(StandardCharsets.UTF_8)));
        }
        catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
