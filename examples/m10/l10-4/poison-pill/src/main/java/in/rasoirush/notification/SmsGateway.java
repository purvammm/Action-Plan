package in.rasoirush.notification;

import org.springframework.stereotype.Component;

// Stand-in for the SMS provider: one order hits two 503s, another hits them forever.
@Component
class SmsGateway {

    static class SmsGatewayUnavailableException extends RuntimeException {
        SmsGatewayUnavailableException() { super("SMS provider answered 503"); }
    }

    static class InvalidPhoneNumberException extends RuntimeException {
        InvalidPhoneNumberException(String phone) { super("not a +91 mobile number: " + phone); }
    }

    void send(OrderPlaced event, int attempt) {
        if (event.phone() == null || !event.phone().matches("\\+91\\d{10}")) {
            throw new InvalidPhoneNumberException(event.phone());          // bad data: retrying cannot help
        }
        if (event.orderId().equals("RR-BLR-2027-000124") && attempt < 3) {
            throw new SmsGatewayUnavailableException();                     // transient
        }
        if (event.orderId().equals("RR-PNQ-2027-000126")) {
            throw new SmsGatewayUnavailableException();                     // an outage longer than the retries
        }
    }
}
