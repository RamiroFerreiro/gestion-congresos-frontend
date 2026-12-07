import { api } from "../../../lib/api";

export const EvaluationService = {
  async releasePending(congressCode: string) {
    return (
      await api.post<{ message: string }>(
        `/api/evaluations/congress/${encodeURIComponent(congressCode)}/release`,
      )
    ).data;
  },
};
