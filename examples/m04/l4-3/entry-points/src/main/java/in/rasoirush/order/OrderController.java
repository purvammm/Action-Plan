package in.rasoirush.order;

import java.math.BigDecimal;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    record Address(@NotBlank String line1, @NotNull @Pattern(regexp = "[1-9][0-9]{5}") String pinCode) {}
    record Line(@NotBlank String sku, @Positive int quantity) {}
    record PlaceOrder(@NotNull @Valid Address deliverTo, @NotEmpty List<@Valid Line> lines) {}

    private final DeliveryFeeService fees;

    OrderController(DeliveryFeeService fees) {
        this.fees = fees;
    }

    // 1. @Valid on a @RequestBody: errors are collected into a BindingResult.
    @PostMapping("/orders")
    String place(@Valid @RequestBody PlaceOrder order) {
        return "placed";
    }

    // 2. Constraints directly on handler parameters: Spring MVC's built-in method validation.
    @GetMapping("/stores/{storeCode}/slots")
    String slots(@PathVariable @Pattern(regexp = "[A-Z]{3}-[A-Z]+") String storeCode,
            @RequestParam(defaultValue = "1") @Max(7) int days) {
        return storeCode + " for " + days + " days";
    }

    // 3. The parameter is plain here; the service proxy validates it.
    @GetMapping("/delivery-fee")
    BigDecimal deliveryFee(@RequestParam String pinCode) {
        return fees.feeFor(pinCode);
    }
}
