package com.kiranaloop.cdk;

/** The four stacks of the app, as KlApp.createStacks returns them (the unit tests use it too). */
public record KlStacks(KlNetworkStack network, KlDataStack data, KlApiStack api, KlAsyncStack async) { }
