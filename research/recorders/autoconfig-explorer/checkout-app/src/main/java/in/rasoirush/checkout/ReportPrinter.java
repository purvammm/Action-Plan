package in.rasoirush.checkout;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import org.springframework.boot.SpringBootVersion;
import org.springframework.boot.autoconfigure.condition.ConditionEvaluationReport;
import org.springframework.boot.autoconfigure.condition.ConditionEvaluationReport.ConditionAndOutcome;
import org.springframework.boot.autoconfigure.condition.ConditionEvaluationReport.ConditionAndOutcomes;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.util.ClassUtils;
import org.springframework.util.StringUtils;

/**
 * Prints one line, "REPORT {json}", with the entries of the condition evaluation report that the
 * simulator shows. Each condition line is formatted exactly as the --debug report prints it:
 * "message (ConditionClass)". No JSON library, because Jackson itself is a classpath toggle.
 */
final class ReportPrinter {

    /** Report entries whose short name starts with one of these. */
    private static final List<String> SHOWN = List.of("JacksonAutoConfiguration", "PaySetuAutoConfiguration");

    private ReportPrinter() {}

    static void print(ConfigurableApplicationContext context, String client) {
        ConditionEvaluationReport report = ConditionEvaluationReport.get(context.getBeanFactory());
        int positive = 0;
        int negative = 0;
        List<String> entries = new ArrayList<>();
        for (Map.Entry<String, ConditionAndOutcomes> e : report.getConditionAndOutcomesBySource().entrySet()) {
            if (e.getValue().isFullMatch()) positive++;
            else negative++;
            String name = ClassUtils.getShortName(e.getKey());
            if (SHOWN.stream().noneMatch(name::startsWith)) continue;
            List<String> matched = new ArrayList<>();
            List<String> failed = new ArrayList<>();
            for (ConditionAndOutcome c : e.getValue()) {
                String message = c.getOutcome().getMessage();
                String line = (StringUtils.hasLength(message) ? message : c.getOutcome().isMatch() ? "matched" : "did not match")
                        + " (" + ClassUtils.getShortName(c.getCondition().getClass()) + ")";
                (c.getOutcome().isMatch() ? matched : failed).add(line);
            }
            entries.add("{\"source\":" + str(name) + ",\"match\":" + e.getValue().isFullMatch()
                    + ",\"failed\":" + strs(failed) + ",\"matched\":" + strs(matched) + "}");
        }
        entries.sort(null);
        List<String> exclusions = report.getExclusions().stream().map(ClassUtils::getShortName).sorted().toList();
        String jsonMappers = ClassUtils.isPresent("tools.jackson.databind.json.JsonMapper", null)
                ? String.join(", ", beanNames(context, "tools.jackson.databind.json.JsonMapper")) : "Jackson is not on the classpath";
        String registries = ClassUtils.isPresent("io.micrometer.core.instrument.MeterRegistry", null)
                ? String.join(", ", beanNames(context, "io.micrometer.core.instrument.MeterRegistry")) : "Micrometer is not on the classpath";
        System.out.println("REPORT {"
                + "\"entries\":[" + String.join(",", entries) + "]"
                + ",\"exclusions\":" + strs(exclusions)
                + ",\"counts\":{\"positive\":" + positive + ",\"negative\":" + negative
                + ",\"exclusions\":" + report.getExclusions().size() + ",\"unconditional\":" + report.getUnconditionalClasses().size() + "}"
                + ",\"effects\":{\"paySetuClient\":" + str(client)
                + ",\"paySetuMetrics\":" + str(context.containsBean("paySetuMetrics") ? "paySetuMetrics" : "none")
                + ",\"jsonMapper\":" + str(jsonMappers.isEmpty() ? "none" : jsonMappers)
                + ",\"meterRegistry\":" + str(registries.isEmpty() ? "none" : registries) + "}"
                + ",\"springBoot\":" + str(SpringBootVersion.getVersion())
                + ",\"java\":" + str(System.getProperty("java.vendor.version", System.getProperty("java.version")))
                + "}");
    }

    private static List<String> beanNames(ConfigurableApplicationContext context, String type) {
        Class<?> cls = ClassUtils.resolveClassName(type, null);
        return Arrays.stream(context.getBeanNamesForType(cls)).sorted().toList();
    }

    private static String strs(List<String> values) {
        return "[" + String.join(",", values.stream().map(ReportPrinter::str).toList()) + "]";
    }

    private static String str(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (char ch : s.toCharArray()) {
            switch (ch) {
                case '"' -> b.append("\\\"");
                case '\\' -> b.append("\\\\");
                case '\n' -> b.append("\\n");
                case '\r' -> b.append("\\r");
                case '\t' -> b.append("\\t");
                default -> {
                    if (ch < 0x20) b.append(String.format("\\u%04x", (int) ch));
                    else b.append(ch);
                }
            }
        }
        return b.append('"').toString();
    }
}
