package com.example.pravah.desk.booking;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Paused bookings, kept on the server. The adviser's screen gets an approval id and the cards, never the paused reply
 * itself: whoever could edit that reply could run any tool with any arguments. A pause is taken once, by the adviser
 * who asked, before it expires.
 */
@Component
public class PendingApprovals {

    public static final Duration TTL = Duration.ofMinutes(15);

    /** One paused booking: the framework's own pause object plus what the desk needs to resume it. */
    public record Pending(String id, String engine, String adviserId, String requestId, String conversation,
                          Object paused, List<BookingCard> cards, Instant expires) {
    }

    /** Thrown for an unknown, expired, already decided or foreign approval: the desk then books nothing. */
    public static final class ApprovalRefused extends RuntimeException {
        public final int status;

        ApprovalRefused(int status, String message) {
            super(message);
            this.status = status;
        }
    }

    private final Map<String, Pending> pending = new ConcurrentHashMap<>();
    private final Clock clock;

    public PendingApprovals() {
        this(Clock.systemUTC());
    }

    PendingApprovals(Clock clock) {
        this.clock = clock;
    }

    public Pending put(String engine, String adviserId, String requestId, String conversation, Object paused,
                       List<BookingCard> cards) {
        pending.values().removeIf(old -> clock.instant().isAfter(old.expires()));     // abandoned pauses book nothing
        Pending p = new Pending(UUID.randomUUID().toString(), engine, adviserId, requestId, conversation, paused,
                List.copyOf(cards), clock.instant().plus(TTL));
        pending.put(p.id(), p);
        return p;
    }

    /** Removes and returns the pause, or refuses: 404 unknown or already decided, 409 another engine's, 403 another adviser's, 410 expired. */
    public Pending take(String id, String engine, String adviserId) {
        Pending p = pending.get(id);
        if (p == null) {
            throw new ApprovalRefused(404, "no pending booking " + id + ": unknown, or already decided");
        }
        if (!p.engine().equals(engine)) {
            throw new ApprovalRefused(409, "approval " + id + " belongs to the " + p.engine() + " desk");
        }
        if (!p.adviserId().equals(adviserId)) {
            throw new ApprovalRefused(403, "approval " + id + " belongs to another adviser");
        }
        if (!pending.remove(id, p)) {
            throw new ApprovalRefused(404, "approval " + id + " was decided a moment ago");
        }
        if (clock.instant().isAfter(p.expires())) {
            throw new ApprovalRefused(410, "approval " + id + " expired at " + p.expires());
        }
        return p;
    }

    public List<Pending> list() {
        return List.copyOf(pending.values());
    }
}
