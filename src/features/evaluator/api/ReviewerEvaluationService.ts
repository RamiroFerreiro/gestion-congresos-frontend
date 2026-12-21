import { api } from "../../../lib/api";
import type {
  CreateEvaluationRequest,
  ReviewerEvaluation,
  ReviewerEvaluationContext,
} from "../types/reviewerEvaluation";

export const ReviewerEvaluationService = {
  async getReview(
    congressCode: string,
    paperCode: string,
    signal?: AbortSignal,
  ) {
    return (
      await api.get<ReviewerEvaluationContext>(
        `/api/evaluations/congress/${encodeURIComponent(congressCode)}/paper/${encodeURIComponent(paperCode)}/review`,
        { signal },
      )
    ).data;
  },

  async createEvaluation(paperCode: string, request: CreateEvaluationRequest) {
    return (
      await api.post<ReviewerEvaluation>(
        `/api/evaluations/paper/${encodeURIComponent(paperCode)}`,
        request,
      )
    ).data;
  },
};
