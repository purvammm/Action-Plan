package in.rasoirush.checkout;

// Not a @Component: the demo registers it by hand to show an ambiguous dependency.
public class ReceiptPrinter {

    private final PaymentGateway gateway;

    public ReceiptPrinter(PaymentGateway gateway) {   // no qualifier, no matching bean name
        this.gateway = gateway;
    }
}
