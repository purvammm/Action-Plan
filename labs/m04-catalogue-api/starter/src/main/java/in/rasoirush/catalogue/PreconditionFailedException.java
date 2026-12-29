package in.rasoirush.catalogue;

import org.jspecify.annotations.Nullable;

/** An update with a stale If-Match: 412, with the ETag the product has now. */
class PreconditionFailedException extends RuntimeException {

    final String sku;
    final @Nullable String currentEtag;

    PreconditionFailedException(String sku, @Nullable String currentEtag) {
        super("Product " + sku + " changed; it is now " + currentEtag);
        this.sku = sku;
        this.currentEtag = currentEtag;
    }
}
