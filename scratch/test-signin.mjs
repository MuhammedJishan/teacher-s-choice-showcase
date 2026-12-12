import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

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

const supabase = createClient(url, key);

for (const email of [
  "faculty.firesafety@alliance.edu.in",
  "jmuhammedbtech24@ced.alliance.edu.in",
  "student@alliance.edu.in",
  "aarav@student.alliance.edu.in",
]) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: "password123",
  });
  console.log(
    `Signin '${email}': ${error ? error.message : "SUCCESS! Session created: " + data.user?.id}`,
  );
}
