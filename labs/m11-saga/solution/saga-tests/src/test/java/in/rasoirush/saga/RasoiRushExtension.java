package in.rasoirush.saga;

import org.junit.jupiter.api.extension.ExtensionContext;
import org.junit.jupiter.api.extension.ParameterContext;
import org.junit.jupiter.api.extension.ParameterResolver;

/** Starts the system once for all test classes of the run, and stops it at the end. */
class RasoiRushExtension implements ParameterResolver {

    @Override
    public boolean supportsParameter(ParameterContext parameter, ExtensionContext context) {
        return parameter.getParameter().getType() == RasoiRush.class;
    }

    @Override
    public Object resolveParameter(ParameterContext parameter, ExtensionContext context) {
        return context.getRoot().getStore(ExtensionContext.Namespace.GLOBAL)
                .computeIfAbsent(RasoiRush.class, key -> {
                    try {
                        return RasoiRush.start();
                    } catch (Exception e) {
                        throw new IllegalStateException("could not start the three services", e);
                    }
                }, RasoiRush.class);
    }
}
