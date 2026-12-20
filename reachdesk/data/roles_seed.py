"""Fields, target roles, contact types and search vocabulary for people-first discovery.

A target role is what the enquiry asks about ("Java developer"). `short` is the stack or area used in subjects
("Remote Java roles at …"); `team` is the default team noun for managers ("your backend team"). Keywords match
people, teams and companies to a field. Edit or add roles in Settings → Target roles.
"""
from __future__ import annotations

FIELDS: dict[str, dict] = {
    "software": {"label": "Software development", "default_role": "java_developer"},
    "qa": {"label": "QA and testing", "default_role": "qa_engineer"},
    "support": {"label": "Technical support", "default_role": "support_engineer"},
    "data": {"label": "Data and analytics", "default_role": "data_analyst"},
    "training": {"label": "Technical training", "default_role": "technical_trainer"},
}

# id, field, title, short, team, keywords
ROLES: list[tuple] = [
    ("java_developer", "software", "Java developer", "Java", "backend",
     ["java", "spring", "backend", "back-end", "back end", "jvm", "kotlin", "microservices", "api", "platform", "server"]),
    ("backend_developer", "software", "backend developer", "backend", "backend",
     ["backend", "back-end", "api", "platform", "services", "server", "java", "python", "go", "node"]),
    ("software_developer", "software", "software developer", "software", "engineering",
     ["software", "engineering", "developer", "software development", "product engineering", "full stack", "full-stack"]),
    ("frontend_developer", "software", "frontend developer", "frontend", "frontend",
     ["frontend", "front-end", "front end", "angular", "react", "web", "ui"]),
    ("qa_engineer", "qa", "QA engineer", "QA", "QA",
     ["qa", "quality", "test", "testing", "tester", "sdet", "automation", "quality engineering"]),
    ("support_engineer", "support", "technical support engineer", "support", "support",
     ["support", "customer engineering", "technical support", "escalation", "l2", "helpdesk", "service desk"]),
    ("application_support", "support", "application support engineer", "application support", "application support",
     ["application support", "production support", "implementation", "solutions", "integration", "onboarding"]),
    ("data_analyst", "data", "data analyst", "data", "data",
     ["data", "analytics", "analyst", "bi", "business intelligence", "reporting", "insights", "sql", "dashboards"]),
    ("data_engineer", "data", "data engineer", "data", "data",
     ["data engineering", "data platform", "etl", "pipelines", "warehouse", "analytics engineering"]),
    ("technical_trainer", "training", "technical trainer", "technical training", "training",
     ["training", "enablement", "education", "academy", "learning", "l&d", "curriculum", "developer education",
      "customer education"]),
]

# contact type -> (label, enquiry audience)
CONTACT_TYPES: dict[str, tuple[str, str]] = {
    "recruiter": ("Recruiter", "recruiter"),
    "talent_acquisition": ("Talent acquisition partner", "recruiter"),
    "hr": ("HR", "recruiter"),
    "recruiting_inbox": ("Recruitment inbox", "recruiter"),
    "hiring_manager": ("Hiring manager", "manager"),
    "engineering_manager": ("Engineering manager", "manager"),
    "team_lead": ("Team lead", "manager"),
    "head_of_department": ("Head of department", "manager"),
    "founder": ("Founder", "manager"),
    "cto": ("CTO", "manager"),
    "developer": ("Developer", "peer"),
    "technical_employee": ("Other technical employee", "peer"),
    "other": ("Other", "peer"),
}
RECRUITER_TYPES = {k for k, (_l, a) in CONTACT_TYPES.items() if a == "recruiter"}
MANAGER_TYPES = {k for k, (_l, a) in CONTACT_TYPES.items() if a == "manager"}
PEER_TYPES = {k for k, (_l, a) in CONTACT_TYPES.items() if a == "peer"}
SELECTABLE_TYPES = [k for k in CONTACT_TYPES if k != "other"]

# Titles used to search for each contact type. None of them contains "jobs", "vacancies" or "hiring".
TYPE_TITLES: dict[str, list[str]] = {
    "recruiter": ["technical recruiter", "tech recruiter", "IT recruiter", "recruiter"],
    "talent_acquisition": ["talent acquisition partner", "talent acquisition", "talent partner", "head of talent"],
    "hr": ["HR business partner", "people partner", "HR manager", "people operations"],
    "recruiting_inbox": [],
    "hiring_manager": ["hiring manager"],
    "engineering_manager": ["engineering manager", "software development manager", "QA manager", "data engineering manager"],
    "team_lead": ["team lead", "tech lead", "QA lead", "lead engineer"],
    "head_of_department": ["head of engineering", "director of engineering", "VP engineering", "head of QA",
                           "head of data", "head of support", "head of learning"],
    "founder": ["founder", "co-founder"],
    "cto": ["CTO", "chief technology officer"],
    "developer": ["software engineer", "Java developer", "QA engineer", "data analyst"],
    "technical_employee": ["support engineer", "solutions engineer", "data engineer", "SRE"],
}
# People who run remote, global or international hiring. Many relevant managers will not have "remote" in
# their title, so ordinary titles above are always searched too.
REMOTE_TITLES = ["global talent acquisition", "international recruiter", "APAC recruiter", "head of remote",
                 "remote team lead", "distributed engineering manager", "global recruiting", "talent acquisition APAC"]

# Local-language title variants for searches in these countries.
LOCAL_TITLES: dict[str, dict[str, list[str]]] = {
    "SE": {"recruiter": ["rekryterare", "rekryteringsansvarig"], "engineering_manager": ["utvecklingschef"],
           "team_lead": ["teamledare", "gruppchef"], "hr": ["HR-chef", "HR-partner"]},
    "DE": {"recruiter": ["Recruiterin", "Personalreferent"], "engineering_manager": ["Leiter Softwareentwicklung"],
           "team_lead": ["Teamleiter"], "hr": ["Personalleiter"]},
    "NL": {"recruiter": ["recruiter"], "engineering_manager": ["engineering manager"], "team_lead": ["teamleider"]},
    "FI": {"recruiter": ["rekrytoija"], "team_lead": ["tiiminvetäjä"]},
    "DK": {"recruiter": ["rekrutteringskonsulent"], "team_lead": ["teamleder"]},
    "PL": {"recruiter": ["rekruter IT"], "team_lead": ["kierownik zespołu"]},
    "FR": {"recruiter": ["chargé de recrutement"], "team_lead": ["chef d'équipe"]},
    "ES": {"recruiter": ["reclutador IT"], "team_lead": ["jefe de equipo"]},
    "AE": {"recruiter": ["recruiter"], "hr": ["HR manager"]},
    "JP": {"recruiter": ["採用担当"], "engineering_manager": ["エンジニアリングマネージャー"]},
}

# Search API query templates (optional connector). Built per company domain or name; never about vacancies.
QUERY_TEMPLATES = [
    'site:{domain} ("engineering manager" OR "technical recruiter")',
    'site:{domain} ("talent acquisition" OR "head of engineering" OR "team lead")',
    'site:{domain} ("distributed team" OR "work from anywhere")',
    '"{company}" "{team}" "talent acquisition"',
]
FORBIDDEN_QUERY_WORDS = ("jobs", "job ", "vacanc", "hiring", "openings")
