package in.rasoirush.payment;

import java.math.BigDecimal;

import org.springframework.aop.framework.AopProxyUtils;
import org.springframework.aop.support.AopUtils;
import org.springframework.beans.BeansException;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.EnableAspectJAutoProxy;

public class ProxyTypesApp {

    @Configuration
    @EnableAspectJAutoProxy                          // proxyTargetClass = false: the Framework default
    static class InterfaceProxies {}

    @Configuration
    @EnableAspectJAutoProxy(proxyTargetClass = true) // what Boot does unless spring.aop.proxy-target-class=false
    static class ClassProxies {}

    public static void main(String[] args) {
        System.out.println("== proxyTargetClass = false");
        try (var ctx = start(InterfaceProxies.class)) {
            describe(ctx, "paySetuGateway");
            describe(ctx, "cashOnDeliveryGateway");
            describe(ctx, "riderPayouts");
            System.out.println(ctx.getBean("paySetuGateway", PaymentGateway.class).charge("RR-PNQ-2027-000123", new BigDecimal("30.00")));
            try {
                ctx.getBean(PaySetuGateway.class);
            } catch (BeansException e) {
                System.out.println("getBean(PaySetuGateway.class) -> " + e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        }
        System.out.println("== proxyTargetClass = true");
        try (var ctx = start(ClassProxies.class)) {
            describe(ctx, "paySetuGateway");
            PaySetuGateway gateway = ctx.getBean(PaySetuGateway.class);
            System.out.println(gateway.charge("RR-PNQ-2027-000123", new BigDecimal("30.00")));
            System.out.println("merchantId() on the proxy:  " + gateway.merchantId());
            PaySetuGateway target = (PaySetuGateway) AopProxyUtils.getSingletonTarget(gateway);
            System.out.println("merchantId() on the target: " + target.merchantId());
        }
    }

    static AnnotationConfigApplicationContext start(Class<?> config) {
        var ctx = new AnnotationConfigApplicationContext();
        ctx.register(config, AuditAspect.class);
        ctx.registerBean("paySetuGateway", PaySetuGateway.class);
        ctx.registerBean("cashOnDeliveryGateway", CashOnDeliveryGateway.class);
        ctx.registerBean("riderPayouts", RiderPayouts.class);
        ctx.refresh();
        return ctx;
    }

    static void describe(ApplicationContext ctx, String name) {
        Object bean = ctx.getBean(name);
        System.out.printf("%-22s %-38s JDK proxy=%-5s CGLIB proxy=%s%n", name, bean.getClass().getSimpleName(),
                AopUtils.isJdkDynamicProxy(bean), AopUtils.isCglibProxy(bean));
    }
}
