package in.rasoirush.order;

import java.math.BigDecimal;

import jakarta.validation.constraints.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.validation.annotation.Validated;

/** @Validated makes Spring wrap this bean in a proxy that validates method parameters. */
@Service
@Validated
class DeliveryFeeService {

    BigDecimal feeFor(@Pattern(regexp = "[1-9][0-9]{5}", message = "must be a 6-digit PIN code") String pinCode) {
        return pinCode.startsWith("411") ? new BigDecimal("0.00") : new BigDecimal("25.00");
    }
}
