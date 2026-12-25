package in.rasoirush.catalogue;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class DeliveryController {

    private static final Logger log = LoggerFactory.getLogger(DeliveryController.class);

    record Product(String sku, String name, long pricePaise) {}

    /** The rider types the customer's 4-digit OTP at the door. */
    record DeliveryOtp(String otp) {
        @Override
        public String toString() {   // a record prints every component by default, the OTP included
            return "DeliveryOtp[otp=****]";
        }
    }

    record DeliveryStatus(String orderId, String status) {}

    @GetMapping("/products/{sku}")
    Product product(@PathVariable String sku) {
        // SLF4J 2 key-value pairs become their own JSON fields.
        log.atInfo().setMessage("price lookup").addKeyValue("sku", sku).log();
        return new Product(sku, "Toned milk 500 ml", 3000);
    }

    @PostMapping("/orders/{orderId}/delivery")
    DeliveryStatus confirmDelivery(@PathVariable String orderId, @RequestBody DeliveryOtp body) {
        log.atInfo().setMessage("delivery confirmed {}").addArgument(body).addKeyValue("orderId", orderId).log();
        return new DeliveryStatus(orderId, "DELIVERED");
    }
}
