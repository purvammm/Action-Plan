package in.rasoirush.notification;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

// Stand-in for the SMS provider in this lab: it logs the masked number instead of sending.
@Component
class LoggingSmsGateway implements SmsGateway {

    private static final Logger log = LoggerFactory.getLogger(LoggingSmsGateway.class);

    @Override
    public void send(String phone, String text, String idempotencyKey) {
        log.debug("SMS to {}******{}: {}", phone.substring(0, 3), phone.substring(phone.length() - 2), text);
    }
}
