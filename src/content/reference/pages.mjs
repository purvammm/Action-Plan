// Extra reference pages, one file each:
//   annotations  Annotation index                 (pages-annotations.mjs)
//   commands     Commands and APIs quick reference (pages-commands.mjs)
//   migration    Spring Boot 3 to 4 migration      (pages-migration.mjs)
//   readiness    Production-readiness checklist    (pages-readiness.mjs)
import annotations from './pages-annotations.mjs';
import commands from './pages-commands.mjs';
import migration from './pages-migration.mjs';
import readiness from './pages-readiness.mjs';

export default { annotations, commands, migration, readiness };
