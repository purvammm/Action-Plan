package com.kiranaloop.cdk;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import software.amazon.awscdk.services.ec2.AllocateCidrRequest;
import software.amazon.awscdk.services.ec2.AllocatedSubnet;
import software.amazon.awscdk.services.ec2.IIpAddresses;
import software.amazon.awscdk.services.ec2.RequestedSubnet;
import software.amazon.awscdk.services.ec2.SubnetIpamOptions;
import software.amazon.awscdk.services.ec2.VpcIpamOptions;

/**
 * The address plan of kl-vpc from Module 3, so that the CDK builds exactly those subnets. The default allocator
 * ({@code IpAddresses.cidr}) would hand out 10.20.0.0/24, 10.20.1.0/24, 10.20.2.0/24 and so on in order.
 * The Vpc asks for one subnet per group and AZ, groups in the order of its subnet configuration, AZs in order.
 */
final class KlVpcPlan implements IIpAddresses {
    static final String VPC_CIDR = "10.20.0.0/16";
    static final Map<String, List<String>> SUBNETS = Map.of(
            "public", List.of("10.20.0.0/24", "10.20.1.0/24"),
            "private", List.of("10.20.10.0/24", "10.20.11.0/24"),
            "isolated", List.of("10.20.20.0/24", "10.20.21.0/24"));

    @Override
    public VpcIpamOptions allocateVpcCidr() {
        return VpcIpamOptions.builder().cidrBlock(VPC_CIDR).build();
    }

    @Override
    public SubnetIpamOptions allocateSubnetsCidr(final AllocateCidrRequest request) {
        Map<String, Integer> next = new HashMap<>();
        List<AllocatedSubnet> allocated = new ArrayList<>();
        for (RequestedSubnet subnet : request.getRequestedSubnets()) {
            String group = subnet.getConfiguration().getName();
            List<String> cidrs = SUBNETS.get(group);
            int index = next.merge(group, 1, Integer::sum) - 1;
            if (cidrs == null || index >= cidrs.size()) {
                throw new IllegalArgumentException("kl-vpc has no address range for subnet " + group + " #" + (index + 1));
            }
            allocated.add(AllocatedSubnet.builder().cidr(cidrs.get(index)).build());
        }
        return SubnetIpamOptions.builder().allocatedSubnets(allocated).build();
    }
}
