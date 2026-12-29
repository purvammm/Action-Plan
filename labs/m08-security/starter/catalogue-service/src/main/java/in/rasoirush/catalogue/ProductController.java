package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.net.URI;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/products")
class ProductController {

    record PriceChange(@NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal price) {
    }

    static final class UnknownProductException extends RuntimeException {
        UnknownProductException(String sku) {
            super("No product " + sku);
        }
    }

    private final Catalogue catalogue;

    ProductController(Catalogue catalogue) {
        this.catalogue = catalogue;
    }

    @GetMapping
    List<Product> all() {
        return catalogue.all();
    }

    @GetMapping("/{sku}")
    Product one(@PathVariable String sku) {
        return catalogue.find(sku).orElseThrow(() -> new UnknownProductException(sku));
    }

    @PutMapping("/{sku}/price")
    Product changePrice(@PathVariable String sku, @Valid @RequestBody PriceChange change) {
        return catalogue.changePrice(sku, change.price()).orElseThrow(() -> new UnknownProductException(sku));
    }

    @ExceptionHandler
    ProblemDetail unknownProduct(UnknownProductException e) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
        problem.setType(URI.create("https://api.rasoirush.in/problems/product-not-found"));
        problem.setTitle("Product not found");
        return problem;
    }
}
