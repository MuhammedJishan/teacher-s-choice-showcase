import fs from "fs";
import path from "path";

function walk(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      if (file !== "node_modules" && file !== ".git" && file !== "dist") {
        walk(fullPath, fileList);
      }
    } else if (file.endsWith(".ts") || file.endsWith(".tsx") || file.endsWith(".js")) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

const allFiles = walk("src");
const dbCalls = [];

allFiles.forEach((file) => {
  const content = fs.readFileSync(file, "utf8");
  const regex = /supabase\s*\.\s*from\(\s*['"]([^'"]+)['"]\s*\)([\s\S]*?)(?:;|\n\s*\n)/g;
  let m;
  while ((m = regex.exec(content)) !== null) {
    dbCalls.push({ file, table: m[1], snippet: m[0].slice(0, 200).replace(/\s+/g, " ") });
  }
});

console.log("Total calls:", dbCalls.length);
const byTable = {};
dbCalls.forEach((c) => {
  byTable[c.table] = byTable[c.table] || [];
  byTable[c.table].push({ file: c.file, snippet: c.snippet });
});

for (const t in byTable) {
  console.log(`=== TABLE: ${t} (${byTable[t].length} occurrences) ===`);
  byTable[t].slice(0, 10).forEach((x) => console.log(`  ${x.file}: ${x.snippet}`));
}
