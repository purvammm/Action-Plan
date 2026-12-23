package in.seatsaathi.search;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;

@WebMvcTest(SeatSearchController.class)
@Import(SeatSearchControllerTest.Config.class)
class SeatSearchControllerTest {

    @TestConfiguration
    static class Config {
        @Bean
        SeatSearchService seatSearchService() {
            return new SeatSearchService(null, Duration.ZERO, "test-pod", new SimpleMeterRegistry());
        }
    }

    @Autowired
    MockMvc mvc;

    @Test
    void returnsTheSeatMap() throws Exception {
        mvc.perform(get("/api/seats").param("route", "BLR-PNQ").param("date", "2027-03-14"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.route").value("BLR-PNQ"))
                .andExpect(jsonPath("$.date").value("2027-03-14"))
                .andExpect(jsonPath("$.fareInr").value(1249))
                .andExpect(jsonPath("$.seatsLeft").value(36))
                .andExpect(jsonPath("$.seats[11].seat").value("L12"))
                .andExpect(jsonPath("$.cache").value("none"));
    }

    @Test
    void acceptsLowerCaseRoutes() throws Exception {
        mvc.perform(get("/api/seats").param("route", "hyd-blr").param("date", "2027-03-14"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.route").value("HYD-BLR"))
                .andExpect(jsonPath("$.fare").value("₹1,099"));
    }

    @Test
    void unknownRouteIsAProblem() throws Exception {
        mvc.perform(get("/api/seats").param("route", "BLR-GOI").param("date", "2027-03-14"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value(
                        "Unknown route 'BLR-GOI'. Use one of: BLR-PNQ, PNQ-BLR, HYD-BLR, BLR-HYD."));
    }

    @Test
    void badDateIsAProblem() throws Exception {
        mvc.perform(get("/api/seats").param("route", "BLR-PNQ").param("date", "14-03-2027"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void missingParameterIsAProblem() throws Exception {
        mvc.perform(get("/api/seats").param("route", "BLR-PNQ"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }
}
