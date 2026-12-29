package in.rasoirush.checkout;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * User bean toggle "catalogueJsonMapper": the hand-made mapper of lesson 3.2. Its own class, so
 * that nothing loads JsonMapper when the profile is off (and Jackson may be absent).
 */
@Configuration(proxyBeanMethods = false)
@Profile("own-mapper")
class OwnMapperConfiguration {

    @Bean
    JsonMapper catalogueJsonMapper() {
        return JsonMapper.builder().enable(SerializationFeature.INDENT_OUTPUT).build();
    }
}
