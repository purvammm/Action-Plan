package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Comparator;

import jakarta.validation.ConstraintViolationException;

import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.validation.FieldError;
import org.springframework.validation.method.ParameterValidationResult;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;

@WebMvcTest({ OrderController.class, LegacyStoreController.class })
@Import(DeliveryFeeService.class)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class ValidationEntryPointsTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    @Order(1)
    void requestBody() {
        MvcTestResult result = mvc.post().uri("/orders").contentType(MediaType.APPLICATION_JSON).content("""
                {"deliverTo":{"line1":"Flat 4, Sus Road","pinCode":"41104"},
                 "lines":[{"sku":"RR-SKU-0042","quantity":0}]}""").exchange();
        report("POST /orders", result);
        if (result.getMvcResult().getResolvedException() instanceof MethodArgumentNotValidException ex) {
            ex.getBindingResult().getFieldErrors().stream()
                    .sorted(Comparator.comparing(FieldError::getField))
                    .forEach(e -> System.out.println("    field " + e.getField() + " [" + e.getCode() + "] " + e.getDefaultMessage()));
        }
        assertThat(result).hasStatus(400);
    }

    @Test
    @Order(2)
    void handlerParameters() {
        MvcTestResult result = mvc.get().uri("/stores/pnq-baner/slots?days=30").exchange();
        report("GET /stores/pnq-baner/slots?days=30", result);
        if (result.getMvcResult().getResolvedException() instanceof HandlerMethodValidationException ex) {
            for (ParameterValidationResult r : ex.getParameterValidationResults()) {
                r.getResolvableErrors().forEach(e -> System.out.println("    parameter "
                        + r.getMethodParameter().getParameterName() + " " + e.getDefaultMessage()));
            }
        }
        assertThat(result).hasStatus(400);
    }

    @Test
    @Order(3)
    void serviceProxy() {
        MvcTestResult result = mvc.get().uri("/delivery-fee?pinCode=41104").exchange();
        report("GET /delivery-fee?pinCode=41104", result);
        assertThat(result.getUnresolvedException()).hasRootCauseInstanceOf(ConstraintViolationException.class);
    }

    @Test
    @Order(4)
    void validatedOnTheControllerClass() {
        MvcTestResult result = mvc.get().uri("/legacy/stores/pnq-baner/slots").exchange();
        report("GET /legacy/stores/pnq-baner/slots", result);
        assertThat(result.getUnresolvedException()).hasRootCauseInstanceOf(ConstraintViolationException.class);
    }

    private static void report(String request, MvcTestResult result) {
        System.out.println("> " + request);
        Exception unresolved = result.getUnresolvedException();
        if (unresolved != null) {        // no resolver produced a response: it escapes DispatcherServlet
            Throwable root = unresolved;
            while (root.getCause() != null) {
                root = root.getCause();
            }
            System.out.println("< unresolved " + root.getClass().getSimpleName() + ": " + root.getMessage());
            return;
        }
        Exception resolved = result.getMvcResult().getResolvedException();
        System.out.println("< " + result.getResponse().getStatus() + " from "
                + (resolved == null ? "the handler" : resolved.getClass().getSimpleName()));
    }
}
