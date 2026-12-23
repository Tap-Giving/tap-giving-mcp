// Agent guide round 2 (2026-12-23): read-only GET on plain HTTP for
// get_discovery, get_artwork_spec, and get_examples; the logo-only
// delivered-example policy on every returned pick; and the skill
// clarification plus conditional first-order price sentence.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../src/index.ts";
import { EXAMPLES_INDEX } from "../src/examples-data.ts";
import type { Env } from "../src/env.ts";

class MemoryKV {
  store = new Map<string, string>();
  async get(key: string, type?: string): Promise<unknown> {
    const raw = this.store.get(key) ?? null;
    if (raw === null) return null;
    if (type === "json") return JSON.parse(raw);
    if (type === "arrayBuffer") {
      const bin = atob(raw);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return u8.buffer;
    }
    return raw;
  }
  async put(key: string, value: unknown): Promise<void> {
    if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
      const u8 = value instanceof ArrayBuffer
        ? new Uint8Array(value)
        : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
      let bin = "";
      for (const b of u8) bin += String.fromCharCode(b);
      this.store.set(key, btoa(bin));
    } else {
      this.store.set(key, String(value));
    }
  }
  async delete(key: string): Promise<void> { this.store.delete(key); }
  async list(): Promise<{ keys: Array<{ name: string }>; list_complete: boolean }> {
    return { keys: [...this.store.keys()].map((name) => ({ name })), list_complete: true };
  }
}

const PNG_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=";

async function makeEnv(): Promise<Env> {
  const artwork = new MemoryKV();
  const png = Buffer.from(PNG_B64, "base64");
  const bytes = png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer;
  for (const e of EXAMPLES_INDEX) await artwork.put(`EXAMPLE:${e.id}`, bytes);
  return {
    MCP_KEYS: new MemoryKV() as unknown as KVNamespace,
    MCP_ARTWORK: artwork as unknown as KVNamespace,
    ORDERS: new MemoryKV() as unknown as KVNamespace,
    DEV_ORDERS: new MemoryKV() as unknown as KVNamespace,
  } as unknown as Env;
}

async function getJson(env: Env, path: string): Promise<{ status: number; body: any }> {
  const res = await worker.fetch(new Request(`https://tap.giving${path}`), env);
  return { status: res.status, body: await res.json() };
}

async function postJson(env: Env, name: string, args: Record<string, unknown>): Promise<{ status: number; body: any }> {
  const res = await worker.fetch(new Request(`https://tap.giving/mcp/http/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(args),
  }), env);
  return { status: res.status, body: await res.json() };
}

const POLICY_PARTS = [
  /QR code/,
  /divider/,
  /tap prompt/,
  /captions/,
  /icon slots/,
  /logo-only governs/i,
  /palette, background, logo placement, logo scale, and general balance/,
  /do not match its type hierarchy/i,
  /wordmark inside the organization's own logo is part of the logo/,
  /team design exception/,
];

function assertPolicy(text: string, label: string): void {
  for (const part of POLICY_PARTS) assert.match(text, part, `${label}: policy carries ${part}`);
  assert.match(text, /[Dd]o not copy/, `${label}: policy says do not copy`);
}

test("GET read tools return the same payload as POST, with query parameters mirrored", async () => {
  const env = await makeEnv();
  const cases: Array<{ path: string; name: string; args: Record<string, unknown> }> = [
    { path: "/mcp/http/get_discovery", name: "get_discovery", args: {} },
    {
      path: "/mcp/http/get_discovery?intent=" + encodeURIComponent("a church wants 200 discs"),
      name: "get_discovery",
      args: { intent: "a church wants 200 discs" },
    },
    { path: "/mcp/http/get_artwork_spec", name: "get_artwork_spec", args: {} },
    {
      path: "/mcp/http/get_artwork_spec?shape=round&chosenExampleRef=1",
      name: "get_artwork_spec",
      args: { shape: "round", chosenExampleRef: "1" },
    },
    {
      path: "/mcp/http/get_artwork_spec?shape=square",
      name: "get_artwork_spec",
      args: { shape: "square" },
    },
    { path: "/mcp/http/get_examples", name: "get_examples", args: {} },
    {
      path: "/mcp/http/get_examples?offset=9&count=9",
      name: "get_examples",
      args: { offset: 9, count: 9 },
    },
    {
      path: "/mcp/http/get_examples?shape=square&offset=0&count=2",
      name: "get_examples",
      args: { shape: "square", offset: 0, count: 2 },
    },
    {
      path: "/mcp/http/get_examples?shape=all&offset=18",
      name: "get_examples",
      args: { shape: "all", offset: 18 },
    },
  ];
  for (const c of cases) {
    const got = await getJson(env, c.path);
    const posted = await postJson(env, c.name, c.args);
    assert.equal(got.status, 200, `${c.path}: GET succeeds`);
    assert.equal(posted.status, 200, `${c.name}: POST still succeeds`);
    assert.deepEqual(got.body, posted.body, `${c.path}: GET payload equals POST payload`);
  }
});

test("invalid GET query parameters return 400 JSON errors naming the parameter", async () => {
  const env = await makeEnv();
  const bad: Array<{ path: string; needle: RegExp }> = [
    { path: "/mcp/http/get_artwork_spec?shape=oval", needle: /shape/ },
    { path: "/mcp/http/get_examples?shape=oval", needle: /shape/ },
    { path: "/mcp/http/get_examples?offset=-1", needle: /offset/ },
    { path: "/mcp/http/get_examples?offset=1.5", needle: /offset/ },
    { path: "/mcp/http/get_examples?offset=abc", needle: /offset/ },
    { path: "/mcp/http/get_examples?count=0", needle: /count/ },
    { path: "/mcp/http/get_examples?count=10", needle: /count/ },
    { path: "/mcp/http/get_examples?count=nine", needle: /count/ },
    { path: "/mcp/http/get_discovery?bogus=1", needle: /bogus/ },
    { path: "/mcp/http/get_examples?offset=1&offset=2", needle: /offset/ },
    { path: "/mcp/http/get_artwork_spec?chosenExampleRef=no-such-example", needle: /chosenExampleRef/ },
  ];
  for (const c of bad) {
    const got = await getJson(env, c.path);
    assert.equal(got.status, 400, `${c.path}: invalid query is 400`);
    assert.equal(got.body.error.code, "invalid_input", `${c.path}: error code`);
    assert.match(got.body.error.message, c.needle, `${c.path}: message names the parameter`);
  }
});

test("POST behavior is unchanged and other tools stay POST-only on GET", async () => {
  const env = await makeEnv();
  const quote = await postJson(env, "get_quote", { quantity: 200, antiMetalCount: 0 });
  assert.equal(quote.status, 200);
  assert.equal(quote.body.grandTotalCents, 80000, "200 discs list total stays $800");
  assert.equal(quote.body.firstOrderTotalCents, 72000, "200 discs first-order total stays $720");
  const capped = await postJson(env, "get_examples", { count: 27 });
  assert.equal(capped.status, 200);
  assert.equal(capped.body.returned, 9, "POST count above the cap still caps at 9");
  for (const name of ["get_quote", "get_product", "get_order_questions", "submit_artwork", "start_order_intent", "get_recap", "create_order", "get_order_status"]) {
    const got = await getJson(env, `/mcp/http/${name}`);
    assert.equal(got.status, 405, `GET ${name} stays 405`);
    assert.match(got.body.error.message, /POST required/, `GET ${name} says POST required`);
  }
  const unknown = await getJson(env, "/mcp/http/no_such_tool");
  assert.equal(unknown.status, 404, "unknown tool stays 404");
});

test("examples policy covers the central field and every one of the 27 picks", async () => {
  const env = await makeEnv();
  const seen = new Set<string>();
  for (const offset of [0, 9, 18]) {
    const page = await getJson(env, `/mcp/http/get_examples?offset=${offset}`);
    assert.equal(page.status, 200);
    assertPolicy(page.body.artworkPolicy, `get_examples offset ${offset} central policy`);
    assert.ok(page.body.examples.length > 0, `offset ${offset} returns picks`);
    for (const entry of page.body.examples) {
      seen.add(entry.id);
      assertPolicy(entry.reproduction, `${entry.id} reproduction`);
    }
  }
  assert.equal(seen.size, 27, "all 27 delivered examples are covered across the three pages");
  const spec = await getJson(env, "/mcp/http/get_artwork_spec?shape=round");
  assert.equal(spec.status, 200);
  assertPolicy(spec.body.artworkPolicy, "get_artwork_spec artworkPolicy");
  for (const entry of spec.body.examples) assertPolicy(entry.reproduction, `${entry.id} spec reproduction`);
  const checklist: string[] = spec.body.verifyAgainstExample.checklist;
  assert.deepEqual(
    checklist,
    ["palette", "background", "logo placement", "logo scale", "general balance", "safe zones", "flat solid background"],
    "verify checklist compares only logo-only-safe points",
  );
});

test("registry usage and self-description publish the GET reads", async () => {
  const env = await makeEnv();
  const registry = await getJson(env, "/mcp/http");
  assert.equal(registry.status, 200);
  for (const name of ["get_discovery", "get_artwork_spec", "get_examples"]) {
    assert.ok(registry.body.usage.includes(`/mcp/http/${name}`), `usage names GET ${name}`);
  }
  assert.match(registry.body.usage, /every other tool is POST-only/);
  const self = await worker.fetch(new Request("https://tap.giving/mcp"), env);
  const text = await self.text();
  assert.match(text, /GET \/mcp\/http\/get_discovery/);
  assert.match(text, /every other tool is POST-only/);
});

test("skills carry the clarification, corrected proof comparison, GET reads, and price sentence", () => {
  const build = readFileSync(new URL("../skills/build-a-tap/SKILL.md", import.meta.url), "utf8");
  const root = readFileSync(new URL("../SKILL.md", import.meta.url), "utf8");
  const nfc = readFileSync(new URL("../skills/nfc-tap-builder/SKILL.md", import.meta.url), "utf8");
  for (const [label, text] of [["build-a-tap", build], ["root", root], ["nfc-tap-builder", nfc]] as const) {
    assertPolicy(text, `${label} skill`);
    assert.match(text, /conditional 10 percent discount on the discs/, `${label}: conditional discount sentence`);
    assert.match(text, /200 discs are \$4\.00 per disc list and \$3\.60 per disc on an eligible first order/, `${label}: 200-disc example`);
    assert.match(text, /quote shows the list total and the conditional first-order total/, `${label}: quote shows both totals`);
    assert.match(text, /get_examples/, `${label}: GET read named`);
    assert.match(text, /POST-only/, `${label}: other tools POST-only`);
  }
  assert.match(
    build,
    /compare it with the chosen example only for palette, background, logo placement, logo scale, general balance, safe zones, and flat solid background/,
    "proof flow compares only logo-only-safe points",
  );
  assert.ok(
    !build.includes("(layout, palette, icon treatment, type hierarchy, safe zones, flat solid background)"),
    "old proof-flow comparison list is gone",
  );
  assert.ok(!build.includes("WELCOME10"), "build-a-tap skill names no discount code");
});
