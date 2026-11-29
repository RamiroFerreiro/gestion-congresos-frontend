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
  order?: string[],
): UpdatePaperAuthorRequest[] {
  const accepted = authors.filter((author) => author.status === "ACCEPTED");
  const sorted = order
    ? [...accepted].sort((a, b) => order.indexOf(a.userCode) - order.indexOf(b.userCode))
    : accepted;
  return sorted.map((author, index) => ({
      userCode: author.userCode,
      authorOrder: order ? index + 1 : author.authorOrder,
      isPresentator: presenters.includes(author.userCode),
    }));
}
