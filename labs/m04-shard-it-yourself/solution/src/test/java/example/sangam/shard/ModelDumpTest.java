package example.sangam.shard;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ModelDumpTest {

    @Test
    void printsEveryCaseWithItsParameters() {
        PrintStream original = System.out;
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        try {
            System.setOut(new PrintStream(buf, true, StandardCharsets.UTF_8));
            ModelDump.main(new String[0]);
        } finally {
            System.setOut(original);
        }
        String json = buf.toString(StandardCharsets.UTF_8);
        assertThat(json).startsWith("{").contains("\"ring\"", "\"quorum\"", "\"params\"", "\"moved\"", "\"reads\"");
        assertThat(ModelDump.ringCases()).hasSizeGreaterThanOrEqualTo(4);
        assertThat(ModelDump.quorumCases()).hasSizeGreaterThanOrEqualTo(8);
    }

    @Test
    void jsonEscapesStrings() {
        assertThat(Json.write(Map.of("k", "a \"b\"\n\\"))).isEqualTo("{\n  \"k\": \"a \\\"b\\\"\\n\\\\\"\n}");
        assertThat(Json.write(List.of(1, 2.5, 3.0, true))).isEqualTo("[1, 2.5, 3, true]");
    }
}
