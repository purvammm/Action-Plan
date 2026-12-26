package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.App;
import software.amazon.awscdk.Environment;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

class DataBaseStackTest {
    private static final StackProps PROPS = StackProps.builder()
            .env(Environment.builder().region("ap-south-1").build()).build();

    private static Template template() {
        return Template.fromStack(new DataBaseStack(new App(), "TestStack", PROPS));
    }

    @Test
    void subnetsUseTheCourseAddressesAndNothingIsPublic() {
        Template t = template();
        TreeSet<String> cidrs = new TreeSet<>();
        t.findResources("AWS::EC2::Subnet").values().forEach(r -> {
            @SuppressWarnings("unchecked")
            Map<String, Object> p = (Map<String, Object>) ((Map<String, Object>) r).get("Properties");
            cidrs.add((String) p.get("CidrBlock"));
            assertEquals(false, p.get("MapPublicIpOnLaunch"));
        });
        assertEquals(new TreeSet<>(List.of("10.20.10.0/24", "10.20.11.0/24", "10.20.20.0/24", "10.20.21.0/24")), cidrs);
        t.resourceCountIs("AWS::EC2::InternetGateway", 0);
        t.resourceCountIs("AWS::EC2::NatGateway", 0);
    }

    @Test
    void theDatabasePortIsOpenOnlyToTheTunnelGroup() {
        Template t = template();
        t.hasResourceProperties("AWS::EC2::SecurityGroupIngress", Match.objectLike(Map.of(
                "IpProtocol", "tcp", "FromPort", 5432, "ToPort", 5432,
                "SourceSecurityGroupId", Match.objectLike(Map.of("Fn::GetAtt", Match.arrayWith(List.of(Match.stringLikeRegexp("KlAppSg.*"))))))));
        t.hasResourceProperties("AWS::EC2::SecurityGroup", Match.objectLike(Map.of(
                "GroupName", "kl-db-sg",
                "SecurityGroupIngress", Match.absent())));
    }

    @Test
    void theDbSubnetGroupCoversTheTwoDataSubnets() {
        Template t = template();
        Map<String, Map<String, Object>> groups = t.findResources("AWS::RDS::DBSubnetGroup");
        assertEquals(1, groups.size());
        @SuppressWarnings("unchecked")
        Map<String, Object> p = (Map<String, Object>) groups.values().iterator().next().get("Properties");
        assertEquals("kl-db-subnets", p.get("DBSubnetGroupName"));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> ids = (List<Map<String, Object>>) p.get("SubnetIds");
        assertEquals(2, ids.size());
        ids.forEach(ref -> assertEquals(true, String.valueOf(ref.get("Ref")).contains("kldata"), "a kl-data subnet: " + ref));
    }

    @Test
    void theTunnelIsSmallPrivateAndRequiresImdsV2() {
        Template t = template();
        t.hasResourceProperties("AWS::EC2::Instance", Match.objectLike(Map.of(
                "InstanceType", "t4g.micro",
                "BlockDeviceMappings", List.of(Map.of("DeviceName", "/dev/xvda",
                        "Ebs", Map.of("DeleteOnTermination", true, "Encrypted", true, "VolumeSize", 8, "VolumeType", "gp3"))))));
        t.hasResourceProperties("AWS::EC2::LaunchTemplate", Match.objectLike(Map.of(
                "LaunchTemplateData", Match.objectLike(Map.of("MetadataOptions", Map.of("HttpTokens", "required"))))));
        t.resourceCountIs("AWS::EC2::VPCEndpoint", 2);
    }

    @Test
    void cdkNagPassesWithJustifiedAcknowledgements() {
        App app = new App();
        new DataBaseStack(app, "TestStack", PROPS);
        Validations.of(app).addPlugins(new AwsSolutionsChecks(app));
        assertDoesNotThrow(() -> app.synth());
    }
}
