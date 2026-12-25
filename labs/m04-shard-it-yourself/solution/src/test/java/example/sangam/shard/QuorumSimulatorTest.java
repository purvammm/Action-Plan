package example.sangam.shard;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;

class QuorumSimulatorTest {

    private static QuorumSimulator.Report run(QuorumConfig.Builder b) {
        return new QuorumSimulator(b.build()).run();
    }

    private static long count(QuorumSimulator.Report r, String readClass) {
        return r.reads().values().stream().filter(readClass::equals).count();
    }

    @Test
    void overlappingQuorumsNeverReadStaleDataWithoutFailures() {
        for (int[] rw : new int[][] {{2, 2}, {1, 3}, {3, 1}}) {
            QuorumSimulator.Report r = run(QuorumConfig.builder().r(rw[0]).w(rw[1]).count(300).seed(3));
            assertThat(count(r, "stale")).as("R %d W %d", rw[0], rw[1]).isZero();
            assertThat(r.writes().values()).containsOnly("ok");
        }
    }

    @Test
    void readsCanBeStaleWhenRPlusWIsAtMostN() {
        QuorumSimulator.Report r = run(QuorumConfig.builder().r(1).w(1).count(300).seed(3));
        assertThat(count(r, "stale")).isPositive();
    }

    @Test
    void aSlowClockLosesAcknowledgedWritesUnderLastWriterWins() {
        QuorumSimulator.Report lww = run(QuorumConfig.builder().skew(0, 0, -80).count(200).seed(11));
        assertThat(lww.lost()).isNotEmpty();
        for (int id : lww.lost()) {
            assertThat(lww.writes().get(id)).isEqualTo("ok");   // the client was told it worked
        }
        QuorumSimulator.Report vv = run(QuorumConfig.builder().skew(0, 0, -80).count(200).seed(11).mode(QuorumSimulator.Mode.VV));
        assertThat(vv.lost()).isEmpty();
        assertThat(vv.results().values()).anySatisfy(siblings -> assertThat(siblings).hasSizeGreaterThan(1));
    }

    @Test
    void theLostUpdateStory() {
        // Write 1 via A at 0 ms (timestamp 0); write 3 via C at 20 ms, but C's clock is 50 ms behind (timestamp -30).
        QuorumSimulator.Report r = run(QuorumConfig.builder().r(1).w(1).skew(0, 0, -50)
                .ops("w:A@0", "r:C@5", "w:C@20", "r:A@100", "r:B@300"));
        assertThat(r.reads()).containsEntry(2, "stale").containsEntry(4, "stale").containsEntry(5, "stale");
        assertThat(r.results().get(5)).containsExactly(1);
        assertThat(r.expected().get(5)).isEqualTo(3);
        assertThat(r.lost()).containsExactly(3);
    }

    @Test
    void aCrashedCoordinatorFailsAtOnce() {
        QuorumSimulator.Report r = run(QuorumConfig.builder().crash("C@0-500").ops("w:C@100", "r:C@200", "r:A@300"));
        assertThat(r.writes()).containsEntry(1, "failed");
        assertThat(r.reads()).containsEntry(2, "failed").containsEntry(3, "fresh");
    }

    @Test
    void aSloppyQuorumAcceptsWritesWhileReplicasAreDownAndHandsThemBack() {
        QuorumConfig.Builder strict = QuorumConfig.builder().w(2).r(3).crash("B@0-400", "C@0-400").ops("w:A@10", "r:A@1000");
        assertThat(run(strict).writes()).containsEntry(1, "failed");
        QuorumSimulator.Report sloppy = run(strict.sloppy(true).spares(2));
        assertThat(sloppy.writes()).containsEntry(1, "ok");
        assertThat(sloppy.log()).anyMatch(line -> line.startsWith("Hinted handoff"));
        assertThat(sloppy.reads()).containsEntry(2, "fresh");      // R = 3: B and C have the write by now
        assertThat(sloppy.results().get(2)).containsExactly(1);
    }

    @Test
    void readRepairFixesAReplicaThatMissedAWrite() {
        QuorumConfig.Builder b = QuorumConfig.builder().r(2).w(2).crash("C@0-100").ops("w:A@0", "r:A@200", "r:C@500").jitter(0);
        QuorumConfig.Builder r1 = b.r(1);
        QuorumSimulator.Report without = run(r1);
        assertThat(without.reads()).containsEntry(3, "stale");     // C missed write 1 and nothing repairs it
        QuorumSimulator.Report with = run(r1.readRepair(true));
        assertThat(with.reads()).containsEntry(3, "fresh");        // read 2 sent write 1 to C
    }

    @Test
    void runsAreDeterministic() {
        QuorumConfig cfg = QuorumConfig.builder().r(1).w(2).count(150).crash("B@200-900").seed(99).build();
        assertThat(new QuorumSimulator(cfg).run()).isEqualTo(new QuorumSimulator(cfg).run());
    }

    @Test
    void theSeededScheduleMatchesTheWidget() {
        List<QuorumSimulator.Operation> ops = QuorumSimulator.schedule(new Mulberry32(5), 3, 4, 0.5, 60);
        assertThat(ops).extracting(QuorumSimulator.Operation::time).isSorted();
        assertThat(ops).extracting(QuorumSimulator.Operation::id).containsExactly(1, 2, 3, 4);
    }

    @Test
    void configChecksItsNumbers() {
        assertThatThrownBy(() -> QuorumConfig.builder().r(4).build()).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> QuorumConfig.builder().n(8).build()).isInstanceOf(IllegalArgumentException.class);
        assertThat(run(QuorumConfig.builder().crash("Z@0-10").ops("w:A@0")).warnings()).isNotEmpty();
    }

    @Test
    void versionVectorsOrderWrites() {
        VersionVector a = VersionVector.empty().increment("A");
        VersionVector ab = a.increment("B");
        VersionVector c = VersionVector.empty().increment("C");
        assertThat(a.compare(ab)).isEqualTo(VersionVector.Order.BEFORE);
        assertThat(ab.compare(a)).isEqualTo(VersionVector.Order.AFTER);
        assertThat(ab.compare(c)).isEqualTo(VersionVector.Order.CONCURRENT);
        assertThat(ab.merge(c).compare(c)).isEqualTo(VersionVector.Order.AFTER);
        assertThat(a.compare(VersionVector.empty().increment("A"))).isEqualTo(VersionVector.Order.EQUAL);
        assertThat(ab.merge(c)).hasToString("{A:1 B:1 C:1}");
    }
}
