import assert from "node:assert/strict";
import { test } from "node:test";

import { PluginRegistry } from "../dist/index.js";

test("plugin registry installs once and uninstalls through the supplied context", () => {
  const registry = new PluginRegistry();
  const calls = [];
  const context = { label: "engine" };
  const plugin = {
    id: "example-plugin",
    version: "1.0.0",
    install(receivedContext) {
      calls.push(`install:${receivedContext.label}`);
    },
    uninstall(receivedContext) {
      calls.push(`uninstall:${receivedContext.label}`);
    },
  };

  registry.register(plugin, context);
  assert.equal(registry.get(plugin.id), plugin);
  assert.equal(registry.unregister(plugin.id, context), true);
  assert.equal(registry.unregister(plugin.id, context), false);
  assert.deepEqual(calls, ["install:engine", "uninstall:engine"]);
});

test("plugin registry rejects duplicate identifiers", () => {
  const registry = new PluginRegistry();
  const plugin = { id: "same", version: "1", install() {} };

  registry.register(plugin, undefined);
  assert.throws(() => registry.register(plugin, undefined), /already registered/);
});
