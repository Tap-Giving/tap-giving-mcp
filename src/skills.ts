// Skills over MCP: the io.modelcontextprotocol/skills extension
// (SEP-2640). The server publishes its playbook as an Agent Skill
// beside its tools; a host sees the name and description from
// skills/list and reads SKILL.md through resources/read only when the
// task calls for it.
//
// This server is a hand-rolled JSON-RPC Worker with no MCP SDK, so
// there is no framework skills mechanism to reuse: the entries are
// built here from src/skills-data.ts, the module tools/build-skills.mjs
// generates from skills/<name>/ with each file's SHA-256 digest and
// byte size computed from the raw bytes on disk. The manifest is
// therefore static (an array, never "dynamic").

import { SKILLS_DATA, type SkillData, type SkillFileData } from "./skills-data.ts";

export const SKILLS_EXTENSION_ID = "io.modelcontextprotocol/skills";
export const SKILL_URI_PREFIX = "skill://";
// Freshness hint for listings and entries (CacheableResult). The
// content only changes on a deploy, so five minutes is conservative.
export const SKILLS_TTL_MS = 300_000;
export const SKILLS_CACHE_SCOPE = "public";

export interface SkillResource {
  uri: string;
  digest: string;
  size: number;
}

export interface SkillEntry {
  uri: string;
  frontmatter: Record<string, string>;
  resources: SkillResource[];
}

export function skillFileUri(skillName: string, path: string): string {
  return `${SKILL_URI_PREFIX}${skillName}/${path}`;
}

export function skillUri(skillName: string): string {
  return skillFileUri(skillName, "SKILL.md");
}

function entryFor(skill: SkillData): SkillEntry {
  return {
    uri: skillUri(skill.name),
    frontmatter: { ...skill.frontmatter },
    resources: skill.files.map((f) => ({
      uri: skillFileUri(skill.name, f.path),
      digest: `sha256:${f.sha256}`,
      size: f.size,
    })),
  };
}

export function listSkillEntries(): SkillEntry[] {
  return SKILLS_DATA.map(entryFor);
}

export function getSkillEntry(uri: string): SkillEntry | null {
  const skill = SKILLS_DATA.find((s) => skillUri(s.name) === uri);
  return skill ? entryFor(skill) : null;
}

export function findSkillFile(uri: string): { skill: SkillData; file: SkillFileData } | null {
  for (const skill of SKILLS_DATA) {
    for (const file of skill.files) {
      if (skillFileUri(skill.name, file.path) === uri) return { skill, file };
    }
  }
  return null;
}

// resources/list rows for every skill file. SKILL.md carries the
// frontmatter name and description, as the extension recommends.
export function skillResourceListing(): Array<Record<string, unknown>> {
  const rows: Array<Record<string, unknown>> = [];
  for (const skill of SKILLS_DATA) {
    for (const file of skill.files) {
      const isSkillMd = file.path === "SKILL.md";
      rows.push({
        uri: skillFileUri(skill.name, file.path),
        name: isSkillMd ? skill.frontmatter.name : file.path,
        ...(isSkillMd ? { description: skill.frontmatter.description } : {}),
        mimeType: file.mimeType,
        size: file.size,
      });
    }
  }
  return rows;
}

export const SKILLS_INSTRUCTIONS_POINTER =
  "Skill: the end-to-end playbook for building a tap, from first interest to a finished design and order, is served as " +
  skillUri("build-a-tap") + " (Skills over MCP); load it when a person wants to design, price, or order tap discs.";
