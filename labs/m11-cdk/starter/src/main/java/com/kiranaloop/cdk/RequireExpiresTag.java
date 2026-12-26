package com.kiranaloop.cdk;

import software.amazon.awscdk.Annotations;
import software.amazon.awscdk.CfnResource;
import software.amazon.awscdk.IAspect;
import software.amazon.awscdk.TagManager;
import software.constructs.IConstruct;

/** Course rule (A7): every taggable resource carries an expires tag, so the sweep and you can find forgotten ones. */
public final class RequireExpiresTag implements IAspect {
    @Override
    public void visit(final IConstruct node) {
        TagManager tags = TagManager.of(node);
        if (node instanceof CfnResource && tags != null && !tags.tagValues().containsKey("expires")) {
            Annotations.of(node).addError("No expires tag: set \"expires\" in cdk.json or pass -c expires=YYYY-MM-DD");
        }
    }
}
