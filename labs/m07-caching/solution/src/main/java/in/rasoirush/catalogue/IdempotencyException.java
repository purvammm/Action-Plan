package in.rasoirush.catalogue;

/** A request that the idempotency-key rules turn away; ApiErrors maps each kind to its problem type. */
class IdempotencyException extends RuntimeException {

    enum Kind { MISSING, REUSED, IN_PROGRESS }

    final Kind kind;

    IdempotencyException(Kind kind, String message) {
        super(message);
        this.kind = kind;
    }
}
