package in.rasoirush.auth;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.MessageDigestPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;

public class PasswordStorage {

    public static void main(String[] args) {
        PasswordEncoder encoder = PasswordEncoderFactories.createDelegatingPasswordEncoder();

        System.out.println("# 1. What the default DelegatingPasswordEncoder stores");
        String first = encoder.encode("rasoi-demo-2027");
        String second = encoder.encode("rasoi-demo-2027");
        System.out.println(first);
        System.out.println(second);
        System.out.println("same hash twice? " + first.equals(second) + ", both match? "
                + (encoder.matches("rasoi-demo-2027", first) && encoder.matches("rasoi-demo-2027", second)));

        System.out.println("# 2. Argon2id, stored under its own {id}");
        String argon = "{argon2@SpringSecurity_v5_8}"
                + Argon2PasswordEncoder.defaultsForSpringSecurity_v5_8().encode("rasoi-demo-2027");
        System.out.println(argon);
        System.out.println("matches? " + encoder.matches("rasoi-demo-2027", argon));

        System.out.println("# 3. Legacy hashes still verify, and are flagged for an upgrade");
        @SuppressWarnings("deprecation")
        String md5 = "{MD5}" + new MessageDigestPasswordEncoder("MD5").encode("meera-2019");
        for (String stored : new String[] { md5, "{noop}meera-2019", first, argon }) {
            String raw = stored.startsWith("{MD5}") || stored.startsWith("{noop}") ? "meera-2019" : "rasoi-demo-2027";
            System.out.printf("%-28s matches=%s upgradeEncoding=%s%n", stored.substring(0, stored.indexOf('}') + 1),
                    encoder.matches(raw, stored), encoder.upgradeEncoding(stored));
        }

        System.out.println("# 4. Upgrade on login: DaoAuthenticationProvider rewrites Meera's MD5 hash");
        InMemoryUserDetailsManager users = new InMemoryUserDetailsManager(
                User.withUsername("meera").password(md5).roles("CUSTOMER").build());
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(users);
        provider.setPasswordEncoder(encoder);
        provider.setUserDetailsPasswordService(users);
        System.out.println("before: " + users.loadUserByUsername("meera").getPassword());
        Authentication login = provider.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated("meera", "meera-2019"));
        System.out.println("authenticated=" + login.isAuthenticated() + " authorities="
                + login.getAuthorities().stream().map(a -> a.getAuthority()).toList());
        System.out.println("after:  " + users.loadUserByUsername("meera").getPassword());

        System.out.println("# 5. Two inputs that fail loudly");
        try {
            encoder.matches("rasoi-demo-2027", first.substring("{bcrypt}".length()));   // no {id}
        }
        catch (IllegalArgumentException ex) {
            System.out.println(ex.getClass().getSimpleName() + ": " + ex.getMessage());
        }
        try {
            encoder.encode("x".repeat(73));                                           // bcrypt reads 72 bytes
        }
        catch (IllegalArgumentException ex) {
            System.out.println(ex.getClass().getSimpleName() + ": " + ex.getMessage());
        }

        System.out.println("# 6. Cost of one hash on this machine (average of 5)");
        time("bcrypt, strength 10 (default)", new BCryptPasswordEncoder());
        time("bcrypt, strength 12", new BCryptPasswordEncoder(12));
        time("argon2id, 16 MiB, 2 passes", Argon2PasswordEncoder.defaultsForSpringSecurity_v5_8());
    }

    private static void time(String label, PasswordEncoder encoder) {
        encoder.encode("warm-up");
        long start = System.nanoTime();
        for (int i = 0; i < 5; i++) {
            encoder.encode("rasoi-demo-2027");
        }
        System.out.printf("%-32s %4d ms%n", label, (System.nanoTime() - start) / 5 / 1_000_000);
    }
}
