package in.rasoirush.inventory;

import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** The packers' work queue at a dark store: each NEW pick task goes to exactly one packer. */
@Repository
public class PickQueue {

    private final JdbcClient jdbc;

    public PickQueue(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // STEP 6 (stretch): claim up to limit NEW tasks of this store, oldest first, for this packer.
    // Select the ids with FOR UPDATE SKIP LOCKED, so rows another packer holds are skipped rather
    // than waited for, then mark them PICKING (packer, claimed_at = now()) in the same transaction
    // and return the ids.
    @Transactional
    public List<Long> claimNext(String storeCode, String packer, int limit) {
        throw new UnsupportedOperationException("claimNext() is the optional stretch step 6");
    }
}
