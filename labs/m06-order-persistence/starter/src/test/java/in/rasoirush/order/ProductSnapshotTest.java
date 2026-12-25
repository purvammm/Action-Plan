package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

import jakarta.persistence.EntityManager;

/** Why each line keeps a snapshot: a later price change must not rewrite what the customer paid. */
@OrderTest
class ProductSnapshotTest {

    @Autowired
    DiwaliOrders diwali;

    @Autowired
    OrderQueries queries;

    @Autowired
    TransactionTemplate tx;

    @Autowired
    EntityManager em;

    @Test
    void aPriceChangeKeepsThePaidPriceAndShowsTodaysPrice() {
        String order = diwali.oneOrder();
        tx.executeWithoutResult(status -> em.find(Product.class, "RR-SKU-0042").changePrice(Money.inr("32.00")));

        OrderSummary.Line milk = queries.detail(order).lines().getFirst();

        assertThat(milk.name()).isEqualTo("Toned milk 500 ml");
        assertThat(milk.paid()).isEqualByComparingTo("30.00");
        assertThat(milk.priceNow()).isEqualByComparingTo("32.00");
    }
}
