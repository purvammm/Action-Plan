# Rail Saathi booking module

A small part of the booking service of Rail Saathi, a fictional Indian railway network. It
books seats on trains, keeps a waitlist per class, cancels tickets and promotes waiting
passengers, and works out fares. It is plain Java 21 with no libraries, so you can build it
with `javac` and run it with `java`.

This is the project for the M28 codebase round of the course "DSA Mastery in Java". The
three tasks (fix a bug, add a feature, make it faster) are on the app's Codebase round page.

## Build and run

From this folder, in WSL, Linux or macOS:

```bash
javac -d out $(find src test -name '*.java')     # compile everything into out/
java -cp out railsaathi.TestRunner               # run every test
java -cp out railsaathi.TestRunner GroupBooking  # run only the tests whose name contains GroupBooking
java -cp out railsaathi.Timing                   # time a busy day (task 3)
```

Compile again after every change. `TestRunner` prints PASS or FAIL for each test, then a
summary, and exits with status 1 if anything failed.

## Where things are

| Package | What it holds |
|---|---|
| `railsaathi.network` | `Station` and `Train` (a train's stops in running order, with distances) |
| `railsaathi.fares` | `TravelClass` (sleeper, 3A, 2A) and `FareCalculator` |
| `railsaathi.seats` | `SeatMap`: which seat of one class is sold on which stretch of the route |
| `railsaathi.booking` | `Passenger`, `Booking`, `Status`, `Waitlist` and `BookingService`, the entry point |
| `test/railsaathi` | `TestRunner`, the assertions in `Check`, test data in `Fixtures`, the tests, and `Timing` |

## The model

- **Stops and segments.** A train's stops are numbered 0, 1, 2, ... from its origin. Segment
  `s` is the track from stop `s` to stop `s + 1`. A journey from stop `from` to stop `to`
  uses segments `from` to `to - 1`: the passenger gets off at `to`, so a passenger who
  boards at `to` can have the same seat.
- **Seats.** Each class on a train has a `SeatMap`. Seats are numbered from 0 inside the
  program and printed as coach and berth: `S1-07` is berth 7 of the first sleeper coach
  (3A coaches start with `B`, 2A coaches with `A`).
- **Booking.** A booking gets the lowest-numbered seat of its class that is free for the
  whole journey. If there is none, it joins the end of that class's waitlist.
- **Cancelling.** A confirmed booking's seat is freed, then the class's waitlist is scanned in
  order and every waiting passenger whose whole journey now fits in that seat is confirmed
  in it. A waitlisted booking simply leaves the waitlist. A booking can be cancelled once.
- **PNRs** are issued in order: `RS0000001`, `RS0000002`, ... A refused request uses no PNR.
- **Bookings never change.** `Booking` is a record. A new status means a new `Booking`
  with the same PNR, which replaces the old one in `BookingService`.

## Conventions

- Money is in paise (100 paise = 1 rupee) and kept in a `long`.
- Bad input throws `IllegalArgumentException`; an operation that the current state does not
  allow, such as a second cancellation, throws `IllegalStateException`.
- Tests use only the public API.
