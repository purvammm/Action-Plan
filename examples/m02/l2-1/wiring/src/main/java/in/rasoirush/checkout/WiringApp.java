package in.rasoirush.checkout;

import java.math.BigDecimal;
import java.util.Arrays;

import org.springframework.beans.BeansException;
import org.springframework.beans.factory.BeanCreationException;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;

@Configuration
@ComponentScan   // scans in.rasoirush.checkout and its sub-packages
public class WiringApp {

    public static void main(String[] args) {
        System.out.println("== 1. component scan of in.rasoirush.checkout");
        try (var ctx = new AnnotationConfigApplicationContext(WiringApp.class)) {
            System.out.println("app beans: " + Arrays.stream(ctx.getBeanDefinitionNames())
                    .filter(n -> !n.startsWith("org.springframework")).toList());
            CheckoutService checkout = ctx.getBean(CheckoutService.class);
            System.out.println(checkout.place("RR-PNQ-2027-000123", new BigDecimal("30.00")));
            System.out.println("payment options: " + checkout.options());
            System.out.println("refunds via: " + ctx.getBean(RefundService.class).gatewayLabel());
        } catch (BeansException e) {
            report(e);
        }
        if (args.length > 0 && args[0].equals("scan-only")) return;

        System.out.println("== 2. ReceiptPrinter(PaymentGateway gateway)");
        try (var ctx = new AnnotationConfigApplicationContext(
                PaySetuGateway.class, CashOnDeliveryGateway.class, ReceiptPrinter.class)) {
            System.out.println("started");
        } catch (BeansException e) {
            report(e);
        }

        System.out.println("== 3. the same classes, cashOnDeliveryGateway marked primary");
        try (var ctx = new AnnotationConfigApplicationContext()) {
            ctx.registerBean(PaySetuGateway.class);
            ctx.registerBean(CashOnDeliveryGateway.class, definition -> definition.setPrimary(true));
            ctx.registerBean(CheckoutService.class);
            ctx.registerBean(RefundService.class);
            ctx.refresh();
            System.out.println("checkout charges via: " + ctx.getBean(CheckoutService.class).gatewayLabel());
            System.out.println("refunds via: " + ctx.getBean(RefundService.class).gatewayLabel());
        }
    }

    private static void report(BeansException e) {
        String bean = e instanceof BeanCreationException b ? "bean '" + b.getBeanName() + "': " : "";
        Throwable root = e.getMostSpecificCause();
        System.out.println(bean + root.getClass().getSimpleName() + ": " + root.getMessage());
    }
}
