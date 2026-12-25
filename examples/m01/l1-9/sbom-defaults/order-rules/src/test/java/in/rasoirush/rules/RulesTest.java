package in.rasoirush.rules;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;
class RulesTest { @Test void normalisesSku() { assertEquals("RR-SKU-0042", Rules.normalise(" rr-sku-0042 ")); } }
