import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.PrintWriter;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.Principal;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.List;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.*;

/**
 * Mutual TLS between two SangamPay services on one machine. The ledger service accepts TLS 1.3
 * connections only from clients whose certificate chains to the internal CA (authentication),
 * then lets only payments-api post entries (authorisation by the identity in the certificate).
 * Four clients try: payments-api, notify-worker, a client without a certificate, and a rogue
 * client with a self-signed certificate that claims to be payments-api.
 * Run with: export KEYSTORE_PASS=$(openssl rand -hex 16) && bash make-certs.sh && java MtlsDemo.java
 */
public class MtlsDemo {

    static final String ALLOWED = "spiffe://sangam.example/ns/pay/sa/payments-api";
    static final BlockingQueue<String> serverLog = new LinkedBlockingQueue<>();
    static char[] pass;

    public static void main(String[] args) throws Exception {
        String env = System.getenv("KEYSTORE_PASS");
        if (env == null) throw new IllegalStateException("export KEYSTORE_PASS and run make-certs.sh first");
        pass = env.toCharArray();
        SSLContext serverCtx = context("ledger");
        try (SSLServerSocket server = (SSLServerSocket) serverCtx.getServerSocketFactory()
                .createServerSocket(0, 50, InetAddress.getLoopbackAddress())) {
            server.setEnabledProtocols(new String[] {"TLSv1.3"});
            server.setNeedClientAuth(true);                      // no client certificate, no connection
            Thread.ofPlatform().daemon().start(() -> serve(server));
            System.out.println("ledger listens on 127.0.0.1 and requires a client certificate from the internal CA");
            int port = server.getLocalPort();
            call(port, "payments-api, certificate signed by the internal CA", "payments");
            call(port, "notify-worker, certificate signed by the internal CA", "notify");
            call(port, "a client with no certificate", null);
            call(port, "rogue client, self-signed certificate claiming to be payments-api", "rogue");
        }
    }

    static void call(int port, String who, String identity) throws Exception {
        System.out.println();
        System.out.println(who);
        try (SSLSocket s = (SSLSocket) context(identity).getSocketFactory().createSocket()) {
            SSLParameters p = s.getSSLParameters();
            p.setServerNames(List.of(new SNIHostName("ledger.pay.sangam.example")));
            p.setEndpointIdentificationAlgorithm("HTTPS");       // the client checks the server's name too
            s.setSSLParameters(p);
            s.connect(new InetSocketAddress(InetAddress.getLoopbackAddress(), port), 5_000);
            s.startHandshake();
            PrintWriter out = new PrintWriter(s.getOutputStream(), true, StandardCharsets.UTF_8);
            out.println("POST /v1/ledger/entries SGM-PAY-2027-000042 amountPaise=124950");
            String reply = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.UTF_8)).readLine();
            System.out.println("  client sees: " + (reply == null ? "the connection closed" : reply));
        } catch (IOException e) {
            System.out.println("  client sees: " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
        System.out.println("  server says: " + serverLog.poll(5, TimeUnit.SECONDS));
    }

    /** The ledger: authenticate (TLS does it), then authorise by the SPIFFE ID in the certificate. */
    static void serve(SSLServerSocket server) {
        while (true) {
            try (SSLSocket s = (SSLSocket) server.accept()) {
                try {
                    s.startHandshake();
                    X509Certificate peer = (X509Certificate) s.getSession().getPeerCertificates()[0];
                    String id = uriSan(peer);
                    String request = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.UTF_8)).readLine();
                    PrintWriter out = new PrintWriter(s.getOutputStream(), true, StandardCharsets.UTF_8);
                    if (ALLOWED.equals(id)) {
                        out.println("201 Created: ledger entry for " + request.split(" ")[2]);
                        serverLog.add("authenticated " + id + "; allowed to post entries");
                    } else {
                        out.println("403 Forbidden: this identity may not post ledger entries");
                        serverLog.add("authenticated " + id + "; not on the allow-list");
                    }
                } catch (IOException e) {
                    serverLog.add("refused the handshake: " + e.getMessage().replaceAll(": sun\\.security\\.[\\w.]+Exception", ""));
                }
            } catch (IOException closed) {
                return;                                             // server socket closed at the end
            }
        }
    }

    static String uriSan(X509Certificate c) throws IOException {
        try {
            for (List<?> san : c.getSubjectAlternativeNames()) if ((Integer) san.get(0) == 6) return (String) san.get(1);
        } catch (java.security.cert.CertificateParsingException e) {
            throw new IOException(e);
        }
        return "(no URI identity)";
    }

    /** A TLS 1.3 context that trusts only the internal CA and, if given, presents one identity. */
    static SSLContext context(String identity) throws Exception {
        KeyStore trust = KeyStore.getInstance(new File("trust.p12"), pass);
        TrustManagerFactory tmf = TrustManagerFactory.getInstance("PKIX");
        tmf.init(trust);
        KeyManager[] km = null;
        if (identity != null) {
            KeyManagerFactory kmf = KeyManagerFactory.getInstance("SunX509");   // plain keystore aliases
            kmf.init(KeyStore.getInstance(new File(identity + ".p12"), pass), pass);
            km = identity.equals("ledger") ? kmf.getKeyManagers()
                    : new KeyManager[] {always(identity, (X509KeyManager) kmf.getKeyManagers()[0])};
        }
        SSLContext ctx = SSLContext.getInstance("TLSv1.3");
        ctx.init(km, tmf.getTrustManagers(), null);
        return ctx;
    }

    /** A client that presents the named key even if the server asks for another issuer, as an attacker would. */
    static X509ExtendedKeyManager always(String alias, X509KeyManager km) {
        return new X509ExtendedKeyManager() {
            public String chooseClientAlias(String[] t, Principal[] i, Socket s) { return alias; }
            public String chooseServerAlias(String t, Principal[] i, Socket s) { return alias; }
            public String chooseEngineClientAlias(String[] t, Principal[] i, SSLEngine e) { return alias; }
            public String chooseEngineServerAlias(String t, Principal[] i, SSLEngine e) { return alias; }
            public String[] getClientAliases(String t, Principal[] i) { return new String[] {alias}; }
            public String[] getServerAliases(String t, Principal[] i) { return new String[] {alias}; }
            public X509Certificate[] getCertificateChain(String a) { return km.getCertificateChain(a); }
            public PrivateKey getPrivateKey(String a) { return km.getPrivateKey(a); }
        };
    }
}
