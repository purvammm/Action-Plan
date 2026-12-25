package in.rasoirush.validation;

import java.util.Comparator;
import java.util.List;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import in.rasoirush.validation.Requests.Address;
import in.rasoirush.validation.Requests.OnCreate;
import in.rasoirush.validation.Requests.OnUpdate;
import in.rasoirush.validation.Requests.OrderLine;
import in.rasoirush.validation.Requests.PlaceOrder;
import in.rasoirush.validation.Requests.ProductForm;
import in.rasoirush.validation.Requests.RegisterSupplier;

@SpringBootApplication
public class ValidationDemo implements CommandLineRunner {

    private final Validator validator;   // Boot's LocalValidatorFactoryBean (Hibernate Validator)

    ValidationDemo(Validator validator) {
        this.validator = validator;
    }

    public static void main(String[] args) {
        SpringApplication.run(ValidationDemo.class, args);
    }

    @Override
    public void run(String... args) {
        report("Ananya's order", new PlaceOrder(
                new Address("Flat 4, Sus Road", "Pune", "411045"),
                List.of(new OrderLine("RR-SKU-0042", 2)), List.of("Ring the bell")));
        report("broken order", new PlaceOrder(
                new Address("", "Pune", "041104"),
                List.of(new OrderLine("RR-SKU-0042", 2), new OrderLine("milk", 0)),
                List.of("Ring the bell", " ")));
        report("supplier, valid GSTIN", new RegisterSupplier("Mulshi Dairy Farms", "27AABFM2027Q1Z3"));
        report("supplier, one character changed", new RegisterSupplier("Mulshi Dairy Farms", "27AABFM2027Q1Z4"));
        report("supplier, bad format", new RegisterSupplier("Mulshi Dairy Farms", "27-AABFM-2027"));
        report("product form, OnCreate", new ProductForm(42L, "Toned milk 500 ml"), OnCreate.class);
        report("product form, OnUpdate", new ProductForm(null, "Toned milk 500 ml"), OnUpdate.class);
        report("product form, Default group", new ProductForm(null, ""));
    }

    private void report(String label, Object request, Class<?>... groups) {
        List<String> lines = validator.validate(request, groups).stream()
                .sorted(Comparator.comparing((ConstraintViolation<Object> v) -> v.getPropertyPath().toString()))
                .map(v -> "    " + v.getPropertyPath() + ": " + v.getMessage())
                .toList();
        System.out.println(label + ": " + (lines.isEmpty() ? "valid" : lines.size() + " violation(s)"));
        lines.forEach(System.out::println);
    }
}
