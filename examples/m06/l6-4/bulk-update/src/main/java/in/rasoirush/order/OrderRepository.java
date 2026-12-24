package in.rasoirush.order;

import in.rasoirush.order.Order.Status;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface OrderRepository extends JpaRepository<Order, Long> {

    Optional<Order> findByOrderNumber(String orderNumber);

    // One UPDATE statement: no entities loaded, no @Version check, no entity callbacks
    @Modifying
    @Query("update Order o set o.status = :to where o.status = :from and o.placedAt < :cutoff")
    int bulkSetStatus(Status from, Status to, Instant cutoff);

    // Safer: flush pending changes first, clear the persistence context afterwards,
    // and bump the version so stale copies elsewhere fail their optimistic check
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
           update Order o set o.status = :to, o.version = o.version + 1
           where o.status = :from and o.placedAt < :cutoff""")
    int bulkSetStatusSafely(Status from, Status to, Instant cutoff);
}
