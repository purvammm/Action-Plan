package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.sql.DataSource;

import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.RepetitionInfo;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.client.EntityExchangeResult;
import org.springframework.test.web.servlet.client.RestTestClient;

/**
 * The acceptance test for concurrent edits: a packer marks Ananya's order PACKED while a support
 * agent cancels it, both starting from version 0, over real HTTP. Exactly one may win.
 *
 * <p>The overlap is forced: a supervisor transaction holds the order row with FOR UPDATE until both
 * requests have read version 0 and are waiting in PostgreSQL to write it (counted in
 * pg_stat_activity). Then the row is released and the two UPDATEs run one after the other.
 */
@OrderTest
class OrderVersionRaceTest {

    record Answer(String change, int status, String contentType, String body) {
    }

    @Autowired
    RestTestClient http;

    @Autowired
    DataSource dataSource;

    @Autowired
    JdbcClient jdbc;

    @Autowired
    DiwaliOrders diwali;

    @RepeatedTest(value = 5, name = "race {currentRepetition} of {totalRepetitions}")
    void twoConcurrentUpdatesHaveExactlyOneWinner(RepetitionInfo repetition) throws Exception {
        String order = diwali.oneOrder();
        int queued;
        List<Answer> answers;
        try (ExecutorService threads = Executors.newVirtualThreadPerTaskExecutor()) {
            Future<Answer> packer;
            Future<Answer> support;
            Connection supervisor = dataSource.getConnection();
            try {
                supervisor.setAutoCommit(false);
                holdTheRow(supervisor, order);
                packer = threads.submit(() -> patch(order, "PACKED", 0));
                support = threads.submit(() -> patch(order, "CANCELLED", 0));
                queued = awaitWaiters(supervisor, 2, Duration.ofSeconds(10));
            } finally {
                supervisor.rollback();   // release the row first, so the requests can finish
                supervisor.close();
            }
            answers = List.of(packer.get(30, TimeUnit.SECONDS), support.get(30, TimeUnit.SECONDS));
        }

        record Row(String status, long version) {
        }
        Row row = jdbc.sql("select status, version from orders where order_number = :n")
                .param("n", order).query(Row.class).single();
        String statuses = answers.stream().map(a -> String.valueOf(a.status())).sorted().reduce((a, b) -> a + "+" + b).orElse("");
        List<String> succeeded = answers.stream().filter(a -> a.status() == 200).map(Answer::change).toList();
        String winner = succeeded.size() == 1 ? succeeded.getFirst() : succeeded.isEmpty() ? "none" : "both";
        System.out.printf(">> race %d: %d requests waited on the row; answers %s; winner %s; row now %s, version %d%n",
                repetition.getCurrentRepetition(), queued, statuses, winner, row.status(), row.version());
        LabReport.append("races.csv", "run,queued,statuses,winner,final_status,final_version",
                String.join(",", String.valueOf(repetition.getCurrentRepetition()), String.valueOf(queued), statuses,
                        winner, row.status(), String.valueOf(row.version())));

        assertThat(queued).as("requests waiting in PostgreSQL to update the held row").isEqualTo(2);
        assertThat(answers).extracting(Answer::status).as("HTTP statuses of the two updates").containsExactlyInAnyOrder(200, 409);
        Answer loser = answers.stream().filter(a -> a.status() != 200).findFirst().orElseThrow();
        assertThat(loser.contentType()).isEqualTo(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        assertThat(loser.body()).contains("\"type\":\"https://api.rasoirush.in/problems/order-version-conflict\"");
        assertThat(row.version()).as("version after one successful update").isEqualTo(1);
        assertThat(row.status()).as("the winner's change is the one stored").isEqualTo(winner);
    }

    private Answer patch(String order, String status, long version) {
        EntityExchangeResult<String> result = http.patch().uri("/orders/{orderNumber}", order)
                .contentType(MediaType.APPLICATION_JSON)
                .body("""
                        {"status": "%s", "version": %d}""".formatted(status, version))
                .exchange()
                .returnResult(String.class);
        MediaType type = result.getResponseHeaders().getContentType();
        return new Answer(status, result.getStatus().value(), type == null ? "" : type.toString(), result.getResponseBody());
    }

    private static void holdTheRow(Connection supervisor, String order) throws SQLException {
        try (PreparedStatement ps = supervisor.prepareStatement("select id from orders where order_number = ? for update")) {
            ps.setString(1, order);
            ps.executeQuery().close();
        }
    }

    /** Polls pg_stat_activity until {@code target} sessions wait on a lock, or the timeout passes. */
    private static int awaitWaiters(Connection supervisor, int target, Duration timeout) throws Exception {
        long deadline = System.nanoTime() + timeout.toNanos();
        int waiting = 0;
        try (Statement st = supervisor.createStatement()) {
            do {
                st.execute("select pg_stat_clear_snapshot()");   // see new waiters inside this transaction
                try (ResultSet rs = st.executeQuery("""
                        select count(*) from pg_stat_activity
                        where datname = current_database() and wait_event_type = 'Lock'""")) {
                    rs.next();
                    waiting = rs.getInt(1);
                }
                if (waiting >= target) {
                    return waiting;
                }
                Thread.sleep(10);
            } while (System.nanoTime() < deadline);
        }
        return waiting;
    }
}
