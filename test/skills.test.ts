// Skills over MCP (io.modelcontextprotocol/skills, SEP-2640): the
// server advertises the extension beside the resources capability,
// answers skills/list and skills/get, serves every skill file through
// resources/read, and publishes a manifest whose digests and sizes
// match the committed files byte for byte. The frontmatter in each
// entry must equal the SKILL.md frontmatter field for field, and the
// served skill must stay inside the public-content rules.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import worker from "../src/index.ts";
import type { Env } from "../src/env.ts";
import { SKILLS_DATA } from "../src/skills-data.ts";
import { SKILLS_EXTENSION_ID } from "../src/skills.ts";

const SKILL_NAME = "build-a-tap";
const SKILL_URI = `skill://${SKILL_NAME}/SKILL.md`;
const SKILL_DIR = new URL(`../skills/${SKILL_NAME}/`, import.meta.url).pathname;

// None of these paths touch KV; a bare env is enough.
const env = {} as Env;

async function rpc(method: string, params: Record<string, unknown> = {}): Promise<any> {
  const res = await worker.fetch(new Request("https://tap.giving/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }), env);
  assert.equal(res.status, 200);
  return res.json();
}

function sha256(bytes: Uint8Array | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir).sort()) {
    const full = join(dir, e);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

// An independent reader of the SKILL.md frontmatter, written apart
// from the generator's, so a parity pass means two readers agree.
function readFrontmatter(text: string): Record<string, string> {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  assert.ok(m, "SKILL.md begins with YAML frontmatter");
  const fm: Record<string, string> = {};
  for (const line of m[1].split("\n").filter((l) => l.trim() !== "")) {
    const i = line.indexOf(": ");
    assert.ok(i > 0, `frontmatter line is key: value (${line})`);
    fm[line.slice(0, i)] = line.slice(i + 2);
  }
  return fm;
}

const diskBytes = readFileSync(join(SKILL_DIR, "SKILL.md"));
const diskText = new TextDecoder().decode(diskBytes);

test("initialize advertises the skills extension together with the resources capability", async () => {
  const r = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "skills-test", version: "1" } });
  const caps = r.result.capabilities;
  assert.ok(caps.resources, "resources capability declared");
  assert.deepEqual(caps.extensions, { [SKILLS_EXTENSION_ID]: {} });
  assert.equal(SKILLS_EXTENSION_ID, "io.modelcontextprotocol/skills");
  assert.ok(r.result.instructions.includes(SKILL_URI), "instructions point at the skill URI");
});

test("skills/list returns the build-a-tap entry with a complete manifest", async () => {
  const r = await rpc("skills/list");
  assert.equal(r.result.resultType, "complete");
  assert.equal(typeof r.result.ttlMs, "number");
  assert.equal(r.result.cacheScope, "public");
  assert.equal(r.result.nextCursor, undefined);
  const entry = r.result.skills.find((s: any) => s.uri === SKILL_URI);
  assert.ok(entry, "build-a-tap is listed");
  assert.equal(entry.uri.split("/").at(-2), entry.frontmatter.name, "final skill-path segment equals the name");
  // The manifest lists every file in the skill directory exactly once.
  const diskFiles = walk(SKILL_DIR).map((f) => relative(SKILL_DIR, f).split(sep).join("/")).sort();
  const listed = entry.resources.map((x: any) => x.uri.slice(`skill://${SKILL_NAME}/`.length)).sort();
  assert.deepEqual(listed, diskFiles);
  assert.ok(entry.resources.some((x: any) => x.uri === SKILL_URI), "manifest includes SKILL.md itself");
});

test("manifest digests and sizes match the committed files byte for byte", async () => {
  const r = await rpc("skills/list");
  const entry = r.result.skills.find((s: any) => s.uri === SKILL_URI);
  for (const res of entry.resources) {
    assert.match(res.digest, /^sha256:[0-9a-f]{64}$/, "digest format is sha256:<64 lowercase hex>");
    const path = res.uri.slice(`skill://${SKILL_NAME}/`.length);
    const bytes = readFileSync(join(SKILL_DIR, path));
    assert.equal(res.size, bytes.length, `${path}: size equals the committed byte length`);
    assert.equal(res.digest, `sha256:${sha256(bytes)}`, `${path}: digest equals SHA-256 of the committed bytes`);
  }
  // The generated module agrees with disk too (catches a stale `npm run skills`).
  const data = SKILLS_DATA.find((s) => s.name === SKILL_NAME)!;
  const md = data.files.find((f) => f.path === "SKILL.md")!;
  assert.equal(md.text, diskText, "src/skills-data.ts carries the committed SKILL.md verbatim (run npm run skills)");
});

test("skills/get returns the same entry as skills/list, and -32602 for anything else", async () => {
  const list = await rpc("skills/list");
  const listed = list.result.skills.find((s: any) => s.uri === SKILL_URI);
  const got = await rpc("skills/get", { uri: SKILL_URI });
  assert.equal(got.result.resultType, "complete");
  assert.equal(typeof got.result.ttlMs, "number");
  assert.equal(got.result.cacheScope, "public");
  assert.deepEqual(got.result.skill, listed);
  for (const bad of ["skill://nfc-tap-builder/SKILL.md", `skill://${SKILL_NAME}`, "skill://nope/SKILL.md", ""]) {
    const e = await rpc("skills/get", { uri: bad });
    assert.equal(e.error?.code, -32602, `skills/get ${bad || "(empty)"} is Invalid params`);
  }
});

test("resources/read serves SKILL.md whose bytes verify against the manifest", async () => {
  const got = await rpc("skills/get", { uri: SKILL_URI });
  const manifest = got.result.skill.resources.find((x: any) => x.uri === SKILL_URI);
  const r = await rpc("resources/read", { uri: SKILL_URI });
  const c = r.result.contents[0];
  assert.equal(c.uri, SKILL_URI);
  assert.equal(c.mimeType, "text/markdown");
  const bytes = new TextEncoder().encode(c.text);
  assert.equal(bytes.length, manifest.size, "read length equals manifest size");
  assert.equal(`sha256:${sha256(bytes)}`, manifest.digest, "read digest equals manifest digest");
  assert.equal(c.text, diskText);
  const missing = await rpc("resources/read", { uri: `skill://${SKILL_NAME}/references/none.md` });
  assert.equal(missing.error?.code, -32602);
});

test("resources/list carries the SKILL.md resource with frontmatter name and description", async () => {
  const r = await rpc("resources/list");
  const row = r.result.resources.find((x: any) => x.uri === SKILL_URI);
  assert.ok(row, "SKILL.md is listed");
  assert.equal(row.mimeType, "text/markdown");
  const fm = readFrontmatter(diskText);
  assert.equal(row.name, fm.name);
  assert.equal(row.description, fm.description);
  assert.ok(r.result.resources.some((x: any) => String(x.uri).startsWith("tapgiving://explainer/")), "explainer resources still listed");
});

test("frontmatter parity: skills/list, skills/get, and the served SKILL.md agree field for field", async () => {
  const list = await rpc("skills/list");
  const get = await rpc("skills/get", { uri: SKILL_URI });
  const read = await rpc("resources/read", { uri: SKILL_URI });
  const fromFile = readFrontmatter(read.result.contents[0].text);
  assert.deepEqual(list.result.skills[0].frontmatter, fromFile);
  assert.deepEqual(get.result.skill.frontmatter, fromFile);
  assert.deepEqual(readFrontmatter(diskText), fromFile);
});

test("SKILL.md follows the Agent Skills rules and the server-supplied skill restrictions", () => {
  const fm = readFrontmatter(diskText);
  assert.deepEqual(Object.keys(fm).sort(), ["description", "name"], "frontmatter carries only name and description");
  assert.match(fm.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.ok(fm.name.length >= 1 && fm.name.length <= 64);
  assert.equal(fm.name, SKILL_NAME, "name equals the directory name");
  assert.ok(fm.description.length >= 1 && fm.description.length <= 1024);
  const body = diskText.slice(diskText.indexOf("\n---\n", 4) + 5);
  assert.ok(!/!`/.test(diskText), "no exclamation-mark shell commands");
  assert.ok(!/(^|\s)@[\w./-]/m.test(body), "no at-sign file references");
  assert.ok(!diskText.includes("CLAUDE_PROJECT_DIR"), "no CLAUDE_PROJECT_DIR substitution");
  // Spec limits: 512 files, 16 MiB per skill.
  const files = walk(SKILL_DIR);
  assert.ok(files.length <= 512);
  assert.ok(files.reduce((s, f) => s + statSync(f).size, 0) <= 16 * 1024 * 1024);
});

test("the served skill stays inside the public-content rules", () => {
  assert.ok(!/[^\x00-\x7F]/.test(diskText), "ASCII only (no em dash or other typographic characters)");
  for (const banned of [/ryan/i, /shook/i, /\bCRM\b/, /zbtech/i, /catherine/i, /stripe/i, /guarantee/i, /WELCOME10/, /INVREQ/]) {
    assert.ok(!banned.test(diskText), `SKILL.md carries nothing matching ${banned}`);
  }
  const emails = diskText.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? [];
  assert.deepEqual([...new Set(emails)], ["hello@tap.giving"], "the only address is the published contact");
  // The published tiers, as the price contract states them.
  for (const line of ["| 100 to 199 | $5.00 |", "| 200 to 399 | $4.00 |", "| 400 to 799 | $3.50 |", "| 800 or more | $3.00 |"]) {
    assert.ok(diskText.includes(line), `tier line present: ${line}`);
  }
});
