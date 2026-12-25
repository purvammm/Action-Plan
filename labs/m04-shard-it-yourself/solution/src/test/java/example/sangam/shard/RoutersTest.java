package example.sangam.shard;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;

class RoutersTest {
    private static final List<String> THREE = List.of("A", "B", "C");
    private static final List<String> FOUR = List.of("A", "B", "C", "D");
    private static final List<String> FIVE = List.of("A", "B", "C", "D", "E");

    @Test
    void routesMatchTheJavaScriptModels() {
        ModuloRouter modulo = new ModuloRouter(THREE);
        RendezvousRouter rendezvous = new RendezvousRouter(THREE);
        assertThat(List.of("user:1", "user:42", "user:4242", "order:9").stream().map(modulo::route)).containsExactly("B", "C", "B", "C");
        assertThat(List.of("user:1", "user:42", "user:4242", "order:9").stream().map(rendezvous::route)).containsExactly("B", "B", "A", "C");
    }

    @Test
    void moduloMovesMostKeysWhenANodeJoins() {
        List<String> keys = Keys.seeded(42, 10_000);
        int moved = Router.moved(keys, new ModuloRouter(FOUR), new ModuloRouter(FIVE));
        assertThat(moved).isEqualTo(7917);   // about 4/5 of the keys
    }

    @Test
    void rendezvousMovesAboutOneFifthAndOnlyToTheNewNode() {
        List<String> keys = Keys.seeded(42, 10_000);
        RendezvousRouter before = new RendezvousRouter(FOUR);
        RendezvousRouter after = new RendezvousRouter(FIVE);
        int moved = 0;
        for (String key : keys) {
            if (!before.route(key).equals(after.route(key))) {
                moved++;
                assertThat(after.route(key)).isEqualTo("E");
            }
        }
        assertThat(moved).isEqualTo(2025);
    }

    @Test
    void loadsListEveryNodeAndImbalanceIsMaxOverMean() {
        var loads = Router.loads(new ModuloRouter(FOUR), Keys.seeded(1, 4000));
        assertThat(loads).containsOnlyKeys("A", "B", "C", "D");
        assertThat(loads.values().stream().mapToInt(Integer::intValue).sum()).isEqualTo(4000);
        int max = loads.values().stream().mapToInt(Integer::intValue).max().orElseThrow();
        assertThat(Router.imbalance(loads)).isEqualTo(max / 1000.0);
    }

    @Test
    void routersNeedNodes() {
        assertThatThrownBy(() -> new ModuloRouter(List.of())).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new RendezvousRouter(List.of())).isInstanceOf(IllegalArgumentException.class);
    }
}
