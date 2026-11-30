/**
 * Whether a build may be published, from the three systems that decide it:
 * measured gates, a publishable guide, and signed REVIEWED/VERIFIED ratings.
 * This is not a rating and not a gate; it only says whether the catalogue may
 * list the build as verified.
 */
import { ratingPublishBlockers, type BuildRatingEvidence } from './ratings.ts';

export interface PublishInput {
  gates?: Record<string, { pass: boolean }>;
  /** The guide summary status: signed or auto-breadth may publish. */
  guideStatus?: string;
  records?: BuildRatingEvidence;
}

export function buildPublishStatus({
  gates,
  guideStatus,
  records,
}: PublishInput): 'verified' | 'draft' {
  const gatesPass =
    gates !== undefined && Object.values(gates).every((gate) => gate.pass);
  const guidePublishable =
    guideStatus !== undefined && ['signed', 'auto-breadth'].includes(guideStatus);
  const claimsSigned = records ? ratingPublishBlockers(records).length === 0 : true;
  return gatesPass && guidePublishable && claimsSigned ? 'verified' : 'draft';
}