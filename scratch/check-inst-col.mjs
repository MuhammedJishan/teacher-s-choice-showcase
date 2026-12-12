import fs from "node:fs";
import path from "node:path";

const envPath = path.resolve(".env.local");
const envContent = fs.readFileSync(envPath, "utf8");
const env = {};
for (const line of envContent.split("\n")) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const [k, ...v] = trimmed.split("=");
  env[k.trim()] = v.join("=").trim();
}

const url = env["VITE_SUPABASE_URL"]?.replace(/\/+$/, "");
const key = env["VITE_SUPABASE_PUBLISHABLE_KEY"];

for (const table of ["quiz_results", "simulation_results", "safety_checklists", "assignments"]) {
  const resp = await fetch(`${url}/rest/v1/${table}?select=institution_id&limit=1`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
    },
  });
  console.log(`Table '${table}' institution_id column: status=${resp.status}`);
  const text = await resp.text();
  console.log("Result:", text);
}
