import type { PaperAuthor, UpdatePaperAuthorRequest } from "../types/paperSubmission";

export function acceptedAuthorSnapshot(authors: PaperAuthor[]) {
  return JSON.stringify(
    authors
      .filter((author) => author.status === "ACCEPTED")
      .map(({ userCode, authorOrder, presentator }) => ({
        userCode,
        authorOrder,
        presentator,
      }))
      .sort((a, b) => a.userCode.localeCompare(b.userCode)),
  );
}

export function presenterUpdates(
  authors: PaperAuthor[],
  presenters: string[],
): UpdatePaperAuthorRequest[] {
  return authors
    .filter((author) => author.status === "ACCEPTED")
    .map((author) => ({
      userCode: author.userCode,
      authorOrder: author.authorOrder,
      isPresentator: presenters.includes(author.userCode),
    }));
}
