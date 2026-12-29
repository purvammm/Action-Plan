package in.rasoirush.notification;

public class InvalidPhoneNumberException extends RuntimeException {

    public InvalidPhoneNumberException(String phone) {
        super("not a +91 mobile number: " + phone);
    }
}
