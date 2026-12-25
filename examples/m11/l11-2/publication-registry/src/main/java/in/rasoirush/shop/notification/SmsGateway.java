package in.rasoirush.shop.notification;

import org.springframework.stereotype.Component;

// Stand-in for the SMS provider: the demo switches it off and on
@Component
public class SmsGateway {

    private volatile boolean up = true;

    public void setUp(boolean up) {
        this.up = up;
    }

    void send(String phone, String text) {
        if (!up) {
            throw new IllegalStateException("SMS gateway returned 503");
        }
        if (!phone.matches("\\+91[6-9]\\d{9}")) {
            throw new IllegalArgumentException("invalid phone number " + phone);
        }
    }
}
