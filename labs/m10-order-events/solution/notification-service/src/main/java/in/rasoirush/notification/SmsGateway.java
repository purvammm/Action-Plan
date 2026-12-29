package in.rasoirush.notification;

// The SMS provider. The event ID goes along as the provider's idempotency key, so a resend after a
// crash between the provider call and the commit does not reach the customer twice.
public interface SmsGateway {

    void send(String phone, String text, String idempotencyKey);
}
