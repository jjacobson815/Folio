/**
 * Canonical skill, certificate, and domain-term dictionary with boundary-safe matching.
 * Covers nursing/healthcare, skilled trades, office/admin/finance, teaching, and software.
 *
 * Key safety invariants:
 * - "Java" never matches "JavaScript" or "JavaServer".
 * - "C" never matches "C++", "C#", "Objective-C", "Class C", "Vitamin C", "A/C", "C-suite", or initials.
 * - Spelling variants (e.g. Node.js / NodeJS, RN / Registered Nurse, OSHA-10 / OSHA 10) normalize cleanly.
 */

export interface TermEntry {
  key: string;
  label: string;
  category: "skill" | "certificate";
  /** Exact literal aliases (case-insensitive, boundary-checked). */
  aliases: readonly string[];
  /** Canonical keys that count as "partly shown" if this term is requested and absent. */
  relatedKeys?: readonly string[];
  /** Optional custom matcher when simple token boundaries are not enough (e.g. C, Java, Go). */
  customMatch?: (text: string, contextText?: string) => boolean;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Boundary-safe literal matcher that works for terms containing symbols like +, #, ., /, or -.
 * Ensures the character immediately before is not alphanumeric/+/# and the character immediately
 * after is not alphanumeric/+/# (and for plain word terms, not part of a hyphenated/dotted identifier
 * unless the alias itself contains it).
 */
export function matchesBoundaryTerm(text: string, alias: string): boolean {
  const escaped = escapeRegex(alias);
  // Left boundary: start of string or char not in [A-Za-z0-9_+#]
  // Right boundary: end of string or char not in [A-Za-z0-9_+#]
  const pattern = new RegExp(
    `(?:^|[^A-Za-z0-9_+#])${escaped}(?=$|[^A-Za-z0-9_+#])`,
    "i",
  );
  return pattern.test(text);
}

/**
 * Strict matcher for Java: matches "Java", "Java 17", "Java SE", "Java EE",
 * but NEVER matches "JavaScript", "Java Script", or "JS".
 */
function matchJava(text: string): boolean {
  const re = /(?:^|[^A-Za-z0-9_+#])java(?:\s*(?:8|11|17|21|se|ee))?(?=$|[^A-Za-z0-9_+#])/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const afterIndex = m.index + m[0].length;
    const rest = text.slice(afterIndex);
    if (/^\s*script\b/i.test(rest)) {
      continue;
    }
    return true;
  }
  return false;
}

/**
 * Strict matcher for the C programming language:
 * Never matches C++, C#, Objective-C, Class C, Type C, Vitamin C, A/C, HVAC, C-suite,
 * middle initials like "John C. Smith", or grades like "Grade C".
 */
function matchCLanguage(text: string): boolean {
  // Remove known non-C-language tokens first on a working copy
  const scrubbed = text
    .replace(/\bobjective\s*-\s*c\b/gi, " ")
    .replace(/\bc\s*\+\+/gi, " ")
    .replace(/\bc\s*#/gi, " ")
    .replace(/\bc-sharp\b/gi, " ")
    .replace(/\bc-suite\b/gi, " ")
    .replace(/\b(?:class|type|grade|plan|section|part|schedule|vitamin|hepatitis|option|tier|category|group|shift|building|wing|hall|suite|unit|room|route|zone|track)\s+c\b/gi, " ")
    .replace(/\ba\s*\/\s*c\b/gi, " ")
    .replace(/\b[A-Z][a-z]+\s+C\.\s+[A-Z][a-z]+\b/g, " ");

  // Explicit phrases like "C programming", "C language", "embedded C", "ANSI C", "C99", "C11"
  if (/(?:^|[^A-Za-z0-9_+#])(?:embedded\s+c|ansi\s+c|c99|c11|c17|c\s+programming|c\s+language)(?=$|[^A-Za-z0-9_+#])/i.test(scrubbed)) {
    return true;
  }

  // Standalone uppercase "C" appearing in a technical list or with programming context
  // e.g. "C, Python, Linux" or "C/Rust" or "proficient in C" or "experience with C"
  const standaloneC = /(?:^|[\s,;/|(])C(?=$|[\s,;/|):])/g;
  let m: RegExpExecArray | null;
  while ((m = standaloneC.exec(scrubbed)) !== null) {
    const endIdx = m.index + m[0].length;
    const nextChar = scrubbed[endIdx] ?? "";
    // Reject "C." (initial), "C+" or "C#" or "C-"
    if (nextChar === "." || nextChar === "+" || nextChar === "#" || nextChar === "-") {
      continue;
    }
    // Check nearby context (whole line) for programming/embedded signals OR comma-separated language list
    const hasProgrammingContext =
      /\b(?:program|code|coding|software|firmware|embedded|kernel|driver|linux|rtos|microcontroller|compiler|gcc|clang|cmake|make|posix|python|rust|java|javascript|typescript|assembly|bash|sql|languages?|skills?|developer|engineer)\b/i.test(
        scrubbed,
      );
    if (hasProgrammingContext) {
      return true;
    }
  }
  return false;
}

/**
 * Strict matcher for Go / Golang so normal English verb "go" ("go to", "on the go") does not match.
 */
function matchGoLanguage(text: string): boolean {
  if (matchesBoundaryTerm(text, "Golang")) return true;
  if (/(?:^|[^A-Za-z0-9_+#])Go(?:\s+language|\s+programming|\s+developer|\s+engineer)(?=$|[^A-Za-z0-9_+#])/i.test(text)) {
    return true;
  }
  // Case-sensitive "Go" in a tech list context
  const re = /(?:^|[\s,;/|(])Go(?=$|[\s,;/|):])/g;
  if (re.test(text)) {
    if (/\b(?:python|rust|java|typescript|javascript|node|docker|kubernetes|sql|postgres|backend|microservices|api|languages?|skills?|developer|engineer|software)\b/i.test(text)) {
      return true;
    }
  }
  return false;
}

/**
 * Strict matcher for RN so ordinary words aren't hit; case-insensitive "Registered Nurse"
 * or uppercase/boundary "RN" (and "RN license").
 */
function matchRN(text: string): boolean {
  if (matchesBoundaryTerm(text, "Registered Nurse")) return true;
  if (matchesBoundaryTerm(text, "Registered Nursing")) return true;
  return /(?:^|[^A-Za-z0-9_])RN(?=$|[^A-Za-z0-9_])/.test(text) ||
    /(?:^|[^A-Za-z0-9_])rn\s+(?:license|licensure|certification|degree|experience|nurse)(?=$|[^A-Za-z0-9_])/i.test(text);
}

/**
 * Strict matcher for Epic EHR so generic "epic" adjectives don't match.
 */
function matchEpicEhr(text: string, contextText = ""): boolean {
  if (matchesBoundaryTerm(text, "Epic EHR") || matchesBoundaryTerm(text, "Epic EMR") || matchesBoundaryTerm(text, "Epic Systems")) {
    return true;
  }
  if (/(?:^|[^A-Za-z0-9_])Epic(?=$|[^A-Za-z0-9_])/.test(text)) {
    const healthCare = /\b(?:ehr|emr|charting|clinical|patient|hospital|nursing|nurse|medical|health|clinic|care|documentation|meditech|cerner|rn|bls)\b/i;
    if (healthCare.test(text)) return true;
    return /\bEpic\s+(?:experience|certif\w*|proficien\w*|knowledge|skills)\b/.test(text) && healthCare.test(contextText);
  }
  return false;
}


const AWS_CLOUD_CUES =
  /\b(?:amazon\s+web\s+services|cloud|ec2|s3|rds|lambda|iam|vpc|eks|ecs|cloudformation|cdk|devops|sre|terraform|kubernetes|k8s|docker|azure|gcp|google\s+cloud|linux|backend|frontend|full[- ]?stack|software|developer|engineer|microservices|typescript|javascript|python|node\.?js|java|golang|react|sql|postgres|postgresql|solutions\s+architect|sysops|api|ci\/cd|platform\s+team)\b/i;

const AWS_WELDING_CUES =
  /\b(?:american\s+welding\s+society|weld(?:er|ing|s)?|mig|tig|smaw|gmaw|gtaw|fcaw|stick\s+weld|flux[- ]?core|d1\.1|d1\.5|d1\.6|cwi|fabricat(?:ion|or|e)|steel|pipefit(?:ter|ting)|boilermaker|metalwork|metalworks|brazing|torch|grinder|blueprint|blueprints|shop\s+welder|trailer\s+frame|structural\s+steel|3g|4g|6g)\b/i;

const AWS_EXPLICIT_CLOUD =
  /\b(?:amazon\s+web\s+services|aws\s+(?:certified\s+(?:solutions\s+architect|developer|sysops|devops|cloud\s+practitioner)|lambda|ec2|s3|rds|eks|ecs|cloud|iam|cdk))\b/i;

const AWS_EXPLICIT_WELDING =
  /\b(?:american\s+welding\s+society|aws\s+(?:d1\.\d|cwi|certified\s+welder|welding|structural\s+welding))\b/i;

function matchAwsCloud(text: string, contextText?: string): boolean {
  if (AWS_EXPLICIT_CLOUD.test(text)) return true;
  if (AWS_EXPLICIT_WELDING.test(text)) return false;
  if (!matchesBoundaryTerm(text, "AWS")) return false;
  if (AWS_WELDING_CUES.test(text) && !AWS_CLOUD_CUES.test(text)) return false;
  if (AWS_CLOUD_CUES.test(text)) return true;
  if (contextText) {
    const hasCloud = AWS_CLOUD_CUES.test(contextText) || AWS_EXPLICIT_CLOUD.test(contextText);
    const hasWeld = AWS_WELDING_CUES.test(contextText) || AWS_EXPLICIT_WELDING.test(contextText);
    if (hasCloud && !hasWeld) return true;
  }
  return false;
}

function matchAwsWelding(text: string, contextText?: string): boolean {
  if (AWS_EXPLICIT_WELDING.test(text)) return true;
  if (AWS_EXPLICIT_CLOUD.test(text)) return false;
  if (!matchesBoundaryTerm(text, "AWS")) return false;
  if (AWS_CLOUD_CUES.test(text) && !AWS_WELDING_CUES.test(text)) return false;
  if (AWS_WELDING_CUES.test(text)) return true;
  if (contextText) {
    const hasWeld = AWS_WELDING_CUES.test(contextText) || AWS_EXPLICIT_WELDING.test(contextText);
    const hasCloud = AWS_CLOUD_CUES.test(contextText) || AWS_EXPLICIT_CLOUD.test(contextText);
    if (hasWeld && !hasCloud) return true;
  }
  return false;
}

/**
 * Returns true when bare "AWS" appears in text but neither cloud nor welding context
 * can disambiguate it in the line or surrounding text.
 */
export function hasAmbiguousAws(text: string, contextText?: string): boolean {
  if (!matchesBoundaryTerm(text, "AWS")) return false;
  return !matchAwsCloud(text, contextText) && !matchAwsWelding(text, contextText);
}

const PLC_INDUSTRIAL_CUES =
  /\b(?:programmable\s+logic\s+controller|allen[- ]?bradley|siemens|ladder\s+logic|scada|hmi|vfd|vfds|motor\s+control|motor\s+controls|electrician|electrical|industrial|automation|controls|troubleshoot|troubleshooting|conduit|voltage|manufacturing|maintenance|mechanic|technician|hvac|plant|machine|machinist|cnc)\b/i;

const PLC_TEACHING_CUES =
  /\b(?:teacher|teachers|teaching|classroom|student|students|curriculum|grade[- ]?level|school|iep|lesson\s+plan|professional\s+learning\s+communit|principal|instructional)\b/i;

function matchPlcIndustrial(text: string, contextText?: string): boolean {
  if (
    matchesBoundaryTerm(text, "Programmable Logic Controller") ||
    matchesBoundaryTerm(text, "Allen-Bradley") ||
    matchesBoundaryTerm(text, "ladder logic")
  ) {
    return true;
  }
  if (!matchesBoundaryTerm(text, "PLC") && !matchesBoundaryTerm(text, "PLCs")) return false;
  if (PLC_TEACHING_CUES.test(text) && !PLC_INDUSTRIAL_CUES.test(text)) return false;
  if (PLC_INDUSTRIAL_CUES.test(text)) return true;
  if (contextText) {
    const hasInd = PLC_INDUSTRIAL_CUES.test(contextText);
    const hasTeach = PLC_TEACHING_CUES.test(contextText);
    if (hasInd && !hasTeach) return true;
    if (hasTeach && !hasInd) return false;
  }
  return false;
}

const CAD_DESIGN_CUES =
  /\b(?:autocad|solidworks|revit|drafting|drafter|blueprint|blueprints|schematic|mechanical|civil|structural|architect|3d|2d|drawing|drawings|model|modeling|cnc|machin|manufactur|design|engineer)\b/i;

const CAD_MEDICAL_CUES =
  /\b(?:coronary|artery|cardiac|cardiology|telemetry|chf|patient|patients|hospital|nurse|nursing|icu|clinical|post[- ]?op|diagnosis|911|dispatch|dispatcher)\b/i;

function matchCadDesign(text: string, contextText?: string): boolean {
  if (
    matchesBoundaryTerm(text, "AutoCAD") ||
    matchesBoundaryTerm(text, "SolidWorks") ||
    matchesBoundaryTerm(text, "Computer-Aided Design")
  ) {
    return true;
  }
  if (!matchesBoundaryTerm(text, "CAD")) return false;
  if (CAD_MEDICAL_CUES.test(text) && !CAD_DESIGN_CUES.test(text)) return false;
  if (CAD_DESIGN_CUES.test(text)) return true;
  if (contextText) {
    const hasDes = CAD_DESIGN_CUES.test(contextText);
    const hasMed = CAD_MEDICAL_CUES.test(contextText);
    if (hasDes && !hasMed) return true;
  }
  return false;
}

const SAP_DOT_CUES =
  /\b(?:dot\s+drug|drug\s+screen|drug\s+test|substance\s+abuse|fmcsa|clearinghouse|sap\s+violation|sap\s+violations)\b/i;

const SAP_ERP_CUES =
  /\b(?:erp|s\/4hana|hana|fico|abap|quickbooks|excel|accounting|finance|payroll|procurement|supply\s+chain|inventory|warehouse|software|oracle|netsuite|workday|business|train\s+you\s+on)\b/i;

function matchSapErp(text: string, contextText?: string): boolean {
  if (matchesBoundaryTerm(text, "SAP ERP") || matchesBoundaryTerm(text, "SAP S/4HANA")) return true;
  if (!matchesBoundaryTerm(text, "SAP")) return false;
  if (SAP_DOT_CUES.test(text) && !SAP_ERP_CUES.test(text)) return false;
  if (contextText && SAP_DOT_CUES.test(contextText) && !SAP_ERP_CUES.test(contextText)) return false;
  return true;
}

/** Spoken languages. "Italian restaurant" and "French toast" are not one. */
const SPOKEN_LANGUAGES: readonly TermEntry[] = [
  "Spanish", "French", "German", "Italian", "Portuguese", "Mandarin", "Cantonese", "Arabic", "Vietnamese",
  "Korean", "Japanese", "Tagalog", "Russian", "Hindi", "Polish", "Haitian Creole", "American Sign Language",
].map((language) => {
  const names = language === "American Sign Language" ? "American Sign Language|ASL" : language;
  const pattern = new RegExp(
    `(?<![\\w-])(?:${names})(?![\\w-])(?!\\s+(?:restaurants?|cuisine|food|cooking|bistro|bakery|toast|pastr\\w+|wines?|cars?|market|branch|office|clients?|history|art|companies|company))`,
    // "Polish" is also a verb.
    language === "Polish" ? "" : "i",
  );
  return { key: `language_${language.toLowerCase().replace(/ /g, "_")}`, label: language, category: "skill" as const, aliases: names.split("|"), customMatch: (text: string) => pattern.test(text) };
});

export const TERM_CATALOG: readonly TermEntry[] = [
  ...SPOKEN_LANGUAGES,
  // ===================== SOFTWARE =====================
  {
    key: "javascript",
    label: "JavaScript",
    category: "skill",
    aliases: ["JavaScript", "ECMAScript", "ES6", "ES2022", "Vanilla JS"],
    relatedKeys: ["typescript", "nodejs", "react"],
  },
  {
    key: "typescript",
    label: "TypeScript",
    category: "skill",
    aliases: ["TypeScript"],
    relatedKeys: ["javascript"],
  },
  {
    key: "java",
    label: "Java",
    category: "skill",
    aliases: [],
    customMatch: matchJava,
  },
  {
    key: "c_lang",
    label: "C",
    category: "skill",
    aliases: [],
    customMatch: matchCLanguage,
  },
  {
    key: "cpp",
    label: "C++",
    category: "skill",
    aliases: ["C++", "CPP", "C++17", "C++20"],
  },
  {
    key: "csharp",
    label: "C#",
    category: "skill",
    aliases: ["C#", "C-Sharp", "CSharp"],
    relatedKeys: ["dotnet"],
  },
  {
    key: "dotnet",
    label: ".NET",
    category: "skill",
    aliases: [".NET", ".NET Core", ".NET 8", "ASP.NET", "ASP.NET Core", "dotNet"],
    relatedKeys: ["csharp"],
  },
  {
    key: "nodejs",
    label: "Node.js",
    category: "skill",
    aliases: ["Node.js", "NodeJS", "Node JS", "Express.js", "ExpressJS"],
    relatedKeys: ["javascript", "typescript"],
  },
  {
    key: "react",
    label: "React",
    category: "skill",
    aliases: ["React", "React.js", "ReactJS"],
    relatedKeys: ["nextjs", "javascript", "typescript"],
  },
  {
    key: "nextjs",
    label: "Next.js",
    category: "skill",
    aliases: ["Next.js", "NextJS", "Next JS"],
    relatedKeys: ["react"],
  },
  {
    key: "vue",
    label: "Vue.js",
    category: "skill",
    aliases: ["Vue.js", "VueJS", "Vue 3", "Vue"],
    relatedKeys: ["javascript"],
  },
  {
    key: "angular",
    label: "Angular",
    category: "skill",
    aliases: ["Angular", "AngularJS"],
    relatedKeys: ["typescript", "javascript"],
  },
  {
    key: "python",
    label: "Python",
    category: "skill",
    aliases: ["Python", "Python 3"],
  },
  {
    key: "golang",
    label: "Go",
    category: "skill",
    aliases: [],
    customMatch: matchGoLanguage,
  },
  {
    key: "rust",
    label: "Rust",
    category: "skill",
    aliases: ["Rust", "Rustlang"],
  },
  {
    key: "sql",
    label: "SQL",
    category: "skill",
    aliases: ["SQL", "T-SQL", "PL/SQL"],
    relatedKeys: ["postgresql", "mysql", "sql_server"],
  },
  {
    key: "postgresql",
    label: "PostgreSQL",
    category: "skill",
    aliases: ["PostgreSQL", "Postgres", "psql"],
    relatedKeys: ["sql", "mysql", "sql_server"],
  },
  {
    key: "mysql",
    label: "MySQL",
    category: "skill",
    aliases: ["MySQL", "MariaDB"],
    relatedKeys: ["sql", "postgresql"],
  },
  {
    key: "sql_server",
    label: "SQL Server",
    category: "skill",
    aliases: ["SQL Server", "MS SQL Server", "MSSQL"],
    relatedKeys: ["sql", "postgresql"],
  },
  {
    key: "mongodb",
    label: "MongoDB",
    category: "skill",
    aliases: ["MongoDB", "NoSQL"],
  },
  {
    key: "redis",
    label: "Redis",
    category: "skill",
    aliases: ["Redis"],
  },
  {
    key: "docker",
    label: "Docker",
    category: "skill",
    aliases: ["Docker", "containers", "containerization"],
    relatedKeys: ["kubernetes"],
  },
  {
    key: "kubernetes",
    label: "Kubernetes",
    category: "skill",
    aliases: ["Kubernetes", "K8s"],
    relatedKeys: ["docker"],
  },
  {
    key: "aws",
    label: "AWS (Amazon Web Services)",
    category: "skill",
    aliases: [],
    relatedKeys: ["azure", "gcp"],
    customMatch: matchAwsCloud,
  },
  {
    key: "azure",
    label: "Azure",
    category: "skill",
    aliases: ["Azure", "Microsoft Azure"],
    relatedKeys: ["aws", "gcp"],
  },
  {
    key: "gcp",
    label: "Google Cloud",
    category: "skill",
    aliases: ["GCP", "Google Cloud", "Google Cloud Platform"],
    relatedKeys: ["aws", "azure"],
  },
  {
    key: "git",
    label: "Git",
    category: "skill",
    aliases: ["Git", "GitHub", "GitLab"],
  },
  {
    key: "cicd",
    label: "CI/CD",
    category: "skill",
    aliases: ["CI/CD", "GitHub Actions", "Jenkins", "continuous integration"],
  },
  {
    key: "rest_api",
    label: "REST APIs",
    category: "skill",
    aliases: ["REST", "REST API", "REST APIs", "RESTful", "RESTful APIs"],
  },
  {
    key: "graphql",
    label: "GraphQL",
    category: "skill",
    aliases: ["GraphQL"],
  },
  {
    key: "linux",
    label: "Linux",
    category: "skill",
    aliases: ["Linux", "Ubuntu", "Unix", "Embedded Linux"],
  },
  {
    key: "spring_boot",
    label: "Spring Boot",
    category: "skill",
    aliases: ["Spring Boot", "Spring Framework", "Spring"],
    relatedKeys: ["java"],
  },
  {
    key: "rtos",
    label: "RTOS",
    category: "skill",
    aliases: ["RTOS", "FreeRTOS", "Zephyr RTOS"],
    relatedKeys: ["c_lang", "linux"],
  },
  {
    key: "html_css",
    label: "HTML/CSS",
    category: "skill",
    aliases: ["HTML", "CSS", "HTML5", "CSS3", "Tailwind", "Tailwind CSS"],
  },
  {
    key: "testing_js",
    label: "Automated Testing",
    category: "skill",
    aliases: ["Vitest", "Jest", "Playwright", "Cypress", "unit testing", "automated testing"],
  },

  // ===================== NURSING / HEALTHCARE =====================
  {
    key: "rn_license",
    label: "Registered Nurse (RN)",
    category: "certificate",
    aliases: [],
    customMatch: matchRN,
    relatedKeys: ["lpn_license"],
  },
  {
    key: "lpn_license",
    label: "Licensed Practical Nurse (LPN/LVN)",
    category: "certificate",
    aliases: ["LPN", "LVN", "Licensed Practical Nurse", "Licensed Vocational Nurse"],
    relatedKeys: ["rn_license"],
  },
  {
    key: "cna_cert",
    label: "Certified Nursing Assistant (CNA)",
    category: "certificate",
    aliases: ["CNA", "Certified Nursing Assistant", "STNA"],
  },
  {
    key: "bls_cert",
    label: "BLS Certification",
    category: "certificate",
    aliases: ["BLS", "Basic Life Support"],
    relatedKeys: ["cpr_cert"],
  },
  {
    key: "acls_cert",
    label: "ACLS Certification",
    category: "certificate",
    aliases: ["ACLS", "Advanced Cardiac Life Support"],
  },
  {
    key: "pals_cert",
    label: "PALS Certification",
    category: "certificate",
    aliases: ["PALS", "Pediatric Advanced Life Support"],
  },
  {
    key: "nihss_cert",
    label: "NIHSS Certification",
    category: "certificate",
    aliases: ["NIHSS", "NIH Stroke Scale"],
  },
  {
    key: "cpr_cert",
    label: "CPR / First Aid",
    category: "certificate",
    aliases: ["CPR", "CPR/First Aid", "First Aid"],
    relatedKeys: ["bls_cert"],
  },
  {
    key: "epic_ehr",
    label: "Epic EHR",
    category: "skill",
    aliases: [],
    customMatch: matchEpicEhr,
    relatedKeys: ["cerner_ehr", "ehr_general"],
  },
  {
    key: "cerner_ehr",
    label: "Cerner EHR",
    category: "skill",
    aliases: ["Cerner", "Oracle Cerner", "Meditech"],
    relatedKeys: ["epic_ehr", "ehr_general"],
  },
  {
    key: "ehr_general",
    label: "EHR / EMR Documentation",
    category: "skill",
    aliases: ["EHR", "EMR", "Electronic Health Record", "Electronic Health Records", "Electronic Medical Record", "Electronic Medical Records"],
    relatedKeys: ["epic_ehr", "cerner_ehr"],
  },
  {
    key: "hipaa",
    label: "HIPAA Compliance",
    category: "skill",
    aliases: ["HIPAA"],
  },
  {
    key: "iv_therapy",
    label: "IV Therapy & Phlebotomy",
    category: "skill",
    aliases: ["IV therapy", "IV insertion", "venipuncture", "phlebotomy", "IV start", "IV starts"],
  },
  {
    key: "triage",
    label: "Patient Triage",
    category: "skill",
    aliases: ["triage", "patient triage"],
  },
  {
    key: "wound_care",
    label: "Wound Care",
    category: "skill",
    aliases: ["wound care", "dressing changes"],
  },
  {
    key: "telemetry",
    label: "Telemetry / Cardiac Monitoring",
    category: "skill",
    aliases: ["telemetry", "cardiac monitoring", "EKG", "ECG"],
  },
  {
    key: "med_admin",
    label: "Medication Administration",
    category: "skill",
    aliases: ["medication administration", "administering medications", "MAR"],
  },
  {
    key: "icu_care",
    label: "ICU / Critical Care",
    category: "skill",
    aliases: ["ICU", "Intensive Care Unit", "Critical Care", "PCU", "Med-Surg", "Medical-Surgical"],
  },

  // ===================== SKILLED TRADES =====================
  {
    key: "epa_608",
    label: "EPA Section 608 Certification",
    category: "certificate",
    aliases: ["EPA 608", "EPA Section 608", "EPA Universal", "EPA 608 Universal", "EPA Type I", "EPA Type II"],
  },
  {
    key: "osha_30",
    label: "OSHA 30",
    category: "certificate",
    aliases: ["OSHA 30", "OSHA-30", "OSHA 30-Hour", "30-Hour OSHA", "30 Hour OSHA"],
    relatedKeys: ["osha_10"],
  },
  {
    key: "osha_10",
    label: "OSHA 10",
    category: "certificate",
    aliases: ["OSHA 10", "OSHA-10", "OSHA 10-Hour", "10-Hour OSHA", "10 Hour OSHA"],
    relatedKeys: ["osha_30"],
  },
  {
    key: "journeyman_electrician",
    label: "Journeyman Electrician License",
    category: "certificate",
    aliases: ["Journeyman Electrician", "Journeyman Electrical License", "State Electrical License"],
    relatedKeys: ["master_electrician"],
  },
  {
    key: "master_electrician",
    label: "Master Electrician License",
    category: "certificate",
    aliases: ["Master Electrician", "Master Electrical License"],
    relatedKeys: ["journeyman_electrician"],
  },
  {
    key: "cdl_a",
    label: "CDL Class A",
    category: "certificate",
    aliases: ["CDL-A", "Class A CDL", "CDL Class A"],
    relatedKeys: ["cdl_b", "cdl_general"],
  },
  {
    key: "cdl_b",
    label: "CDL Class B",
    category: "certificate",
    aliases: ["CDL-B", "Class B CDL", "CDL Class B"],
    relatedKeys: ["cdl_a", "cdl_general"],
  },
  {
    key: "cdl_general",
    label: "CDL License",
    category: "certificate",
    aliases: ["CDL", "Commercial Driver's License", "Commercial Drivers License"],
    relatedKeys: ["cdl_a", "cdl_b"],
  },
  {
    key: "dot_medical",
    label: "DOT Medical Card",
    category: "certificate",
    aliases: ["DOT Medical Card", "DOT Physical", "DOT Medical Certificate"],
  },
  {
    key: "forklift_cert",
    label: "Forklift Certification",
    category: "certificate",
    aliases: ["Forklift Certification", "Forklift Certified", "Forklift Operator", "Forklift"],
  },
  {
    key: "nate_cert",
    label: "NATE Certification",
    category: "certificate",
    aliases: ["NATE", "NATE Certified", "NATE Certification"],
  },
  {
    key: "nec_code",
    label: "National Electrical Code (NEC)",
    category: "skill",
    aliases: ["NEC", "National Electrical Code"],
  },
  {
    key: "hvac",
    label: "HVAC Systems",
    category: "skill",
    aliases: ["HVAC", "heating and cooling", "rooftop units", "RTUs", "chillers", "heat pumps", "air handlers"],
  },
  {
    key: "brazing_soldering",
    label: "Brazing & Soldering",
    category: "skill",
    aliases: ["brazing", "soldering", "copper piping"],
  },
  {
    key: "blueprints",
    label: "Blueprint & Schematic Reading",
    category: "skill",
    aliases: ["blueprint reading", "blueprints", "wiring diagrams", "schematics", "electrical schematics"],
  },
  {
    key: "plc",
    label: "PLC Troubleshooting",
    category: "skill",
    aliases: [],
    customMatch: matchPlcIndustrial,
  },
  {
    key: "conduit_bending",
    label: "Conduit Bending (EMT/Rigid)",
    category: "skill",
    aliases: ["conduit bending", "bend conduit", "EMT conduit", "rigid conduit", "conduit installation"],
  },
  {
    key: "loto",
    label: "Lockout/Tagout (LOTO)",
    category: "skill",
    aliases: ["lockout/tagout", "lockout tagout", "LOTO"],
  },
  {
    key: "multimeter",
    label: "Electrical Diagnostics & Multimeters",
    category: "skill",
    aliases: ["multimeter", "multimeters", "megohmmeter", "voltage testing", "electrical troubleshooting"],
  },
  {
    key: "refrigerant",
    label: "Refrigerant Recovery & Charging",
    category: "skill",
    aliases: ["refrigerant recovery", "refrigerant charging", "R-410A", "manifold gauges"],
  },
  {
    key: "preventive_maintenance",
    label: "Preventive Maintenance",
    category: "skill",
    aliases: ["preventive maintenance", "preventative maintenance", "PM schedules"],
  },

  // ===================== OFFICE / ADMIN / FINANCE / HR =====================
  {
    key: "excel",
    label: "Microsoft Excel",
    category: "skill",
    aliases: ["Microsoft Excel", "MS Excel", "Excel", "pivot tables", "VLOOKUP", "XLOOKUP"],
    relatedKeys: ["ms_office", "google_workspace"],
  },
  {
    key: "ms_office",
    label: "Microsoft Office / 365",
    category: "skill",
    aliases: ["Microsoft Office", "MS Office", "Microsoft 365", "Office 365", "Outlook", "PowerPoint", "Microsoft Word"],
    relatedKeys: ["excel", "google_workspace"],
  },
  {
    key: "google_workspace",
    label: "Google Workspace",
    category: "skill",
    aliases: ["Google Workspace", "Google Sheets", "Google Docs", "G Suite"],
    relatedKeys: ["ms_office", "excel"],
  },
  {
    key: "quickbooks",
    label: "QuickBooks",
    category: "skill",
    aliases: ["QuickBooks", "QuickBooks Online", "QBO", "QuickBooks Desktop"],
  },
  {
    key: "sap",
    label: "SAP",
    category: "skill",
    aliases: [],
    customMatch: matchSapErp,
  },
  {
    key: "salesforce",
    label: "Salesforce",
    category: "skill",
    aliases: ["Salesforce", "Salesforce CRM"],
    relatedKeys: ["hubspot"],
  },
  {
    key: "hubspot",
    label: "HubSpot",
    category: "skill",
    aliases: ["HubSpot", "HubSpot CRM"],
    relatedKeys: ["salesforce"],
  },
  {
    key: "workday",
    label: "Workday",
    category: "skill",
    aliases: ["Workday", "Workday HCM"],
    relatedKeys: ["adp_payroll"],
  },
  {
    key: "adp_payroll",
    label: "Payroll / ADP",
    category: "skill",
    aliases: ["ADP", "ADP Workforce Now", "Gusto", "payroll processing", "payroll"],
    relatedKeys: ["workday"],
  },
  {
    key: "ap_ar",
    label: "Accounts Payable / Receivable (AP/AR)",
    category: "skill",
    aliases: ["AP/AR", "Accounts Payable", "Accounts Receivable", "invoicing", "billing"],
    relatedKeys: ["bookkeeping", "reconciliation"],
  },
  {
    key: "reconciliation",
    label: "Account Reconciliation",
    category: "skill",
    aliases: ["reconciliation", "bank reconciliation", "month-end close", "general ledger"],
    relatedKeys: ["ap_ar", "bookkeeping"],
  },
  {
    key: "bookkeeping",
    label: "Bookkeeping & GAAP",
    category: "skill",
    aliases: ["bookkeeping", "GAAP", "financial reporting"],
    relatedKeys: ["ap_ar", "reconciliation", "quickbooks"],
  },
  {
    key: "cpa_cert",
    label: "CPA License",
    category: "certificate",
    aliases: ["CPA", "Certified Public Accountant"],
  },
  {
    key: "pmp_cert",
    label: "PMP Certification",
    category: "certificate",
    aliases: ["PMP", "Project Management Professional"],
  },
  {
    key: "shrm_cert",
    label: "SHRM-CP / PHR Certification",
    category: "certificate",
    aliases: ["SHRM-CP", "SHRM-SCP", "PHR", "SPHR"],
  },
  {
    key: "calendar_scheduling",
    label: "Calendar & Executive Scheduling",
    category: "skill",
    aliases: ["calendar management", "executive scheduling", "travel coordination", "meeting scheduling"],
  },

  // ===================== TEACHING / EDUCATION =====================
  {
    key: "teaching_license",
    label: "State Teaching License",
    category: "certificate",
    aliases: [
      "Teaching License",
      "Teaching Certification",
      "State Teaching License",
      "State Teaching Certificate",
      "Educator License",
      "Certified Teacher",
      "K-12 Teaching License",
    ],
  },
  {
    key: "sped_endorsement",
    label: "Special Education (SPED)",
    category: "skill",
    aliases: ["Special Education", "SPED", "Intervention Specialist"],
    relatedKeys: ["iep"],
  },
  {
    key: "iep",
    label: "IEP & 504 Plans",
    category: "skill",
    aliases: ["IEP", "IEPs", "Individualized Education Program", "504 Plan", "504 Plans"],
    relatedKeys: ["sped_endorsement"],
  },
  {
    key: "esl_tesol",
    label: "ESL / TESOL",
    category: "certificate",
    aliases: ["ESL", "TESOL", "TEFL", "ELL endorsement", "English as a Second Language"],
  },
  {
    key: "curriculum_dev",
    label: "Curriculum & Lesson Planning",
    category: "skill",
    aliases: ["curriculum development", "lesson planning", "lesson plans", "instructional design"],
  },
  {
    key: "classroom_mgmt",
    label: "Classroom Management",
    category: "skill",
    aliases: ["classroom management", "behavior management", "PBIS"],
  },
  {
    key: "differentiated_inst",
    label: "Differentiated Instruction",
    category: "skill",
    aliases: ["differentiated instruction", "scaffolding", "RTI", "MTSS"],
  },
  {
    key: "google_classroom",
    label: "Google Classroom / LMS",
    category: "skill",
    aliases: ["Google Classroom", "Canvas LMS", "Schoology", "Blackboard"],
    relatedKeys: ["google_workspace"],
  },
  {
    key: "student_assessment",
    label: "Student Assessment & Data Tracking",
    category: "skill",
    aliases: ["student assessment", "formative assessment", "progress monitoring", "state testing"],
  },
  {
    key: "terraform",
    label: "Terraform",
    category: "skill",
    aliases: ["Terraform", "HCL"],
    relatedKeys: ["aws", "azure", "gcp"],
  },
  // ===================== WELDING, TRADES & HOSPITALITY (NEON-14) =====================
  {
    key: "aws_welding",
    label: "AWS Welding Certification",
    category: "certificate",
    aliases: [],
    customMatch: matchAwsWelding,
  },
  {
    key: "mig_welding",
    label: "MIG Welding (GMAW)",
    category: "skill",
    aliases: ["MIG", "MIG welding", "GMAW"],
    relatedKeys: ["tig_welding", "stick_welding"],
  },
  {
    key: "tig_welding",
    label: "TIG Welding (GTAW)",
    category: "skill",
    aliases: ["TIG", "TIG welding", "GTAW"],
    relatedKeys: ["mig_welding", "stick_welding"],
  },
  {
    key: "stick_welding",
    label: "Stick / Flux-Core Welding",
    category: "skill",
    aliases: ["Stick welding", "SMAW", "FCAW", "Flux-core", "Flux core"],
    relatedKeys: ["mig_welding", "tig_welding"],
  },
  {
    key: "cnc_machining",
    label: "CNC Machining",
    category: "skill",
    aliases: ["CNC", "CNC machining", "CNC mill", "CNC mills", "CNC lathe", "Haas", "Fanuc"],
  },
  {
    key: "cad_design",
    label: "CAD / AutoCAD",
    category: "skill",
    aliases: [],
    customMatch: matchCadDesign,
  },
  {
    key: "servsafe",
    label: "Food handler card / ServSafe",
    category: "certificate",
    aliases: ["ServSafe", "ServSafe Food Handler", "ServSafe Manager", "Food Handler Card", "Food Handler Certification"],
  },
  {
    key: "rf_scanner",
    label: "RF Scanner / WMS",
    category: "skill",
    aliases: ["RF scanner", "RF scanners", "WMS", "Warehouse Management System"],
  },
  {
    key: "drivers_license",
    label: "Valid Driver's License",
    category: "certificate",
    aliases: ["driver's license", "drivers license", "valid driver's license", "valid drivers license"],
  },
  {
    key: "icd10",
    label: "ICD-10 / Medical Billing",
    category: "skill",
    aliases: ["ICD-10", "ICD10", "CPT coding", "medical billing", "medical coding"],
  },
  {
    key: "tableau",
    label: "Tableau",
    category: "skill",
    aliases: ["Tableau"],
  },
];

export const TERM_BY_KEY: ReadonlyMap<string, TermEntry> = new Map(
  TERM_CATALOG.map((entry) => [entry.key, entry]),
);

export function textMatchesTerm(text: string, entry: TermEntry, contextText?: string): boolean {
  if (entry.customMatch) {
    return entry.customMatch(text, contextText);
  }
  for (const alias of entry.aliases) {
    if (matchesBoundaryTerm(text, alias)) {
      return true;
    }
  }
  return false;
}

export function findTermsInText(text: string, contextText?: string): TermEntry[] {
  const matched: TermEntry[] = [];
  for (const entry of TERM_CATALOG) {
    if (textMatchesTerm(text, entry, contextText)) {
      matched.push(entry);
    }
  }
  // "CDL Class A" already says CDL.
  if (matched.some((entry) => entry.key === "cdl_a" || entry.key === "cdl_b")) return matched.filter((entry) => entry.key !== "cdl_general");
  return matched;
}
