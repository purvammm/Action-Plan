package in.rasoirush.payment;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.math.BigDecimal;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.context.annotation.ProxyType;
import org.springframework.context.annotation.Proxyable;

@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
@interface Audited {}

@Aspect
class AuditAspect {
    @Around("@annotation(in.rasoirush.payment.Audited)")    // pointcut: methods carrying @Audited
    Object audit(ProceedingJoinPoint call) throws Throwable {
        System.out.println("   [advice] before " + call.getSignature().toShortString());
        return call.proceed();                              // the next interceptor, then the target
    }
}

class PaySetuGateway implements PaymentGateway {            // implements an interface
    private final String merchantId;

    PaySetuGateway() { this.merchantId = "RR-MERCHANT-PNQ"; }

    @Audited
    public String charge(String orderId, BigDecimal amount) { return "PaySetu charged ₹" + amount + " for " + orderId; }

    public final String merchantId() { return merchantId; }   // final: a CGLIB subclass cannot override it
}

@Proxyable(ProxyType.TARGET_CLASS)                          // Spring 7: a class-based proxy for this bean only
class CashOnDeliveryGateway implements PaymentGateway {
    @Audited
    public String charge(String orderId, BigDecimal amount) { return "Cash on delivery: collect ₹" + amount; }
}

class RiderPayouts {                                        // no interface at all
    @Audited
    public String payout(String riderId, BigDecimal amount) { return "paid " + riderId + " ₹" + amount; }
}
