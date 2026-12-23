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
COURSE.addModule = function (m) { COURSE.modules.push(m); };
COURSE.getModule = function (id) {
  for (var i = 0; i < COURSE.modules.length; i += 1) if (COURSE.modules[i].id === id) return COURSE.modules[i];
  throw new Error('Module ' + id + ' is not registered yet (check the file name order in src/content/)');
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
  if (f.values) Object.assign(COURSE.facts.values, f.values);
  if (f.sources) COURSE.facts.sources.push.apply(COURSE.facts.sources, f.sources);
  ['checkedOn', 'region', 'currency', 'notes'].forEach(function (k) { if (f[k] !== undefined) COURSE.facts[k] = f[k]; });
};
COURSE.addOutputs = function (o) { Object.assign(COURSE.outputs, o); };
COURSE.addLabFiles = function (o) { Object.assign(COURSE.labFiles, o); };
