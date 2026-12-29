// Extra reference pages, one file each:
//   annotations  Annotation index                 (pages-annotations.mjs)
//   commands     Commands and APIs quick reference (pages-commands.mjs)
//   migration    Spring Boot 3 to 4 migration      (pages-migration.mjs)
//   readiness    Production-readiness checklist    (pages-readiness.mjs)
// While the pages are being written, a missing file is skipped here; a file that
// exists but fails to load still fails the build.
import fs from 'node:fs';

async function page(name) {
  const url = new URL(`./pages-${name}.mjs`, import.meta.url);
  if (!fs.existsSync(url)) return undefined;
  return (await import(url.href)).default;
}

const pages = {};
for (const name of ['annotations', 'commands', 'migration', 'readiness']) {
  const p = await page(name);
  if (p) pages[name] = p;
}
export default pages;
