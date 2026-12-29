package in.rasoirush.order;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

// The same coupon flow in plain JDBC, under JdbcTransactionManager, where NESTED means a savepoint.

@Service
class JdbcCouponService {
    private final JdbcClient jdbc;
    JdbcCouponService(JdbcClient jdbc) { this.jdbc = jdbc; }

    // snippet:nested-jdbc-coupon
    @Transactional(transactionManager = "jdbcTransactionManager", propagation = Propagation.NESTED)
    public void redeem(String orderNumber, String code) {
        Trace.enter("JdbcCouponService.redeem");
        jdbc.sql("insert into coupon_redemption (order_number, code) values (?, ?)").params(orderNumber, code).update();
        Trace.add("do", "insert into coupon_redemption (" + orderNumber + ", " + code + ") with JdbcClient");
        throw Trace.thrown(new IllegalStateException("coupon " + code + " already used by this customer"));
    }
    // end
}

@Service
class JdbcCheckoutService {
    private final JdbcClient jdbc;
    private final JdbcCouponService coupons;
    JdbcCheckoutService(JdbcClient jdbc, JdbcCouponService coupons) { this.jdbc = jdbc; this.coupons = coupons; }

    // snippet:nested-jdbc
    @Transactional(transactionManager = "jdbcTransactionManager")
    public void placeWithCoupon(String orderNumber) {
        Trace.enter("JdbcCheckoutService.placeWithCoupon");
        jdbc.sql("insert into orders (id, order_number, status) values (nextval('orders_seq'), ?, 'PLACED')").param(orderNumber).update();
        Trace.add("do", "insert into orders (" + orderNumber + ", PLACED) with JdbcClient");
        try {
            coupons.redeem(orderNumber, "DIWALI50");
        } catch (RuntimeException e) {
            Trace.add("catch", "caught " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
    }
    // end
}
