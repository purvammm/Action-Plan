package in.rasoirush.order;

import java.util.List;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.LazyInitializationException;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionEvaluationReport;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.UnexpectedRollbackException;
import org.springframework.transaction.support.TransactionTemplate;

/** Proves the Spring and JPA claims that the drill answers in lesson 13.2 rely on. */
@Component
class Claims implements CommandLineRunner {

    private final OrderService service;
    private final OrderRepository orders;
    private final AuditRepository audits;
    private final EntityManager em;
    private final TransactionTemplate tx;
    private final Statistics stats;
    private final ConfigurableApplicationContext context;

    Claims(OrderService service, OrderRepository orders, AuditRepository audits, EntityManager em,
           PlatformTransactionManager tm, EntityManagerFactory emf, ConfigurableApplicationContext context) {
        this.service = service;
        this.orders = orders;
        this.audits = audits;
        this.em = em;
        this.tx = new TransactionTemplate(tm);
        this.stats = emf.unwrap(SessionFactory.class).getStatistics();
        this.context = context;
    }

    @Override
    public void run(String... args) throws Exception {
        // Q8, proxies and self-invocation
        System.out.println("Q8   OrderService bean class: " + service.getClass().getSimpleName());
        System.out.println("Q8   this.innerRequiresNew() runs in: " + service.selfCall() + " (the caller's transaction)");
        System.out.println("Q8   auditService.record() runs in: " + service.callOtherBean() + " (a new transaction)");

        // Q9, rollback rules and propagation
        try {
            service.placeThenCheckedFailure("RR-PNQ-2027-000201");
        } catch (Exception expected) {
        }
        System.out.println("Q9   checked exception: rows for 000201 = " + orders.countByOrderNo("RR-PNQ-2027-000201") + " (committed)");
        try {
            service.placeThenUncheckedFailure("RR-PNQ-2027-000202");
        } catch (IllegalStateException expected) {
        }
        System.out.println("Q9   RuntimeException: rows for 000202 = " + orders.countByOrderNo("RR-PNQ-2027-000202")
                + ", REQUIRES_NEW audit rows = " + audits.countByMessage("payment failed for RR-PNQ-2027-000202"));
        try {
            service.placeAndSwallowParticipantFailure("RR-PNQ-2027-000203");
        } catch (UnexpectedRollbackException e) {
            System.out.println("Q9   caught a REQUIRED participant's exception: " + e.getClass().getSimpleName()
                    + ", rows for 000203 = " + orders.countByOrderNo("RR-PNQ-2027-000203"));
        }

        // Q29, the persistence context: identity, first-level cache, dirty checking
        Long id = tx.execute(s -> orders.save(new CustomerOrder("RR-PNQ-2027-000123").addLine("RR-SKU-0042", 2)).id);
        stats.clear();
        boolean same = Boolean.TRUE.equals(tx.execute(s -> em.find(CustomerOrder.class, id) == em.find(CustomerOrder.class, id)));
        System.out.println("Q29  find() twice in one transaction: same object = " + same + ", statements = " + stats.getPrepareStatementCount());
        stats.clear();
        tx.executeWithoutResult(s -> em.find(CustomerOrder.class, id).status = "PACKED");
        System.out.println("Q29  status changed, save() never called: entity updates at commit = " + stats.getEntityUpdateCount());

        // Q10, N+1 and one fix
        tx.executeWithoutResult(s -> {
            for (int i = 1; i <= 9; i++) {
                orders.save(new CustomerOrder("RR-PNQ-2027-00030" + i).addLine("RR-SKU-0042", 1).addLine("RR-SKU-0311", 1));
            }
        });
        stats.clear();
        tx.executeWithoutResult(s -> orders.findAll().forEach(o -> o.lines.size()));
        long lazy = stats.getPrepareStatementCount();
        stats.clear();
        tx.executeWithoutResult(s -> orders.findAllWithLines().forEach(o -> o.lines.size()));
        long joined = stats.getPrepareStatementCount();
        System.out.println("Q10  " + orders.count() + " orders, then each order's lines: " + lazy + " statements; with join fetch: " + joined);

        // Q11, lazy loading outside the transaction
        CustomerOrder detached = orders.findById(id).orElseThrow();
        try {
            detached.lines.size();
        } catch (LazyInitializationException e) {
            System.out.println("Q11  lines read after the transaction ended: " + e.getClass().getSimpleName());
        }

        // Q12, optimistic locking with @Version
        CustomerOrder first = orders.findById(id).orElseThrow();
        CustomerOrder second = orders.findById(id).orElseThrow();
        System.out.println("Q12  two editors both load version " + first.version + " (" + (first.version == second.version) + ")");
        first.status = "OUT_FOR_DELIVERY";
        orders.save(first);
        second.status = "CANCELLED";
        try {
            orders.save(second);
        } catch (ObjectOptimisticLockingFailureException e) {
            System.out.println("Q12  the second save: " + e.getClass().getSimpleName() + ", status kept = "
                    + orders.findById(id).orElseThrow().status);
        }

        // Q7, auto-configuration: why Boot created the DataSource
        var report = ConditionEvaluationReport.get(context.getBeanFactory());
        report.getConditionAndOutcomesBySource().forEach((source, outcomes) -> {
            if (source.endsWith(".DataSourceAutoConfiguration$PooledDataSourceConfiguration")) {
                outcomes.stream().map(o -> o.getOutcome().getMessage())
                        .filter(m -> m.startsWith("@ConditionalOnMissingBean"))
                        .forEach(m -> System.out.println("Q7   HikariCP pool configured because " + m));
            }
        });
    }
}
