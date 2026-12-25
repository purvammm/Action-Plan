package in.rasoirush.payment;

import java.math.BigDecimal;

import org.springframework.aop.support.AopUtils;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class BootAopApp {

    public static void main(String[] args) {
        SpringApplication.run(BootAopApp.class, args);
    }

    @Bean
    ApplicationRunner show(PaymentGateway gateway) {
        return args -> {
            System.out.println("PaymentGateway bean: " + gateway.getClass().getSimpleName()
                    + " (JDK proxy=" + AopUtils.isJdkDynamicProxy(gateway) + ", CGLIB proxy=" + AopUtils.isCglibProxy(gateway) + ")");
            System.out.println(gateway.charge("RR-PNQ-2027-000123", new BigDecimal("30.00")));
        };
    }
}
