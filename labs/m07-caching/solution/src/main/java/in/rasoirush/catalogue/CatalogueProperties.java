package in.rasoirush.catalogue;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Settings under rasoi.catalogue.*.
 *
 * @param pageCache whether product pages are read through the Redis cache; false sends every read
 *        to PostgreSQL, which is how verify.sh measures "before" with the same jar, and a kill switch
 */
@ConfigurationProperties("rasoi.catalogue")
public record CatalogueProperties(@DefaultValue("true") boolean pageCache) {
}
