package in.rasoirush.order;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import org.springframework.stereotype.Component;

/** Planted bug 1: the token is refreshed on every call, inside the lock. */
@Component
class PaySetuTokens {

    private static final Duration REFRESH_MARGIN = Duration.ofSeconds(30);   // PaySetu sandbox tokens live 20 s

    private String token;
    private Instant expiresAt = Instant.EPOCH;

    synchronized String token() {
        if (Instant.now().plus(REFRESH_MARGIN).isAfter(expiresAt)) {
            refresh();                                    // always true: 30 s margin, 20 s tokens
        }
        return token;
    }

    private void refresh() {
        try {
            Thread.sleep(200);                            // stands in for POST /oauth/token to PaySetu
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        token = UUID.randomUUID().toString();
        expiresAt = Instant.now().plusSeconds(20);
    }
}
