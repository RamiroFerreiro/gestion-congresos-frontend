import { api } from "../../../lib/api";
import type { CongressParticipation } from "../../congresses/types/congress";
import type {
  CreatePaperRequest,
  PaperCongressRules,
  PaperDetail,
  PaperEvaluation,
  UpdatePaperRequest,
  UpdatePaperAuthorRequest,
} from "../types/paperSubmission";

const congressPath = (code: string) =>
  `/api/congresses/${encodeURIComponent(code)}`;
const paperPath = (code: string) => `/api/papers/${encodeURIComponent(code)}`;

export const PaperSubmissionService = {
  async getCongressRules(congressCode: string, signal?: AbortSignal) {
    return (
      await api.get<PaperCongressRules>(
        `${congressPath(congressCode)}/paper-submission-rules`,
        { signal },
      )
    ).data;
  },

  async getMyParticipation(congressCode: string, signal?: AbortSignal) {
    return (
      await api.get<CongressParticipation>(
        `${congressPath(congressCode)}/participants/me`,
        { signal },
      )
    ).data;
  },

  async getPaper(paperCode: string, signal?: AbortSignal) {
    return (await api.get<PaperDetail>(paperPath(paperCode), { signal })).data;
  },

  async getEvaluations(paperCode: string, signal?: AbortSignal) {
    return (
      await api.get<PaperEvaluation[]>(
        `/api/evaluations/paper/${encodeURIComponent(paperCode)}`,
        { signal },
      )
    ).data;
  },

  async createPaper(payload: CreatePaperRequest) {
    return (await api.post<PaperDetail>("/api/papers", payload)).data;
  },

  async updatePaper(paperCode: string, payload: UpdatePaperRequest) {
    return (await api.put<PaperDetail>(paperPath(paperCode), payload)).data;
  },

  async replaceKeywords(paperCode: string, keywords: string[]) {
    return (
      await api.put<string[]>(`${paperPath(paperCode)}/keywords`, { keywords })
    ).data;
  },

  async removeAuthor(paperCode: string, userCode: string) {
    return (
      await api.delete<PaperDetail["authors"]>(
        `${paperPath(paperCode)}/authors/${encodeURIComponent(userCode)}`,
      )
    ).data;
  },

  async updateAuthors(paperCode: string, authors: UpdatePaperAuthorRequest[]) {
    return (
      await api.put<PaperDetail["authors"]>(`${paperPath(paperCode)}/authors`, authors)
    ).data;
  },

  async transferMainAuthor(paperCode: string, userCode: string) {
    return (await api.patch<PaperDetail["authors"]>(
      `${paperPath(paperCode)}/authors/main-author/${encodeURIComponent(userCode)}/transfer`,
    )).data;
  },

  async submitPaper(paperCode: string, confirmDiscardPendingRequests = false) {
    return (
      await api.patch<PaperDetail>(
        `${paperPath(paperCode)}/submit`,
        undefined,
        {
          params: confirmDiscardPendingRequests
            ? { confirmDiscardPendingRequests: true }
            : undefined,
        },
      )
    ).data;
  },
};
