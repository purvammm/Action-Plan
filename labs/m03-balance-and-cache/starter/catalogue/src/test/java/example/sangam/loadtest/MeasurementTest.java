package example.sangam.loadtest;

import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The recorder's arithmetic: percentiles, seeded ids, HAProxy's CSV and the kill timeline. */
class MeasurementTest {

    static Sample at(double sentS, double latencyMs, int status) {
        return new Sample((long) (sentS * 1e9), (long) (latencyMs * 1e6), status, status == 200 ? "app1" : "-", -1);
    }

    @Test
    void nearestRankPercentiles() {
        long[] ms = new long[100];
        for (int i = 0; i < 100; i++) ms[i] = (i + 1) * 1_000_000L;   // 1 ms .. 100 ms
        Percentiles p = new Percentiles(ms);
        assertThat(p.ms(50)).isEqualTo(50.0);
        assertThat(p.ms(95)).isEqualTo(95.0);
        assertThat(p.ms(99)).isEqualTo(99.0);
        assertThat(p.maxMs()).isEqualTo(100.0);
        assertThat(new Percentiles(new long[0]).ms(95)).isZero();
        assertThat(new Percentiles(7_000_000L).ms(1)).isEqualTo(7.0);
    }

    @Test
    void zipfIdsAreSeededAndSkewed() {
        Zipf a = new Zipf(2_000, 1.0, 42), b = new Zipf(2_000, 1.0, 42);
        int[] counts = new int[2_001];
        for (int i = 0; i < 100_000; i++) {
            int id = a.next();
            assertThat(id).isEqualTo(b.next()).isBetween(1, 2_000);
            counts[id]++;
        }
        // P(1) = 1 / H(2000) = 1 / 8.18, about 12.2%; restaurant 2 gets half as many reads.
        assertThat(counts[1] / 100_000.0).isBetween(0.115, 0.13);
        assertThat((double) counts[1] / counts[2]).isBetween(1.8, 2.2);
    }

    @Test
    void readsHaproxyStatsCsv() {
        String csv = """
                # pxname,svname,qcur,qmax,scur,smax,slim,stot,bin,bout,dreq,dresp,ereq,econ,eresp,wretr,wredis,status,weight,check_status,algo,
                fe_catalogue,FRONTEND,,,0,5,4096,120,0,0,0,0,0,,,,,OPEN,,,,
                be_catalogue,app1,0,0,1,3,,40,0,0,,0,,0,0,0,0,UP,1,L7OK,,
                be_catalogue,app2,0,0,0,3,,40,0,0,,0,,0,0,0,0,DOWN,1,L4CON,,
                be_catalogue,app3,0,0,0,3,,40,0,0,,0,,0,0,0,0,UP 1/2,1,L7OK,,
                be_catalogue,BACKEND,0,0,1,6,410,120,0,0,0,0,,0,0,0,0,UP,2,,leastconn,
                be_rr,app1,0,0,0,3,,40,0,0,,0,,0,0,0,0,no check,1,,,
                """;
        HaproxyStats st = HaproxyStats.parse(csv);
        assertThat(st.algo("be_catalogue")).isEqualTo("leastconn");
        assertThat(st.servers("be_catalogue")).extracting(HaproxyStats.Row::server).containsExactly("app1", "app2", "app3");
        assertThat(st.server("be_catalogue", "app2")).get().matches(HaproxyStats.Row::down);
        assertThat(st.server("be_catalogue", "app3")).get().matches(r -> !r.down(), "UP 1/2 is still up (going down)");
        assertThat(st.server("be_catalogue", "app1").get().sessions()).isEqualTo(1);
        assertThat(st.server("be_rr", "app1")).get().matches(r -> !r.checked());
        assertThat(HaproxyStats.parse("<html>not csv</html>").isEmpty()).isTrue();
    }

    @Test
    void killTimelineSplitsRequestsBySendTime() {
        List<Sample> samples = List.of(at(1, 2, 200), at(4.9, 2, 200), at(5.2, 500, 503), at(6.0, 2, 200),
                at(6.4, 2, 503), at(6.6, 2, 200), at(9, 2, 200));
        KillTimeline.Counts c = new KillTimeline(5_000_000_000L, 6_500_000_000L).classify(samples);
        assertThat(c).isEqualTo(new KillTimeline.Counts(2, 0, 3, 2, 2, 0));

        KillTimeline.Counts never = new KillTimeline(5_000_000_000L, -1).classify(samples);
        assertThat(never.afterDown()).as("without a DOWN, every request after the kill counts").isEqualTo(5);
        assertThat(never.errorsAfterDown()).isEqualTo(2);
    }

    @Test
    void optionsHaveTheComposeDefaults() {
        Recorder.Options o = Recorder.parse(new String[] {"all"}, Map.of());
        assertThat(o.scenarios()).containsExactly("lb", "cache", "stampede", "kill");
        assertThat(o.lb()).isEqualTo("http://127.0.0.1:8080");
        assertThat(o.apps()).containsEntry("app2", "http://127.0.0.1:8092");
        Map<String, String> env = new HashMap<>();
        env.put("LB_URL", "http://127.0.0.1:41000/");
        env.put("APP_URLS", "app1=http://h:1,app2=http://h:2,app3=http://h:3");
        Recorder.Options e = Recorder.parse(new String[] {"kill", "--rate", "100", "lb"}, env);
        assertThat(e.lb()).isEqualTo("http://127.0.0.1:41000");
        assertThat(e.rate()).isEqualTo(100);
        assertThat(e.scenarios()).containsExactly("kill", "lb");
        assertThatThrownBy(() -> Recorder.parse(new String[] {"everything"}, Map.of())).hasMessageContaining("unknown scenario");
        assertThatThrownBy(() -> Recorder.parse(new String[] {"lb", "--apps", "app1=http://h:1"}, Map.of())).hasMessageContaining("app2");
    }
}
