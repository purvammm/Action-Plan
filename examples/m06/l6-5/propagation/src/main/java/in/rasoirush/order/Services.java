package in.rasoirush.order;

import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
class LoyaltyService {
    @Transactional   // REQUIRED, the default: joins the caller's transaction
    public void awardPoints(String orderNumber) {
        throw new IllegalStateException("loyalty service rejected " + orderNumber);
    }
}

@Service
class AuditService {
    private final EntityManager em;
    AuditService(EntityManager em) { this.em = em; }

    @Transactional(propagation = Propagation.REQUIRES_NEW)   // its own physical transaction
    public void record(String orderNumber, String event) {
        em.persist(new AuditEntry(orderNumber, event));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordThenFail(String orderNumber, String event) {
        em.persist(new AuditEntry(orderNumber, event));
        throw new IllegalStateException("audit store unavailable");
    }
}

@Service
class CheckoutService {
    private final EntityManager em;
    private final LoyaltyService loyalty;
    private final AuditService audit;

    CheckoutService(EntityManager em, LoyaltyService loyalty, AuditService audit) {
        this.em = em; this.loyalty = loyalty; this.audit = audit;
    }

    @Transactional
    public void placeIgnoringLoyaltyFailure(String orderNumber) {
        em.persist(new Order(orderNumber));
        try {
            loyalty.awardPoints(orderNumber);
        } catch (RuntimeException e) {
            System.out.println(">>   caught: " + e.getMessage());
        }
    }

    @Transactional
    public void placeWithFailingAudit(String orderNumber) {
        em.persist(new Order(orderNumber));
        try {
            audit.recordThenFail(orderNumber, "ORDER_PLACED");
        } catch (RuntimeException e) {
            System.out.println(">>   caught: " + e.getMessage());
        }
    }

    @Transactional
    public void placeThenPaymentTimesOut(String orderNumber) {
        em.persist(new Order(orderNumber));
        audit.record(orderNumber, "PAYMENT_ATTEMPTED");
        throw new IllegalStateException("PaySetu timed out");
    }

    @Transactional
    public void placeWithSelfInvokedAudit(String orderNumber) {
        em.persist(new Order(orderNumber));
        try {
            recordOwnAudit(orderNumber);   // a call on "this": the proxy never sees it
        } catch (RuntimeException e) {
            System.out.println(">>   caught: " + e.getMessage());
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)   // ignored for self-invocation
    public void recordOwnAudit(String orderNumber) {
        em.persist(new AuditEntry(orderNumber, "ORDER_PLACED"));
        throw new IllegalStateException("audit store unavailable");
    }
}
