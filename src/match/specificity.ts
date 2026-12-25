import type { RequirementMatch } from "./types";

/**
 * Some catalogue entries intentionally group related terms. They establish a
 * topic, not that the particular variant named by an ad is listed. Never
 * upgrade a match here; qualify a generic Listed result when the source asks
 * for a narrower credential, product, standard or technique.
 */
export function qualifySpecificity(match: RequirementMatch): RequirementMatch {
  if (match.status !== "shown") return match;
  const { canonicalKey: key, sourceLine: ad } = match.requirement;
  const evidence = match.evidence.map(e => e.line);
  const has = (re: RegExp) => evidence.some(line => re.test(line));
  const needed = (re: RegExp) => !re.test(ad) || has(re);
  const coversVariants = (variants: RegExp[]) => {
    const named = variants.flatMap(re => {
      const found = re.exec(ad);
      return found ? [{ re, start: found.index, end: found.index + found[0].length }] : [];
    }).sort((a,b) => a.start - b.start);
    if (named.length < 2) return named.every(({re}) => has(re));
    // Within the named choices, an explicit "or" or "/" permits an
    // alternative. Do not look at unrelated text elsewhere in the clause.
    const between = named.slice(1).map((part,i) => ad.slice(named[i]!.end,part.start)).join(" ");
    return /\bor\b|\//i.test(between)
      ? named.some(({re}) => has(re)) : named.every(({re}) => has(re));
  };
  let covered = true;

  switch (key) {
    case "epa_608": {
      const types = [/\bUniversal\b/i, /\bType\s+(?:I|1)\b/i, /\bType\s+(?:II|2)\b/i, /\bType\s+(?:III|3)\b/i];
      // Universal is the explicit all-types EPA 608 credential.
      covered = has(/\bEPA(?:\s+Section)?(?:\s+608)?\s+Universal\b/i) || coversVariants(types);
      break;
    }
    case "servsafe": {
      const manager = /\bServSafe(?:\s+Food\s+Protection)?\s+Manager\b/i;
      const handler = /\b(?:ServSafe\s+Food\s+Handler|Food\s+Handler\s+(?:card|certification))\b/i;
      const alternativeManager = /\bServSafe\s+Food\s+Handler\s*(?:\(\s*)?or\s+Manager\b/i.test(ad);
      const requested = [manager, handler].filter(p => p.test(ad));
      if (alternativeManager) covered = has(manager) || has(handler);
      else if (requested.length) covered = requested.some(has);
      break;
    }
    case "aws_welding": {
      const standards = [...new Set(ad.match(/\bD\d+\.\d+\b/gi) ?? [])];
      if (standards.length) covered = standards.some(s => has(new RegExp(`\\b${s.replace(".", "\\.")}\\b`, "i")));
      break;
    }
    case "osha_10":
    case "osha_30": {
      const hours = key === "osha_10" ? "10" : "30";
      const hourLevel = new RegExp(`\\b(?:OSHA[- ]?${hours}(?:[- ]hour)?|${hours}[- ]hour\\s+OSHA)\\b`, "i");
      // The industry may be part of the bare credential name, in either
      // word order. Keep both hours and industry on the same evidence line.
      const prefix = "\\s*\\(?\\s*(?:(?:card|certificate|certification|training|course)\\s+)?(?:(?:in|for)\\s+)?";
      const namedField = new RegExp(hourLevel.source + prefix + "(construction|general\\s+industry)\\b", "i").exec(ad)?.[1] ??
        new RegExp("\\b(construction|general\\s+industry)\\s+" + hourLevel.source, "i").exec(ad)?.[1];
      if (namedField || /\b(?:construction(?:\s+card|\s+certification)|general\s+industry)\b/i.test(ad)) {
        const field = /general\s+industry/i.test(namedField ?? ad) ? /\bgeneral\s+industry\b/i : /\bconstruction\b/i;
        const fieldAfter = new RegExp(hourLevel.source + prefix + field.source, "i");
        const fieldBefore = new RegExp(field.source + "\\s+" + hourLevel.source, "i");
        // Pair the industry with this hour level, not another certificate
        // written beside it in the same list line.
        covered = evidence.some(line => fieldAfter.test(line) || fieldBefore.test(line));
      }
      break;
    }
    case "cdl_general":
    case "cdl_a":
    case "cdl_b":
      covered = needed(/\bmanual\s+transmission\b/i) && needed(/\bunrestricted\b/i);
      break;
    case "cpr_cert": {
      const firstAidAlternative = /\bCPR\s+or\s+First\s+Aid\b|\bFirst\s+Aid\s+or\s+CPR\b/i.test(ad);
      covered = needed(/\bpediatric\s+CPR\b/i) && needed(/\bCPR\s+Instructor\b/i) &&
        (firstAidAlternative || needed(/\bfirst\s+aid\b/i)) && needed(/\bAED\b/i);
      break;
    }
    case "iv_therapy":
      if (/\bIV\s+(?:therapy|insertion|starts?)\b/i.test(ad)) covered = has(/\bIV\s+(?:therapy|insertion|starts?)\b/i);
      break;
    case "multimeter":
      covered = needed(/\bmultimeters?\b/i);
      break;
    case "adp_payroll": {
      const vendors = [/\bADP\b/i, /\bGusto\b/i, /\bUKG\b/i, /\bWorkday\b/i];
      covered = coversVariants(vendors);
      break;
    }
    case "ms_office": {
      const apps = [/\bOutlook\b/i, /\bWord\b/i, /\bPowerPoint\b/i, /\bExcel\b/i];
      // The suite row is about the named suite itself when the ad lists
      // it explicitly; independent app rows (such as Excel) still require evidence.
      const suite = /\b(?:(?:Microsoft|MS)\s+Office|Microsoft\s+365|Office\s+365)\b/i;
      covered = (suite.test(ad) && has(suite)) || coversVariants(apps);
      break;
    }
    case "excel":
      covered = [/\bVLOOKUP\b/i, /\bSUMIF\b/i, /\bPivot\s*Tables?\b/i, /\bformulas?\b/i].every(needed);
      break;
    case "iep":
      covered = [/\b(?:IEPs?|individualized[- ]education[- ]programs?)\b/i, /\b504\b/].every(needed);
      break;
    case "differentiated_inst": {
      const standards = [/\bWIDA\b/i, /\bOELPA\b/i];
      covered = coversVariants(standards);
      break;
    }
    case "blueprints": {
      const specific = [
        /\belectrical\s+(?:blueprints|schematics)\b/i,
        /\bwiring\s+(?:diagrams|schematics)\b/i,
        /\bone[- ]line\s+diagrams\b/i,
        /\bladder\s+logic\b/i,
        /\b(?:commercial\s+)?plumbing\s+blueprints\b/i,
        /\briser\s+diagrams\b/i,
        /\bGD&T\b/i,
      ];
      covered = coversVariants(specific);
      break;
    }
    case "stick_welding": {
      const processes = [/\b(?:FCAW|flux[- ]?core)\b/i, /\b(?:SMAW|stick\s+welding)\b/i];
      covered = coversVariants(processes);
      break;
    }
  }

  return covered ? match : {
    ...match,
    status: "partly shown",
    note: "Your résumé lists a related item, but not the specific qualification, product or technique named in this ad.",
  };
}
