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

    /**
     * STEP 6 (stretch): claims up to {@code limit} NEW tasks of one store for {@code packer}, oldest
     * first, and returns their ids. Rows that another packer has locked are skipped, not waited for,
     * so packers never queue behind each other.
     */
    @Transactional
    public List<Long> claimNext(String storeCode, String packer, int limit) {
        List<Long> ids = jdbc.sql("""
                select id from pick_task
                where store_code = :store and status = 'NEW'
                order by id
                limit :limit
                for update skip locked""")
                .param("store", storeCode)
                .param("limit", limit)
                .query(Long.class)
                .list();
        if (!ids.isEmpty()) {
            jdbc.sql("""
                    update pick_task set status = 'PICKING', packer = :packer, claimed_at = now()
                    where id in (:ids)""")
                    .param("packer", packer)
                    .param("ids", ids)
                    .update();
        }
        return ids;
    }
}
