package in.rasoirush.checkout;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import in.rasoirush.checkout.order.OrderImporter;
import in.rasoirush.checkout.order.OrderNotifications;
import in.rasoirush.checkout.order.OrderService;
import in.rasoirush.checkout.payment.PaySetuClient;
import in.rasoirush.checkout.timing.MethodTimings;

import org.junit.jupiter.api.Test;
import org.springframework.aop.support.AopUtils;
import org.springframework.beans.factory.NoSuchBeanDefinitionException;

/** Which beans are proxies, and of which kind. Only beans with @Timed methods get one. */
class ProxyTest {

    @Test
    void orderServiceIsACglibSubclass() {
        try (var context = Contexts.start("dev")) {
            OrderService orders = context.getBean(OrderService.class);
            assertThat(AopUtils.isAopProxy(orders)).isTrue();
            assertThat(AopUtils.isCglibProxy(orders)).isTrue();
            assertThat(orders.getClass().getSimpleName()).startsWith("OrderService$$SpringCGLIB$$");
        }
    }

    @Test
    void paySetuClientIsAJdkProxyThatOnlyImplementsTheInterface() throws ClassNotFoundException {
        try (var context = Contexts.start("dev")) {
            PaySetuClient paySetu = context.getBean(PaySetuClient.class);
            assertThat(AopUtils.isJdkDynamicProxy(paySetu)).isTrue();
            // the proxy is a PaySetuClient, but not a FakePaySetuClient
            Class<?> fake = Class.forName("in.rasoirush.checkout.payment.FakePaySetuClient");
            assertThatThrownBy(() -> context.getBean(fake)).isInstanceOf(NoSuchBeanDefinitionException.class);
        }
    }

    @Test
    void beansWithoutTimedMethodsAreNotProxied() {
        try (var context = Contexts.start("dev")) {
            assertThat(AopUtils.isAopProxy(context.getBean(OrderImporter.class))).isFalse();
            assertThat(AopUtils.isAopProxy(context.getBean(OrderNotifications.class))).isFalse();
            assertThat(AopUtils.isAopProxy(context.getBean(MethodTimings.class))).isFalse();
        }
    }
}
