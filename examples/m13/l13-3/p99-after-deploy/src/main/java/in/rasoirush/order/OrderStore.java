package in.rasoirush.order;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
class OrderStore {

    private final JdbcClient jdbc;

    OrderStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public String insertPending(String customer, long amountPaise) {
        return jdbc.sql("""
                insert into customer_order (order_no, customer, amount_paise, status)
                values ('RR-PNQ-2027-' || lpad(nextval('order_no_seq')::text, 6, '0'), :customer, :amount, 'PENDING')
                returning order_no""")
                .param("customer", customer).param("amount", amountPaise).query(String.class).single();
    }

    @Transactional
    public void markPaid(String orderNo, String paymentRef) {
        jdbc.sql("update customer_order set status = 'PAID', payment_ref = :ref where order_no = :orderNo")
                .param("ref", paymentRef).param("orderNo", orderNo).update();
    }
}
