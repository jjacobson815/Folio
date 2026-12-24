# D66 manual comparison audit

Baseline: `41ceecb148642b8e527aa414b51a4ee97fdeb6e2`. Candidate: the scoped source diff in this draft. All ads and additional résumés are synthetic. 40 ads × 11 résumés = 440 comparisons per revision. All 440 input lines (40 × 11) appear under their ad; rows with multiple catalog requirements are shown separately.

## Review method and limitations

Read the 11 source résumés and the complete grouped baseline matrix, including all 209 Listed and 2,099 Not mentioned answers. Reviewed unique Listed evidence directly (47 label/profile combinations) and the 52 new rows after the change. Judged literal résumé evidence, not actual qualifications; minimum education can be met by a higher degree under existing contract. The 376 baseline Check-this answers are not certifications of experience. Ambiguous semantic matches or broad aliases are marked U rather than silently assuming correctness. R means appropriate to the displayed requirement under the conservative contract, W identifies a clear defect; both before and after are shown. New rows with wrong Not mentioned are identified explicitly as residual duty-matcher limitations, not hidden.

### Legend
- L Listed, N Not mentioned, C Check this, I ignored/no response, H section heading, D duplicate requirement represented on a different line.
- R right, W wrong, U uncertain / needs human judgment. W-H combined requirements heading omitted a bona fide line; W-Y named years field lost or polluted; W-D clearly relevant evidence missed in duty/years extraction or matching; U-Q canonical term says less than the full ad phrase (e.g. one application in a suite, passenger endorsement, SQL vs SQL Server).
- Before→after shown only where changed; C/U is conservative and not itself a wrong claim. N/R means no sufficiently explicit evidence for that specific named requirement under the current matcher, not proven lack of ability.
- Excluded from product change: duty matcher skips skills-only evidence, misses some inflections and similar verbs, and broad grouped skill labels can omit qualifiers. These are separate follow-ups; the most common concrete issue was missing combined heading (52 of 280 real requirements, 572 omitted comparisons).

| Profile | ID |
|---|---|
| 1 | markdown |
| 2 | json |
| 3 | text |
| 4 | nurse |
| 5 | trades |
| 6 | academic |
| 7 | retail |
| 8 | office |
| 9 | teaching |
| 10 | driving |
| 11 | hospitality |

## Full line-by-line matrix


### ad-01 — Acute care RN

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Acute care RN → certificate: Registered Nurse (RN) | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| Active RN license | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R |
| BLS certification → certificate: BLS Certification | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R |
| ACLS certification preferred → certificate: ACLS Certification | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| 3 years of experience working in acute care nursing → years: 3+ years of experience: acute care nursing | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Bachelor of Science in Nursing → education: Bachelor's degree in Nursing | C/U | C/U | C/U | L/R | N/R | C/U | N/R | C/U | C/U | N/R | N/R |
| Document care in an electronic health record → skill: EHR / EMR Documentation | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Document care in an electronic health record (duty) | N/R | N/R | N/R | N/W-D | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Provide patient education (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-02 — Outpatient clinic nurse

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Outpatient clinic nurse | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| Registered nurse license → certificate: Registered Nurse (RN) | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| 2 years of clinical experience with pediatric patients → years: 2+ years of experience: clinical and pediatric patients (was 2+ years of clinical experience) | C/W-Y→C/U | N/W-Y→N/R | N/W-Y→N/R | C/W-Y→C/U | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R |
| BLS certification required → certificate: BLS Certification | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R |
| Perform vital signs and medication administration → skill: Medication Administration | C/U | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Perform vital signs and medication administration (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Experience with Epic (duty) | N/R | N/R | N/R | N/W-D | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Coordinate referrals and follow-up (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Associate degree in nursing or higher → education: Associate degree in nursing | C/U | C/U | C/U | L/R | N/R | C/U | C/U | C/U | C/U | C/U | C/U |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-03 — Long-term care shift lead

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Long-term care shift lead | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 5 years of nursing experience → years: 5+ years of nursing experience | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Experience supervising CNAs (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Current RN license → certificate: Registered Nurse (RN) | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Perform wound care → skill: Wound Care | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Knowledge of infection control (duty) | N/R | N/R | N/R | N/W-D | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| BLS certification → certificate: BLS Certification | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R |
| Work with families on care plans (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-04 — Emergency department nurse

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Emergency department nurse | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 3+ years emergency nursing experience → years: 3+ years of emergency nursing experience | N/R | N/R | N/R | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R |
| ACLS and BLS certification → certificate: BLS Certification | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R |
| ACLS and BLS certification → certificate: ACLS Certification | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| PALS certification preferred → certificate: PALS Certification | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Bachelor's degree in nursing (education) | C/U | C/U | C/U | L/R | N/R | C/U | N/R | C/U | C/U | N/R | N/R |
| Triage patients → skill: Patient Triage | N/R | N/R | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Experience administering IV medications (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Coordinate with emergency physicians (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-05 — Clinical quality coordinator

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Clinical quality coordinator | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| RN license required → certificate: Registered Nurse (RN) | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| 3 years of experience in quality improvement → years: 3+ years of quality improvement experience | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Experience collecting clinical audit data (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Microsoft Excel (skill) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | C/U | N/R | C/U |
| Bachelor's degree in healthcare administration (education) | C/U | C/U | C/U | C/U | N/R | C/U | N/R | C/U | C/U | N/R | N/R |
| Develop training materials (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Knowledge of patient safety procedures (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-06 — Structural steel welder

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Structural steel welder | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| AWS D1.1 certification → certificate: AWS Welding Certification | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R |
| 3 years of experience as a welder → years: 3+ years of welder experience | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R |
| Read structural blueprints → skill: Blueprint & Schematic Reading | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R |
| MIG and flux-core welding → skill: MIG Welding (GMAW) | N/R | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | N/R | N/R |
| MIG and flux-core welding → skill: Stick / Flux-Core Welding | N/R | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Use tape measures and calipers (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Inspect welds before release (duty) | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-07 — Industrial maintenance technician

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Industrial maintenance technician | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 3 years of experience repairing industrial machinery → years: 3+ years of experience: repairing industrial machinery | N/R | N/R | C/U | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R |
| Lockout tagout training → skill: Lockout/Tagout (LOTO) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Read electrical schematics → skill: Blueprint & Schematic Reading | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R |
| Troubleshoot hydraulic systems (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Preventive maintenance → skill: Preventive Maintenance | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| High school diploma or GED (education) | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Forklift certification preferred → certificate: Forklift Certification | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | L/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-08 — Commercial electrician

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Commercial electrician | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| Journeyman electrician license → certificate: Journeyman Electrician License | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| A minimum of 3 years of experience as an electrician is required → years: 3+ years of electrician experience (was 3+ years of electrician is experience) | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R | N/W-Y→N/R | C/W-Y→C/U | N/W-Y→N/R |
| Install conduit and electrical panels (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Read blueprints → skill: Blueprint & Schematic Reading | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R |
| OSHA 10 certification preferred → certificate: OSHA 10 | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R |
| Knowledge of electrical codes (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Document service repairs (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-09 — Shop fabrication lead

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Shop fabrication lead | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 5 years of fabrication experience → years: 5+ years of fabrication experience | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R |
| MIG welding and TIG welding → skill: MIG Welding (GMAW) | N/R | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | N/R | N/R |
| MIG welding and TIG welding → skill: TIG Welding (GTAW) | N/R | N/R | N/R | N/R | L/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Experience operating a press brake (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Read technical drawings (duty) | N/R | N/R | N/R | N/R | N/W-D | N/R | N/R | N/R | N/R | N/R | N/R |
| Train apprentices (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| OSHA 30 certification preferred → certificate: OSHA 30 | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R |
| Maintain production records (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | C/U | C/U | C/U | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-10 — Field service plumber

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Field service plumber | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 2 years of experience working in commercial plumbing → years: 2+ years of experience: commercial plumbing | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Valid driver's license → certificate: Valid Driver's License | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Diagnose leaks and replace fixtures (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Read plumbing plans (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Customer service experience (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | C/U |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Knowledge of safety procedures (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-11 — Store associate

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Store associate | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 1 year of retail experience → years: 1+ years of retail experience | N/R | N/R | N/R | N/R | N/R | N/R | N/U | N/R | N/R | N/R | N/R |
| Operate a point of sale system (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R |
| Customer service (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→C/U |
| Restock shelves (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Process cash and card payments (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | C/U |
| High school diploma preferred → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Handle returns (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-12 — Assistant store manager

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Assistant store manager | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 3 years of experience in retail sales and customer service → years: 3+ years of retail sales and customer service experience | C/U | C/U | C/U | C/U | N/R | C/U | C/U | N/R | N/R | N/R | C/U |
| Supervise store staff (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | C/U |
| Inventory management (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D |
| Scheduling (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Resolve customer complaints (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | C/U |
| Microsoft Excel (skill) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | C/U | N/R | C/U |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-13 — Grocery department lead

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Grocery department lead | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 2 years of grocery experience → years: 2+ years of grocery experience | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Food safety certification preferred (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U |
| Rotate inventory and monitor expiration dates (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Train new staff (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U |
| Customer service (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→C/U |
| Order supplies (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Maintain sales reports (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-14 — Warehouse retail clerk

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Warehouse retail clerk | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 2 years of experience with inventory control → years: 2+ years of inventory control experience | C/U | N/R | N/R | C/U | C/U | C/U | C/U | N/R | N/R | N/R | C/U |
| Use barcode scanners (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/W-D | N/R | N/R | C/U | N/R |
| Operate forklifts preferred (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R |
| Receive deliveries and verify invoices (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R |
| Microsoft Excel (skill) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | C/U | N/R | C/U |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Customer service (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→C/U |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-15 — Visual merchandising associate

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Visual merchandising associate | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 1 year of experience in retail merchandising → years: 1+ years of retail merchandising experience | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Maintain product displays (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Stock replenishment (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Customer service (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→C/U |
| Basic reporting in Excel → skill: Microsoft Excel | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | C/U | N/R | C/U |
| High school diploma or equivalent → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Work with store managers (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-16 — Administrative assistant

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Administrative assistant | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 2 years of administrative experience → years: 2+ years of administrative experience | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R |
| Microsoft Word and Excel → skill: Microsoft Excel | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | C/U | N/R | C/U |
| Microsoft Word and Excel → skill: Microsoft Office / 365 | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | L/U-Q | N/R | C/U |
| Manage calendars (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R |
| Prepare correspondence (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Answer phone calls (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Maintain confidential records (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | C/U | C/U | C/U | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-17 — Payroll coordinator

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Payroll coordinator → skill: Payroll / ADP | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 3 years of experience performing payroll duties → years: 3+ years of experience: performing payroll duties | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R |
| Microsoft Excel (skill) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | C/U | N/R | C/U |
| Review timekeeping records (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R |
| Experience with payroll software | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R |
| Maintain confidential personnel records (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | C/U | C/U | C/U | N/R |
| Associate degree in accounting preferred → education: Associate degree in accounting | C/U | C/U | C/U | C/U | N/R | C/U | C/U | L/R | C/U | C/U | C/U |
| Respond to employee payroll questions | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-18 — Accounts payable clerk

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Accounts payable clerk → skill: Accounts Payable / Receivable (AP/AR) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | L/R | N/R | N/R | N/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 2 years of experience in accounts payable → years: 2+ years of accounts payable experience | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/U | N/R | N/R | N/R |
| Process invoices (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Microsoft Excel (skill) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | C/U | N/R | C/U |
| Reconcile statements (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Knowledge of accounting systems (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Associate degree preferred → education: Associate degree | L/R | C/U | C/U | L/R | N/R | C/U | C/U | L/R | L/R | C/U | C/U |
| Communicate with vendors (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-19 — Project coordinator

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Project coordinator | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 3 years of project coordination experience → years: 3+ years of project coordination experience | N/R | N/R | N/R | C/U | C/U | N/R | N/R | C/U | N/R | N/R | C/U |
| Microsoft Excel and PowerPoint → skill: Microsoft Excel | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | C/U | N/R | C/U |
| Microsoft Excel and PowerPoint → skill: Microsoft Office / 365 | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | L/U-Q | N/R | C/U |
| Prepare status reports (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R |
| Schedule meetings (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Bachelor's degree preferred → education: Bachelor's degree | L/R | C/U | C/U | L/R | N/R | C/U | N/R | C/U | L/R | N/R | N/R |
| Track deadlines (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Maintain document control (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/W-D | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-20 — Medical receptionist

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Medical receptionist | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 1 year of experience working in a medical office → years: 1+ years of experience: medical office | C/U | C/U | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Schedule appointments (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Electronic health records → skill: EHR / EMR Documentation | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Insurance verification (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Customer service (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→C/U |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Maintain patient confidentiality (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-21 — Elementary classroom teacher

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Elementary classroom teacher | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| Bachelor's degree in education (education) | C/U | C/U | C/U | C/U | N/R | C/U | N/R | C/U | L/R | N/R | N/R |
| State teaching license → certificate: State Teaching License | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | L/R | N/R | N/R |
| Minimum 3 years experience teaching → years: 3+ years of experience: teaching | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | C/U | N/R | N/R |
| Develop lesson plans → skill: Curriculum & Lesson Planning | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | L/R | N/R | N/R |
| Assess student learning (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R |
| Classroom management → skill: Classroom Management | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | L/R | N/R | N/R |
| Communicate with parents (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-22 — Preschool teacher

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Preschool teacher | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 2 years of experience in early childhood education → years: 2+ years of early childhood education experience | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R |
| Child Development Associate credential preferred (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| CPR and first aid certification → certificate: CPR / First Aid | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | L/R | N/R | N/R |
| Plan play-based lessons (duty) | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | C/U | N/R | N/R |
| Monitor child development (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Maintain classroom safety (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-23 — After-school program coordinator

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| After-school program coordinator | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 2 years of experience working with children → years: 2+ years of experience: children | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R |
| Plan enrichment activities (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R |
| Supervise staff (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U |
| First aid certification → certificate: CPR / First Aid | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | L/R | N/R | N/R |
| Communicate with families (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Maintain attendance records (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | C/U | C/U | C/U | N/R |
| Bachelor's degree preferred → education: Bachelor's degree | L/R | C/U | C/U | L/R | N/R | C/U | N/R | C/U | L/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-24 — Special education aide

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Special education aide → skill: Special Education (SPED) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/W-D | N/R | N/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 1 year of experience supporting students with disabilities → years: 1+ years of experience: supporting students with disabilities | N/R | N/R | C/U | N/R | N/R | C/U | N/R | N/R | C/U | N/R | N/R |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Assist with individualized education plans (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R |
| Classroom management → skill: Classroom Management | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | L/R | N/R | N/R |
| Documentation (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| CPR certification preferred → certificate: CPR / First Aid | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | L/R | N/R | N/R |
| Work with classroom teachers (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-25 — Adult learning instructor

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Adult learning instructor | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 3 years of professional training experience → years: 3+ years of training experience | N/R | N/R | N/R | C/U | N/R | N/R | C/U | N/R | N/R | C/U | N/R |
| Bachelor's degree (education) | L/R | C/U | C/U | L/R | N/R | C/U | N/R | C/U | L/R | N/R | N/R |
| Facilitate workshops (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Create training materials (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Microsoft PowerPoint → skill: Microsoft Office / 365 | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | L/R | N/R | C/U |
| Evaluate learner progress (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Experience with online learning platforms (duty) | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-26 — Local delivery driver

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Local delivery driver | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| Valid driver's license → certificate: Valid Driver's License | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/U | N/R |
| 2 years of experience driving delivery vehicles → years: 2+ years of experience: driving delivery vehicles | N/R | N/R | N/R | N/R | N/R | C/U | C/U | N/R | N/R | C/U | N/R |
| Maintain delivery records (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | C/U | C/U | C/U | N/R |
| Customer service (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→C/U |
| Use GPS navigation (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R |
| High school diploma preferred → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Load and unload packages (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-27 — CDL regional driver

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| CDL regional driver → certificate: CDL License | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | L/R | N/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| Class A CDL → certificate: CDL Class A | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | L/R | N/R |
| 2 years tractor-trailer experience → years: 2+ years of tractor-trailer experience | C/U | C/U | N/R | C/U | N/R | C/U | C/U | N/R | N/R | C/U | N/R |
| DOT medical card → certificate: DOT Medical Card | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | L/R | N/R |
| Complete pre-trip inspections (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R |
| Electronic logging device experience (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R |
| Secure freight (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R |
| Maintain driving records (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | C/U | C/U | C/U | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-28 — School bus driver

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| School bus driver | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| Commercial driver's license with passenger endorsement → certificate: CDL License | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | L/U-Q | N/R |
| Commercial driver's license with passenger endorsement → certificate: Valid Driver's License | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/U | N/R |
| Experience working with children (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/W-D | N/R | N/R |
| Complete vehicle safety inspections (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→N/R |
| Maintain route records (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | C/U | C/U | C/U | N/R |
| First aid certification preferred → certificate: CPR / First Aid | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R | L/R | N/R | N/R |
| Communicate with dispatch (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-29 — Dispatch coordinator

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Dispatch coordinator | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 2 years of dispatch experience → years: 2+ years of dispatch experience | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R |
| Coordinate delivery routes (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Microsoft Excel (skill) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | C/U | N/R | C/U |
| Communicate with drivers by radio (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Track shipment status (duty) | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Customer service (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→C/U |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-30 — Warehouse forklift operator

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Warehouse forklift operator → certificate: Forklift Certification | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | L/R | N/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| Forklift certification | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R | D/R |
| Minimum 2 years experience using a forklift → years: 2+ years of experience: using a forklift | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/W-D | N/R |
| Complete safety checks (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R |
| Use barcode scanners (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R |
| Inventory control (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→N/R |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Load and unload trucks (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-31 — Frontend engineer

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Frontend engineer | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 3 years of experience developing web applications → years: 3+ years of experience: developing web applications | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| React and TypeScript → skill: TypeScript | L/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| React and TypeScript → skill: React | L/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| HTML and CSS → skill: HTML/CSS | L/U-Q | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Accessible interfaces (duty) | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Write automated tests (duty) | N/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Bachelor's degree in Computer Science or equivalent experience → education: Bachelor's degree in Computer Science | L/R | C/U | C/U | C/U | N/R | C/U | N/R | C/U | C/U | N/R | N/R |
| Experience with Git → skill: Git | C/U | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-32 — Backend .NET engineer

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Backend .NET engineer → skill: .NET | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 5 years of software development experience → years: 5+ years of software development experience | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| C# and ASP.NET Core → skill: C# | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| SQL Server → skill: SQL | L/U-Q | N/R | L/U-Q | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| SQL Server (skill) | C/U | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Build REST APIs → skill: REST APIs | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Write integration tests (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Bachelor's degree in Computer Science (education) | L/R | C/U | C/U | C/U | N/R | C/U | N/R | C/U | C/U | N/R | N/R |
| Experience with Azure → skill: Azure | C/U | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-33 — Platform engineer

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Platform engineer | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 4 years of experience managing cloud infrastructure → years: 4+ years of experience: managing cloud infrastructure | N/R | N/R | N/R | C/U | N/R | N/R | N/R | C/U | N/R | N/R | C/U |
| Kubernetes and Terraform → skill: Kubernetes | C/U | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Kubernetes and Terraform → skill: Terraform | C/U | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Linux (skill) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| CI/CD pipelines → skill: CI/CD | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| AWS certification preferred → skill: AWS (Amazon Web Services) | C/U | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Automate deployment workflows (duty) | I/W-H→N/R | I/W-H→N/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Experience with monitoring tools (duty) | N/R | N/W-D | N/W-D | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-34 — Data engineer

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Data engineer | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 3 years of experience in data engineering → years: 3+ years of data engineering experience | C/U | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Python and SQL → skill: Python | L/R | C/U | L/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Python and SQL → skill: SQL | L/R | N/R | L/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Build ETL pipelines (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| PostgreSQL (skill) | L/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Experience with data modeling (duty) | N/R | N/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Bachelor's degree in Computer Science (education) | L/R | C/U | C/U | C/U | N/R | C/U | N/R | C/U | C/U | N/R | N/R |
| Monitor data quality (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-35 — QA automation engineer

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| QA automation engineer | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 2 years of experience writing automated tests → years: 2+ years of experience: writing automated tests | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Playwright or Selenium → skill: Automated Testing | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| JavaScript (skill) | L/R | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| GitHub Actions → skill: Git | C/U | C/U | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| GitHub Actions → skill: CI/CD | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Document defects (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Experience with API testing (duty) | C/U | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Bachelor's degree preferred → education: Bachelor's degree | L/R | C/U | C/U | L/R | N/R | C/U | N/R | C/U | L/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-36 — Hotel front desk agent

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Hotel front desk agent | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 1 year of hospitality experience → years: 1+ years of hospitality experience | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/U |
| Use a property management system (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U |
| Customer service (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→C/U |
| Handle reservations (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U |
| Process payments (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Resolve guest complaints (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | C/U |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-37 — Restaurant server

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Restaurant server | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 1 year of experience working in a restaurant → years: 1+ years of experience: restaurant | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/U |
| Customer service (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→C/U |
| Operate point of sale systems (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | N/R |
| Food safety certification preferred (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U |
| Handle cash payments (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | C/U |
| Take food orders (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R |
| Work with kitchen staff (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-38 — Kitchen shift lead

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Kitchen shift lead | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 2+ years of experience running a busy kitchen → years: 2+ years of experience: running a busy kitchen | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U |
| Food safety certification (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U |
| Supervise kitchen staff (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | C/U |
| Inventory management (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D |
| Prepare food safely (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U |
| High school diploma preferred → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Train new team members (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-39 — Event coordinator

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Event coordinator | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 3 years of experience in event planning → years: 3+ years of event planning experience | N/R | C/U | N/R | N/R | C/U | N/R | N/R | N/R | C/U | N/R | C/U |
| Prepare event schedules (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | C/U |
| Microsoft Excel (skill) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | L/R | C/U | N/R | C/U |
| Coordinate vendors (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U |
| Customer service (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→C/U |
| Bachelor's degree preferred → education: Bachelor's degree | L/R | C/U | C/U | L/R | N/R | C/U | N/R | C/U | L/R | N/R | N/R |
| Manage event budgets (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

### ad-40 — Housekeeping supervisor

| Ad line / classified requirement | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Housekeeping supervisor | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| We are a local employer hiring for a permanent position. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |
| Requirements and responsibilities | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R | I/R→H/R |
| 2 years of housekeeping experience → years: 2+ years of housekeeping experience | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Supervise housekeeping staff (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | C/U |
| Inspect guest rooms (duty) | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R | N/R |
| Maintain supply inventory (duty) | N/R | N/R | N/R | N/R | N/R | N/R | C/U | N/R | N/R | N/R | C/U |
| Train staff on safety procedures (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U |
| Customer service (duty) | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→N/R | I/W-H→C/U | I/W-H→N/R | I/W-H→N/R | I/W-H→N/W-D | I/W-H→C/U |
| High school diploma → education: High school diploma or GED | L/R | C/U | C/U | L/R | N/R | C/U | L/R | L/R | L/R | L/R | L/R |
| Apply with a résumé describing your relevant work. | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R | I/R |

## Counts for classified requirement rows

| Assessment | Count |
|---|---:|
| after C/U | 425 |
| after L/R | 203 |
| after L/U-Q | 6 |
| after N/R | 2580 |
| after N/U | 10 |
| after N/W-D | 32 |
| before C/U | 373 |
| before C/W-Y | 3 |
| before I/W-H | 572 |
| before L/R | 203 |
| before L/U-Q | 6 |
| before N/R | 2062 |
| before N/U | 7 |
| before N/W-D | 11 |
| before N/W-Y | 19 |

Baseline-to-candidate automated comparison: 2,662 existing rows retain identical status, evidence, and note. 22 rows (two years lines × 11) have corrected keys; 572 new rows (52 previously ignored clauses × 11) are examined above. There are no changes to previously correct unchanged results or new Listed claims. New Check-this responses remain deliberately conservative. The candidate also preserves all application-instruction lines as ignored (the first implementation accidentally promoted 40 boilerplate lines; regression guard now prevents that).
## ROAD-81 follow-up

Independent review caught that the first years-subject repair was too broad: a location, pace, track record, generic similar role, or separate technology should not become another years requirement. The final candidate preserves the prefix exactly as main, adds a suffix only when every alternative names people served (patients, children, students, residents, adults, clients with a specified condition), and preserves named population alternatives. All six returned ordinary lines plus two prior overly broad expectations fail on the first candidate and pass after this narrowing. Explicit Java/Python still have their own skill rows. The 440-case durable digest remains unchanged for the 2,662 prior rows and both requested years repairs remain covered.
