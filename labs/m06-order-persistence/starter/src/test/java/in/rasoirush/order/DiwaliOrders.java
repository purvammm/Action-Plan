package in.rasoirush.order;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.EntityManager;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Test data, generated in code: the evening rush at three dark stores. Every call starts from an
 * empty database and commits, so the code under test runs in its own transactions, as in production.
 */
class DiwaliOrders {

    static final Instant EVENING = Instant.parse("2027-10-29T13:30:00Z");   // Diwali, 19:00 in India

    record Shopper(String name, String label, String line1, String locality, String city, String pinCode,
                   String storeCode, String cityCode) {
    }

    static final List<Shopper> SHOPPERS = List.of(
            new Shopper("Ananya", "Home", "Flat 12, Sai Residency", "Baner", "Pune", "411045", "PNQ-BANER", "PNQ"),
            new Shopper("Rohan", "Home", "House 7, 27th Main", "HSR Layout", "Bengaluru", "560102", "BLR-HSR", "BLR"),
            new Shopper("Meera", "Home", "Flat 402, Lotus Towers", "Gachibowli", "Hyderabad", "500032", "HYD-GACHI", "HYD"));

    static List<Product> catalogue() {
        return List.of(
                new Product("RR-SKU-0042", "Toned milk 500 ml", Money.inr("30.00")),
                new Product("RR-SKU-0107", "Paneer 200 g", Money.inr("95.00")),
                new Product("RR-SKU-0230", "Brown bread 400 g", Money.inr("45.00")),
                new Product("RR-SKU-0311", "Curd 400 g", Money.inr("38.00")),
                new Product("RR-SKU-0518", "Whole wheat atta 5 kg", Money.inr("245.00")),
                new Product("RR-SKU-0612", "Eggs, pack of 6", Money.inr("54.00")),
                new Product("RR-SKU-0725", "Paneer tikka meal kit", Money.inr("249.00")),
                new Product("RR-SKU-0866", "Basmati rice 1 kg", Money.inr("135.00")));
    }

    private final TransactionTemplate tx;
    private final EntityManager em;
    private final JdbcClient jdbc;

    DiwaliOrders(TransactionTemplate tx, EntityManager em, JdbcClient jdbc) {
        this.tx = tx;
        this.em = em;
        this.jdbc = jdbc;
    }

    /**
     * 50 orders, newest last: order i belongs to shopper i % 3, has (i % 4) + 1 lines (123 lines in
     * all, over the 8 SKUs) and is numbered from RR-PNQ-2027-000123 up.
     */
    List<String> fiftyOrders() {
        return seed(50);
    }

    /** Ananya's order RR-PNQ-2027-000123 alone: one pack of toned milk, version 0. */
    String oneOrder() {
        return seed(1).getFirst();
    }

    private List<String> seed(int count) {
        jdbc.sql("delete from order_line").update();
        jdbc.sql("delete from orders").update();
        jdbc.sql("delete from address").update();
        jdbc.sql("delete from customer").update();
        jdbc.sql("delete from product").update();
        return tx.execute(status -> {
            List<Product> products = catalogue();
            products.forEach(em::persist);
            List<Customer> customers = new ArrayList<>();
            List<Address> addresses = new ArrayList<>();
            for (Shopper s : SHOPPERS) {
                Customer customer = new Customer(s.name());
                em.persist(customer);
                Address address = new Address(customer, s.label(), s.line1(), s.locality(), s.city(), s.pinCode());
                em.persist(address);
                customers.add(customer);
                addresses.add(address);
            }
            List<String> numbers = new ArrayList<>();
            for (int i = 0; i < count; i++) {
                int who = i % SHOPPERS.size();
                Shopper shopper = SHOPPERS.get(who);
                String number = "RR-%s-2027-%06d".formatted(shopper.cityCode(), 123 + i);
                Order order = new Order(number, shopper.storeCode(), customers.get(who), addresses.get(who),
                        EVENING.plus(Duration.ofMinutes(i)));
                for (int k = 0; k <= i % 4; k++) {
                    order.addLine(products.get((i + 3 * k) % products.size()), 1 + k % 2);
                }
                em.persist(order);
                numbers.add(number);
            }
            return numbers;
        });
    }
}
