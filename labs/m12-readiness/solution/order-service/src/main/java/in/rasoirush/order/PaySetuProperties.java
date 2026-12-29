package in.rasoirush.order;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * paysetu.merchant-id and paysetu.signing-key. Without a key, order-service refuses to start. Boot
 * binds an unresolved placeholder such as ${PAYSETU_SIGNING_KEY} as literal text, so that is
 * rejected as well.
 */
@Validated
@ConfigurationProperties("paysetu")
record PaySetuProperties(
        @NotBlank String merchantId,
        @NotBlank @Pattern(regexp = "^(?!\\$\\{).*", message = "is not set: export PAYSETU_SIGNING_KEY") String signingKey) {
}
