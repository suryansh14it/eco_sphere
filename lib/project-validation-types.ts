/**
 * Shared shape for an AI validation report attached to a project.
 * Kept free of server imports so client components can use the types.
 */

export type ProjectValidationVerdict = 'strong' | 'viable' | 'conditional' | 'high_risk';

export type ProjectValidationSeverity = 'low' | 'medium' | 'high';

export type ProjectValidationCheckStatus = 'pass' | 'watch' | 'fail';

export interface ProjectValidationDimension {
  key: string;
  label: string;
  /** 0–10, one decimal place. */
  score: number;
  note: string;
}

export interface ProjectValidationRisk {
  title: string;
  detail: string;
  severity: ProjectValidationSeverity;
}

export interface ProjectValidationSdg {
  code: string;
  label: string;
}

export interface ProjectValidationImpact {
  label: string;
  value: string;
}

export interface ProjectValidationCheck {
  label: string;
  status: ProjectValidationCheckStatus;
  note: string;
}

export interface ProjectValidationReport {
  /** Overall reviewer score out of 10. */
  score: number;
  verdict: ProjectValidationVerdict;
  headline: string;
  summary: string;
  /** 0–100 confidence in the published brief, not in the project's real-world success. */
  confidence: number;
  dimensions: ProjectValidationDimension[];
  strengths: string[];
  risks: ProjectValidationRisk[];
  recommendations: string[];
  sdgs: ProjectValidationSdg[];
  impact: ProjectValidationImpact[];
  checks: ProjectValidationCheck[];
  methodology: string;
  model: string;
  generatedAt: string | Date;
  version: number;
}
