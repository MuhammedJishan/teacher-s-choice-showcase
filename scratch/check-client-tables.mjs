import fs from "fs";

const prog = fs.readFileSync("src/lib/student-progress-context.tsx", "utf8");
const tablesProg = [...prog.matchAll(/\.from\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);
console.log("Tables queried in student-progress-context:", [...new Set(tablesProg)]);

const auth = fs.readFileSync("src/lib/auth-context.tsx", "utf8");
const tablesAuth = [...auth.matchAll(/\.from\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);
console.log("Tables queried in auth-context:", [...new Set(tablesAuth)]);
