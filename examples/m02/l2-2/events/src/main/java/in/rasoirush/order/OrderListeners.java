package in.rasoirush.order;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

import javax.sql.DataSource;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Component
class OrderListeners {

    private final DataSource dataSource;
    private int smsSent;

    OrderListeners(DataSource dataSource) { this.dataSource = dataSource; }

    @EventListener                                   // synchronous, inside the caller's transaction
    void audit(OrderPlaced e) {
        System.out.printf("   @EventListener   thread=%s in-tx=%s row visible to others=%s%n",
                Thread.currentThread().getName(),
                TransactionSynchronizationManager.isActualTransactionActive(), visibleToOthers(e.orderId()));
    }

    @TransactionalEventListener                      // phase = AFTER_COMMIT
    void sendSms(OrderPlaced e) {
        smsSent++;
        System.out.printf("   AFTER_COMMIT     thread=%s SMS to %s: %s confirmed (row visible to others=%s)%n",
                Thread.currentThread().getName(), e.customer(), e.orderId(), visibleToOthers(e.orderId()));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_ROLLBACK)
    void orderFailed(OrderPlaced e) {
        System.out.printf("   AFTER_ROLLBACK   no SMS; tell %s that %s was not placed%n", e.customer(), e.orderId());
    }

    int smsSent() { return smsSent; }

    // A second connection, outside the transaction: it sees only committed rows.
    private boolean visibleToOthers(String orderId) {
        try (Connection c = dataSource.getConnection();
             PreparedStatement ps = c.prepareStatement("select count(*) from orders where order_id = ?")) {
            ps.setString(1, orderId);
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
                return rs.getInt(1) == 1;
            }
        } catch (SQLException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
