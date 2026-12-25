package in.rasoirush.config;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

public interface PaySetuClient {
    String describe();
}

@Component
@Profile("dev")
class FakePaySetuClient implements PaySetuClient {
    public String describe() { return "FakePaySetuClient (every UPI collect request succeeds at once)"; }
}

@Component
@Profile("perf")
class DelayedPaySetuClient implements PaySetuClient {
    public String describe() { return "DelayedPaySetuClient (stub that answers after 800 ms)"; }
}

@Component
@Profile("!dev & !perf")          // a profile expression: neither dev nor perf
class LivePaySetuClient implements PaySetuClient {
    public String describe() { return "LivePaySetuClient (HTTPS calls to the PaySetu sandbox)"; }
}
