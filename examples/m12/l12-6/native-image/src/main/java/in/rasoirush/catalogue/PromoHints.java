package in.rasoirush.catalogue;

import org.springframework.aot.hint.MemberCategory;
import org.springframework.aot.hint.RuntimeHints;
import org.springframework.aot.hint.RuntimeHintsRegistrar;

import in.rasoirush.catalogue.promo.IplFinal;

/** Tells the native-image build which classes reflection will need. Diwali was forgotten. */
class PromoHints implements RuntimeHintsRegistrar {
    @Override
    public void registerHints(RuntimeHints hints, ClassLoader classLoader) {
        hints.reflection().registerType(IplFinal.class, MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS);
    }
}
