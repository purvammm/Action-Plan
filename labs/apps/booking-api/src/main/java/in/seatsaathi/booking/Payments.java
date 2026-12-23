package in.seatsaathi.booking;

/**
 * Takes the money for a booking. With {@code PAYMENT_ADAPTER_URL} set, booking-api calls
 * payment-adapter ({@link PaymentAdapterClient}); without it (lab03's Compose file) there is no
 * payment step and bookings record {@code paymentStatus: SKIPPED}.
 */
interface Payments {

    Payments NONE = (bookingId, amountInr, customer) -> Payment.SKIPPED;

    /** Throws {@link BookingProblem} when the payment is declined or cannot be made. */
    Payment charge(String bookingId, int amountInr, String customer);

    record Payment(String status, String reference) {

        static final Payment SKIPPED = new Payment("SKIPPED", null);

        static Payment paid(String reference) {
            return new Payment("PAID", reference);
        }
    }
}
