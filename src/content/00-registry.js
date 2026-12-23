/* Content registry. Every file in src/content/ runs after this one (in filename order)
   and adds its data through these functions. The same files are loaded by the browser
   (concatenated by tools/build.mjs) and by Node (tools/load-content.mjs) for validation. */
var COURSE = {
  meta: {},
  phases: [],
  modules: [],
  interview: [],
  drills: [],
  designs: [],
  mocks: [],
  behavioural: [],
  saa: [],
  saaTasks: [],
  glossary: [],
  serviceMap: [],
  cheatsheets: [],
  commands: [],
  projects: [],
  pages: [],
  adrs: [],
  facts: { versions: {}, prices: {}, values: {}, sources: [] },
  outputs: {},
  labFiles: {}
};

COURSE.setMeta = function (m) { Object.assign(COURSE.meta, m); };
COURSE.addPhase = function (p) { COURSE.phases.push(p); };
COURSE.findModule = function (id) {
  for (var i = 0; i < COURSE.modules.length; i += 1) if (COURSE.modules[i].id === id) return COURSE.modules[i];
  return null;
};
COURSE.addModule = function (m) {
  var existing = COURSE.findModule(m.id);
  if (existing) {
    // A later part of a split module was loaded first (it created a stub): merge, keeping lesson order.
    var later = existing.lessons || [];
    Object.assign(existing, m);
    existing.lessons = (m.lessons || []).concat(later);
    delete existing._stub;
    return;
  }
  COURSE.modules.push(m);
  COURSE.modules.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
};
// Returns the module, creating an empty stub if the file that registers it has not loaded
// (so the second half of a split module can still be validated on its own).
COURSE.getModule = function (id) {
  var m = COURSE.findModule(id);
  if (!m) { m = { id: id, lessons: [], _stub: true }; COURSE.modules.push(m); COURSE.modules.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }); }
  return m;
};
// Large modules can be split across files: the first file calls addModule, later files
// (named so they sort after it, for example m07-b-dynamodb.js) append lessons or set parts.
COURSE.addLessons = function (moduleId, lessons) {
  var m = COURSE.getModule(moduleId);
  m.lessons = (m.lessons || []).concat(lessons);
};
COURSE.extendModule = function (moduleId, parts) { Object.assign(COURSE.getModule(moduleId), parts); };
COURSE.addInterview = function (list) { COURSE.interview.push.apply(COURSE.interview, list); };
COURSE.addDrills = function (list) { COURSE.drills.push.apply(COURSE.drills, list); };
COURSE.addDesigns = function (list) { COURSE.designs.push.apply(COURSE.designs, list); };
COURSE.addMocks = function (list) { COURSE.mocks.push.apply(COURSE.mocks, list); };
COURSE.addBehavioural = function (list) { COURSE.behavioural.push.apply(COURSE.behavioural, list); };
COURSE.addSaa = function (list) { COURSE.saa.push.apply(COURSE.saa, list); };
COURSE.addSaaTasks = function (list) { COURSE.saaTasks.push.apply(COURSE.saaTasks, list); };
COURSE.addGlossary = function (list) { COURSE.glossary.push.apply(COURSE.glossary, list); };
COURSE.addServiceMap = function (list) { COURSE.serviceMap.push.apply(COURSE.serviceMap, list); };
COURSE.addCheatsheet = function (c) { COURSE.cheatsheets.push(c); };
COURSE.addCommands = function (list) { COURSE.commands.push.apply(COURSE.commands, list); };
COURSE.addProject = function (p) { COURSE.projects.push(p); };
COURSE.addPage = function (p) { COURSE.pages.push(p); };
COURSE.addAdrs = function (list) { COURSE.adrs.push.apply(COURSE.adrs, list); };
COURSE.setFacts = function (f) {
  if (f.versions) Object.assign(COURSE.facts.versions, f.versions);
  if (f.prices) Object.assign(COURSE.facts.prices, f.prices);
  if (f.values) {
    // Merge value groups one level deeper, so a module's 03-facts file can add keys to an
    // existing group (for example values.freePlan) without replacing it.
    Object.keys(f.values).forEach(function (k) {
      var cur = COURSE.facts.values[k];
      var add = f.values[k];
      var isGroup = function (o) { return o && typeof o === 'object' && !Array.isArray(o) && !('value' in o); };
      if (isGroup(cur) && isGroup(add)) Object.assign(cur, add); else COURSE.facts.values[k] = add;
    });
  }
  if (f.sources) COURSE.facts.sources.push.apply(COURSE.facts.sources, f.sources);
  ['checkedOn', 'region', 'currency', 'notes'].forEach(function (k) { if (f[k] !== undefined) COURSE.facts[k] = f[k]; });
};
COURSE.addOutputs = function (o) { Object.assign(COURSE.outputs, o); };
COURSE.addLabFiles = function (o) { Object.assign(COURSE.labFiles, o); };
