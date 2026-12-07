import type {
  CompanyNeed,
  HiringSignalCategory,
  HiringSignalStatus,
  Startup,
} from "@/types/domain";

export interface ClassifiedHiringSignal {
  category: HiringSignalCategory;
  categoryLabel: string;
  badgeShort: string;
  status: HiringSignalStatus;
  employmentType?: string;
  lastCheckedAt: string;
  sourceDescription: string;
  sourceUrl: string;
  location: string;
  isVerifiedOpening: boolean;
}

const HIRING_BOARD_URL_RE =
  /jobs\.ashbyhq\.com|boards\.greenhouse\.io|jobs\.lever\.co|workatastartup\.com|ycombinator\.com\/companies|\/careers(?:\/|$|\?)|\/jobs(?:\/|$|\?)/i;

/**
 * Classifies any startup need into one of three transparent intelligence categories:
 * A. Verified open job listing (live ATS job feed / explicitly verified open role)
 * B. Public hiring signal (careers page or YC hiring board signal, status unconfirmed until live-synced)
 * C. Product or engineering opportunity hypothesis (derived from docs, GitHub, or product surface—never labeled as hiring)
 */
export function classifyHiringSignal(
  need: CompanyNeed,
  startup?: Pick<Startup, "name" | "city" | "last_synced_at" | "one_liner" | "domain">
): ClassifiedHiringSignal {
  const url = need.evidence_url || (startup ? `https://${startup.domain}` : "");
  let category: HiringSignalCategory;

  if (need.signal_category) {
    category = need.signal_category;
  } else if (need.is_live_ats) {
    category = "verified_open_role";
  } else if (HIRING_BOARD_URL_RE.test(url)) {
    category = "public_hiring_signal";
  } else {
    category = "product_opportunity_hypothesis";
  }

  const status: HiringSignalStatus =
    need.status ?? (category === "verified_open_role" ? "active" : "unknown");

  const lastCheckedAt =
    need.last_checked_at ||
    need.posted_at ||
    startup?.last_synced_at ||
    "Curated snapshot (click Sync Live ATS to refresh)";

  const location = need.location || startup?.city || "India";

  if (category === "verified_open_role") {
    return {
      category,
      categoryLabel: "Verified Open Job Listing",
      badgeShort: "A · Verified Open Role",
      status,
      employmentType: need.employment_type || (/\bintern\b/i.test(need.title) ? "Internship" : "Full-time / Unspecified"),
      lastCheckedAt,
      sourceDescription:
        need.source_description ||
        `Live ATS requisition sourced from ${url} (${need.required_skills.join(", ")}).`,
      sourceUrl: url,
      location,
      isVerifiedOpening: true,
    };
  }

  if (category === "public_hiring_signal") {
    return {
      category,
      categoryLabel: "Public Hiring Signal",
      badgeShort: "B · Public Hiring Signal",
      status,
      employmentType: need.employment_type || "Role type not specified on board",
      lastCheckedAt,
      sourceDescription:
        need.source_description ||
        `Public careers/hiring board reference (${url}). Run Live ATS Sync to confirm whether an active requisition is currently open.`,
      sourceUrl: url,
      location,
      isVerifiedOpening: false,
    };
  }

  return {
    category,
    categoryLabel: "Product / Engineering Opportunity Hypothesis",
    badgeShort: "C · Product Opportunity Hypothesis",
    status,
    employmentType: undefined,
    lastCheckedAt,
    sourceDescription:
      need.source_description ||
      `Engineering opportunity hypothesis derived from ${startup?.name ? `${startup.name}'s ` : ""}public product/docs surface (${url}). Not a confirmed open job requisition.`,
    sourceUrl: url,
    location,
    isVerifiedOpening: false,
  };
}
