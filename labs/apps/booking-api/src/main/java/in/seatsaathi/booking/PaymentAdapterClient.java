package in.seatsaathi.booking;

import java.net.http.HttpClient;
import java.time.Duration;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/** Calls payment-adapter's {@code POST /api/payments} with short timeouts. */
final class PaymentAdapterClient implements Payments {

    record PaymentRequest(String bookingId, int amountInr, String customer) {
    }

    record PaymentResponse(String paymentRef, String status, String utr) {
    }

    private final RestClient rest;

    PaymentAdapterClient(String baseUrl, Duration timeout) {
        var factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build());
        factory.setReadTimeout(timeout);
        this.rest = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    @Override
    public Payment charge(String bookingId, int amountInr, String customer) {
        PaymentResponse response;
        try {
            response = rest.post()
                    .uri("/api/payments")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(new PaymentRequest(bookingId, amountInr, customer))
                    .retrieve()
                    .body(PaymentResponse.class);
        } catch (RestClientResponseException e) {
            throw new BookingProblem(HttpStatus.BAD_GATEWAY, "payment_unavailable",
                    "payment-adapter answered HTTP " + e.getStatusCode().value() + "; nothing was charged.");
        } catch (RestClientException e) {
            throw new BookingProblem(HttpStatus.BAD_GATEWAY, "payment_unavailable",
                    "payment-adapter is unreachable (" + e.getMostSpecificCause().getMessage() + "); nothing was charged.");
        }
        if (response == null || !"SUCCESS".equals(response.status())) {
            String status = response == null ? "no answer" : response.status();
            throw new BookingProblem(HttpStatus.PAYMENT_REQUIRED, "payment_declined",
                    "The UPI payment was not completed (" + status + "). The seat was released.");
        }
        return Payment.paid(response.paymentRef());
    }
}
