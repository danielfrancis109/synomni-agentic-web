// Checks that the Synomni Chamber site's network, manifest and actions work together.
// Run: node --test "tests/*.test.mjs"
// Uses the real runtime and the real page code, with a scripted model. No LLM provider
// and no Synomni server is called: fetch is replaced with a recorder in these tests.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork } from "../runtime/kernel.js";
import { buildToolTable, dispatchToolCall, runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { StubDocument } from "./stub_document.mjs";

const NETWORK_NAME = "synomni_chamber";
const BASE = "http://localhost:8080";
const ROOT = new URL("../", import.meta.url);
const FAKE_TOKEN = "omk_test_only_not_a_real_token_000";

globalThis.document = StubDocument.fromHtml(await readFile(new URL("../index.html", import.meta.url), "utf8"), `${BASE}/`);
const { registerActions } = await import("../site-actions.js");
const { registerActions: registerBridgeActions } = await import("../bridge/bridge-actions.js");
const { AssistantMount } = await import("../site.js");
const { SynomniPage } = await import("../page.js");

// Record every fetch. Nothing leaves the machine.
const fetches = [];
let fetchReply = () => ({ status: 200, body: {} });
globalThis.fetch = async (url, init = {}) => {
  fetches.push({ url: String(url), init });
  const reply = fetchReply(String(url), init);
  if (reply instanceof Error) throw reply;
  return {
    ok: reply.status >= 200 && reply.status < 300,
    status: reply.status,
    json: async () => reply.body,
    text: async () => JSON.stringify(reply.body),
  };
};

async function json(path) {
  return JSON.parse(await readFile(new URL(path, ROOT), "utf8"));
}

async function load() {
  const config = await json(`${NETWORK_NAME}.network.json`);
  const manifest = await json("agent-manifest.json");
  return { config, manifest, network: new AgentNetwork(config, NETWORK_NAME) };
}

const scope = () => ({ base: BASE, network: NETWORK_NAME });

async function registry(register = registerActions) {
  const reg = new ActionRegistry();
  await register({ register: reg.register.bind(reg, scope()) });
  return reg;
}

function context(loaded, reg, model, confirm, frontMan) {
  return {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: reg,
    baseOrigin: BASE,
    displayOrigin: new URL(BASE).host,
    trace: new TraceBus(),
    isTop: true,
    frontMan: frontMan || loaded.network.findFrontMan(),
    history: [],
    llm: model,
    confirmWebsiteActions: confirm,
  };
}

async function toolsOf(loaded, ctx, agent) {
  const spec = loaded.network.getAgentSpec(agent);
  const table = await buildToolTable(ctx, spec, [], null);
  return table;
}

function ref(reg, name) {
  for (const entry of reg.catalog(scope())) {
    if (entry.name === name) return entry.ref;
  }
  throw new Error(`Action ${name} is not registered.`);
}

async function call(reg, name, args, confirm) {
  const plan = reg.prepare({ kind: "action", action: ref(reg, name), arguments: args });
  const receipts = await reg.execute(plan, confirm, `test-${name}`);
  return receipts[0];
}

function setTokenField(value) {
  const field = document.getElementById("synomni-token");
  field.value = value;
}

test("every published JSON file parses", async () => {
  for (const path of ["agent-manifest.json", "synomni_chamber.network.json", "links.json", "agent-mcp.json", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json", "bridge/agent-manifest.json"]) {
    await json(path);
  }
});

test("manifest has the required fields and points at real files", async () => {
  const m = await json("agent-manifest.json");
  assert.equal(m.brand, "Synomni Chamber");
  const n = m.networks[0];
  assert.equal(n.name, NETWORK_NAME);
  assert.equal(n.front_man, "chamber_coordinator");
  assert.equal(n.hocon, "./synomni_chamber.network.json");
  await readFile(new URL(n.hocon, ROOT));
  assert.ok(m.llm_router.base_url.startsWith("https://"));
  assert.ok(m.llm_router.byok_router.startsWith("https://"));
  assert.equal(m.peer_policy.mode, "closed");
  assert.deepEqual(m.allowed_peers, ["https://pizza.wwaw.org"]);
  assert.equal(m.linking.protocol, "nsdeploy-link/v1");
  assert.equal(m.linking.exports[0].network, NETWORK_NAME);
  assert.equal(m.deployment.mode, "static");
  assert.equal(m.deployment.direct_byok, true);
  assert.equal(m.actions.module, "./site-actions.js");
  assert.equal(m.actions.bridge, "./bridge/action-bridge.html");
  await readFile(new URL(m.actions.module, ROOT));
  await readFile(new URL(m.actions.bridge, ROOT));
  assert.deepEqual(m.actions.agentTools, ["get_synomni_public_state", "search_public_docs", "connect_synomni_token", "retrieve_context", "start_demo_conference"]);
});

test("network has the three agents, a valid front agent, and no unresolved includes or env vars", async () => {
  const loaded = await load();
  assert.equal(loaded.network.findFrontMan(), "chamber_coordinator");
  const names = loaded.config.tools.map((t) => t.name);
  for (const name of ["chamber_coordinator", "memory_specialist", "conference_specialist"]) assert.ok(names.includes(name), name);
  const text = await readFile(new URL("synomni_chamber.network.json", ROOT), "utf8");
  assert.doesNotMatch(text, /\$\{[^}]*\}/, "environment substitution left in the network");
  assert.doesNotMatch(text, /^\s*include\s/m, "include left in the network");
  assert.doesNotMatch(text, /<[a-z_]+>|TODO/);
  const coordinator = loaded.config.tools.find((t) => t.name === "chamber_coordinator");
  assert.ok(coordinator.tools.includes("memory_specialist"));
  assert.ok(coordinator.tools.includes("conference_specialist"));
  assert.ok(coordinator.tools.includes("https://pizza.wwaw.org/little_oven_pizza"));
  assert.equal(loaded.config.link_labels["https://pizza.wwaw.org/little_oven_pizza"], "Little Oven Pizza (official example)");
  // Private context is deny-by-default: no agent allows sly_data to a partner.
  assert.doesNotMatch(text, /to_downstream/);
});

test("HOCON source and resolved JSON are in sync", async () => {
  const skill = process.env.AGENTIC_WEB_SKILL || "/workspace/agentic-web-upstream/skills/agentify-website";
  try {
    await readFile(`${skill}/scripts/build_network.mjs`);
  } catch {
    return; // upstream checkout not present; the JSON checks above still run
  }
  const out = execFileSync("node", [`${skill}/scripts/build_network.mjs`, "synomni_chamber.hocon", "--manifest", "agent-manifest.json", "--check"], { cwd: new URL(ROOT).pathname, encoding: "utf8" });
  assert.match(out, /OK/);
  assert.doesNotMatch(out, /WARNING|ERROR/);
});

test("links.json and discovery files describe this network and the official example peer", async () => {
  const links = await json("links.json");
  assert.equal(links.version, 1);
  assert.ok(Object.hasOwn(links.networks, NETWORK_NAME));
  assert.equal(links.peers.imports[0].url, "https://pizza.wwaw.org/little_oven_pizza");
  const wk = await json(".well-known/nsdeploy.json");
  const m = await json("agent-manifest.json");
  assert.deepEqual(wk.exports, m.linking.exports);
  const mcp = await json("agent-mcp.json");
  assert.equal(mcp.available, false);
});

test("every JavaScript file parses", async () => {
  const files = [];
  async function walk(dir) {
    for (const entry of await readdir(new URL(dir, ROOT), { withFileTypes: true })) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      const path = `${dir}${entry.name}`;
      if (entry.isDirectory()) await walk(`${path}/`);
      else if (/\.(js|mjs)$/.test(entry.name)) files.push(path);
    }
  }
  await walk("");
  assert.ok(files.length > 10);
  for (const file of files) {
    execFileSync("node", ["--check", new URL(file, ROOT).pathname], { stdio: "pipe" });
  }
});

test("runtime is the official copy, unchanged", async () => {
  const skill = process.env.AGENTIC_WEB_SKILL || "/workspace/agentic-web-upstream/skills/agentify-website";
  try {
    await readdir(`${skill}/runtime`);
  } catch {
    return;
  }
  execFileSync("diff", ["-r", `${skill}/runtime`, new URL("runtime", ROOT).pathname]);
});

test("site actions register with the right effects", async () => {
  const reg = await registry();
  const effects = Object.fromEntries(reg.catalog(scope()).map((e) => [e.name, e.effect]));
  assert.equal(effects.get_synomni_public_state, "read");
  assert.equal(effects.search_public_docs, "read");
  assert.equal(effects.connect_synomni_token, "irreversible");
  assert.equal(effects.retrieve_context, "irreversible");
  assert.equal(effects.start_demo_conference, "irreversible");
});

test("public reads return bundled public facts and search the FAQ", async () => {
  const reg = await registry();
  const state = await call(reg, "get_synomni_public_state", {}, async () => true);
  assert.equal(state.status, "succeeded");
  assert.equal(state.result.product.name, "Synomni");
  assert.equal(state.result.visitorToken.connected, false);
  const found = await call(reg, "search_public_docs", { query: "conference room modes" }, async () => true);
  assert.equal(found.status, "succeeded");
  assert.ok(found.result.results.some((r) => r.id === "conference-room"));
  const none = await call(reg, "search_public_docs", { query: "zzqx" }, async () => true);
  assert.deepEqual(none.result.results, []);
});

test("the coordinator can call the public read through the runtime", async () => {
  const loaded = await load();
  const reg = await registry();
  const { ScriptedModel } = await import("./scripted_model.mjs");
  const model = new ScriptedModel([{ tool: "website_get_synomni_public_state", arguments: {} }, { text: "Synomni is a multi-AI workspace." }]);
  const ctx = context(loaded, reg, model, async () => true);
  const result = await runAgent(ctx, ctx.frontMan, "What is Synomni?", null, []);
  assert.ok(model.toolNames(0).includes("website_get_synomni_public_state"));
  assert.equal(model.toolResults(1)[0].status, "succeeded");
  assert.match(result.text, /Synomni/);
});

test("specialists are offered only their own opt-in actions", async () => {
  const loaded = await load();
  const reg = await registry();
  const ctx = context(loaded, reg, null, async () => true);
  const memory = [...(await toolsOf(loaded, ctx, "memory_specialist")).toolByName.keys()];
  const conference = [...(await toolsOf(loaded, ctx, "conference_specialist")).toolByName.keys()];
  const front = [...(await toolsOf(loaded, ctx, "chamber_coordinator")).toolByName.keys()];
  assert.ok(memory.includes("website_retrieve_context"));
  assert.ok(!memory.includes("website_start_demo_conference"));
  assert.ok(conference.includes("website_start_demo_conference"));
  assert.ok(!conference.includes("website_retrieve_context"));
  assert.ok(!front.includes("website_retrieve_context"));
  assert.ok(front.includes("memory_specialist"));
});

test("opt-in actions are hidden without a confirmation handler, and a decline runs nothing", async () => {
  const loaded = await load();
  const reg = await registry();
  SynomniPage.forgetToken();
  setTokenField(FAKE_TOKEN);
  const none = context(loaded, reg, null, undefined);
  const memoryNone = await toolsOf(loaded, none, "memory_specialist");
  assert.equal(memoryNone.toolByName.get("website_connect_synomni_token"), undefined);
  assert.equal(memoryNone.toolByName.get("website_retrieve_context"), undefined);

  let asked = 0;
  const declining = context(loaded, reg, null, async () => { asked += 1; return false; });
  const memory = await toolsOf(loaded, declining, "memory_specialist");
  const before = fetches.length;
  const r1 = await dispatchToolCall(declining, memory.toolByName.get("website_connect_synomni_token"), {}, null, []);
  assert.equal(r1.status, "cancelled");
  assert.equal(SynomniPage.isConnected(), false);
  SynomniPage.connectToken();
  const r2 = await dispatchToolCall(declining, memory.toolByName.get("website_retrieve_context"), { query: "project" }, null, []);
  assert.equal(r2.status, "cancelled");
  const conference = await toolsOf(loaded, declining, "conference_specialist");
  const r3 = await dispatchToolCall(declining, conference.toolByName.get("website_start_demo_conference"), { title: "T", topic: "Topic" }, null, []);
  assert.equal(r3.status, "cancelled");
  assert.equal(asked, 3);
  assert.equal(fetches.length, before, "a declined action must not contact Synomni");
  SynomniPage.forgetToken();
});

test("connecting takes the token from the page field into memory only, and never returns it", async () => {
  const reg = await registry();
  SynomniPage.forgetToken();
  setTokenField("");
  const empty = AssistantMount.reviewDetails("connect_synomni_token", {});
  assert.ok(empty.refusal, "an empty token box is refused before the dialog");
  setTokenField(FAKE_TOKEN);
  const receipt = await call(reg, "connect_synomni_token", {}, async () => true);
  assert.equal(receipt.status, "succeeded");
  assert.equal(receipt.result.connected, true);
  assert.equal(SynomniPage.isConnected(), true);
  assert.equal(document.getElementById("synomni-token").value, "", "the field is cleared after connecting");
  assert.doesNotMatch(JSON.stringify(receipt), new RegExp(FAKE_TOKEN));
  const state = await call(reg, "get_synomni_public_state", {}, async () => true);
  assert.equal(state.result.visitorToken.connected, true);
  assert.doesNotMatch(JSON.stringify(state), new RegExp(FAKE_TOKEN));
  // The action takes no token argument, so a model cannot pass one.
  await assert.rejects(call(reg, "connect_synomni_token", { token: FAKE_TOKEN }, async () => true));
});

test("retrieve_context sends the token only in the Authorization header, after confirmation", async () => {
  const reg = await registry();
  SynomniPage.forgetToken();
  setTokenField(FAKE_TOKEN);
  SynomniPage.connectToken();
  fetchReply = () => ({ status: 200, body: { note: "n", memories: [{ kind: "fact", content: "likes tea", status: "confirmed", confidence: 0.9 }], entities: [], unfinished: [], snippets: [] } });
  let asked = 0;
  const before = fetches.length;
  const receipt = await call(reg, "retrieve_context", { query: "tea" }, async () => { asked += 1; return true; });
  assert.equal(asked, 1);
  assert.equal(receipt.status, "succeeded");
  assert.equal(receipt.result.ok, true);
  assert.equal(receipt.result.context.memories[0].content, "likes tea");
  const sent = fetches.slice(before);
  assert.equal(sent.length, 1);
  assert.ok(sent[0].url.startsWith("https://synomni.infinitybuilds.download/api/v1/context?q=tea"));
  assert.ok(!sent[0].url.includes(FAKE_TOKEN));
  assert.equal(sent[0].init.headers.Authorization, `Bearer ${FAKE_TOKEN}`);
  assert.equal(sent[0].init.credentials, "omit");
  assert.doesNotMatch(JSON.stringify(receipt), new RegExp(FAKE_TOKEN));
});

test("start_demo_conference posts a demo conference after confirmation, and refusals change nothing", async () => {
  const reg = await registry();
  fetchReply = () => ({ status: 200, body: { id: "conf_123" } });
  const before = fetches.length;
  const receipt = await call(reg, "start_demo_conference", { title: "Launch plan", topic: "Review the launch plan", mode: "review" }, async () => true);
  assert.equal(receipt.result.ok, true);
  assert.equal(receipt.result.conferenceId, "conf_123");
  const sent = fetches[before];
  assert.equal(sent.init.method, "POST");
  const body = JSON.parse(sent.init.body);
  assert.deepEqual(body.agents.map((a) => a.provider), ["demo", "demo"]);
  assert.equal(body.mode, "review");

  fetchReply = () => ({ status: 401, body: { error: { message: "bad" } } });
  const refused = await call(reg, "start_demo_conference", { title: "x", topic: "y" }, async () => true);
  assert.equal(refused.result.ok, false);
  assert.match(refused.result.reason, /did not accept/);

  fetchReply = () => new TypeError("Failed to fetch");
  const blocked = await call(reg, "retrieve_context", { query: "x" }, async () => true);
  assert.equal(blocked.result.ok, false);
  assert.match(blocked.result.reason, /could not reach/);

  SynomniPage.forgetToken();
  const count = fetches.length;
  const noToken = await call(reg, "retrieve_context", { query: "x" }, async () => true);
  assert.equal(noToken.result.ok, false);
  assert.equal(fetches.length, count);
  assert.ok(AssistantMount.reviewDetails("retrieve_context", { query: "x" }).refusal);
});

test("each opt-in action has its own dialog words, named after what it does", async () => {
  const reg = await registry();
  const irreversible = reg.catalog(scope()).filter((e) => e.effect === "irreversible").map((e) => e.name).sort();
  assert.deepEqual(Object.keys(AssistantMount.DIALOGS).sort(), irreversible);
  for (const name of irreversible) {
    for (const key of ["title", "sentence", "confirm", "decline"]) assert.ok(AssistantMount.DIALOGS[name][key]);
  }
});

test("the bridge shares only the two public reads, with every site, and no token action", async () => {
  const defs = [];
  await registerBridgeActions({ register: (d) => defs.push(d) });
  assert.deepEqual(defs.map((d) => d.name).sort(), ["get_synomni_public_state", "search_public_docs"]);
  for (const d of defs) {
    assert.equal(d.effect, "read");
    assert.equal(d.availability, "bridge");
    assert.deepEqual(d.callerOrigins, ["*"]);
  }
  const state = await defs.find((d) => d.name === "get_synomni_public_state").execute({});
  assert.equal(state.visitorToken, undefined, "the bridge never reports a visitor's token status");
  const bridgeManifest = await json("bridge/agent-manifest.json");
  assert.equal(bridgeManifest.actions.module, "./bridge-actions.js");
});

test("privacy scan: no keys, tokens or private data in the published files", async () => {
  const hits = [];
  async function walk(dir) {
    for (const entry of await readdir(new URL(dir, ROOT), { withFileTypes: true })) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      const path = `${dir}${entry.name}`;
      if (entry.isDirectory()) await walk(`${path}/`);
      else if (!/\.(png|jpg|woff2?|svg)$/.test(entry.name)) {
        const text = await readFile(new URL(path, ROOT), "utf8");
        for (const pattern of [/sk-[A-Za-z0-9_-]{16,}/, /sk-ant-[A-Za-z0-9]/, /xai-[A-Za-z0-9]{16,}/, /AIza[0-9A-Za-z_-]{20,}/, /omk_[A-Za-z0-9]{8,}/, /ghp_[A-Za-z0-9]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /Bearer\s+[A-Za-z0-9._-]{16,}/]) {
          if (pattern.test(text)) hits.push(`${path}: ${pattern}`);
        }
      }
    }
  }
  await walk("");
  assert.deepEqual(hits, []);
  // The token is never persisted.
  for (const file of ["page.js", "site-actions.js", "site.js"]) {
    const text = await readFile(new URL(file, ROOT), "utf8");
    assert.doesNotMatch(text, /localStorage|sessionStorage|document\.cookie/);
  }
});
