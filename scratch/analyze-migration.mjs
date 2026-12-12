import fs from "fs";

const content = fs.readFileSync(
  "supabase/migrations/20261102000001_multi_institution_architecture.sql",
  "utf8",
);

const tables = [...content.matchAll(/CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+([^\s(]+)/gi)].map(
  (m) => m[1],
);
const functions = [...content.matchAll(/CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+([^\s(]+)/gi)].map(
  (m) => m[1],
);
const procedures = [
  ...content.matchAll(/CREATE\s+(?:OR\s+REPLACE\s+)?PROCEDURE\s+([^\s(]+)/gi),
].map((m) => m[1]);
const alters = [
  ...content.matchAll(
    /ALTER\s+TABLE(?:\s+IF\s+EXISTS)?\s+([^\s(]+)\s+ADD\s+COLUMN(?:\s+IF\s+NOT\s+EXISTS)?\s+([^\s,;]+)/gi,
  ),
].map((m) => m[1] + "." + m[2]);
const policies = [
  ...content.matchAll(/CREATE\s+POLICY\s+["']?([^"'\n]+)["']?\s+ON\s+([^\s\n]+)/gi),
].map((m) => m[1] + " ON " + m[2]);
const types = [...content.matchAll(/CREATE\s+TYPE\s+([^\s(]+)/gi)].map((m) => m[1]);
const indexes = [
  ...content.matchAll(
    /CREATE\s+(?:UNIQUE\s+)?INDEX(?:\s+IF\s+NOT\s+EXISTS)?\s+([^\s(]+)\s+ON\s+([^\s(]+)/gi,
  ),
].map((m) => m[1] + " ON " + m[2]);

console.log("--- ENUMS / TYPES (" + types.length + ") ---");
console.log(types.join(", "));
console.log("\n--- TABLES CREATED (" + tables.length + ") ---");
console.log(tables.join(", "));
console.log("\n--- ALTER TABLE ADD COLUMN (" + alters.length + ") ---");
console.log(alters.join(", "));
console.log("\n--- FUNCTIONS (" + functions.length + ") ---");
console.log(functions.join(", "));
console.log("\n--- PROCEDURES (" + procedures.length + ") ---");
console.log(procedures.join(", "));
console.log("\n--- POLICIES (" + policies.length + ") ---");
policies.forEach((p) => console.log("  - " + p));
console.log("\n--- INDEXES (" + indexes.length + ") ---");
indexes.forEach((idx) => console.log("  - " + idx));
