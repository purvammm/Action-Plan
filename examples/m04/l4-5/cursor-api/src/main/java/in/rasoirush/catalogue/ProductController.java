package in.rasoirush.catalogue;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Set;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import in.rasoirush.catalogue.ProductRepository.Product;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

@RestController
class ProductController {

    record Slice(List<Product> items, String next) {}

    private final ProductRepository products;
    private final JsonMapper mapper;
    private final Validator validator;

    ProductController(ProductRepository products, JsonMapper mapper, Validator validator) {
        this.products = products;
        this.mapper = mapper;
        this.validator = validator;
    }

    // Offset pagination: ?page=1&size=3 resolved into a Pageable by Spring Data's web support.
    @GetMapping("/products")
    Page<Product> page(Pageable pageable) {
        return new PageImpl<>(products.offsetPage(pageable.getOffset(), pageable.getPageSize()), pageable,
                products.count());
    }

    // Keyset pagination with an opaque cursor: base64url("name\nsku") of the last row returned.
    @GetMapping("/products/scroll")
    Slice scroll(@RequestParam(defaultValue = "20") int limit, @RequestParam(required = false) String cursor) {
        List<Product> items;
        if (cursor == null) {
            items = products.offsetPage(0, limit);
        } else {
            String[] key = new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.UTF_8).split("\n", 2);
            items = products.after(key[0], key[1], limit);
        }
        String next = items.size() < limit ? null : encode(items.getLast());
        return new Slice(items, next);
    }

    @PostMapping("/products")
    ResponseEntity<Product> create(@RequestBody Product product) {
        products.save(product);
        return ResponseEntity.created(URI.create("/products/" + product.sku())).body(product);
    }

    // JSON Merge Patch (RFC 7396): present members replace, null removes, absent members stay.
    @PatchMapping(path = "/products/{sku}", consumes = "application/merge-patch+json")
    Product patch(@PathVariable String sku, @RequestBody JsonNode patch) {
        Product current = products.find(sku).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        Product updated = mapper.treeToValue(merge(mapper.valueToTree(current), patch), Product.class);
        Set<ConstraintViolation<Product>> violations = validator.validate(updated);
        if (!violations.isEmpty()) {
            ConstraintViolation<Product> v = violations.iterator().next();
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, v.getPropertyPath() + " " + v.getMessage());
        }
        products.save(updated);
        return updated;
    }

    static JsonNode merge(JsonNode target, JsonNode patch) {
        if (!patch.isObject()) {
            return patch;
        }
        ObjectNode result = target.isObject() ? (ObjectNode) target.deepCopy() : JsonMapper.shared().createObjectNode();
        for (var member : patch.properties()) {
            if (member.getValue().isNull()) {
                result.remove(member.getKey());
            } else {
                result.set(member.getKey(), merge(result.path(member.getKey()), member.getValue()));
            }
        }
        return result;
    }

    private static String encode(Product last) {
        String key = last.name() + "\n" + last.sku();
        return Base64.getUrlEncoder().withoutPadding().encodeToString(key.getBytes(StandardCharsets.UTF_8));
    }
}
