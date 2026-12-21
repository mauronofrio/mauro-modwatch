// Elenca i testi italiani usati dall'app che passano da T(): menu, titoli, pulsanti, avvisi.
import { readFileSync, readdirSync } from "node:fs";
const root = new URL("..", import.meta.url);
export function strings() {
  const out = new Set();
  for (const f of readdirSync(new URL("src", root)).filter(f => /^(00|2[89]|[3-9]\d).*\.js$/.test(f))) {
    const s = readFileSync(new URL("src/" + f, root), "utf8").replace(/^\s*\/\/.*$/gm, "");
    const add = re => { for (const m of s.matchAll(re)) out.add(m[1]); };
    add(/\bT\("([^"]+)"\)/g);
    add(/^\s*(?:else )?(?:if \(.*?\) )?m?\[?"([^"]+)"\]? ?[:=] ?(?:\{|function|opt|show)/gm);
    add(/title: "([^"]+)"/g);
    add(/(?:notifyMe|ask)\("([^"]+)"/g);
    add(/^\s*"([^"]+)": hour\(/gm);
    add(/\["#\w{3}", "([^"]+)", n\./g);
    for (const m of s.matchAll(/T\(week \? "([^"]+)" : "([^"]+)"\)/g)) { out.add(m[1]); out.add(m[2]); }
    add(/(?:pageTitle|appHead)\([^;]*?"([^"]+)"\);/g);
    for (const m of s.matchAll(/(?:choices: \[|LEVELS = \[|btns\(|a\.push\(\[|ACT = \[|ACC = \[|REP = \[|alarm \? |return v \? |paused \? )([^;\n]*(?:\n\s+\["[^;]*)?)/g))
      for (const q of m[1].matchAll(/"([^"]+)"/g)) out.add(q[1]);
  }
  return [...out].filter(s => /[a-zàèìòù]{2}|^[A-Z]{4,}/i.test(s) && !/^(#|\d+ (s|min)$)/.test(s)
    && !["una", "tutti", "lv", "we", "bell", "timer", "steps", "stopwatch", "list", "note", "phone", "moon", "cloud", "heart", "ModWatch"].includes(s)).sort();
}
if (process.argv[1].endsWith("strings.mjs")) console.log(JSON.stringify(strings()));
