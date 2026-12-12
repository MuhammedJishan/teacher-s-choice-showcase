import { createClient } from "@supabase/supabase-js";
import fs from "fs";

// Safely load env
const envContent = fs.readFileSync(".env.local", "utf-8");
const env = {};
envContent.split("\n").forEach((line) => {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (match) {
    let value = match[2] || "";
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
    env[match[1]] = value.trim();
  }
});

const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  console.log(JSON.stringify({ error: "Missing config" }));
  process.exit(1);
}

const supabase = createClient(url, key);

async function checkAccount(email, password) {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return { email, status: "error", message: error.message, code: error.code };
    }
    return {
      email,
      status: "success",
      userId: data.user?.id,
      emailConfirmed: Boolean(data.user?.email_confirmed_at),
    };
  } catch (err) {
    return { email, status: "exception", message: err.message };
  }
}

async function run() {
  const accounts = [
    { email: "aarav@student.alliance.edu.in", password: "password123" },
    { email: "student@alliance.edu.in", password: "password123" },
    { email: "student.aarav@alliance.edu.in", password: "password123" },
  ];

  const results = [];
  for (const acc of accounts) {
    results.push(await checkAccount(acc.email, acc.password));
  }
  console.log(JSON.stringify(results, null, 2));
}

run();
