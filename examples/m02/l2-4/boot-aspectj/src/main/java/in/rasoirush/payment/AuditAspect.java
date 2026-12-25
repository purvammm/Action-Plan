package in.rasoirush.payment;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;

@Aspect
@Component          // no @EnableAspectJAutoProxy anywhere: Boot's AopAutoConfiguration adds it
class AuditAspect {
    @Around("@annotation(in.rasoirush.payment.Audited)")
    Object audit(ProceedingJoinPoint call) throws Throwable {
        System.out.println("   [advice] before " + call.getSignature().toShortString());
        return call.proceed();
    }
}
