package in.rasoirush.order;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class CheckoutController {

    private final Checkout checkout;

    CheckoutController(Checkout checkout) {
        this.checkout = checkout;
    }

    @PostMapping("/checkout")
    @ResponseStatus(HttpStatus.CREATED)
    String checkout(@RequestParam String customer, @RequestParam long amountPaise) {
        return checkout.checkout(customer, amountPaise);
    }
}

/** Fault injection for the drill, as a chaos tool would do it. Never ship this in a real service. */
@RestController
class ChaosController {

    private final PaySetuClient paySetu;

    ChaosController(PaySetuClient paySetu) {
        this.paySetu = paySetu;
    }

    @PostMapping("/chaos/paysetu-latency")
    void latency(@RequestParam long ms) {
        paySetu.latency(ms);
    }
}
