package in.seatsaathi.booking;

/**
 * The body of {@code POST /api/bookings}:
 * {@code {"route":"BLR-PNQ","date":"2027-03-14","seat":"L12","customer":"Kavya"}}.
 * Fields arrive as plain strings and are checked by {@link SeatRequest#from(BookingRequest)}.
 */
public record BookingRequest(String route, String date, String seat, String customer) {
}
