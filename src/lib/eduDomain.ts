import type { CampusId } from "../theme";

export interface EduDomainRule {
  campus: CampusId;
  rootDomain: string;
  campusName: string;
  exampleEmail: string;
}

export const SUPPORTED_EDU_DOMAINS: readonly EduDomainRule[] = [
  {
    campus: "ucla",
    rootDomain: "ucla.edu",
    campusName: "UCLA",
    exampleEmail: "you@g.ucla.edu",
  },
  {
    campus: "usc",
    rootDomain: "usc.edu",
    campusName: "USC",
    exampleEmail: "you@usc.edu",
  },
  {
    campus: "berkeley",
    rootDomain: "berkeley.edu",
    campusName: "UC Berkeley",
    exampleEmail: "you@berkeley.edu",
  },
  {
    campus: "stanford",
    rootDomain: "stanford.edu",
    campusName: "Stanford",
    exampleEmail: "you@stanford.edu",
  },
] as const;

export interface EduResolutionResult {
  valid: boolean;
  normalizedEmail: string;
  domain: string;
  isEdu: boolean;
  campus: CampusId | null;
  campusName: string | null;
  error: string | null;
}

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function extractEmailDomain(raw: string): string {
  const normalized = normalizeEmail(raw);
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === normalized.length - 1) return "";
  return normalized.slice(atIndex + 1);
}

export function matchCampusByDomain(domain: string): EduDomainRule | null {
  const cleanDomain = domain.trim().toLowerCase().replace(/\.+$/, "");
  if (!cleanDomain) return null;
  for (const rule of SUPPORTED_EDU_DOMAINS) {
    if (
      cleanDomain === rule.rootDomain ||
      cleanDomain.endsWith(`.${rule.rootDomain}`)
    ) {
      return rule;
    }
  }
  return null;
}

export function resolveEduEmail(rawEmail: string): EduResolutionResult {
  const normalizedEmail = normalizeEmail(rawEmail);

  if (!normalizedEmail) {
    return {
      valid: false,
      normalizedEmail: "",
      domain: "",
      isEdu: false,
      campus: null,
      campusName: null,
      error: "Enter your university .edu email address.",
    };
  }

  if (!EMAIL_FORMAT_REGEX.test(normalizedEmail)) {
    return {
      valid: false,
      normalizedEmail,
      domain: extractEmailDomain(normalizedEmail),
      isEdu: false,
      campus: null,
      campusName: null,
      error: "Enter a valid email address (for example, you@g.ucla.edu).",
    };
  }

  const domain = extractEmailDomain(normalizedEmail);
  const isEdu = domain.endsWith(".edu");

  if (!isEdu) {
    return {
      valid: false,
      normalizedEmail,
      domain,
      isEdu: false,
      campus: null,
      campusName: null,
      error:
        "Use a university .edu email (personal Gmail/iCloud addresses can't verify a campus).",
    };
  }

  const matched = matchCampusByDomain(domain);
  if (!matched) {
    return {
      valid: false,
      normalizedEmail,
      domain,
      isEdu: true,
      campus: null,
      campusName: null,
      error:
        "That .edu campus isn't live yet. Supported campuses: UCLA, USC, UC Berkeley, and Stanford.",
    };
  }

  return {
    valid: true,
    normalizedEmail,
    domain,
    isEdu: true,
    campus: matched.campus,
    campusName: matched.campusName,
    error: null,
  };
}

export function deriveDisplayNameFromEmail(rawEmail: string): string {
  const normalized = normalizeEmail(rawEmail);
  const local = normalized.split("@")[0] ?? "";
  const firstToken = local.split(/[._+-]/).find((part) => part.length > 0) ?? "";
  if (!firstToken) return "Player";
  return firstToken.charAt(0).toUpperCase() + firstToken.slice(1, 20);
}
