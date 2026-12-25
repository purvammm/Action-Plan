package in.rasoirush.inventory;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class PoolApplication {

    public static void main(String[] args) {
        SpringApplication.run(PoolApplication.class, args).close();
    }
}
