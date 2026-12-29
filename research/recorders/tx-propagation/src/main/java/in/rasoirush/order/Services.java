package in.rasoirush.order;

import jakarta.persistence.EntityManager;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

// Lines between "// snippet:<id>" and "// end" are shown in the simulator, exactly as they ran.

@Service
class LoyaltyService {
    private final EntityManager em;
    LoyaltyService(EntityManager em) { this.em = em; }

    // snippet:loyalty
    @Transactional   // REQUIRED, the default: joins the caller's transaction
    public void awardPoints(String orderNumber, int points) {
        Trace.enter("LoyaltyService.awardPoints");
        if (points > 500) throw Trace.thrown(new IllegalStateException("loyalty service rejected " + points + " points"));
        em.persist(new LoyaltyEntry(orderNumber, points));
        Trace.add("do", "em.persist(new LoyaltyEntry(" + orderNumber + ", " + points + "))");
    }
    // end
}

@Service
class AuditService {
    private final EntityManager em;
    AuditService(EntityManager em) { this.em = em; }

    // snippet:audit
    @Transactional(propagation = Propagation.REQUIRES_NEW)   // its own physical transaction
    public void record(String orderNumber, String event) {
        Trace.enter("AuditService.record");
        em.persist(new AuditEntry(orderNumber, event));
        Trace.add("do", "em.persist(new AuditEntry(" + orderNumber + ", " + event + "))");
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordThenFail(String orderNumber, String event) {
        Trace.enter("AuditService.recordThenFail");
        em.persist(new AuditEntry(orderNumber, event));
        Trace.add("do", "em.persist(new AuditEntry(" + orderNumber + ", " + event + "))");
        throw Trace.thrown(new IllegalStateException("audit store unavailable"));
    }
    // end
}

@Service
class CouponService {
    private final JdbcClient jdbc;
    CouponService(JdbcClient jdbc) { this.jdbc = jdbc; }

    // snippet:coupon
    @Transactional(propagation = Propagation.NESTED)   // a savepoint inside the caller's transaction
    public void redeem(String orderNumber, String code) {
        Trace.enter("CouponService.redeem");
        jdbc.sql("insert into coupon_redemption (order_number, code) values (?, ?)").params(orderNumber, code).update();
        Trace.add("do", "insert into coupon_redemption (" + orderNumber + ", " + code + ") with JdbcClient");
        throw Trace.thrown(new IllegalStateException("coupon " + code + " already used by this customer"));
    }
    // end
}

@Service
class CheckoutService {
    private final EntityManager em;
    private final LoyaltyService loyalty;
    private final AuditService audit;
    private final CouponService coupons;

    CheckoutService(EntityManager em, LoyaltyService loyalty, AuditService audit, CouponService coupons) {
        this.em = em; this.loyalty = loyalty; this.audit = audit; this.coupons = coupons;
    }

    // snippet:required-joins
    @Transactional
    public void placeWithLoyalty(String orderNumber) {
        Trace.enter("CheckoutService.placeWithLoyalty");
        em.persist(new Order(orderNumber));
        Trace.add("do", "em.persist(new Order(" + orderNumber + "))");
        loyalty.awardPoints(orderNumber, 30);
    }
    // end

    // snippet:required-inner-fails
    @Transactional
    public void placeIgnoringLoyaltyFailure(String orderNumber) {
        Trace.enter("CheckoutService.placeIgnoringLoyaltyFailure");
        em.persist(new Order(orderNumber));
        Trace.add("do", "em.persist(new Order(" + orderNumber + "))");
        try {
            loyalty.awardPoints(orderNumber, 600);   // a misconfigured Diwali bonus
        } catch (RuntimeException e) {
            Trace.add("catch", "caught " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
    }
    // end

    // snippet:requires-new-inner-fails
    @Transactional
    public void placeWithFailingAudit(String orderNumber) {
        Trace.enter("CheckoutService.placeWithFailingAudit");
        em.persist(new Order(orderNumber));
        Trace.add("do", "em.persist(new Order(" + orderNumber + "))");
        try {
            audit.recordThenFail(orderNumber, "ORDER_PLACED");
        } catch (RuntimeException e) {
            Trace.add("catch", "caught " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
    }
    // end

    // snippet:requires-new-outer-fails
    @Transactional
    public void placeThenPaymentTimesOut(String orderNumber) {
        Trace.enter("CheckoutService.placeThenPaymentTimesOut");
        em.persist(new Order(orderNumber));
        Trace.add("do", "em.persist(new Order(" + orderNumber + "))");
        audit.record(orderNumber, "PAYMENT_ATTEMPTED");
        throw Trace.thrown(new IllegalStateException("PaySetu timed out"));
    }
    // end

    // snippet:self-invocation
    @Transactional
    public void placeWithSelfInvokedAudit(String orderNumber) {
        Trace.enter("CheckoutService.placeWithSelfInvokedAudit");
        em.persist(new Order(orderNumber));
        Trace.add("do", "em.persist(new Order(" + orderNumber + "))");
        try {
            recordOwnAudit(orderNumber);   // a call on "this": the proxy never sees it
        } catch (RuntimeException e) {
            Trace.add("catch", "caught " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)   // ignored for self-invocation
    public void recordOwnAudit(String orderNumber) {
        Trace.enter("CheckoutService.recordOwnAudit");
        em.persist(new AuditEntry(orderNumber, "ORDER_PLACED"));
        Trace.add("do", "em.persist(new AuditEntry(" + orderNumber + ", ORDER_PLACED))");
        throw Trace.thrown(new IllegalStateException("audit store unavailable"));
    }
    // end

    // snippet:checked-default
    @Transactional
    public void placeWithDefaultRules(String orderNumber) throws PaymentDeclinedException {
        Trace.enter("CheckoutService.placeWithDefaultRules");
        em.persist(new Order(orderNumber));
        Trace.add("do", "em.persist(new Order(" + orderNumber + "))");
        throw Trace.thrown(new PaymentDeclinedException("PaySetu declined the UPI collect request"));
    }
    // end

    // snippet:checked-rollback-for
    @Transactional(rollbackFor = PaymentDeclinedException.class)
    public void placeWithRollbackFor(String orderNumber) throws PaymentDeclinedException {
        Trace.enter("CheckoutService.placeWithRollbackFor");
        em.persist(new Order(orderNumber));
        Trace.add("do", "em.persist(new Order(" + orderNumber + "))");
        throw Trace.thrown(new PaymentDeclinedException("PaySetu declined the UPI collect request"));
    }
    // end

    // snippet:nested-jpa
    @Transactional
    public void placeWithCoupon(String orderNumber) {
        Trace.enter("CheckoutService.placeWithCoupon");
        em.persist(new Order(orderNumber));
        Trace.add("do", "em.persist(new Order(" + orderNumber + "))");
        try {
            coupons.redeem(orderNumber, "DIWALI50");
        } catch (RuntimeException e) {
            Trace.add("catch", "caught " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
    }
    // end
}
