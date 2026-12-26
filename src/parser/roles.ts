const ROLE_WORDS =
  /\b(engineer(?:ing)?|developer|dev|programmer|architect|designer|manager|lead|leader|head|director|vp|vice president|president|chief|cto|ceo|coo|cfo|cpo|founder|co-?founder|owner|intern|apprentice|scientist|analyst|consultant|advisor|adviser|specialist|administrator|officer|coordinator|associate|assistant|researcher|fellow|instructor|teacher|professor|lecturer|writer|editor|advocate|evangelist|strategist|product|sre|devops|qa|tester|technician|principal|staff|senior|sr|junior|jr|contractor|freelancer|partner|volunteer|mentor|executive|producer|artist|nurse|cook|chef|welder|electrician|plumber|carpenter|cashier|barista|server|driver|mechanic|gardener|custodian|receptionist|bookkeeper|paralegal|buyer|aide|paraprofessional|dispatcher|captain|surveyor|sergeant|pharmacist|hygienist|sonographer|paramedic|machinist|baker|tailor|lpn|lvn|technologist|counselor|counsellor|librarian|operator|auditor|interpreter|member of technical staff)\b/gi;
// A small set of occupation names from everyday résumés, informed by the
// BLS SOC (https://www.bls.gov/soc/2018/major_groups.htm) and common aliases.
// Require the whole title, not a substring such as "Barber" in "Barber Foods".
const ORDINARY_TITLE = /^(?:(?:senior|junior|lead|head|assistant|warehouse|hotel|restaurant|retail|construction|delivery|freelance)\s+)*(?:waiter|waitress|bartender|host|hostess|dishwasher|busser|stocker|janitor|housekeeper|cleaner|dog groomer|landscaper|roofer|painter|picker|packer|courier|security guard|bank teller|caregiver|phlebotomist|tutor|nanny|babysitter|lifeguard|hair\s?stylist|barber|social worker|lunch lady|crew member|team member|laborer|farm\s?hand|butcher|florist|photographer|firefighter|(?:dining room|lunchroom|flight) attendant|childcare worker|order filler|mail carrier|accountant|insurance agent|claims adjuster|customer service representative|call center agent|legal secretary|supervisor|community health worker|food preparation worker|production worker|(?:shipping|data entry|file|office) clerk)$/i;

/** Score job-title evidence. Whole ordinary titles count more than a loose word. */
export function roleScore(text: string): number {
  return (text.match(ROLE_WORDS) ?? []).length + (ORDINARY_TITLE.test(text.trim()) ? 2 : 0);
}

/** Exact title vocabulary is stronger than an occurrence inside an organization name. */
export function isWholeKnownRole(text: string): boolean {
  const value = text.trim();
  return ORDINARY_TITLE.test(value) || (value.match(ROLE_WORDS) ?? []).some(word => word.length === value.length);
}

/** Whether the last word names somebody by what they do: a known role, or an ending that English gives such words. */
export function endsLikeTitle(text: string): boolean {
  return hasRoleEnding(text) || /\p{L}{2,}(?:er|or|ist|ian|man|woman|person|hand|clerk|attendant|agent|aide|tech|trainee|representative)$/iu.test(text.trim());
}

/** A longer phrase ending in a recognized role word may itself be a title. */
export function hasRoleEnding(text: string): boolean {
  const value = text.trim();
  const last = (value.match(ROLE_WORDS) ?? []).at(-1);
  return Boolean(last && value.toLowerCase().endsWith(last.toLowerCase()));
}
