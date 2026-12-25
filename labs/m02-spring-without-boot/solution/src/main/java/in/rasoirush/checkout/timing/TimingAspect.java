package in.rasoirush.checkout.timing;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;

/** Counts and times every call to a @Timed method that passes through a proxy. */
@Aspect
@Component
public class TimingAspect {

    private final MethodTimings timings;

    public TimingAspect(MethodTimings timings) {
        this.timings = timings;
    }

    @Around("@annotation(in.rasoirush.checkout.timing.Timed)")
    public Object time(ProceedingJoinPoint call) throws Throwable {
        // STEP 4: time the call and record it, even when the method throws; return its result
        String method = call.getTarget().getClass().getSimpleName() + "." + call.getSignature().getName();
        long start = System.nanoTime();
        boolean failed = true;
        try {
            Object result = call.proceed();
            failed = false;
            return result;
        } finally {
            timings.record(method, System.nanoTime() - start, failed);
        }
    }
}
