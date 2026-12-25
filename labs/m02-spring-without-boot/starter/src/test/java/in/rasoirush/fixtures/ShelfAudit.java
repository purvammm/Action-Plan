package in.rasoirush.fixtures;

import in.rasoirush.checkout.timing.Timed;

import java.util.List;

/** A test fixture with the classic bug: countAll() calls count() on this. */
public class ShelfAudit {

    @Timed
    public int countAll(List<String> skus) {
        int counted = 0;
        for (String sku : skus) {
            counted += count(sku);   // this.count(sku): the call never meets the proxy
        }
        return counted;
    }

    @Timed
    public int count(String sku) {
        return 1;
    }
}
