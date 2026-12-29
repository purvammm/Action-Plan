package in.rasoirush.catalogue;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * Settings under rasoi.catalogue.* (lesson 3.3). A value out of range stops start-up with a report
 * that names the property and its source, instead of serving wrong pages for an hour.
 *
 * @param pageSize how many products GET /products returns at most
 */
@Validated
@ConfigurationProperties("rasoi.catalogue")
public record CatalogueProperties(@DefaultValue("20") @Min(1) @Max(100) int pageSize) {
}
