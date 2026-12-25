package in.rasoirush.delivery;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.TimeUnit;

import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.resilience.annotation.Retryable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RiderShiftService {

    private final JdbcClient jdbc;
    // Demo only: makes the two first attempts read before either writes, so they really overlap.
    private final CyclicBarrier bothHaveRead = new CyclicBarrier(2);
    private final Map<String, Integer> attempts = new ConcurrentHashMap<>();

    public RiderShiftService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // The retry advice runs outside the transaction advice: every attempt is a new transaction.
    @Retryable(includes = PessimisticLockingFailureException.class, maxRetries = 3, delay = 20, jitter = 10)
    @Transactional(isolation = Isolation.SERIALIZABLE)
    public String requestBreak(String rider) throws Exception {
        int attempt = attempts.merge(rider, 1, Integer::sum);
        int onShift = jdbc.sql("select count(*) from rider where store_code = 'PNQ-BANER' and on_shift")
                .query(Integer.class)
                .single();
        if (attempt == 1) bothHaveRead.await(5, TimeUnit.SECONDS);
        if (onShift < 2) {
            return "refused on attempt " + attempt + " (" + onShift + " rider on shift)";
        }
        jdbc.sql("update rider set on_shift = false where name = :rider").param("rider", rider).update();
        return "granted on attempt " + attempt;
    }
}
