package com.kiranaloop.cdk;

import java.util.Objects;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.services.dynamodb.ITable;

/**
 * Typed props for KlAsync. The table is passed although no consumer in this lab uses it yet: a new consumer of the
 * kl-orders stream (the extension point described in KlAsyncStack) reads it from here.
 */
public record KlAsyncProps(StackProps stack, ITable orders, boolean keepData) {
    public KlAsyncProps {
        Objects.requireNonNull(stack, "stack");
        Objects.requireNonNull(orders, "orders");
    }
}
