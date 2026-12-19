"""Country, city and time-zone reference data used to parse job locations and plan schedules.

Weekend days use Python weekday numbers (Mon=0 ... Sun=6).
"""
from __future__ import annotations

EU_EEA = {"AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT",
          "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO"}

COUNTRIES: dict[str, dict] = {
    "IN": {"name": "India", "tz": "Asia/Kolkata", "aliases": ["india", "bharat", "ind"], "weekend": [5, 6], "lang": ["en", "hi"]},
    "AE": {"name": "United Arab Emirates", "tz": "Asia/Dubai", "aliases": ["uae", "united arab emirates", "emirates", "u.a.e."], "weekend": [5, 6], "lang": ["en", "ar"]},
    "SG": {"name": "Singapore", "tz": "Asia/Singapore", "aliases": ["singapore"], "weekend": [5, 6], "lang": ["en"]},
    "SE": {"name": "Sweden", "tz": "Europe/Stockholm", "aliases": ["sweden", "sverige"], "weekend": [5, 6], "lang": ["sv", "en"]},
    "RU": {"name": "Russia", "tz": None, "default_tz": "Europe/Moscow", "aliases": ["russia", "russian federation", "россия", "рф"], "weekend": [5, 6], "lang": ["ru"]},
    "IE": {"name": "Ireland", "tz": "Europe/Dublin", "aliases": ["ireland", "éire"], "weekend": [5, 6], "lang": ["en"]},
    "DE": {"name": "Germany", "tz": "Europe/Berlin", "aliases": ["germany", "deutschland"], "weekend": [5, 6], "lang": ["de", "en"]},
    "NL": {"name": "Netherlands", "tz": "Europe/Amsterdam", "aliases": ["netherlands", "the netherlands", "nederland", "holland"], "weekend": [5, 6], "lang": ["nl", "en"]},
    "FI": {"name": "Finland", "tz": "Europe/Helsinki", "aliases": ["finland", "suomi"], "weekend": [5, 6], "lang": ["fi", "sv", "en"]},
    "DK": {"name": "Denmark", "tz": "Europe/Copenhagen", "aliases": ["denmark", "danmark"], "weekend": [5, 6], "lang": ["da", "en"]},
    "PL": {"name": "Poland", "tz": "Europe/Warsaw", "aliases": ["poland", "polska"], "weekend": [5, 6], "lang": ["pl", "en"]},
    "GB": {"name": "United Kingdom", "tz": "Europe/London", "aliases": ["united kingdom", "uk", "u.k.", "great britain", "england", "scotland", "wales", "northern ireland"], "weekend": [5, 6], "lang": ["en"]},
    "AT": {"name": "Austria", "tz": "Europe/Vienna", "aliases": ["austria", "österreich", "osterreich"], "weekend": [5, 6], "lang": ["de", "en"]},
    "SA": {"name": "Saudi Arabia", "tz": "Asia/Riyadh", "aliases": ["saudi arabia", "ksa", "kingdom of saudi arabia"], "weekend": [4, 5], "lang": ["ar", "en"]},
    "QA": {"name": "Qatar", "tz": "Asia/Qatar", "aliases": ["qatar"], "weekend": [4, 5], "lang": ["ar", "en"]},
    "KW": {"name": "Kuwait", "tz": "Asia/Kuwait", "aliases": ["kuwait"], "weekend": [4, 5], "lang": ["ar", "en"]},
    "BH": {"name": "Bahrain", "tz": "Asia/Bahrain", "aliases": ["bahrain"], "weekend": [4, 5], "lang": ["ar", "en"]},
    "OM": {"name": "Oman", "tz": "Asia/Muscat", "aliases": ["oman"], "weekend": [4, 5], "lang": ["ar", "en"]},
    "JP": {"name": "Japan", "tz": "Asia/Tokyo", "aliases": ["japan", "日本"], "weekend": [5, 6], "lang": ["ja"]},
    "KR": {"name": "South Korea", "tz": "Asia/Seoul", "aliases": ["south korea", "korea", "republic of korea", "대한민국"], "weekend": [5, 6], "lang": ["ko"]},
    "CA": {"name": "Canada", "tz": None, "default_tz": "America/Toronto", "aliases": ["canada"], "weekend": [5, 6], "lang": ["en", "fr"]},
    "AU": {"name": "Australia", "tz": None, "default_tz": "Australia/Sydney", "aliases": ["australia"], "weekend": [5, 6], "lang": ["en"]},
    "NZ": {"name": "New Zealand", "tz": "Pacific/Auckland", "aliases": ["new zealand", "aotearoa"], "weekend": [5, 6], "lang": ["en"]},
    "US": {"name": "United States", "tz": None, "default_tz": "America/New_York", "aliases": ["united states", "usa", "u.s.", "us", "united states of america", "america"], "weekend": [5, 6], "lang": ["en"]},
    "NO": {"name": "Norway", "tz": "Europe/Oslo", "aliases": ["norway", "norge"], "weekend": [5, 6], "lang": ["no", "en"]},
    "CH": {"name": "Switzerland", "tz": "Europe/Zurich", "aliases": ["switzerland", "schweiz", "suisse"], "weekend": [5, 6], "lang": ["de", "fr", "en"]},
    "BE": {"name": "Belgium", "tz": "Europe/Brussels", "aliases": ["belgium", "belgië", "belgique"], "weekend": [5, 6], "lang": ["nl", "fr", "en"]},
    "FR": {"name": "France", "tz": "Europe/Paris", "aliases": ["france"], "weekend": [5, 6], "lang": ["fr"]},
    "ES": {"name": "Spain", "tz": "Europe/Madrid", "aliases": ["spain", "españa", "espana"], "weekend": [5, 6], "lang": ["es"]},
    "PT": {"name": "Portugal", "tz": "Europe/Lisbon", "aliases": ["portugal"], "weekend": [5, 6], "lang": ["pt", "en"]},
    "IT": {"name": "Italy", "tz": "Europe/Rome", "aliases": ["italy", "italia"], "weekend": [5, 6], "lang": ["it"]},
    "EE": {"name": "Estonia", "tz": "Europe/Tallinn", "aliases": ["estonia", "eesti"], "weekend": [5, 6], "lang": ["et", "en"]},
    "LT": {"name": "Lithuania", "tz": "Europe/Vilnius", "aliases": ["lithuania"], "weekend": [5, 6], "lang": ["lt", "en"]},
    "LV": {"name": "Latvia", "tz": "Europe/Riga", "aliases": ["latvia"], "weekend": [5, 6], "lang": ["lv", "en"]},
    "CZ": {"name": "Czechia", "tz": "Europe/Prague", "aliases": ["czechia", "czech republic"], "weekend": [5, 6], "lang": ["cs", "en"]},
    "RO": {"name": "Romania", "tz": "Europe/Bucharest", "aliases": ["romania"], "weekend": [5, 6], "lang": ["ro", "en"]},
    "HU": {"name": "Hungary", "tz": "Europe/Budapest", "aliases": ["hungary"], "weekend": [5, 6], "lang": ["hu", "en"]},
    "IL": {"name": "Israel", "tz": "Asia/Jerusalem", "aliases": ["israel"], "weekend": [4, 5], "lang": ["he", "en"]},
    "MY": {"name": "Malaysia", "tz": "Asia/Kuala_Lumpur", "aliases": ["malaysia"], "weekend": [5, 6], "lang": ["en", "ms"]},
    "HK": {"name": "Hong Kong", "tz": "Asia/Hong_Kong", "aliases": ["hong kong"], "weekend": [5, 6], "lang": ["en", "zh"]},
    "PH": {"name": "Philippines", "tz": "Asia/Manila", "aliases": ["philippines"], "weekend": [5, 6], "lang": ["en"]},
    "ID": {"name": "Indonesia", "tz": "Asia/Jakarta", "aliases": ["indonesia"], "weekend": [5, 6], "lang": ["id", "en"]},
    "VN": {"name": "Vietnam", "tz": "Asia/Ho_Chi_Minh", "aliases": ["vietnam", "viet nam"], "weekend": [5, 6], "lang": ["vi", "en"]},
    "TH": {"name": "Thailand", "tz": "Asia/Bangkok", "aliases": ["thailand"], "weekend": [5, 6], "lang": ["th", "en"]},
    "BR": {"name": "Brazil", "tz": None, "default_tz": "America/Sao_Paulo", "aliases": ["brazil", "brasil"], "weekend": [5, 6], "lang": ["pt"]},
    "MX": {"name": "Mexico", "tz": None, "default_tz": "America/Mexico_City", "aliases": ["mexico", "méxico"], "weekend": [5, 6], "lang": ["es"]},
    "ZA": {"name": "South Africa", "tz": "Africa/Johannesburg", "aliases": ["south africa"], "weekend": [5, 6], "lang": ["en"]},
    "EG": {"name": "Egypt", "tz": "Africa/Cairo", "aliases": ["egypt"], "weekend": [4, 5], "lang": ["ar", "en"]},
    "TR": {"name": "Turkey", "tz": "Europe/Istanbul", "aliases": ["turkey", "türkiye", "turkiye"], "weekend": [5, 6], "lang": ["tr", "en"]},
    "CN": {"name": "China", "tz": "Asia/Shanghai", "aliases": ["china"], "weekend": [5, 6], "lang": ["zh"]},
    "TW": {"name": "Taiwan", "tz": "Asia/Taipei", "aliases": ["taiwan"], "weekend": [5, 6], "lang": ["zh", "en"]},
    "AR": {"name": "Argentina", "tz": "America/Argentina/Buenos_Aires", "aliases": ["argentina"], "weekend": [5, 6], "lang": ["es"]},
    "CO": {"name": "Colombia", "tz": "America/Bogota", "aliases": ["colombia"], "weekend": [5, 6], "lang": ["es"]},
    "CL": {"name": "Chile", "tz": "America/Santiago", "aliases": ["chile"], "weekend": [5, 6], "lang": ["es"]},
    "GR": {"name": "Greece", "tz": "Europe/Athens", "aliases": ["greece"], "weekend": [5, 6], "lang": ["el", "en"]},
    "UA": {"name": "Ukraine", "tz": "Europe/Kyiv", "aliases": ["ukraine"], "weekend": [5, 6], "lang": ["uk", "en"]},
    "PK": {"name": "Pakistan", "tz": "Asia/Karachi", "aliases": ["pakistan"], "weekend": [5, 6], "lang": ["en", "ur"]},
    "BD": {"name": "Bangladesh", "tz": "Asia/Dhaka", "aliases": ["bangladesh"], "weekend": [4, 5], "lang": ["bn", "en"]},
    "LK": {"name": "Sri Lanka", "tz": "Asia/Colombo", "aliases": ["sri lanka"], "weekend": [5, 6], "lang": ["en"]},
    "NG": {"name": "Nigeria", "tz": "Africa/Lagos", "aliases": ["nigeria"], "weekend": [5, 6], "lang": ["en"]},
    "KE": {"name": "Kenya", "tz": "Africa/Nairobi", "aliases": ["kenya"], "weekend": [5, 6], "lang": ["en"]},
}

# city (folded) -> (country, iana tz)
CITIES: dict[str, tuple[str, str]] = {}


def _add(country: str, tz: str, *names: str) -> None:
    for n in names:
        CITIES[n] = (country, tz)


_add("IN", "Asia/Kolkata", "ahmedabad", "gandhinagar", "gift city", "vadodara", "baroda", "bengaluru", "bangalore",
     "pune", "hyderabad", "secunderabad", "mumbai", "bombay", "navi mumbai", "thane", "chennai", "madras", "delhi",
     "new delhi", "delhi ncr", "ncr", "gurgaon", "gurugram", "noida", "greater noida", "faridabad", "ghaziabad",
     "kolkata", "calcutta", "kochi", "cochin", "coimbatore", "jaipur", "indore", "chandigarh", "mohali",
     "thiruvananthapuram", "trivandrum", "mysore", "mysuru", "nagpur", "surat", "rajkot", "nadiad", "anand",
     "bhubaneswar", "visakhapatnam", "vizag", "lucknow", "bhopal", "mangalore", "mangaluru", "vijayawada", "madurai")
_add("AE", "Asia/Dubai", "dubai", "abu dhabi", "sharjah", "ajman", "ras al khaimah", "al ain")
_add("SG", "Asia/Singapore", "singapore")
_add("SE", "Europe/Stockholm", "stockholm", "gothenburg", "göteborg", "goteborg", "malmö", "malmo", "uppsala",
     "linköping", "linkoping", "lund", "västerås", "vasteras", "örebro", "orebro", "umeå", "umea", "luleå", "lulea",
     "karlskrona", "jönköping", "jonkoping", "norrköping", "norrkoping", "helsingborg", "sundsvall", "solna",
     "kista", "sundbyberg", "karlstad", "gävle", "gavle", "växjö", "vaxjo", "borås", "boras", "halmstad")
_add("RU", "Europe/Moscow", "moscow", "москва", "saint petersburg", "st. petersburg", "st petersburg",
     "санкт-петербург", "kazan", "казань", "nizhny novgorod", "нижний новгород", "innopolis", "иннополис")
_add("RU", "Asia/Novosibirsk", "novosibirsk", "новосибирск")
_add("RU", "Asia/Yekaterinburg", "yekaterinburg", "екатеринбург")
_add("IE", "Europe/Dublin", "dublin", "cork", "galway", "limerick")
_add("DE", "Europe/Berlin", "berlin", "munich", "münchen", "munchen", "hamburg", "frankfurt", "frankfurt am main",
     "cologne", "köln", "koln", "stuttgart", "düsseldorf", "dusseldorf", "leipzig", "dresden", "nuremberg",
     "nürnberg", "nurnberg", "karlsruhe", "bonn", "hanover", "hannover", "heidelberg", "darmstadt", "potsdam")
_add("NL", "Europe/Amsterdam", "amsterdam", "rotterdam", "utrecht", "the hague", "den haag", "eindhoven", "delft",
     "leiden", "groningen", "haarlem")
_add("FI", "Europe/Helsinki", "helsinki", "espoo", "tampere", "oulu", "turku", "vantaa")
_add("DK", "Europe/Copenhagen", "copenhagen", "københavn", "kobenhavn", "aarhus", "odense", "aalborg")
_add("PL", "Europe/Warsaw", "warsaw", "warszawa", "kraków", "krakow", "wrocław", "wroclaw", "gdańsk", "gdansk",
     "poznań", "poznan", "łódź", "lodz", "katowice", "gdynia")
_add("GB", "Europe/London", "london", "manchester", "edinburgh", "glasgow", "birmingham", "bristol", "cambridge",
     "oxford", "leeds", "belfast", "reading", "newcastle", "sheffield", "nottingham", "liverpool", "cardiff")
_add("AT", "Europe/Vienna", "vienna", "wien", "graz", "linz", "salzburg", "innsbruck")
_add("SA", "Asia/Riyadh", "riyadh", "jeddah", "dammam", "khobar", "al khobar", "neom", "dhahran")
_add("QA", "Asia/Qatar", "doha")
_add("KW", "Asia/Kuwait", "kuwait city")
_add("BH", "Asia/Bahrain", "manama")
_add("OM", "Asia/Muscat", "muscat")
_add("JP", "Asia/Tokyo", "tokyo", "osaka", "kyoto", "fukuoka", "yokohama", "nagoya", "sapporo")
_add("KR", "Asia/Seoul", "seoul", "busan", "pangyo", "seongnam", "incheon")
_add("CA", "America/Toronto", "toronto", "ottawa", "montreal", "montréal", "waterloo", "kitchener", "mississauga", "quebec city")
_add("CA", "America/Vancouver", "vancouver", "victoria", "burnaby")
_add("CA", "America/Edmonton", "calgary", "edmonton")
_add("CA", "America/Winnipeg", "winnipeg")
_add("CA", "America/Halifax", "halifax")
_add("AU", "Australia/Sydney", "sydney", "canberra")
_add("AU", "Australia/Melbourne", "melbourne")
_add("AU", "Australia/Brisbane", "brisbane", "gold coast")
_add("AU", "Australia/Perth", "perth")
_add("AU", "Australia/Adelaide", "adelaide")
_add("NZ", "Pacific/Auckland", "auckland", "wellington", "christchurch")
_add("US", "America/New_York", "new york", "new york city", "nyc", "boston", "washington", "washington dc",
     "atlanta", "miami", "philadelphia", "pittsburgh", "charlotte", "raleigh", "durham", "orlando", "tampa",
     "new jersey", "jersey city", "cambridge, ma", "baltimore", "detroit", "columbus")
_add("US", "America/Chicago", "chicago", "austin", "dallas", "houston", "minneapolis", "nashville",
     "kansas city", "st. louis", "san antonio", "madison")
_add("US", "America/Denver", "denver", "boulder", "salt lake city")
_add("US", "America/Phoenix", "phoenix", "scottsdale", "tempe")
_add("US", "America/Los_Angeles", "san francisco", "sf", "bay area", "san jose", "palo alto", "mountain view",
     "sunnyvale", "menlo park", "oakland", "seattle", "bellevue", "redmond", "portland", "los angeles", "san diego",
     "santa monica", "irvine", "santa clara", "cupertino", "redwood city", "san mateo")
_add("NO", "Europe/Oslo", "oslo", "bergen", "trondheim")
_add("CH", "Europe/Zurich", "zurich", "zürich", "geneva", "genève", "basel", "lausanne", "bern")
_add("BE", "Europe/Brussels", "brussels", "antwerp", "ghent")
_add("FR", "Europe/Paris", "paris", "lyon", "toulouse", "nice", "grenoble")
_add("ES", "Europe/Madrid", "madrid", "barcelona", "valencia", "malaga", "málaga", "seville")
_add("PT", "Europe/Lisbon", "lisbon", "lisboa", "porto")
_add("IT", "Europe/Rome", "milan", "milano", "rome", "roma", "turin", "torino")
_add("EE", "Europe/Tallinn", "tallinn", "tartu")
_add("LT", "Europe/Vilnius", "vilnius", "kaunas")
_add("LV", "Europe/Riga", "riga")
_add("CZ", "Europe/Prague", "prague", "praha", "brno")
_add("RO", "Europe/Bucharest", "bucharest", "cluj-napoca", "cluj", "iasi")
_add("HU", "Europe/Budapest", "budapest")
_add("IL", "Asia/Jerusalem", "tel aviv", "tel aviv-yafo", "jerusalem", "haifa", "herzliya")
_add("MY", "Asia/Kuala_Lumpur", "kuala lumpur", "penang", "cyberjaya")
_add("HK", "Asia/Hong_Kong", "hong kong")
_add("PH", "Asia/Manila", "manila", "makati", "taguig", "cebu")
_add("ID", "Asia/Jakarta", "jakarta", "bandung")
_add("VN", "Asia/Ho_Chi_Minh", "ho chi minh city", "hanoi", "da nang")
_add("TH", "Asia/Bangkok", "bangkok")
_add("BR", "America/Sao_Paulo", "são paulo", "sao paulo", "rio de janeiro", "belo horizonte")
_add("MX", "America/Mexico_City", "mexico city", "guadalajara", "monterrey")
_add("ZA", "Africa/Johannesburg", "johannesburg", "cape town", "pretoria", "durban")
_add("EG", "Africa/Cairo", "cairo")
_add("TR", "Europe/Istanbul", "istanbul", "ankara")
_add("CN", "Asia/Shanghai", "shanghai", "beijing", "shenzhen", "hangzhou", "guangzhou")
_add("TW", "Asia/Taipei", "taipei")
_add("AR", "America/Argentina/Buenos_Aires", "buenos aires")
_add("CO", "America/Bogota", "bogota", "bogotá", "medellin", "medellín")
_add("CL", "America/Santiago", "santiago")
_add("GR", "Europe/Athens", "athens")
_add("PK", "Asia/Karachi", "karachi", "lahore", "islamabad")
_add("LK", "Asia/Colombo", "colombo")
_add("NG", "Africa/Lagos", "lagos")
_add("KE", "Africa/Nairobi", "nairobi")

US_STATES = {
    "AL": "America/Chicago", "AK": "America/Anchorage", "AZ": "America/Phoenix", "AR": "America/Chicago",
    "CA": "America/Los_Angeles", "CO": "America/Denver", "CT": "America/New_York", "DE": "America/New_York",
    "FL": "America/New_York", "GA": "America/New_York", "HI": "Pacific/Honolulu", "ID": "America/Boise",
    "IL": "America/Chicago", "IN": "America/Indiana/Indianapolis", "IA": "America/Chicago", "KS": "America/Chicago",
    "KY": "America/New_York", "LA": "America/Chicago", "ME": "America/New_York", "MD": "America/New_York",
    "MA": "America/New_York", "MI": "America/Detroit", "MN": "America/Chicago", "MS": "America/Chicago",
    "MO": "America/Chicago", "MT": "America/Denver", "NE": "America/Chicago", "NV": "America/Los_Angeles",
    "NH": "America/New_York", "NJ": "America/New_York", "NM": "America/Denver", "NY": "America/New_York",
    "NC": "America/New_York", "ND": "America/Chicago", "OH": "America/New_York", "OK": "America/Chicago",
    "OR": "America/Los_Angeles", "PA": "America/New_York", "RI": "America/New_York", "SC": "America/New_York",
    "SD": "America/Chicago", "TN": "America/Chicago", "TX": "America/Chicago", "UT": "America/Denver",
    "VT": "America/New_York", "VA": "America/New_York", "WA": "America/Los_Angeles", "WV": "America/New_York",
    "WI": "America/Chicago", "WY": "America/Denver", "DC": "America/New_York",
}

CA_PROVINCES = {"ON": "America/Toronto", "QC": "America/Toronto", "BC": "America/Vancouver", "AB": "America/Edmonton",
                "MB": "America/Winnipeg", "SK": "America/Regina", "NS": "America/Halifax", "NB": "America/Moncton",
                "NL": "America/St_Johns", "PE": "America/Halifax"}

ISO3 = {"IND": "IN", "ARE": "AE", "SGP": "SG", "SWE": "SE", "RUS": "RU", "IRL": "IE", "DEU": "DE", "NLD": "NL",
        "FIN": "FI", "DNK": "DK", "POL": "PL", "GBR": "GB", "AUT": "AT", "SAU": "SA", "QAT": "QA", "KWT": "KW",
        "BHR": "BH", "OMN": "OM", "JPN": "JP", "KOR": "KR", "CAN": "CA", "AUS": "AU", "NZL": "NZ", "USA": "US",
        "NOR": "NO", "CHE": "CH", "BEL": "BE", "FRA": "FR", "ESP": "ES", "PRT": "PT", "ITA": "IT", "EST": "EE",
        "LTU": "LT", "LVA": "LV", "CZE": "CZ", "ROU": "RO", "HUN": "HU", "ISR": "IL", "MYS": "MY", "HKG": "HK",
        "PHL": "PH", "IDN": "ID", "VNM": "VN", "THA": "TH", "BRA": "BR", "MEX": "MX", "ZAF": "ZA", "EGY": "EG",
        "TUR": "TR", "CHN": "CN", "TWN": "TW", "ARG": "AR", "COL": "CO", "CHL": "CL", "GRC": "GR", "UKR": "UA",
        "PAK": "PK", "BGD": "BD", "LKA": "LK", "NGA": "NG", "KEN": "KE"}

TIER1 = ["IN", "AE", "SG", "SE", "RU"]
TIER2 = ["IE", "DE", "NL", "FI", "DK", "PL", "GB", "AT", "SA", "QA", "KW", "BH", "OM", "JP", "KR", "CA", "AU",
         "NZ", "US"]

MARKET_SEED = [
    ("IN", "India", 1, ["Ahmedabad", "Gandhinagar", "Vadodara", "Bengaluru", "Pune", "Hyderabad", "Mumbai", "Chennai",
                        "Delhi NCR", "Remote (India)"], ["fresher", "graduate engineer trainee", "GET", "associate"]),
    ("AE", "United Arab Emirates", 1, ["Dubai", "Abu Dhabi"], ["graduate", "junior", "وظائف"]),
    ("SG", "Singapore", 1, ["Singapore"], ["graduate", "junior", "associate"]),
    ("SE", "Sweden", 1, ["Stockholm", "Gothenburg", "Malmö", "Uppsala", "Linköping"],
     ["lediga jobb", "kontaktperson", "junior utvecklare", "systemutvecklare", "testare", "dataanalytiker",
      "supporttekniker", "utbildare"]),
    ("RU", "Russia", 1, ["Moscow", "Saint Petersburg", "Kazan", "Innopolis"],
     ["вакансии", "контакты для соискателей", "junior разработчик", "тестировщик", "аналитик данных",
      "техническая поддержка", "преподаватель программирования"]),
    ("WW", "Worldwide remote (from India)", 1, ["Remote"], ["remote worldwide", "work from anywhere", "remote APAC"]),
] + [(c, None, 2, [], []) for c in TIER2]


def country_name(code: str | None) -> str:
    if not code:
        return "Unknown"
    if code == "WW":
        return "Worldwide remote"
    return COUNTRIES.get(code, {}).get("name", code)


def country_tz(code: str | None) -> tuple[str | None, bool]:
    """Return (tz, certain). Multi-zone countries return their default with certain=False."""
    if not code or code not in COUNTRIES:
        return None, False
    info = COUNTRIES[code]
    if info.get("tz"):
        return info["tz"], True
    return info.get("default_tz"), False


def weekend_days(code: str | None) -> list[int]:
    if code and code in COUNTRIES:
        return COUNTRIES[code]["weekend"]
    return [5, 6]
