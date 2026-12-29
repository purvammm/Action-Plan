package in.rasoirush.notification;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

import org.springframework.boot.test.context.TestComponent;
import org.springframework.context.annotation.Primary;

/** The SMS provider, scripted per phone number: each test uses its own number. */
@TestComponent
@Primary
class ScriptedSmsGateway implements SmsGateway {

    private final Map<String, Long> unavailableUntil = new ConcurrentHashMap<>();
    private final Map<String, List<Long>> attempts = new ConcurrentHashMap<>();

    /** The provider answers 503 for this number until the given time has passed since the first attempt. */
    void unavailableFor(String phone, Duration outage) {
        unavailableUntil.put(phone, -outage.toNanos());     // negative: the clock starts at the first attempt
    }

    List<Long> attemptsFor(String phone) {
        return attempts.getOrDefault(phone, List.of());
    }

    @Override
    public void send(String phone, String text, String idempotencyKey) {
        long now = System.nanoTime();
        attempts.computeIfAbsent(phone, p -> new CopyOnWriteArrayList<>()).add(now);
        Long until = unavailableUntil.get(phone);
        if (until != null && until < 0) {
            until = now - until;
            unavailableUntil.put(phone, until);
        }
        if (until != null && now < until) {
            throw new SmsGatewayUnavailableException("SMS provider answered 503");
        }
    }
}
