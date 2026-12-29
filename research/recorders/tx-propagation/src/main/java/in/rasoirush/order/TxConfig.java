package in.rasoirush.order;

import javax.sql.DataSource;

import jakarta.persistence.EntityManagerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.transaction.autoconfigure.TransactionManagerCustomizers;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.support.JdbcTransactionManager;
import org.springframework.orm.jpa.JpaTransactionManager;

/**
 * Two transaction managers. A second TransactionManager bean makes Boot's auto-configured
 * JpaTransactionManager back off (lesson 3.2), so this class declares the JPA one the way Boot
 * does (with its customizers) and marks it primary. Every scenario except nested-jdbc uses it.
 */
@Configuration(proxyBeanMethods = false)
class TxConfig {

    // snippet:tx-config
    @Bean
    @Primary
    JpaTransactionManager transactionManager(EntityManagerFactory emf, ObjectProvider<TransactionManagerCustomizers> customizers,
            @Value("${demo.nested-allowed:false}") boolean nestedAllowed) {
        JpaTransactionManager tm = new JpaTransactionManager(emf);
        customizers.ifAvailable((c) -> c.customize(tm));
        tm.setNestedTransactionAllowed(nestedAllowed);   // JpaTransactionManager's default is false
        return tm;
    }
    // end

    @Bean
    JdbcTransactionManager jdbcTransactionManager(DataSource dataSource) {
        return new JdbcTransactionManager(dataSource);   // NESTED works here: JDBC savepoints
    }
}
