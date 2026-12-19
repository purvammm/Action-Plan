"""Fact bank seeded from the brief dated 19 December 2026. Edit everything in Settings → Profile.

`may_appear` controls whether a fact can be used in an email. Numbers, project details and personal circumstances
start switched off until you confirm them. Limits are never written into emails; the quality checker uses them.
"""
from __future__ import annotations

BRIEF_DATE = "2026-12-19"

FACTS = [
    # id, category, label, claim (email wording), evidence/context, depth, tracks, keywords, may_appear, status
    ("f_location", "work", "Location", "I'm based in Gujarat, India.",
     "Brief: based in Gujarat (Nadiad and Gandhinagar as context).", None,
     ["software", "qa", "support", "data", "training"], ["gujarat", "india", "ahmedabad", "gandhinagar"], 1, "confirmed"),
    ("f_degree", "work", "Degree", "I graduated in 2025 with a B.Tech in Computer Science and Engineering from CHARUSAT.",
     "Brief: B.Tech CSE, CHARUSAT, Gujarat, graduated 2025.", None,
     ["software", "qa", "support", "data", "training"], ["graduate", "b.tech", "computer science", "degree", "2025"], 1, "confirmed"),
    ("f_tcs_role", "work", "Current role", "I work as Technical Faculty in Talent & Development at TCS.",
     "Brief: joined TCS December 2025; Technical Faculty listed from March 2026. Keep tenure and time-in-role separate.",
     None, ["training", "software", "qa", "support", "data"], ["trainer", "faculty", "training", "tcs"], 1, "confirmed"),
    ("f_teach_java", "work", "Teaching Core Java", "At TCS, I teach new associates Core Java, OOP, collections and exceptions through hands-on labs.",
     "Brief: taught Core Java, OOP, collections, exceptions, I/O to new associates.", "teaching and lab depth",
     ["software", "training", "qa"], ["java", "oop", "collections", "exceptions", "object-oriented", "core java"], 1, "confirmed"),
    ("f_teach_jdbc", "work", "Teaching JDBC and databases", "At TCS, I teach Java and JDBC through hands-on labs.",
     "Brief: taught JDBC, Servlets and database concepts.", "teaching and lab depth",
     ["software", "data", "support", "training"], ["jdbc", "database", "servlets", "sql", "java"], 1, "confirmed"),
    ("f_teach_spring", "work", "Teaching Spring Boot and Angular", "At TCS, I teach Spring Boot and Angular in the labs I run for new associates.",
     "Brief: taught Spring Boot and Angular.", "teaching and lab depth",
     ["software", "training"], ["spring", "spring boot", "angular", "rest", "api", "microservices", "frontend", "full stack"], 1, "confirmed"),
    ("f_labs", "work", "Lab and assessment design", "At TCS, I build runnable lab exercises, assessment material and trainer guides.",
     "Brief: built runnable exercises, assessment material and trainer guides.", None,
     ["training", "qa", "software"], ["lab", "curriculum", "assessment", "exercise", "content", "course", "guide", "test cases"], 1, "confirmed"),
    ("f_debug", "work", "Explaining and debugging code", "At TCS, a big part of my work is explaining code and helping learners trace a bug back to the code that caused it.",
     "Brief: strongest evidence includes explaining or debugging code.", None,
     ["software", "support", "qa", "training"], ["debug", "troubleshoot", "bug", "issue", "investigate", "root cause", "incident", "defect"], 1, "confirmed"),
    ("f_assess", "work", "Assessing learners", "At TCS, I assess learners and adjust lessons when people struggle.",
     "Brief: assessed learners; adjusted lessons when learners struggled.", None,
     ["training", "qa"], ["assessment", "evaluate", "learners", "feedback", "quality"], 1, "confirmed"),
    ("f_interview", "work", "Interviewing associates", "At TCS, I interview associates as part of their technical assessments.",
     "Brief: interviewed associates.", None, ["training"], ["interview", "assessment", "evaluation"], 1, "confirmed"),
    ("f_sql", "work", "SQL in database labs", "I work with SQL in the database labs I teach at TCS.",
     "Brief: teaches database concepts; skills include SQL, Oracle PL/SQL, Apache Derby.", "teaching and lab depth",
     ["data", "support", "qa", "software"], ["sql", "database", "query", "queries", "oracle", "pl/sql", "reporting", "data"], 1, "confirmed"),
    ("f_200q", "work", "Assessment questions (number)", "I wrote 200 Java assessment questions across five batches.",
     "Résumé (earlier version) per brief. Reconfirm the number before external use.", None,
     ["training", "qa"], ["assessment", "questions"], 0, "reconfirm"),
    ("f_transition", "intent", "Direction", "I'm looking to move from technical training into hands-on engineering work.",
     "Brief: can explain a transition from technical faculty into hands-on engineering.", None,
     ["software", "qa", "support", "data"], [], 1, "confirmed"),
    ("f_learning", "learning", "Currently strengthening", "I've been strengthening Python, applied SQL, AWS fundamentals and testing.",
     "Brief: learning Python, applied SQL, AWS fundamentals, testing and interview problem solving.", "learning",
     ["data", "qa", "software", "support"], ["python", "aws", "testing", "cloud"], 1, "confirmed"),
    ("f_languages", "work", "Languages", "I use English, Hindi and Gujarati.", "Brief.", None,
     ["support", "training"], ["english", "hindi", "gujarati", "language"], 1, "confirmed"),
    ("s_skills", "skills", "Skills (matching only)",
     "Java, SQL, JDBC, Spring MVC, Spring Boot, REST, JPA/Hibernate, Oracle PL/SQL, Apache Derby, Angular, TypeScript, "
     "JavaScript, HTML/CSS, Git, Maven, Swagger UI, Unix fundamentals",
     "Brief. Match each claim to its actual context and depth (mostly teaching and labs).", "varies",
     ["software", "qa", "support", "data", "training"],
     ["java", "sql", "jdbc", "spring", "spring boot", "spring mvc", "rest", "jpa", "hibernate", "pl/sql", "oracle",
      "derby", "angular", "typescript", "javascript", "html", "css", "git", "maven", "swagger", "unix", "linux", "api"], 0, "confirmed"),
    # Projects: confirm your personal contribution before use.
    ("p_isl", "project", "Indian Sign Language classifier", "I built an Indian Sign Language image classifier using CNNs and transfer learning.",
     "Brief lists the project. Add your contribution and a link before using it.", None, ["data"],
     ["machine learning", "cnn", "deep learning", "computer vision", "transfer learning", "ml", "ai"], 0, "needs_details"),
    ("p_fakenews", "project", "Fake-news classifier", "I built a fake-news classification project.",
     "Brief lists the project.", None, ["data"], ["nlp", "classification", "machine learning", "ml"], 0, "needs_details"),
    ("p_rag", "project", "Article retrieval app", "I built an article retrieval app using LangChain, FAISS, OpenAI and Streamlit.",
     "Brief lists the project.", None, ["data", "software"], ["llm", "langchain", "faiss", "rag", "openai", "streamlit", "ai"], 0, "needs_details"),
    ("p_react", "project", "React task manager", "I built a React task manager.", "Brief lists the project.", None,
     ["software"], ["react", "frontend", "javascript"], 0, "needs_details"),
    ("p_ecom", "project", "Full-stack e-commerce", "I worked on a full-stack e-commerce project.", "Brief lists the project.", None,
     ["software"], ["full stack", "e-commerce", "web"], 0, "needs_details"),
    ("p_javafx", "project", "JavaFX library system", "I built a JavaFX library management system.", "Brief lists the project.", None,
     ["software"], ["javafx", "java", "desktop"], 0, "needs_details"),
    # Unconfirmed personal details: never used until you supply them.
    ("u_notice", "pending", "Notice period", "", "Not supplied.", None, [], [], 0, "unconfirmed"),
    ("u_comp", "pending", "Compensation expectations", "", "Not supplied. Never written into emails by default.", None, [], [], 0, "unconfirmed"),
    ("u_work_rights", "pending", "Work rights / sponsorship needs", "", "Not supplied.", None, [], [], 0, "unconfirmed"),
    ("u_relocation", "pending", "Relocation commitment", "", "Not supplied.", None, [], [], 0, "unconfirmed"),
    ("u_grades", "pending", "Grades", "", "Not supplied.", None, [], [], 0, "unconfirmed"),
    ("u_portfolio", "pending", "Portfolio / GitHub link", "", "Not supplied.", None, [], [], 0, "unconfirmed"),
    ("u_availability", "pending", "Availability / start date", "", "Not supplied.", None, [], [], 0, "unconfirmed"),
    ("u_phone", "pending", "Phone number in signature", "", "Not supplied.", None, [], [], 0, "unconfirmed"),
    ("u_sample", "pending", "Teaching sample you can share", "", "If you have a lab or guide you can share, describe it here.", None, ["training"], [], 0, "unconfirmed"),
    # Limits: never in emails; used by the quality check.
    ("l_early", "limit", "Early career", "Do not claim years of production experience; lab and project work is not production experience.",
     "Brief.", None, [], [], 0, "confirmed"),
    ("l_no_invent", "limit", "No invented facts", "Never invent clients, referrals, applications, publications, users, results, cloud deployments, certifications or metrics.",
     "Brief.", None, [], [], 0, "confirmed"),
]

VOICE_DEFAULT = {
    "style_name": "Warm and direct",
    "greeting_named": "Hi {first},",
    "greeting_inbox": "Hello,",
    "sign_off": "Thanks,",
    "signature_full": "Purvam Prajapati",
    "signature_short": "Purvam",
    "short_signature_for": ["peer"],
    "contractions": True,
    "max_sentence_words": 22,
    "request_style": "direct question",
    "decline_line": True,
    "notes": "Short paragraphs, everyday wording, one piece of evidence, one quick question.",
}

VOICE_PRESETS = {
    "warm_direct": VOICE_DEFAULT,
    "brief": {**VOICE_DEFAULT, "style_name": "Brief", "max_sentence_words": 16, "decline_line": False},
    "formal": {**VOICE_DEFAULT, "style_name": "More formal", "greeting_named": "Dear {first},",
               "greeting_inbox": "Dear Hiring Team,", "sign_off": "Kind regards,", "contractions": False},
}
