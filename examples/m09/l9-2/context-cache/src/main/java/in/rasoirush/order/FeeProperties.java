package in.rasoirush.order;

import java.math.BigDecimal;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("rasoi.fees")
public record FeeProperties(@DefaultValue("15.00") BigDecimal nightSurcharge) {
}
