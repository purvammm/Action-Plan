package in.seatsaathi.booking;

import java.time.Clock;
import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.micrometer.core.instrument.MeterRegistry;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(BookingConfig.BookingProperties.class)
class BookingConfig {

    private static final Logger log = LoggerFactory.getLogger(BookingConfig.class);

    /**
     * @param holdTtl           how long a seat hold lives in Valkey
     * @param paymentAdapterUrl {@code PAYMENT_ADAPTER_URL}, for example http://payment-adapter:8080; empty = no payment step
     * @param notifierUrl       {@code NOTIFIER_URL}, for example http://notifier:8080; empty = no SMS or email
     * @param callTimeout       read timeout for calls to payment-adapter and notifier
     */
    @ConfigurationProperties("seatsaathi")
    record BookingProperties(
            @DefaultValue("300s") Duration holdTtl,
            @DefaultValue("") String paymentAdapterUrl,
            @DefaultValue("") String notifierUrl,
            @DefaultValue("5s") Duration callTimeout) {
    }

    @Bean
    Payments payments(BookingProperties props) {
        if (props.paymentAdapterUrl().isBlank()) {
            log.info("Payments: none (PAYMENT_ADAPTER_URL is not set); bookings are confirmed without payment");
            return Payments.NONE;
        }
        log.info("Payments: payment-adapter at {}", props.paymentAdapterUrl());
        return new PaymentAdapterClient(props.paymentAdapterUrl(), props.callTimeout());
    }

    @Bean
    Notifications notifications(BookingProperties props) {
        if (props.notifierUrl().isBlank()) {
            log.info("Notifications: none (NOTIFIER_URL is not set)");
            return Notifications.NONE;
        }
        log.info("Notifications: notifier at {}", props.notifierUrl());
        return new NotifierClient(props.notifierUrl(), props.callTimeout());
    }

    @Bean
    BookingService bookingService(Bookings bookings, SeatHolds holds, Payments payments, Notifications notifications,
            BookingProperties props, MeterRegistry meters) {
        return new BookingService(bookings, holds, payments, notifications, props.holdTtl(), Clock.systemUTC(), meters);
    }
}
