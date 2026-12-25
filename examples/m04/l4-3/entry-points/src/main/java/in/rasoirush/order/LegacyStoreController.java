package in.rasoirush.order;

import jakarta.validation.constraints.Pattern;

import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** The same constraint as OrderController.slots, but @Validated on the class (a pre-6.1 habit). */
@RestController
@Validated
class LegacyStoreController {

    @GetMapping("/legacy/stores/{storeCode}/slots")
    String slots(@PathVariable @Pattern(regexp = "[A-Z]{3}-[A-Z]+") String storeCode) {
        return storeCode;
    }
}
