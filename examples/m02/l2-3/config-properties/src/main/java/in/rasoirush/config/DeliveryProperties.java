package in.rasoirush.config;

import java.math.BigDecimal;
import java.net.URI;
import java.time.Duration;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

// Binds every rasoi.delivery.* property into one immutable, validated object.
@ConfigurationProperties("rasoi.delivery")
@Validated
public record DeliveryProperties(
        @NotNull @PositiveOrZero BigDecimal fee,
        @NotNull @Positive BigDecimal freeAbove,
        @DefaultValue("20m") Duration promise,
        @NotEmpty List<String> stores,
        @Valid @DefaultValue PaySetu paysetu) {

    public record PaySetu(@DefaultValue("https://sandbox.paysetu.example/v2") URI baseUrl,
                          @DefaultValue("3s") Duration timeout) {}
}
