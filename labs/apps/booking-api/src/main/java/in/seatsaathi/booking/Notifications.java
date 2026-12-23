package in.seatsaathi.booking;

/**
 * Tells the customer about a booking. With {@code NOTIFIER_URL} set, booking-api asks notifier
 * to send a (fake) SMS and email ({@link NotifierClient}); without it, nothing is sent. Never
 * fails a booking: a lost SMS is not worth a lost seat.
 */
interface Notifications {

    Notifications NONE = booking -> {
    };

    void bookingConfirmed(Booking booking);
}
