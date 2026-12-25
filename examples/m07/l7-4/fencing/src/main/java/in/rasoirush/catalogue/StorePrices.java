package in.rasoirush.catalogue;

import java.math.BigDecimal;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class StorePrices {

    private final JdbcClient jdbc;

    StorePrices(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Without fencing: the last writer wins, however late it is. */
    int write(String sku, BigDecimal price) {
        return jdbc.sql("update store_price set price = :price where store = 'PNQ-BANER' and sku = :sku")
                .param("price", price).param("sku", sku).update();
    }

    /** With fencing: the row accepts a write only from a holder with a larger token than any it has seen. */
    int write(String sku, BigDecimal price, long fencingToken) {
        return jdbc.sql("""
                update store_price set price = :price, fencing_token = :token
                 where store = 'PNQ-BANER' and sku = :sku and fencing_token < :token""")
                .param("price", price).param("token", fencingToken).param("sku", sku).update();
    }

    String show(String sku) {
        return jdbc.sql("select price || ' (fencing_token ' || fencing_token || ')' from store_price where sku = :sku")
                .param("sku", sku).query(String.class).single();
    }

    void reset(String sku) {
        jdbc.sql("delete from store_price").update();
        jdbc.sql("insert into store_price (store, sku, price) values ('PNQ-BANER', :sku, 25.00)").param("sku", sku).update();
    }
}
