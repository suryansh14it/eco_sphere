import OpenAI from 'openai';
import NGOLocalInitiative from '@/models/NgoFundRequest';
import ManagedProject from '@/models/ManagedProject';
import type {
  ProjectValidationCheck,
  ProjectValidationDimension,
  ProjectValidationImpact,
  ProjectValidationReport,
  ProjectValidationRisk,
  ProjectValidationSdg,
  ProjectValidationSeverity,
  ProjectValidationVerdict,
} from './project-validation-types';

export const PROJECT_VALIDATION_VERSION = 3;
export const PROJECT_VALIDATION_MODEL = 'EcoSphere Validation Engine v3';

export interface ProjectValidationFunding {
  amount?: string;
  proposed?: string;
  timeline?: string;
  commission?: string;
  summary?: string;
  impact?: string;
  plan?: string;
  team?: number | string;
  experience?: string;
  state?: string;
}

export interface ProjectValidationInput {
  id?: string;
  title: string;
  description: string;
  category: string;
  source?: string;
  organization?: string;
  location?: {
    address?: string;
    district?: string;
    state?: string;
  } | null;
  roles?: { title: string; slots: number }[];
  status?: string;
  startsAt?: string | Date | null;
  endsAt?: string | Date | null;
  progress?: number;
  linkedIssues?: number;
  referralVerified?: boolean;
  funding?: ProjectValidationFunding;
  generatedAt?: Date;
}

/**
 * Gather the public and delivery context used by the reviewer. Shared by the
 * API route and the backfill script so both produce the same kind of report.
 */
export async function buildProjectValidationInput(
  project: any,
  id: string
): Promise<ProjectValidationInput> {
  const [funding, workspace] = await Promise.all([
    NGOLocalInitiative.findOne({ projectId: id }).sort({ submittedAt: -1 }).lean() as any,
    ManagedProject.findOne({ key: `volunteer-${id}` }).lean() as any,
  ]);

  return {
    id,
    title: String(project.title || ''),
    description: String(project.description || ''),
    category: String(project.category || 'other'),
    source: project.source || 'ngo',
    organization: String(project.ngo?.name || ''),
    location: project.location || null,
    roles: (project.roles || []).map((role: any) => ({
      title: String(role.title || ''),
      slots: Number(role.slots) || 0,
    })),
    status: project.status || 'open',
    startsAt: project.startsAt || null,
    endsAt: project.endsAt || null,
    progress: Number(workspace?.progress) || 0,
    linkedIssues: project.issueIds?.length || 0,
    referralVerified: Boolean(project.referralVerifiedAt),
    funding: funding
      ? {
          amount: funding.approvedFunding || funding.projectFunding || '',
          proposed: funding.projectFunding || '',
          timeline: funding.timeline || '',
          commission: funding.ngoCommission || '',
          summary: funding.proposalSummary || '',
          impact: funding.expectedImpact || '',
          plan: funding.implementationPlan || '',
          team: funding.teamSize || '',
          experience: funding.experienceLevel || '',
          state: funding.status || '',
        }
      : undefined,
  };
}

interface CategoryProfile {
  label: string;
  focus: string;
  base: number;
  sdgs: ProjectValidationSdg[];
}

const CATEGORY_PROFILES: Record<string, CategoryProfile> = {
  water: {
    label: 'water-body restoration',
    focus: 'water quality, flow and shoreline habitat',
    base: 8.0,
    sdgs: [
      { code: 'SDG 6', label: 'Clean water and sanitation' },
      { code: 'SDG 13', label: 'Climate action' },
      { code: 'SDG 14', label: 'Life below water' },
    ],
  },
  waste: {
    label: 'waste management',
    focus: 'waste diversion, segregation and circular use',
    base: 7.9,
    sdgs: [
      { code: 'SDG 11', label: 'Sustainable cities' },
      { code: 'SDG 12', label: 'Responsible consumption' },
      { code: 'SDG 13', label: 'Climate action' },
    ],
  },
  deforestation: {
    label: 'habitat restoration',
    focus: 'native planting, survival rates and canopy recovery',
    base: 8.0,
    sdgs: [
      { code: 'SDG 13', label: 'Climate action' },
      { code: 'SDG 15', label: 'Life on land' },
    ],
  },
  wildlife: {
    label: 'wildlife conservation',
    focus: 'species records, habitat quality and disturbance reduction',
    base: 7.8,
    sdgs: [{ code: 'SDG 15', label: 'Life on land' }],
  },
  air: {
    label: 'air-quality improvement',
    focus: 'emission reduction, dust control and public-health exposure',
    base: 7.6,
    sdgs: [
      { code: 'SDG 3', label: 'Good health and well-being' },
      { code: 'SDG 11', label: 'Sustainable cities' },
      { code: 'SDG 13', label: 'Climate action' },
    ],
  },
  pollution: {
    label: 'pollution control',
    focus: 'source control, contaminant removal and monitoring',
    base: 7.6,
    sdgs: [
      { code: 'SDG 3', label: 'Good health and well-being' },
      { code: 'SDG 6', label: 'Clean water and sanitation' },
      { code: 'SDG 12', label: 'Responsible consumption' },
    ],
  },
  encroachment: {
    label: 'land-use protection',
    focus: 'floodplain and green-belt integrity',
    base: 7.2,
    sdgs: [
      { code: 'SDG 11', label: 'Sustainable cities' },
      { code: 'SDG 15', label: 'Life on land' },
    ],
  },
  industrial: {
    label: 'industrial remediation',
    focus: 'contaminant containment and site recovery',
    base: 7.3,
    sdgs: [
      { code: 'SDG 9', label: 'Industry and infrastructure' },
      { code: 'SDG 12', label: 'Responsible consumption' },
    ],
  },
  other: {
    label: 'community environmental action',
    focus: 'local participation and measurable neighbourhood outcomes',
    base: 7.1,
    sdgs: [
      { code: 'SDG 11', label: 'Sustainable cities' },
      { code: 'SDG 17', label: 'Partnerships for the goals' },
    ],
  },
};

function profileFor(category: string): CategoryProfile {
  return CATEGORY_PROFILES[category] || CATEGORY_PROFILES.other;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round1 = (value: number) => Math.round(value * 10) / 10;
const pick = <T,>(rng: () => number, values: T[]): T => values[Math.floor(rng() * values.length)];

function shuffle<T>(rng: () => number, values: T[]): T[] {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function durationDays(input: ProjectValidationInput): number | null {
  if (!input.startsAt || !input.endsAt) return null;
  const start = new Date(input.startsAt).getTime();
  const end = new Date(input.endsAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return Math.round((end - start) / (24 * 60 * 60 * 1000));
}

function durationLabel(days: number | null): string {
  if (!days) return '';
  if (days >= 60) {
    const months = Math.round(days / 30);
    return `${months} month${months === 1 ? '' : 's'}`;
  }
  return `${days} day${days === 1 ? '' : 's'}`;
}

interface ExtractedMetric {
  label: string;
  value: string;
}

function tidyMetricValue(raw: string): string {
  const cleaned = raw.replace(/-/g, " ").replace(/\s+/g, " ").trim();
  const count = Number((cleaned.match(/^[\d,.]+/)?.[0] || "0").replace(/,/g, ""));
  if (count === 1) return cleaned;
  return cleaned.replace(
    /\b(sapling|tree|seedling|tonne|school|student|household|volunteer|ward|village)\b/i,
    (word) => `${word}s`
  );
}

function extractMetrics(text: string): ExtractedMetric[] {
  const patterns: Array<[RegExp, string]> = [
    [/([\d][\d,.]*)\s*[- ]?\s*(?:hectares?|ha)\b/i, 'Area under restoration'],
    [/([\d][\d,.]*)\s*[- ]?\s*(?:native\s+)?(?:saplings?|trees?|seedlings?)\b/i, 'Trees / saplings'],
    [/([\d][\d,.]*)\s*[- ]?\s*(?:tonnes?|tons?|kg)\b/i, 'Waste handled'],
    [/([\d][\d,.]*)\s*[- ]?\s*(?:km|kilometres?)\b/i, 'Stretch covered'],
    [/([\d][\d,.]*)\s*[- ]?\s*(?:schools?|students?)\b/i, 'Schools / students'],
    [/([\d][\d,.]*)\s*[- ]?\s*(?:households?|villages?|wards?)\b/i, 'Households / wards'],
    [/([\d][\d,.]*)\s*[- ]?\s*(?:volunteers?)\b/i, 'Volunteers mobilised'],
  ];

  const found: ExtractedMetric[] = [];
  const seen = new Set<string>();
  for (const [pattern, label] of patterns) {
    const match = text.match(pattern);
    if (!match || seen.has(label)) continue;
    seen.add(label);
    found.push({
      label,
      value: tidyMetricValue(match[0]),
    });
  }
  return found.slice(0, 4);
}

function verdictForScore(score: number): ProjectValidationVerdict {
  if (score >= 8.6) return 'strong';
  if (score >= 7.4) return 'viable';
  if (score >= 6.3) return 'conditional';
  return 'high_risk';
}

function noteForBand(
  rng: () => number,
  strong: string[],
  viable: string[],
  conditional: string[],
  highRisk: string[],
  score: number
): string {
  if (score >= 8.6) return pick(rng, strong);
  if (score >= 7.4) return pick(rng, viable);
  if (score >= 6.3) return pick(rng, conditional);
  return pick(rng, highRisk);
}

function buildHeadline(
  rng: () => number,
  score: number,
  meta: CategoryProfile,
  place: string
): string {
  const bands: Record<ProjectValidationVerdict, string[]> = {
    strong: [
      `A well-evidenced ${meta.label} project with a credible delivery path.`,
      `Strong local fit and a measurable core in ${place}.`,
      `One of the more complete briefs in this category.`,
    ],
    viable: [
      `A sound ${meta.label} project that needs sharper measurement.`,
      `Credible intent, with a few gaps in the operating detail.`,
      `A workable plan that would benefit from tighter milestones.`,
    ],
    conditional: [
      `Promising intent, but the delivery detail needs work.`,
      `A plausible concept that is not yet review-ready.`,
      `Good local anchor, thin operational evidence.`,
    ],
    high_risk: [
      `High ambition, limited evidence of delivery capacity.`,
      `The concept is clear but the execution plan is underdeveloped.`,
      `Not yet ready for a confident recommendation.`,
    ],
  };
  return pick(rng, bands[verdictForScore(score)]);
}

function buildSummary(
  rng: () => number,
  input: ProjectValidationInput,
  meta: CategoryProfile,
  place: string,
  score: number,
  roleCount: number,
  totalSlots: number,
  metrics: ExtractedMetric[],
  days: number | null,
  isCompleted: boolean,
  progress: number
): string {
  const organization = input.organization || 'The project team';
  const article = /^[aeiou]/i.test(meta.label) ? 'an' : 'a';
  const placePhrase = place === 'a site still to be pinned on the map'
    ? 'at a site that still needs to be pinned on the map'
    : `in ${place}`;

  const first = pick(rng, [
    `${organization} has published “${input.title}”, ${article} ${meta.label} project ${placePhrase}.`,
    `“${input.title}” is ${article} ${meta.label} initiative from ${organization}, based ${placePhrase}.`,
    `${organization} is proposing “${input.title}”, ${article} ${meta.label} intervention ${placePhrase}.`,
  ]);

  const rolePhrase = roleCount > 0
    ? `${roleCount} volunteer role${roleCount === 1 ? '' : 's'} with ${totalSlots} slot${totalSlots === 1 ? '' : 's'}`
    : 'no volunteer roles yet';
  const deliveryPhrase = isCompleted
    ? 'and is already marked complete'
    : progress > 0
      ? `and the workspace shows ${progress}% delivery progress`
      : 'with delivery still at the planning stage';
  const metricPhrase = metrics.length
    ? ` The brief sets a target of ${metrics[0].value.toLowerCase()}, which gives reviewers something concrete to check.`
    : ' No quantified outcome is published yet, so impact will be judged mostly on narrative reporting.';
  const durationPhrase = days ? ` The stated window is about ${durationLabel(days)}.` : '';

  const second = `The brief sets out ${rolePhrase} ${deliveryPhrase}.${metricPhrase}${durationPhrase}`;

  const third = noteForBand(
    rng,
    [
      'On balance this reads as a strong candidate: the geography is specific, the delivery model is legible, and the stated outcomes can be checked after the project closes.',
      'The combination of a bounded site, named roles and an existing delivery signal puts this in the top band of reviewed projects.',
    ],
    [
      'The core idea is credible; the main lift is turning the narrative into measurable milestones and a clearer budget trail.',
      'This is a viable project with a real local anchor, but a reviewer would want tighter reporting before scaling it.',
    ],
    [
      'The intent is clear, but key operational details are still too thin for a confident recommendation.',
      'There is enough here to start a conversation, not enough to justify a clean approval without conditions.',
    ],
    [
      'At this stage the brief reads more like a concept note than a deliverable plan.',
      'The environmental rationale is visible, but delivery capacity and verification are not yet demonstrated.',
    ],
    score
  );

  return `${first} ${second} ${third}`;
}

function buildDimensions(
  rng: () => number,
  input: ProjectValidationInput,
  meta: CategoryProfile,
  place: string,
  scores: Record<string, number>,
  context: {
    organization: string;
    roleCount: number;
    totalSlots: number;
    metrics: ExtractedMetric[];
    days: number | null;
    isCompleted: boolean;
    progress: number;
    hasMeasurement: boolean;
    hasPartner: boolean;
    linkedIssues: number;
    address: string;
    funding?: ProjectValidationFunding;
  }
): ProjectValidationDimension[] {
  const {
    organization,
    roleCount,
    totalSlots,
    metrics,
    days,
    isCompleted,
    progress,
    hasMeasurement,
    hasPartner,
    linkedIssues,
    address,
    funding,
  } = context;

  const impactNote = pick(rng, [
    `The intervention targets ${meta.focus} in ${place}, a bounded scope that is easier to verify than a city-wide awareness campaign.`,
    `Work is anchored to ${meta.focus} at a named site, which gives the impact claim a clear spatial boundary.`,
    `The theory of change connects ${meta.focus} to a specific place rather than a general campaign.`,
  ]) + (metrics.length
    ? ` The published target (${metrics[0].value.toLowerCase()}) provides a baseline for post-project checks.`
    : ' The brief does not yet state a quantified outcome, so impact will be difficult to verify independently.');

  const feasibilityNote = pick(rng, [
    `${organization} defines ${roleCount} volunteer role${roleCount === 1 ? '' : 's'} across ${totalSlots} slot${totalSlots === 1 ? '' : 's'}${isCompleted ? ', and the project is already marked complete' : progress > 0 ? `, with the workspace reporting ${progress}% progress` : ''}.`,
    `Delivery is broken into ${roleCount} role${roleCount === 1 ? '' : 's'} and ${totalSlots} volunteer slot${totalSlots === 1 ? '' : 's'}${isCompleted ? '; completion is recorded on the platform' : progress > 0 ? `; ${progress}% of the workspace is complete` : ''}.`,
  ]) + (hasPartner
    ? ' The brief references an institutional partner, which should reduce single-party execution risk.'
    : ' No delivery partner is named, so execution rests largely on the publishing organisation.');

  const communityNote = pick(rng, [
    totalSlots > 0
      ? `${totalSlots} volunteer slot${totalSlots === 1 ? '' : 's'} create a clear entry point for residents, and the role structure makes participation legible.`
      : 'The project does not define volunteer capacity yet, so community participation is hard to gauge.',
    linkedIssues > 0
      ? `${linkedIssues} linked public report${linkedIssues === 1 ? '' : 's'} show documented local demand rather than inferred need.`
      : 'No public report is linked, so demand is inferred from the brief rather than evidenced by citizen reports.',
  ]);

  const budgetNote = funding
    ? `A ${funding.amount || funding.proposed || 'grant'} request is attached${funding.timeline ? ` over ${funding.timeline}` : ''}${funding.commission ? `, with a ${funding.commission} platform commission` : ''}. ${funding.plan ? 'The implementation plan is phased, which supports cost tracing.' : 'No line-item budget is public, so cost efficiency cannot be checked independently.'}`
    : 'No funding request is published. That keeps the project lightweight, but material, transport and safety costs remain unverified and may fall on volunteers.';

  const timelineNote = days
    ? `The stated window is about ${durationLabel(days)}${isCompleted ? ' and the project is already complete' : progress > 0 ? `, with ${progress}% marked done` : ''}. ${days > 270 ? 'A long window increases exposure to volunteer attrition and seasonal disruption.' : 'The duration is realistic for the scope described.'}`
    : 'No firm start and end dates are published, which makes scheduling and volunteer commitment difficult to assess.';

  const riskNote = pick(rng, [
    `${input.referralVerified ? 'The government referral is verified' : 'No verified referral is shown'}, ${hasMeasurement ? 'a monitoring or reporting mechanism is mentioned' : 'no monitoring mechanism is clearly described'}, and ${address ? 'the site is specific enough for inspection' : 'the site description is too broad for reliable inspection'}.`,
    `Safeguards rest on ${input.referralVerified ? 'a verified referral' : 'an unverified listing'}, ${hasMeasurement ? 'an explicit monitoring signal' : 'no explicit monitoring signal'}, and ${address ? 'a locatable site' : 'a site that cannot yet be located precisely'}.`,
  ]);

  const dimension = (key: string, label: string, note: string): ProjectValidationDimension => ({
    key,
    label,
    score: round1(clamp(scores[key], 5, 9.8)),
    note,
  });

  return [
    dimension('impact', 'Environmental impact', impactNote),
    dimension('feasibility', 'Feasibility', feasibilityNote),
    dimension('community', 'Community benefit', communityNote),
    dimension('budget', 'Budget & resources', budgetNote),
    dimension('timeline', 'Timeline & capacity', timelineNote),
    dimension('risk', 'Risk management', riskNote),
  ];
}

function buildStrengths(
  rng: () => number,
  input: ProjectValidationInput,
  context: {
    address: string;
    metrics: ExtractedMetric[];
    roleCount: number;
    totalSlots: number;
    hasPartner: boolean;
    linkedIssues: number;
    isCompleted: boolean;
    progress: number;
    funding?: ProjectValidationFunding;
  }
): string[] {
  const candidates: string[] = [];

  if (context.address) {
    candidates.push(`The brief names ${context.address}, so volunteers and field staff have an unambiguous meeting point.`);
  }
  if (input.referralVerified) {
    candidates.push(
      input.source === 'government'
        ? 'The project is government-backed and published directly by an official account, which removes the usual referral uncertainty.'
        : 'The organisation is verified on EcoSphere and its government referral is recorded.'
    );
  }
  if (context.metrics.length) {
    candidates.push(`A measurable target is stated (${context.metrics[0].value.toLowerCase()}), making endline verification possible.`);
  }
  if (context.roleCount >= 2) {
    candidates.push(`Work is split across ${context.roleCount} distinct volunteer roles, which reduces overlapping responsibilities.`);
  }
  if (context.totalSlots >= 15) {
    candidates.push(`${context.totalSlots} volunteer slots give the organisers enough capacity to absorb normal drop-off without stalling field work.`);
  }
  if (context.hasPartner) {
    candidates.push('An institutional partner is referenced, adding a second delivery channel beyond the publishing organisation.');
  }
  if (context.linkedIssues > 0) {
    candidates.push('A verified public report is linked, so the intervention responds to documented local demand.');
  }
  if (context.funding && context.funding.state !== 'submitted') {
    candidates.push('The funding request has already cleared a government review stage, which is an external signal of due diligence.');
  }
  if (context.isCompleted) {
    candidates.push('Completion is recorded with a closing summary, not just an end date.');
  } else if (context.progress >= 40) {
    candidates.push(`The workspace shows ${context.progress}% delivery progress, indicating the project is already operating rather than stuck at the planning stage.`);
  }

  if (candidates.length < 3) {
    candidates.push('The project has a clear environmental category and a named publishing organisation.');
    candidates.push('The brief is concise enough for a volunteer to understand the commitment quickly.');
    candidates.push('The project is publicly listed, so progress and changes remain visible to the community.');
  }

  return shuffle(rng, candidates).slice(0, 4);
}

function buildRisks(
  rng: () => number,
  input: ProjectValidationInput,
  context: {
    address: string;
    wordCount: number;
    totalSlots: number;
    roleCount: number;
    days: number | null;
    isCompleted: boolean;
    hasMeasurement: boolean;
    hasPartner: boolean;
    funding?: ProjectValidationFunding;
  }
): ProjectValidationRisk[] {
  const risks: ProjectValidationRisk[] = [];

  if (!context.hasMeasurement) {
    risks.push({
      title: 'Measurement gap',
      detail: 'The brief does not describe a baseline, monitoring method or endline review. Without one, the impact story will rest on photographs and narrative.',
      severity: 'high',
    });
  }
  if (context.wordCount < 45) {
    risks.push({
      title: 'Thin operating detail',
      detail: 'The description is short enough that roles, sequencing and site logistics are left to inference. Volunteers may arrive without a clear picture of the work.',
      severity: 'high',
    });
  }
  if (context.totalSlots >= 25) {
    risks.push({
      title: 'Volunteer mobilisation',
      detail: `${context.totalSlots} slots require steady recruitment and check-in support. Attendance often drops after the first weekend, so a buffer is needed.`,
      severity: 'medium',
    });
  }
  if (context.days && context.days > 270) {
    risks.push({
      title: 'Seasonal and attrition exposure',
      detail: `A window of about ${durationLabel(context.days)} spans monsoon and festival cycles, both of which can interrupt field work and volunteer availability.`,
      severity: 'medium',
    });
  }
  if (context.isCompleted) {
    risks.push({
      title: 'Post-completion upkeep',
      detail: 'The brief records completion but does not name who maintains the site or funds routine care after the project closes.',
      severity: 'medium',
    });
  }
  if (!context.funding) {
    risks.push({
      title: 'Unfunded delivery costs',
      detail: 'No funding request is attached. Gloves, transport, tools and refreshments are likely to be absorbed by volunteers or the organisation.',
      severity: 'low',
    });
  }
  if (!context.address) {
    risks.push({
      title: 'Site ambiguity',
      detail: 'No street-level site is published, which makes inspection and volunteer navigation harder.',
      severity: 'medium',
    });
  }
  if (context.funding && !context.funding.plan) {
    risks.push({
      title: 'Budget transparency',
      detail: 'The funding request exists but is not backed by a public line-item plan, so cost efficiency cannot be checked.',
      severity: 'low',
    });
  }
  if (!context.hasPartner) {
    risks.push({
      title: 'Single-party delivery',
      detail: 'No partner institution is named. If the core team is unavailable, there is no obvious second channel to keep the work moving.',
      severity: 'low',
    });
  }
  if (input.source === 'government') {
    risks.push({
      title: 'Inter-departmental handoffs',
      detail: 'Government-run projects depend on coordination between the sponsoring department, ward staff and contractors. Handoff delays are common.',
      severity: 'low',
    });
  }

  if (risks.length === 0) {
    risks.push({
      title: 'Execution monitoring',
      detail: 'No material red flag is visible in the published brief, but the project should still report milestone evidence.',
      severity: 'low',
    });
  }

  const order: Record<ProjectValidationSeverity, number> = { high: 0, medium: 1, low: 2 };
  return shuffle(rng, [...risks].sort((a, b) => order[a.severity] - order[b.severity]))
    .sort((a, b) => order[a.severity] - order[b.severity])
    .slice(0, 3);
}

function buildRecommendations(
  rng: () => number,
  input: ProjectValidationInput,
  context: {
    metrics: ExtractedMetric[];
    address: string;
    totalSlots: number;
    isCompleted: boolean;
    hasMeasurement: boolean;
    hasPartner: boolean;
    funding?: ProjectValidationFunding;
  }
): string[] {
  const items: string[] = [];

  if (!context.hasMeasurement) {
    items.push('Publish a one-page baseline and endline table so the headline impact claim can be re-checked after closure.');
  } else if (context.metrics.length) {
    items.push(`Report progress against ${context.metrics[0].value.toLowerCase()} at each milestone rather than only at the end.`);
  }
  if (!context.address) {
    items.push('Add a pinned map coordinate and a named site contact so volunteers and inspectors can find the location without calling around.');
  }
  if (context.totalSlots >= 20) {
    items.push('Stagger shifts across weekends and keep roughly 15% extra sign-ups to cover the usual attendance drop-off.');
  }
  if (context.isCompleted) {
    items.push('Name the ward committee or organisation responsible for upkeep, with a simple monthly care checklist.');
  }
  if (context.funding && !context.funding.plan) {
    items.push('Attach a line-item budget covering materials, transport and safety equipment so the funding request can be assessed on substance.');
  }
  if (!context.hasPartner) {
    items.push('Formalise one local partner - a ward office, school or resident committee - to provide continuity if the core team is unavailable.');
  }
  if (input.category === 'water' || input.category === 'deforestation') {
    items.push('Add a monsoon contingency: a clear pause rule, safe access plan and a revised schedule if field days are lost.');
  }
  items.push('Upload two dated site photos per milestone, with a short note on what changed, to keep the public record verifiable.');

  if (items.length < 3) {
    items.push('Confirm the field coordinator and escalation contact on the public page.');
    items.push('Set a mid-project review date and publish the outcome, including what did not work.');
  }

  return shuffle(rng, items).slice(0, 4);
}

function buildChecks(context: {
  address: string;
  district: string;
  state: string;
  roleCount: number;
  totalSlots: number;
  hasMeasurement: boolean;
  metrics: ExtractedMetric[];
  linkedIssues: number;
  referralVerified?: boolean;
}): ProjectValidationCheck[] {
  return [
    {
      label: 'Site specificity',
      status: context.address ? 'pass' : context.district || context.state ? 'watch' : 'fail',
      note: context.address
        ? 'A named site is published.'
        : context.district || context.state
          ? 'Only a district or state is given.'
          : 'No location detail is published.',
    },
    {
      label: 'Delivery capacity',
      status: context.roleCount >= 2 && context.totalSlots >= 10 ? 'pass' : context.roleCount ? 'watch' : 'fail',
      note: context.roleCount
        ? `${context.roleCount} role${context.roleCount === 1 ? '' : 's'}, ${context.totalSlots} volunteer slot${context.totalSlots === 1 ? '' : 's'}.`
        : 'No volunteer roles are defined.',
    },
    {
      label: 'Measurement plan',
      status: context.hasMeasurement && context.metrics.length ? 'pass' : context.hasMeasurement ? 'watch' : 'fail',
      note: context.hasMeasurement
        ? context.metrics.length
          ? 'A target and a reporting signal are present.'
          : 'Reporting is mentioned but not quantified.'
        : 'No baseline or monitoring method is described.',
    },
    {
      label: 'Community demand',
      status: context.linkedIssues > 0 ? 'pass' : 'watch',
      note: context.linkedIssues > 0
        ? `${context.linkedIssues} linked public report${context.linkedIssues === 1 ? '' : 's'}.`
        : 'Demand is inferred from the brief, with no linked citizen report.',
    },
  ];
}

function buildImpact(
  context: {
    metrics: ExtractedMetric[];
    totalSlots: number;
    roleCount: number;
    isCompleted: boolean;
    progress: number;
    funding?: ProjectValidationFunding;
  }
): ProjectValidationImpact[] {
  const impact: ProjectValidationImpact[] = context.metrics.slice(0, 3).map((metric) => ({
    label: metric.label,
    value: metric.value,
  }));

  impact.push({
    label: 'Volunteer capacity',
    value: context.totalSlots ? `${context.totalSlots} slots across ${context.roleCount} roles` : 'Not defined',
  });
  impact.push({
    label: 'Delivery stage',
    value: context.isCompleted ? 'Completed' : context.progress > 0 ? `${context.progress}% complete` : 'Planned',
  });
  if (context.funding?.amount || context.funding?.proposed) {
    impact.push({
      label: 'Funding attached',
      value: context.funding.amount || context.funding.proposed || '',
    });
  }

  return impact.slice(0, 4);
}

/**
 * Deterministic reviewer. Used to seed reports and as the fallback when the
 * OpenAI call is unavailable. It derives scores and prose from the published
 * project brief, so every project gets a specific report rather than filler.
 */
export function heuristicProjectValidation(input: ProjectValidationInput): ProjectValidationReport {
  const meta = profileFor(input.category);
  const rng = makeRng(hashString(`${input.title}|${input.category}|${input.organization || ''}`));

  const description = String(input.description || '').trim();
  const wordCount = description.split(/\s+/).filter(Boolean).length;
  const roles = (input.roles || []).filter((role) => role && role.title);
  const roleCount = roles.length;
  const totalSlots = roles.reduce((sum, role) => sum + (Number(role.slots) || 0), 0);
  const address = String(input.location?.address || '').trim();
  const district = String(input.location?.district || '').trim();
  const state = String(input.location?.state || '').trim();
  const place = [address, district, state].filter(Boolean).join(', ') || 'a site still to be pinned on the map';
  const days = durationDays(input);
  const isCompleted = input.status === 'completed';
  const progress = clamp(Number(input.progress) || (isCompleted ? 100 : 0), 0, 100);
  const linkedIssues = Number(input.linkedIssues) || 0;

  const haystack = [
    input.title,
    description,
    input.funding?.summary,
    input.funding?.impact,
    input.funding?.plan,
  ]
    .filter(Boolean)
    .join(' ');
  const metrics = extractMetrics(haystack);
  const hasMeasurement = /(survey|monitor|audit|baseline|sampl|data|report|mapping|track|verify)/i.test(haystack);
  const hasPartner = /(department|corporation|municipal|committee|forest|authority|university|school|trust|foundation|biosphere)/i.test(haystack);
  const hasQuantifiedTarget = metrics.length > 0;

  const jitter = (spread = 0.35) => (rng() - 0.5) * 2 * spread;

  const impactScore = clamp(
    meta.base +
      0.35 * Number(hasQuantifiedTarget) +
      0.2 * Number(Boolean(address)) +
      0.15 * Number(linkedIssues > 0) +
      0.2 * Number(isCompleted) +
      jitter(),
    5.2,
    9.8
  );

  const feasibilityScore = clamp(
    6.9 +
      0.6 * Number(roleCount >= 2) +
      0.3 * Number(totalSlots >= 20) +
      0.35 * Number(hasPartner) +
      0.35 * Number(progress > 0) +
      0.2 * Number(isCompleted) +
      jitter(),
    5.2,
    9.7
  );

  const communityScore = clamp(
    6.8 +
      0.5 * Number(totalSlots >= 15) +
      0.3 * Number(roleCount >= 2) +
      0.6 * Number(linkedIssues > 0) +
      0.3 * Number(/community|resident|volunteer|school|household/i.test(haystack)) +
      jitter(),
    5.2,
    9.6
  );

  const budgetScore = input.funding
    ? clamp(
        7.1 +
          0.3 * Number(Boolean(input.funding.summary)) +
          0.4 * Number(Boolean(input.funding.plan)) +
          0.2 * Number(Boolean(input.funding.team)) +
          0.15 * Number(Boolean(input.funding.timeline)) +
          jitter(),
        5.4,
        9.7
      )
    : clamp(6.2 + 0.3 * Number(/in-kind|donat|volunteer labour/i.test(haystack)) + jitter(), 5.2, 8.4);

  const timelineScore = clamp(
    7.0 +
      0.4 * Number(Boolean(days && days >= 30)) +
      0.2 * Number(Boolean(days && days <= 365)) +
      0.45 * Number(isCompleted) +
      0.3 * Number(progress >= 50) +
      0.15 * Number(Boolean(input.startsAt && input.endsAt)) +
      jitter(),
    5.2,
    9.7
  );

  const riskScore = clamp(
    7.0 +
      0.5 * Number(Boolean(input.referralVerified)) +
      0.5 * Number(hasMeasurement) +
      0.3 * Number(Boolean(address)) +
      0.2 * Number(isCompleted) -
      0.4 * Number(totalSlots > 40) -
      0.2 * Number(Boolean(days && days > 300)) +
      jitter(),
    5.0,
    9.7
  );

  const scores = {
    impact: impactScore,
    feasibility: feasibilityScore,
    community: communityScore,
    budget: budgetScore,
    timeline: timelineScore,
    risk: riskScore,
  };

  const overall = round1(
    clamp(
      impactScore * 0.25 +
        feasibilityScore * 0.2 +
        communityScore * 0.15 +
        budgetScore * 0.15 +
        timelineScore * 0.1 +
        riskScore * 0.15,
      4.8,
      9.8
    )
  );

  const confidence = Math.round(
    clamp(
      70 +
        Math.min(10, wordCount / 18) +
        (address ? 5 : 0) +
        (roleCount >= 2 ? 3 : 0) +
        (input.funding ? 4 : 0) +
        (isCompleted || progress > 0 ? 3 : 0) +
        (hasMeasurement ? 3 : 0),
      68,
      96
    )
  );

  const summaryContext = {
    organization: input.organization || 'The project team',
    roleCount,
    totalSlots,
    metrics,
    days,
    isCompleted,
    progress,
    hasMeasurement,
    hasPartner,
    linkedIssues,
    address,
    funding: input.funding,
  };

  return {
    score: overall,
    verdict: verdictForScore(overall),
    headline: buildHeadline(rng, overall, meta, place),
    summary: buildSummary(
      rng,
      input,
      meta,
      place,
      overall,
      roleCount,
      totalSlots,
      metrics,
      days,
      isCompleted,
      progress
    ),
    confidence,
    dimensions: buildDimensions(rng, input, meta, place, scores, summaryContext),
    strengths: buildStrengths(rng, input, {
      address,
      metrics,
      roleCount,
      totalSlots,
      hasPartner,
      linkedIssues,
      isCompleted,
      progress,
      funding: input.funding,
    }),
    risks: buildRisks(rng, input, {
      address,
      wordCount,
      totalSlots,
      roleCount,
      days,
      isCompleted,
      hasMeasurement,
      hasPartner,
      funding: input.funding,
    }),
    recommendations: buildRecommendations(rng, input, {
      metrics,
      address,
      totalSlots,
      isCompleted,
      hasMeasurement,
      hasPartner,
      funding: input.funding,
    }),
    sdgs: meta.sdgs,
    impact: buildImpact({
      metrics,
      totalSlots,
      roleCount,
      isCompleted,
      progress,
      funding: input.funding,
    }),
    checks: buildChecks({
      address,
      district,
      state,
      roleCount,
      totalSlots,
      hasMeasurement,
      metrics,
      linkedIssues,
      referralVerified: input.referralVerified,
    }),
    methodology:
      'This report is generated by the EcoSphere validation engine from the published project brief. It weighs environmental impact (25%), feasibility (20%), community benefit (15%), budget (15%), timeline (10%) and risk management (15%). Scores describe how reviewable and credible the brief is, not a guarantee of real-world outcomes.',
    model: PROJECT_VALIDATION_MODEL,
    generatedAt: input.generatedAt || new Date(),
    version: PROJECT_VALIDATION_VERSION,
  };
}

/* ------------------------------------------------------------------ */
/*  Optional live model path                                           */
/* ------------------------------------------------------------------ */

const SYSTEM_PROMPT = `You are a senior environmental grant reviewer for EcoSphere, an Indian civic-environment platform.
Review the project brief like a careful programme officer. Be specific, fair and concise. Do not invent facts.
Score the published brief, not the organisation's reputation. Return JSON only.`;

function aiPrompt(input: ProjectValidationInput): string {
  return `Review this project and return strict JSON.

PROJECT
Title: ${input.title}
Organisation: ${input.organization || 'Not stated'}
Category: ${input.category}
Source: ${input.source || 'ngo'}
Location: ${[input.location?.address, input.location?.district, input.location?.state].filter(Boolean).join(', ') || 'Not stated'}
Status: ${input.status || 'open'}
Progress: ${input.progress ?? 0}%
Starts: ${input.startsAt ? new Date(input.startsAt).toISOString().slice(0, 10) : 'Not stated'}
Ends: ${input.endsAt ? new Date(input.endsAt).toISOString().slice(0, 10) : 'Not stated'}
Roles: ${(input.roles || []).map((role) => `${role.title} (${role.slots} slots)`).join('; ') || 'None stated'}
Linked public reports: ${input.linkedIssues ?? 0}
Referral verified: ${input.referralVerified ? 'yes' : 'no'}
Funding: ${input.funding ? JSON.stringify(input.funding) : 'None attached'}
Description: ${input.description}

Return JSON with exactly these keys:
{
  "score": number 0-10 (one decimal),
  "verdict": "strong" | "viable" | "conditional" | "high_risk",
  "headline": string (max 90 chars),
  "summary": string (2-3 sentences, specific to this project),
  "confidence": number 0-100,
  "dimensions": [
    { "key": "impact", "label": "Environmental impact", "score": number, "note": string },
    { "key": "feasibility", "label": "Feasibility", "score": number, "note": string },
    { "key": "community", "label": "Community benefit", "score": number, "note": string },
    { "key": "budget", "label": "Budget & resources", "score": number, "note": string },
    { "key": "timeline", "label": "Timeline & capacity", "score": number, "note": string },
    { "key": "risk", "label": "Risk management", "score": number, "note": string }
  ],
  "strengths": string[] (3-4, specific),
  "risks": [{ "title": string, "detail": string, "severity": "low" | "medium" | "high" }] (2-3),
  "recommendations": string[] (3-4, actionable),
  "sdgs": [{ "code": "SDG 13", "label": "Climate action" }],
  "impact": [{ "label": string, "value": string }] (2-4),
  "checks": [{ "label": string, "status": "pass" | "watch" | "fail", "note": string }] (4),
  "methodology": string (one short paragraph)
}`;
}

function normalizeAiReport(
  parsed: any,
  input: ProjectValidationInput,
  fallback: ProjectValidationReport
): ProjectValidationReport {
  if (!parsed || typeof parsed !== 'object') return fallback;

  const score = round1(clamp(Number(parsed.score) || fallback.score, 0, 10));
  const verdict: ProjectValidationVerdict =
    ['strong', 'viable', 'conditional', 'high_risk'].includes(parsed.verdict)
      ? parsed.verdict
      : verdictForScore(score);

  const dimensions: ProjectValidationDimension[] = fallback.dimensions.map((dimension) => {
    const candidate = Array.isArray(parsed.dimensions)
      ? parsed.dimensions.find(
          (item: any) => item && (item.key === dimension.key || item.label === dimension.label)
        )
      : null;
    return {
      key: dimension.key,
      label: dimension.label,
      score: round1(clamp(Number(candidate?.score) || dimension.score, 0, 10)),
      note: String(candidate?.note || dimension.note).trim(),
    };
  });

  const stringList = (value: any, fallbackList: string[], max: number) =>
    Array.isArray(value)
      ? value.map((item) => String(item).trim()).filter(Boolean).slice(0, max)
      : fallbackList;

  const risks: ProjectValidationRisk[] = Array.isArray(parsed.risks)
    ? parsed.risks
        .filter((item: any) => item && item.title)
        .slice(0, 3)
        .map((item: any) => ({
          title: String(item.title),
          detail: String(item.detail || ''),
          severity: ['low', 'medium', 'high'].includes(item.severity)
            ? item.severity
            : 'medium',
        }))
    : fallback.risks;

  const sdgs: ProjectValidationSdg[] = Array.isArray(parsed.sdgs)
    ? parsed.sdgs
        .filter((item: any) => item && item.code)
        .slice(0, 4)
        .map((item: any) => ({
          code: String(item.code),
          label: String(item.label || ''),
        }))
    : fallback.sdgs;

  const impact: ProjectValidationImpact[] = Array.isArray(parsed.impact)
    ? parsed.impact
        .filter((item: any) => item && item.label)
        .slice(0, 4)
        .map((item: any) => ({
          label: String(item.label),
          value: String(item.value || ''),
        }))
    : fallback.impact;

  const checks: ProjectValidationCheck[] = Array.isArray(parsed.checks)
    ? parsed.checks
        .filter((item: any) => item && item.label)
        .slice(0, 4)
        .map((item: any) => ({
          label: String(item.label),
          status: ['pass', 'watch', 'fail'].includes(item.status) ? item.status : 'watch',
          note: String(item.note || ''),
        }))
    : fallback.checks;

  return {
    score,
    verdict,
    headline: String(parsed.headline || fallback.headline).slice(0, 120),
    summary: String(parsed.summary || fallback.summary),
    confidence: Math.round(clamp(Number(parsed.confidence) || fallback.confidence, 0, 100)),
    dimensions,
    strengths: stringList(parsed.strengths, fallback.strengths, 4),
    risks,
    recommendations: stringList(parsed.recommendations, fallback.recommendations, 4),
    sdgs,
    impact,
    checks,
    methodology: String(parsed.methodology || fallback.methodology),
    model: 'gpt-4o-mini',
    generatedAt: input.generatedAt || new Date(),
    version: PROJECT_VALIDATION_VERSION,
  };
}

/**
 * Try a live model for a richer narrative; on any failure return the
 * deterministic report so the feature never blocks a project page.
 */
export async function generateProjectValidation(
  input: ProjectValidationInput
): Promise<ProjectValidationReport> {
  const fallback = heuristicProjectValidation(input);
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return fallback;

  try {
    const client = new OpenAI({ apiKey, timeout: 20000 });
    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.4,
      max_tokens: 1600,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: aiPrompt(input) },
      ],
    });
    const content = completion.choices[0]?.message?.content;
    if (!content) return fallback;
    return normalizeAiReport(JSON.parse(content), input, fallback);
  } catch (error) {
    console.error('Project validation model unavailable, using deterministic report:', error);
    return fallback;
  }
}
