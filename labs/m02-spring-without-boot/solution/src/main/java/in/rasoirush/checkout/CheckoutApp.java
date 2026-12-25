package in.rasoirush.checkout;

import in.rasoirush.checkout.order.OrderImporter;
import in.rasoirush.checkout.order.OrderNotifications;
import in.rasoirush.checkout.order.OrderRequest;
import in.rasoirush.checkout.order.OrderService;
import in.rasoirush.checkout.payment.PaySetuClient;
import in.rasoirush.checkout.timing.MethodTimings;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;

import org.springframework.aop.support.AopUtils;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;

/**
 * Starts the context by hand and runs one evening of checkout. Choose the PaySetu client with a profile:
 * java -Dspring.profiles.active=dev -cp "target/classes:$(cat target/classpath.txt)" in.rasoirush.checkout.CheckoutApp
 */
public final class CheckoutApp {

    public static void main(String[] args) {
        try (var context = new AnnotationConfigApplicationContext(CheckoutConfig.class)) {
            System.out.println("active profiles: " + Arrays.toString(context.getEnvironment().getActiveProfiles()));
            describe("orderService", context.getBean(OrderService.class));
            describe("paySetuClient", context.getBean(PaySetuClient.class));
            describe("orderImporter", context.getBean(OrderImporter.class));

            OrderService orders = context.getBean(OrderService.class);
            System.out.println("== Ananya pays for RR-PNQ-2027-000123");
            OrderRequest ananya = new OrderRequest("RR-PNQ-2027-000123", "Ananya", new BigDecimal("187.75"));
            orders.place(ananya);
            System.out.println("== The nightly import of 3 office pantry orders");
            context.getBean(OrderImporter.class).importAll(List.of(
                    new OrderRequest("RR-HYD-2027-000801", "Meera", new BigDecimal("499.00")),
                    new OrderRequest("RR-HYD-2027-000802", "Meera", new BigDecimal("612.50")),
                    new OrderRequest("RR-HYD-2027-000803", "Meera", new BigDecimal("358.25"))));
            System.out.println("== Rohan presses Repeat order on RR-BLR-2027-000456");
            orders.repeat(new OrderRequest("RR-BLR-2027-000456", "Rohan", new BigDecimal("267.75")), "RR-BLR-2027-000457");

            System.out.println("== SMS sent by the OrderPlacedEvent listener");
            for (OrderNotifications.Sms sms : context.getBean(OrderNotifications.class).sent()) {
                System.out.printf("   to %-7s %s (thread %s)%n", sms.to(), sms.text(), sms.thread());
            }
            System.out.println("== Calls the TimingAspect saw");
            MethodTimings timings = context.getBean(MethodTimings.class);
            for (String method : timings.methods()) {
                System.out.printf("   %-28s %d calls, %d failed, %d ms in total%n",
                        method, timings.count(method), timings.failures(method), timings.totalMillis(method));
            }
        }
    }

    private static void describe(String name, Object bean) {
        String kind = AopUtils.isJdkDynamicProxy(bean) ? "JDK proxy" : AopUtils.isCglibProxy(bean) ? "CGLIB proxy" : "not a proxy";
        System.out.printf("%-14s %-34s %-11s target %s%n", name, bean.getClass().getSimpleName(), kind,
                AopUtils.getTargetClass(bean).getSimpleName());
    }
}
