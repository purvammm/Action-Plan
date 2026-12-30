package com.example.pravah.desk.triage;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

/** Step 1: what code enforces after the model has answered, the same for both engines. */
class TriageNormaliserTest {

    private static DeskServiceRequest norm(String intent, String urgency, List<String> codes, String vehicle, boolean human) {
        return TriageNormaliser.normalise("TK-0000", new TriageFields(intent, urgency, codes, vehicle, human));
    }

    @Test
    void writesCategoriesAndUrgenciesInLowerCase() {
        DeskServiceRequest r = norm("VEHICLE_FAULT", "NORMAL", List.of(), null, false);
        assertThat(r.issueCategory()).isEqualTo("vehicle_fault");
        assertThat(r.urgency()).isEqualTo("normal");
        assertThat(r.promptVersion()).isEqualTo("desk-triage.v1");
    }

    @Test
    void normalisesErrorCodesAndDropsWhatIsNotACode() {
        DeskServiceRequest r = norm("VEHICLE_FAULT", "NORMAL", List.of("E 26", "e-7", "E26", "E-41", "F-01", "E-२६"), null, false);
        assertThat(r.errorCodes()).containsExactly("E-07", "E-26");
    }

    @Test
    void keepsOnlyRealVehicleIds() {
        assertThat(norm("BOOK_SERVICE", "LOW", List.of(), "PRV-SW25A-0006762", false).vehicleId()).isEqualTo("PRVSW25A0006762");
        assertThat(norm("BOOK_SERVICE", "LOW", List.of(), "prvsp25a0009859", false).vehicleId()).isEqualTo("PRVSP25A0009859");
        assertThat(norm("BOOK_SERVICE", "LOW", List.of(), "PRV", false).vehicleId()).isNull();   // lesson 14.3's answers
        assertThat(norm("BOOK_SERVICE", "LOW", List.of(), "", false).vehicleId()).isNull();
        assertThat(norm("BOOK_SERVICE", "LOW", List.of(), "MH12ZZ0042", false).vehicleId()).isNull(); // a registration
    }

    @Test
    void appliesTheServiceRequestRules() {
        DeskServiceRequest roadsideInWater = norm("ROADSIDE_ASSISTANCE", "NORMAL", List.of("E17"), null, false);
        assertThat(roadsideInWater.waterIngress()).isTrue();            // E-17 means water ingress
        assertThat(roadsideInWater.urgency()).isEqualTo("high");        // and at least high urgency
        assertThat(roadsideInWater.needsHuman()).isTrue();              // roadside help goes to a person
        DeskServiceRequest red = norm("BATTERY_RANGE", "HIGH", List.of("E-33"), null, false);
        assertThat(red.urgency()).isEqualTo("critical");                // E-11, E-12, E-33, E-34
        assertThat(red.needsHuman()).isTrue();
        assertThat(norm("COMPLAINT", "NORMAL", List.of(), null, false).needsHuman()).isTrue();
    }

    @Test
    void anUnknownIntentGoesToAPerson() {
        DeskServiceRequest r = norm("SOMETHING_ELSE", "URGENT", null, null, false);
        assertThat(r.issueCategory()).isEqualTo("general_enquiry");
        assertThat(r.urgency()).isEqualTo("normal");
        assertThat(r.needsHuman()).isTrue();
        assertThat(r.errorCodes()).isEmpty();
    }
}
