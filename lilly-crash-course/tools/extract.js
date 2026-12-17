// Loads every content file exactly as the browser does and prints COURSE as JSON.
// Usage: node tools/extract.js > build/content.json
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const dir = path.join(__dirname, '..', 'src', 'content');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
const src = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n') + '\n;globalThis.__COURSE = COURSE;';
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(src, ctx, { filename: 'content.js' });
process.stdout.write(JSON.stringify(ctx.__COURSE));
