package in.seatsaathi.booking;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Plain JDBC through Spring's {@link JdbcClient}; the schema is in db/migration (Flyway). */
@Repository
class JdbcBookings implements Bookings {

    private static final String COLUMNS =
            "id, status, route, travel_date, seat, customer, amount_inr, payment_status, payment_ref, created_at";

    private final JdbcClient jdbc;

    JdbcBookings(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public long nextNumber() {
        return jdbc.sql("SELECT nextval('booking_number_seq')").query(Long.class).single();
    }

    @Override
    public boolean isBooked(Route route, LocalDate date, String seat) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM bookings WHERE route = ? AND travel_date = ? AND seat = ?)")
                .params(route.code(), date, seat)
                .query(Boolean.class)
                .single();
    }

    @Override
    public void insert(Booking booking) {
        jdbc.sql("INSERT INTO bookings (" + COLUMNS + ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
                .params(booking.id(), booking.status(), booking.route(), booking.date(), booking.seat(),
                        booking.customer(), booking.amountInr(), booking.paymentStatus(), booking.paymentRef(),
                        booking.createdAt())
                .update();
    }

    @Override
    public Optional<Booking> find(String id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM bookings WHERE id = ?")
                .param(id)
                .query(JdbcBookings::toBooking)
                .optional();
    }

    private static Booking toBooking(ResultSet rs, int row) throws SQLException {
        int amount = rs.getInt("amount_inr");
        return new Booking(rs.getString("id"), rs.getString("status"), rs.getString("route"),
                rs.getObject("travel_date", LocalDate.class), rs.getString("seat"), rs.getString("customer"),
                amount, Inr.format(amount), rs.getString("payment_status"), rs.getString("payment_ref"),
                rs.getObject("created_at", OffsetDateTime.class));
    }
}
