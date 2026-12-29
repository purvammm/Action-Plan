package in.rasoirush.checkout;

import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * The transactional outbox (lesson 11.5): an event is a row, written in the caller's transaction.
 * The platform team's library; OutboxRelay publishes the rows. Nothing in checkout uses it yet.
 */
@Component
public class Outbox {

    private final JdbcClient jdbc;

    Outbox(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void add(String key, String eventType, String payloadJson) {
        jdbc.sql("insert into outbox (event_id, aggregate_id, event_type, payload) values (?, ?, ?, ?::jsonb)")
                .params(UUID.randomUUID(), key, eventType, payloadJson).update();
    }
}
