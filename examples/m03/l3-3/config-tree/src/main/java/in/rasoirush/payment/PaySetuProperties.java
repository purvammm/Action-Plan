package in.rasoirush.payment;

import java.net.URI;
import java.time.Duration;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

@ConfigurationProperties("rasoi.paysetu")
@Validated
public record PaySetuProperties(
        @NotNull URI baseUrl,
        // Boot 4.2: placeholders in @DefaultValue are resolved, so one shared default can be tuned per environment.
        @DefaultValue("${rasoi.defaults.http-timeout:3s}") Duration timeout,
        @NotBlank String webhookSecret) {

    @Override
    public String toString() {   // never print the secret, not even by accident
        return "PaySetuProperties[baseUrl=" + baseUrl + ", timeout=" + timeout + ", webhookSecret=******]";
    }
}
