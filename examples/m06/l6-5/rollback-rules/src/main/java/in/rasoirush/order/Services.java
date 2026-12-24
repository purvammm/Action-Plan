package in.rasoirush.order;

import jakarta.persistence.EntityManager;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** A checked exception: by default it does NOT roll the transaction back. */
class PaymentDeclinedException extends Exception {
    PaymentDeclinedException(String message) { super(message); }
}

record OrderConfirmed(String orderNumber, String customer) {}

@Service
class CheckoutService {
    private final EntityManager em;
    private final ApplicationEventPublisher events;
    private final CouponService coupons;
    private final JdbcClient jdbc;

    CheckoutService(EntityManager em, ApplicationEventPublisher events, CouponService coupons, JdbcClient jdbc) {
        this.em = em; this.events = events; this.coupons = coupons; this.jdbc = jdbc;
    }

    @Transactional
    public void placeWithDefaultRules(String orderNumber) throws PaymentDeclinedException {
        em.persist(new Order(orderNumber));
        throw new PaymentDeclinedException("PaySetu declined the UPI collect request");
    }

    @Transactional(rollbackFor = PaymentDeclinedException.class)
    public void placeWithRollbackFor(String orderNumber) throws PaymentDeclinedException {
        em.persist(new Order(orderNumber));
        throw new PaymentDeclinedException("PaySetu declined the UPI collect request");
    }

    @Transactional
    public void placeAndPublish(String orderNumber, boolean failAfterPublishing) {
        em.persist(new Order(orderNumber));
        events.publishEvent(new OrderConfirmed(orderNumber, "Ananya"));
        System.out.println(">>   event published inside the transaction");
        if (failAfterPublishing) throw new IllegalStateException("stock reservation failed");
    }

    @Transactional(readOnly = true)
    public void tryToWriteInReadOnly(String orderNumber) {
        Order order = em.createQuery("select o from Order o where o.orderNumber = :n", Order.class)
                .setParameter("n", orderNumber).getSingleResult();
        order.status = "PACKED";   // a dirty managed entity...
        System.out.println(">>   status changed in memory to PACKED");
        try {
            jdbc.sql("update orders set status = 'PACKED'").update();
        } catch (DataAccessException e) {
            System.out.println(">>   JdbcClient update failed: " + e.getMostSpecificCause().getMessage());
        }
    }

    @Transactional
    public void placeWithCoupon(String orderNumber) {
        em.persist(new Order(orderNumber));
        try {
            coupons.redeem(orderNumber, "DIWALI50");
        } catch (RuntimeException e) {
            System.out.println(">>   caught: " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
    }
}

@Service
class CouponService {
    private final JdbcClient jdbc;
    CouponService(JdbcClient jdbc) { this.jdbc = jdbc; }

    @Transactional(propagation = Propagation.NESTED)   // a savepoint inside the caller's transaction
    public void redeem(String orderNumber, String code) {
        jdbc.sql("insert into coupon_redemption (order_number, code) values (?, ?)").params(orderNumber, code).update();
        throw new IllegalStateException("coupon " + code + " already used by this customer");
    }
}

@Component
class Notifications {
    @TransactionalEventListener   // phase = AFTER_COMMIT by default
    void sendSms(OrderConfirmed event) {
        System.out.println(">>   AFTER_COMMIT listener: SMS to " + event.customer() + ", " + event.orderNumber() + " confirmed");
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_ROLLBACK)
    void onRollback(OrderConfirmed event) {
        System.out.println(">>   AFTER_ROLLBACK listener: no SMS for " + event.orderNumber());
    }
}
