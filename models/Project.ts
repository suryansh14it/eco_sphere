import mongoose, { Schema, Document } from 'mongoose';
import { PROJECT_STATUSES, type ProjectStatus } from '@/lib/project-constants';
import type { ProjectValidationReport } from '@/lib/project-validation-types';

/**
 * A volunteer role needs a concrete number of openings - NGOs commit to exact
 * numbers, and the community can see how many slots are still open.
 */
export interface IRole {
  /** Embedded subdocs get an ObjectId automatically. */
  _id?: string;
  title: string;
  description?: string;
  slots: number;
}

export interface IProject extends Document {
  title: string;
  description: string;
  category: string;
  ngo: {
    id: string;
    name: string;
    email: string;
  };
  /**
   * Who stands behind the project. `ngo` projects come from the volunteer
   * board flow; `government` ones are created directly by a government
   * official and are only visible to community users.
   */
  source: 'ngo' | 'government';
  location?: {
    address?: string;
    district?: string;
    state?: string;
    latitude?: number;
    longitude?: number;
  };
  startsAt?: Date;
  endsAt?: Date;
  roles: IRole[];
  status: ProjectStatus;
  /** What the NGO typed, kept for audit. */
  referralId: string;
  referralVerifiedAt: Date;
  /** Linked reports on the public issue board. */
  issueIds: mongoose.Types.ObjectId[];
  /**
   * Latest AI validation and report. Generated on first view (deterministic
   * reviewer) and optionally regenerated with a live model.
   */
  aiValidation?: ProjectValidationReport;
  createdAt: Date;
  updatedAt: Date;
}

export const PROJECT_CATEGORIES = [
  'pollution',
  'waste',
  'deforestation',
  'industrial',
  'water',
  'air',
  'wildlife',
  'encroachment',
  'other',
] as const;

const RoleSchema = new Schema<IRole>(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500 },
    slots: { type: Number, required: true, min: 1, max: 500 },
  },
  { _id: true }
);

const ValidationDimensionSchema = new Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    score: { type: Number, required: true, min: 0, max: 10 },
    note: { type: String, required: true, maxlength: 800 },
  },
  { _id: false }
);

const ValidationRiskSchema = new Schema(
  {
    title: { type: String, required: true, maxlength: 160 },
    detail: { type: String, required: true, maxlength: 800 },
    severity: { type: String, enum: ['low', 'medium', 'high'], required: true },
  },
  { _id: false }
);

const ValidationSdgSchema = new Schema(
  {
    code: { type: String, required: true },
    label: { type: String, required: true },
  },
  { _id: false }
);

const ValidationImpactSchema = new Schema(
  {
    label: { type: String, required: true },
    value: { type: String, required: true },
  },
  { _id: false }
);

const ValidationCheckSchema = new Schema(
  {
    label: { type: String, required: true },
    status: { type: String, enum: ['pass', 'watch', 'fail'], required: true },
    note: { type: String, required: true, maxlength: 400 },
  },
  { _id: false }
);

/**
 * Stored AI review. Kept embedded on the project so the public detail page can
 * render it without another round trip, and so re-seeding refreshes it with
 * the project.
 */
const ProjectValidationSchema = new Schema(
  {
    score: { type: Number, required: true, min: 0, max: 10 },
    verdict: {
      type: String,
      enum: ['strong', 'viable', 'conditional', 'high_risk'],
      required: true,
    },
    headline: { type: String, required: true, maxlength: 200 },
    summary: { type: String, required: true, maxlength: 4000 },
    confidence: { type: Number, required: true, min: 0, max: 100 },
    dimensions: { type: [ValidationDimensionSchema], default: [] },
    strengths: { type: [String], default: [] },
    risks: { type: [ValidationRiskSchema], default: [] },
    recommendations: { type: [String], default: [] },
    sdgs: { type: [ValidationSdgSchema], default: [] },
    impact: { type: [ValidationImpactSchema], default: [] },
    checks: { type: [ValidationCheckSchema], default: [] },
    methodology: { type: String, required: true, maxlength: 2000 },
    model: { type: String, required: true },
    generatedAt: { type: Date, required: true },
    version: { type: Number, required: true, default: 1 },
  },
  { _id: false }
);

const ProjectSchema = new Schema<IProject>(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    category: {
      type: String,
      required: true,
      enum: [...PROJECT_CATEGORIES],
    },
    ngo: {
      id: { type: String, required: true },
      name: { type: String, required: true },
      email: { type: String, required: true },
    },
    source: {
      type: String,
      enum: ['ngo', 'government'],
      default: 'ngo',
      required: true,
    },
    location: {
      address: { type: String, trim: true, maxlength: 300 },
      district: { type: String, trim: true, maxlength: 120 },
      state: { type: String, trim: true, maxlength: 120 },
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
    },
    startsAt: { type: Date },
    endsAt: { type: Date },
    roles: { type: [RoleSchema], validate: (v: IRole[]) => Array.isArray(v) && v.length > 0 },
    status: {
      type: String,
      enum: [...PROJECT_STATUSES],
      default: 'open',
      required: true,
    },
    referralId: { type: String, required: true },
    referralVerifiedAt: { type: Date, required: true },
    issueIds: [{ type: Schema.Types.ObjectId, ref: 'Issue' }],
    aiValidation: { type: ProjectValidationSchema, default: undefined },
  },
  { timestamps: true }
);

ProjectSchema.index({ status: 1 });
ProjectSchema.index({ category: 1 });
ProjectSchema.index({ 'ngo.id': 1 });
ProjectSchema.index({ source: 1 });
ProjectSchema.index({ createdAt: -1 });

export default mongoose.models.Project ||
  mongoose.model<IProject>('Project', ProjectSchema);
