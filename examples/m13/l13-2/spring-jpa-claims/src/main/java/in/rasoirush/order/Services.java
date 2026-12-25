package in.rasoirush.order;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
class OrderService {

    private final OrderRepository orders;
    private final AuditService audit;

    OrderService(OrderRepository orders, AuditService audit) {
        this.orders = orders;
        this.audit = audit;
    }

    @Transactional
    public String selfCall() {
        return innerRequiresNew();                  // a call on "this": the proxy never sees it
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public String innerRequiresNew() {
        return Tx.name();
    }

    @Transactional
    public String callOtherBean() {
        return audit.record("call through the proxy");
    }

    @Transactional
    public void placeThenCheckedFailure(String orderNo) throws Exception {
        orders.save(new CustomerOrder(orderNo));
        throw new Exception("PaySetu declined the collect request");   // checked: commits by default
    }

    @Transactional
    public void placeThenUncheckedFailure(String orderNo) {
        orders.save(new CustomerOrder(orderNo));
        audit.record("payment failed for " + orderNo);                 // REQUIRES_NEW: its own commit
        throw new IllegalStateException("PaySetu timed out");
    }

    @Transactional
    public void placeAndSwallowParticipantFailure(String orderNo) {
        orders.save(new CustomerOrder(orderNo));
        try {
            audit.requiredThatFails();                                  // REQUIRED: marks the shared transaction
        } catch (IllegalStateException ignored) {
        }
    }
}

@Service
class AuditService {

    private final AuditRepository audits;

    AuditService(AuditRepository audits) {
        this.audits = audits;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public String record(String message) {
        audits.save(new AuditEntry(message));
        return Tx.name();
    }

    @Transactional
    public void requiredThatFails() {
        throw new IllegalStateException("audit store unavailable");
    }
}

final class Tx {

    static String name() {
        String name = TransactionSynchronizationManager.getCurrentTransactionName();
        return name.substring(name.lastIndexOf('.', name.lastIndexOf('.') - 1) + 1);   // Class.method
    }
}
