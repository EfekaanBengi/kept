// Copies the program IDL and types from `anchor build` into src/idl.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const target = join(web, "..", "target");
const out = join(web, "src", "idl");

mkdirSync(out, { recursive: true });
copyFileSync(join(target, "idl", "kept.json"), join(out, "kept.json"));
copyFileSync(join(target, "types", "kept.ts"), join(out, "kept.ts"));
console.log("copied kept.json and kept.ts to src/idl");
