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

const testEmail = `ready.test.${Date.now()}@gmail.com`;
const testPassword = "TestPassword123!";

console.log("Attempting sign up with test account:", testEmail);
const { data, error } = await supabase.auth.signUp({
  email: testEmail,
  password: testPassword,
  options: {
    data: {
      full_name: "Academic Test Student",
    },
  },
});

if (error) {
  console.log("Signup result error:", error.message);
} else {
  console.log("Signup result: user created!", data.user?.id);
  console.log("Session present:", Boolean(data.session));
  console.log("Identities:", data.user?.identities?.length);
  if (data.session) {
    console.log("User is logged in immediately without email confirmation!");
  } else {
    console.log(
      "Email confirmation is required by Supabase Auth settings. (No active session returned)",
    );
  }
}
