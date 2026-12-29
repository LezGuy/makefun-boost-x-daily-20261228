// Boost make.fun's newest posts on X — entry program (draft, not submitted).
//
// The entry itself is the set of public X posts named in POSTS.json: up to
// four quote/reply posts, all from one public account, each answering a
// different @makefunai pool post and carrying make.fun / @makefunai plus a
// play code, with a like on each pool post answered.
//
// This program does no network access. It validates POSTS.json against the
// shape the bounty requires and writes a small dossier describing the entry,
// so a grader run is deterministic and reproducible offline.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? join(here, "output");

type PostRef = { url: string; handle: string; id: string };

function parsePostUrl(raw: unknown): PostRef {
  if (typeof raw !== "string") {
    throw new Error(`POSTS.json entry is not a string: ${String(raw)}`);
  }
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Post URL must be http(s): ${raw}`);
  }
  const host = url.hostname.toLowerCase();
  if (host !== "x.com" && host !== "twitter.com" && host !== "www.x.com" && host !== "www.twitter.com") {
    throw new Error(`Post URL host must be x.com or twitter.com: ${raw}`);
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length !== 3 || parts[1] !== "status" || !/^\d+$/.test(parts[2])) {
    throw new Error(`Post URL must look like https://x.com/<handle>/status/<id>: ${raw}`);
  }
  // X handles are 1-15 characters: letters, digits and underscores only.
  if (!/^[A-Za-z0-9_]{1,15}$/.test(parts[0])) {
    throw new Error(`Post URL handle is not a valid X handle: ${raw}`);
  }
  return { url: `https://x.com/${parts[0]}/status/${parts[2]}`, handle: parts[0], id: parts[2] };
}

function main(): void {
  const raw = readFileSync(join(here, "POSTS.json"), "utf8");
  const data: unknown = JSON.parse(raw);
  if (typeof data !== "object" || data === null || !("posts" in data)) {
    throw new Error('POSTS.json must be an object like {"posts": ["https://x.com/<handle>/status/<id>"]}');
  }
  const list = (data as { posts: unknown }).posts;
  if (!Array.isArray(list) || list.length < 1 || list.length > 4) {
    throw new Error("POSTS.json must name between 1 and 4 posts");
  }

  const posts = list.map(parsePostUrl);
  const handles = new Set(posts.map((p) => p.handle.toLowerCase()));
  if (handles.size !== 1) {
    throw new Error(`All posts must come from one X account, found: ${[...handles].join(", ")}`);
  }
  const ids = new Set(posts.map((p) => p.id));
  if (ids.size !== posts.length) {
    throw new Error("POSTS.json names the same post more than once");
  }

  const dossier = {
    bounty: "boost-x-daily-20261228-2000",
    title: "Boost make.fun's newest posts on X",
    account: posts[0].handle,
    post_count: posts.length,
    posts: posts.map((p) => p.url),
    note: "Offline shape check only: this program validates the POSTS.json URL format, handle format, count, single account and uniqueness. It does not verify post content, quote/reply targets, play codes, public visibility or likes; those are checked by make.fun against X.",
  };

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, "dossier.json"), JSON.stringify(dossier, null, 2) + "\n", "utf8");
  console.log(`Validated ${posts.length} post(s) from @${posts[0].handle}; dossier written.`);
}

main();
