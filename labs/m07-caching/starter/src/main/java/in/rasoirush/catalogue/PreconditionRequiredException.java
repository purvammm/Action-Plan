package in.rasoirush.catalogue;

/** An update without If-Match: 428, so no client can skip the lost-update check (RFC 6585). */
class PreconditionRequiredException extends RuntimeException {

    final String sku;

    PreconditionRequiredException(String sku) {
        super("Updating " + sku + " needs If-Match");
        this.sku = sku;
    }
}
