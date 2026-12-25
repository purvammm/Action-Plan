package in.rasoirush.payment;

import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

@Component
public class PaySetuSettings {

    private final Environment env;

    public PaySetuSettings(Environment env) {
        this.env = env;
    }

    // Environment.getProperty(String) is declared to return @Nullable String in Spring 7.
    public String webhookUrl() {
        return env.getProperty("rasoi.paysetu.webhook-url").strip();   // bug: the key may be missing
    }

    public String requiredWebhookUrl() {
        return env.getRequiredProperty("rasoi.paysetu.webhook-url").strip();   // non-null or a clear error
    }
}
