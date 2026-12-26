package com.kiranaloop.cdk;

import java.util.Objects;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.services.cognito.IUserPool;
import software.amazon.awscdk.services.cognito.IUserPoolClient;
import software.amazon.awscdk.services.dynamodb.ITable;

/** Typed props: KlApi receives the table, the user pool and its app client from KlData, never their names. */
public record KlApiProps(StackProps stack, ITable orders, IUserPool storeUsers, IUserPoolClient storeApp) {
    public KlApiProps {
        Objects.requireNonNull(stack, "stack");
        Objects.requireNonNull(orders, "orders");
        Objects.requireNonNull(storeUsers, "storeUsers");
        Objects.requireNonNull(storeApp, "storeApp");
    }
}
