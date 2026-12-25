package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.groups.Tuple.tuple;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import in.rasoirush.order.StatementLog.Recording;

/** The acceptance test for the order list: 50 orders in 3 SQL statements or fewer. */
@OrderTest
class OrderListQueryCountTest {

    static final int ORDERS = 50;
    static final int STATEMENT_LIMIT = 3;

    @Autowired
    DiwaliOrders diwali;

    @Autowired
    OrderQueries queries;

    @Test
    void listingFiftyOrdersTakesAtMostThreeStatements() {
        diwali.fiftyOrders();

        Recording<List<OrderSummary>> listing = StatementLog.record(() -> queries.latest(ORDERS));

        System.out.printf(">> listing %d orders: %d SQL statement%s: %s%n",
                listing.result().size(), listing.count(), listing.count() == 1 ? "" : "s", listing.breakdown());
        listing.distinct().forEach(sql -> System.out.println(">>   " + sql));
        LabReport.append("listing.csv", "orders,statements,limit",
                listing.result().size() + "," + listing.count() + "," + STATEMENT_LIMIT);
        LabReport.append("listing-breakdown.txt", "# statement shapes of the last listing", listing.breakdown());

        // The page must still be complete: a "fix" that stops loading data is not a fix.
        List<OrderSummary> page = listing.result();
        assertThat(page).hasSize(ORDERS);
        assertThat(page).flatExtracting(OrderSummary::lines).hasSize(123);
        assertThat(page).extracting(OrderSummary::customer).containsOnly("Ananya", "Rohan", "Meera");
        OrderSummary newest = page.getFirst();
        assertThat(newest.orderNumber()).isEqualTo("RR-BLR-2027-000172");
        assertThat(newest.customer()).isEqualTo("Rohan");
        assertThat(newest.total()).isEqualByComparingTo("585.00");
        assertThat(newest.lines()).extracting(OrderSummary.Line::name, OrderSummary.Line::quantity, OrderSummary.Line::priceNow)
                .containsExactly(
                        tuple("Paneer 200 g", 1, new BigDecimal("95.00")),
                        tuple("Whole wheat atta 5 kg", 2, new BigDecimal("245.00")));

        assertThat(listing.count())
                .as("SQL statements to list %d orders, by shape: %s", ORDERS, listing.breakdown())
                .isLessThanOrEqualTo(STATEMENT_LIMIT);
    }
}
