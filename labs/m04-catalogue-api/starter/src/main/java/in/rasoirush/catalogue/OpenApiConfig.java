package in.rasoirush.catalogue;

import java.lang.reflect.Method;
import java.util.List;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.parameters.Parameter;
import org.springdoc.core.models.GroupedOpenApi;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.web.accept.SemanticApiVersionParser;
import org.springframework.web.bind.annotation.RequestMapping;

/**
 * One OpenAPI document per API version, /v3/api-docs/v1 and /v3/api-docs/v2 (lesson 4.7). Each
 * keeps the mappings that serve its version: an exact "2.0", or a baseline such as "1.0+".
 */
@Configuration(proxyBeanMethods = false)
class OpenApiConfig {

    static final String VERSION_HEADER = "API-Version";
    private static final SemanticApiVersionParser PARSER = new SemanticApiVersionParser();

    @Bean
    GroupedOpenApi v1() {
        return documentFor("v1", "1.0", "This document describes version 1.0, which answers when a request sends no "
                + "API-Version header. Version 1.0 is deprecated: responses carry Deprecation and Sunset headers, and "
                + "it will be removed on 1 July 2027. Move to 2.0, which only adds fields.");
    }

    @Bean
    GroupedOpenApi v2() {
        return documentFor("v2", "2.0", "This document describes version 2.0: send API-Version: 2.0 with every "
                + "request. It keeps every field of 1.0 with its type and adds pack size and MRP.");
    }

    private static GroupedOpenApi documentFor(String group, String version, String note) {
        return GroupedOpenApi.builder()
                .group(group)
                .pathsToMatch("/products", "/products/**")
                .addOpenApiMethodFilter((method) -> serves(method, version))
                .addOpenApiCustomizer((openApi) -> describe(openApi, version, note))
                .build();
    }

    /**
     * Sets the document's version and describes the version header once, the same way in every
     * document: it is how the server selects a version, not part of one version's contract. springdoc
     * would otherwise list only the version a mapping declares, "1.0" even for a "1.0+" baseline.
     */
    private static void describe(OpenAPI openApi, String version, String note) {
        Info info = openApi.getInfo();
        openApi.setInfo(new Info().title(info.getTitle()).version(version)
                .description(info.getDescription() + " " + note).contact(info.getContact()));
        openApi.getPaths().values().forEach((path) -> path.readOperations().forEach((operation) -> {
            List<Parameter> parameters = operation.getParameters();
            if (parameters == null) {
                return;
            }
            parameters.stream().filter((p) -> VERSION_HEADER.equals(p.getName()) && "header".equals(p.getIn()))
                    .forEach((p) -> p.required(false)
                            .description("The API version: 1.0 (the default, deprecated) or 2.0")
                            .schema(new StringSchema()._enum(List.of("1.0", "2.0"))._default("1.0")));
        }));
    }

    /** Whether a handler method answers requests for this version. */
    static boolean serves(Method method, String version) {
        RequestMapping mapping = AnnotatedElementUtils.findMergedAnnotation(method, RequestMapping.class);
        if (mapping == null || mapping.version().isEmpty()) {
            return true;
        }
        String declared = mapping.version();
        if (declared.endsWith("+")) {
            String baseline = declared.substring(0, declared.length() - 1);
            return PARSER.parseVersion(version).compareTo(PARSER.parseVersion(baseline)) >= 0;
        }
        return PARSER.parseVersion(version).compareTo(PARSER.parseVersion(declared)) == 0;
    }
}
