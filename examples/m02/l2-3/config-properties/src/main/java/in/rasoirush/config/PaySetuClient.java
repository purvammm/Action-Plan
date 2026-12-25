package in.rasoirush.config;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

public interface PaySetuClient {
    String describe();
}

@Component
@Profile("paysetu-live")
class LivePaySetuClient implements PaySetuClient {
    public String describe() { return "LivePaySetuClient"; }
}

@Component
@Profile("!paysetu-live")
class SandboxPaySetuClient implements PaySetuClient {
    public String describe() { return "SandboxPaySetuClient"; }
}
