const ROLE_WORDS =
  /\b(engineer(?:ing)?|developer|dev|programmer|architect|designer|manager|lead|leader|head|director|vp|vice president|president|chief|cto|ceo|coo|cfo|cpo|founder|co-?founder|owner|intern|apprentice|scientist|analyst|consultant|advisor|adviser|specialist|administrator|officer|coordinator|associate|assistant|researcher|fellow|instructor|teacher|professor|lecturer|writer|editor|advocate|evangelist|strategist|product|sre|devops|qa|tester|technician|principal|staff|senior|sr|junior|jr|contractor|freelancer|partner|volunteer|mentor|executive|producer|artist|nurse|cook|chef|welder|electrician|plumber|carpenter|cashier|barista|server|driver|mechanic|gardener|custodian|receptionist|bookkeeper|paralegal|buyer|aide|paraprofessional|dispatcher|captain|surveyor|sergeant|pharmacist|hygienist|sonographer|paramedic|machinist|baker|tailor|lpn|lvn|technologist|counselor|counsellor|librarian|operator|auditor|interpreter|member of technical staff)\b/gi;
/** How many job-title words a text contains. */
export function roleScore(text: string): number {
  return (text.match(ROLE_WORDS) ?? []).length;
}
