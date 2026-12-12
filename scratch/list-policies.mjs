import fs from "fs";
const content = fs.readFileSync(
  "supabase/migrations/20261102000001_multi_institution_architecture.sql",
  "utf8",
);
const lines = content.split("\n");
let policies = [];

lines.forEach((l, i) => {
  const m = l.match(/CREATE POLICY "([^"]+)"/);
  if (m) {
    const nextLines = lines.slice(i, i + 10).join(" ");
    const tableMatch = nextLines.match(/ON public\.([a-zA-Z_]+)/);
    const forMatch = nextLines.match(/FOR ([A-Z]+)/);
    const toMatch = nextLines.match(/TO ([a-z_,\s]+?)(?:USING|WITH CHECK|$)/);
    policies.push({
      line: i + 1,
      name: m[1],
      table: tableMatch ? tableMatch[1] : "unknown",
      cmd: forMatch ? forMatch[1] : "ALL",
      to: toMatch ? toMatch[1].trim() : "public",
    });
  }
});

console.log("Total policies found:", policies.length);
policies.forEach((p, idx) => {
  console.log(`${idx + 1}. [L${p.line}] ${p.table} -> ${p.cmd} -> "${p.name}" (TO ${p.to})`);
});
