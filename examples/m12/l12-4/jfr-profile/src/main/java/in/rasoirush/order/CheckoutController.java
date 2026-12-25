package in.rasoirush.order;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class CheckoutController {

    record Quote(String customer, int lines, long totalPaise) {}

    private final BasketValidator validator;

    CheckoutController(BasketValidator validator) {
        this.validator = validator;
    }

    @PostMapping("/checkout/quote")
    ResponseEntity<Quote> quote(@RequestBody Basket basket) {
        if (!validator.valid(basket)) return ResponseEntity.unprocessableContent().build();
        long total = basket.lines().stream().mapToLong(l -> l.paise() * l.quantity()).sum();
        return ResponseEntity.ok(new Quote(basket.customer(), basket.lines().size(), total));
    }
}
