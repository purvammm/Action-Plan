package example.sangam.catalogue;

import example.sangam.catalogue.Fakes.FakeMenus;
import example.sangam.catalogue.Fakes.MapStore;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.io.OutputStream;
import java.io.PrintStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

/** The HTTP side of the service, against fakes: routes, validation, slow mode and the admin switch. */
class CatalogueServerTest {
    final FakeMenus fake = new FakeMenus();
    final Stats stats = new Stats("app9");
    final Menus menus = stats.counting(fake);
    final CountDownLatch crashed = new CountDownLatch(1);
    final HttpClient client = HttpClient.newHttpClient();
    CatalogueServer server;

    CatalogueServer start(boolean admin) throws Exception {
        MenuCache cache = new MenuCache(menus, new MapStore(), () -> 0.5);
        server = new CatalogueServer("127.0.0.1", 0, "app9", cache, menus, stats, admin, 0, crashed::countDown,
                new PrintStream(OutputStream.nullOutputStream())).start();
        return server;
    }

    @AfterEach
    void stop() {
        if (server != null) server.close();
        client.close();
    }

    HttpResponse<String> send(String method, String path, String body) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + server.port() + path));
        b.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        return client.send(b.build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void healthIsShallowAndNamesTheInstance() throws Exception {
        start(false);
        HttpResponse<String> r = send("GET", "/health", null);
        assertThat(r.statusCode()).isEqualTo(200);
        assertThat(r.body()).isEqualTo("ok\n");
        assertThat(r.headers().firstValue("X-Instance")).contains("app9");
        assertThat(fake.loads.get()).as("a health check never reads the database").isZero();
    }

    @Test
    void menusAndErrors() throws Exception {
        start(false);
        assertThat(send("GET", "/menus/42", null).body()).isEqualTo(FakeMenus.menu(42, 1));
        assertThat(send("GET", "/menus/999", null).statusCode()).isEqualTo(404);
        assertThat(send("GET", "/menus/forty-two", null).statusCode()).isEqualTo(400);
        assertThat(send("GET", "/nothing-here", null).statusCode()).isEqualTo(404);
    }

    @Test
    void cacheOffReadsTheDatabaseEveryTime() throws Exception {
        start(false);
        send("GET", "/menus/3?cache=off", null);
        send("GET", "/menus/3?cache=off", null);
        assertThat(stats.menuLoads()).as("menu loads with ?cache=off").isEqualTo(2);
    }

    @Test
    void priceChangeIsValidatedAndVisibleOnTheNextRead() throws Exception {
        start(false);
        send("GET", "/menus/42", null);
        HttpResponse<String> change = send("PUT", "/menus/42/items/1/price", "{\"pricePaise\": 12900}");
        assertThat(change.statusCode()).isEqualTo(200);
        assertThat(change.body()).contains("\"version\":2");
        assertThat(send("GET", "/menus/42", null).body()).isEqualTo(FakeMenus.menu(42, 2));
        assertThat(send("PUT", "/menus/42/items/1/price", "{\"pricePaise\": -5}").statusCode()).isEqualTo(400);
        assertThat(send("PUT", "/menus/42/items/1/price", "{\"pricePaise\": 99999999}").statusCode()).isEqualTo(400);
        assertThat(send("PUT", "/menus/999/items/1/price", "{\"pricePaise\": 12900}").statusCode()).isEqualTo(404);
    }

    @Test
    void statsCountRequestsAndLoads() throws Exception {
        start(false);
        send("GET", "/menus/1?cache=off", null);
        String json = send("GET", "/stats", null).body();
        assertThat(Json.number(json, "requests")).hasValue(1);
        assertThat(Json.number(json, "menuLoads")).hasValue(1);
        assertThat(json).contains("\"instance\":\"app9\"");
    }

    @Test
    void adminEndpointsAreOffByDefault() throws Exception {
        start(false);
        assertThat(send("POST", "/admin/slow?ms=100", null).statusCode()).isEqualTo(403);
        assertThat(send("POST", "/admin/crash", null).statusCode()).isEqualTo(403);
        assertThat(crashed.getCount()).isEqualTo(1);
    }

    @Test
    void slowModeDelaysMenuRequestsButNotHealthChecks() throws Exception {
        start(true);
        assertThat(send("POST", "/admin/slow?ms=300", null).statusCode()).isEqualTo(200);
        long t0 = System.nanoTime();
        send("GET", "/menus/1", null);
        long menuMs = (System.nanoTime() - t0) / 1_000_000;
        t0 = System.nanoTime();
        send("GET", "/health", null);
        long healthMs = (System.nanoTime() - t0) / 1_000_000;
        assertThat(menuMs).as("a menu request in slow mode, ms").isGreaterThanOrEqualTo(300);
        assertThat(healthMs).as("a health check in slow mode, ms: a slow server still passes its checks").isLessThan(300);
        assertThat(send("POST", "/admin/slow?ms=0", null).statusCode()).isEqualTo(200);
        assertThat(server.slowMs()).isZero();
        assertThat(send("POST", "/admin/slow?ms=lots", null).statusCode()).isEqualTo(400);
    }

    @Test
    void crashAnswersFirstThenHalts() throws Exception {
        start(true);
        assertThat(send("POST", "/admin/crash", null).statusCode()).isEqualTo(202);
        assertThat(crashed.await(5, TimeUnit.SECONDS)).as("the crash action ran").isTrue();
    }
}
