import type { ReviewerInboxStatus } from "./reviewerInbox";

export type EvaluationResult = "ACCEPTED" | "NEEDS_REVISION" | "REJECTED";

export interface EvaluationContent {
  title: string;
  thematicArea: string;
  summary: string;
  keywords: string[];
}

export interface ReviewerEvaluation {
  feedback: string | null;
  evaluationDate: string;
  evaluatedVersion: string;
  newStatus: EvaluationResult;
  released: boolean;
  releasedAt: string | null;
  newDeadline: string | null;
  correctionDays: number | null;
  deadlineAdjustedToCongressStart: boolean | null;
  contentSnapshot: EvaluationContent | null;
  presenterResponse: string | null;
  responseSubmittedAt: string | null;
  responseVersion: string | null;
}

export interface ReviewerEvaluationContext {
  paperCode: string;
  congressCode: string;
  congressName: string;
  title: string;
  thematicArea: string;
  currentVersion: string;
  contentVersion: string;
  content: EvaluationContent | null;
  status: ReviewerInboxStatus;
  canEvaluate: boolean;
  evaluationUnavailableReason: string | null;
  correctionDeadlineDays: number;
  evaluationReleaseMode: "IMMEDIATE" | "BATCH";
  plannedEvaluationReleaseDate: string | null;
  evaluations: ReviewerEvaluation[];
}

export interface CreateEvaluationRequest {
  newStatus: EvaluationResult;
  feedback: string;
  correctionDays?: number;
  expectedVersion: string;
}
