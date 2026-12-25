import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.cert.Certificate;
import java.security.cert.X509Certificate;
import java.time.Duration;
import java.util.List;
import javax.net.ssl.SNIHostName;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSession;
import javax.net.ssl.SSLSocket;

/**
 * Opens TLS 1.3 connections to cloudflare.com with the JDK's own TLS stack and prints what was
 * negotiated: protocol, cipher suite, ALPN, the certificate chain the server sent, and the key
 * exchange the server reports on its /cdn-cgi/trace page. Connection 2 reuses the session
 * ticket from connection 1 (resumption); connection 3 starts from a fresh SSLContext.
 * Run with: java TlsProbe.java   (or java TlsProbe.java <host> for another site with that page)
 */
public class TlsProbe {

    public static void main(String[] args) throws Exception {
        String host = args.length > 0 ? args[0] : "cloudflare.com";
        SSLContext shared = SSLContext.getInstance("TLS");
        shared.init(null, null, null);                        // the JDK's default trust store (cacerts)
        String[] groups = shared.getDefaultSSLParameters().getNamedGroups();
        System.out.println("Java " + Runtime.version() + ": TLS key-exchange groups in order of preference");
        System.out.println("  " + String.join(", ", List.of(groups).subList(0, 4)) + ", … (" + groups.length + " in all)");
        System.out.println("  The ClientHello carries key shares for the first two: " + groups[0] + " and " + groups[1]);

        long firstCreated = connect(host, shared, "Connection 1 (cold JVM)", -1, true);
        connect(host, shared, "Connection 2 (same SSLContext)", firstCreated, false);
        SSLContext fresh = SSLContext.getInstance("TLS");
        fresh.init(null, null, null);
        connect(host, fresh, "Connection 3 (fresh SSLContext, warm JVM)", firstCreated, false);
    }

    /** One connection: TCP connect, TLS handshake, a tiny HTTP/1.1 request. Returns the session's creation time. */
    static long connect(String host, SSLContext ctx, String label, long firstCreated, boolean details) throws Exception {
        try (SSLSocket socket = (SSLSocket) ctx.getSocketFactory().createSocket()) {
            SSLParameters p = socket.getSSLParameters();
            p.setServerNames(List.of(new SNIHostName(host)));     // SNI: which site's certificate we want
            p.setApplicationProtocols(new String[] {"http/1.1"});  // ALPN: the protocol we will speak inside
            p.setEndpointIdentificationAlgorithm("HTTPS");        // check the host name against the certificate
            socket.setSSLParameters(p);

            long t0 = System.nanoTime();
            socket.connect(new InetSocketAddress(host, 443), 5_000);
            long t1 = System.nanoTime();
            socket.startHandshake();
            long t2 = System.nanoTime();
            SSLSession s = socket.getSession();
            boolean resumed = firstCreated > 0 && s.getCreationTime() == firstCreated;
            System.out.printf("%n%s: TCP %.1f ms, TLS handshake %.1f ms, %s%n", label, (t1 - t0) / 1e6, (t2 - t1) / 1e6,
                    resumed ? "resumed from the session ticket (no certificate sent)" : "full handshake");
            System.out.println("  " + s.getProtocol() + ", " + s.getCipherSuite() + ", ALPN " + socket.getApplicationProtocol());
            if (details) {
                System.out.println("  Certificate chain sent by the server:");
                Certificate[] chain = s.getPeerCertificates();
                for (int i = 0; i < chain.length; i++) {
                    X509Certificate c = (X509Certificate) chain[i];
                    long days = Duration.between(c.getNotBefore().toInstant(), c.getNotAfter().toInstant()).toDays();
                    System.out.printf("    %d %s, issued by %s (%s key, valid %d days)%n", i,
                            cn(c.getSubjectX500Principal().getName()), cn(c.getIssuerX500Principal().getName()),
                            c.getPublicKey().getAlgorithm(), days);
                }
            }
            OutputStream out = socket.getOutputStream();
            out.write(("GET /cdn-cgi/trace HTTP/1.1\r\nHost: " + host + "\r\nConnection: close\r\n\r\n")
                    .getBytes(StandardCharsets.US_ASCII));
            out.flush();
            StringBuilder seen = new StringBuilder();
            BufferedReader in = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.US_ASCII));
            for (String line; (line = in.readLine()) != null; ) {
                if (line.startsWith("tls=") || line.startsWith("kex=")) seen.append(' ').append(line);
            }
            System.out.println("  The server saw:" + (seen.isEmpty() ? " (no trace page on this host)" : seen));
            return s.getCreationTime();
        }
    }

    /** The CN part of a distinguished name such as "CN=WE1,O=Google Trust Services,C=US". */
    static String cn(String dn) {
        for (String part : dn.split(",")) if (part.trim().startsWith("CN=")) return part.trim().substring(3);
        return dn;
    }
}
