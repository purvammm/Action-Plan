package in.seatsaathi.booking;

import java.net.http.HttpClient;
import java.time.Duration;
import java.time.LocalDate;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Calls notifier's {@code POST /api/notifications} in the background, after the booking is stored. */
final class NotifierClient implements Notifications {

    record Notification(String bookingId, String customer, String route, LocalDate date, String seat, String fare) {
    }

    private static final Logger log = LoggerFactory.getLogger(NotifierClient.class);

    private final RestClient rest;

    NotifierClient(String baseUrl, Duration timeout) {
        var factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(1)).build());
        factory.setReadTimeout(timeout);
        this.rest = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    @Override
    public void bookingConfirmed(Booking booking) {
        Thread.ofVirtual().name("notify-" + booking.id()).start(() -> {
            try {
                rest.post()
                        .uri("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(new Notification(booking.id(), booking.customer(), booking.route(), booking.date(),
                                booking.seat(), booking.fare()))
                        .retrieve()
                        .toBodilessEntity();
            } catch (RestClientException e) {
                log.warn("Booking {} is confirmed, but notifier did not take the SMS and email: {}", booking.id(),
                        e.getMostSpecificCause().getMessage());
            }
        });
    }
}
