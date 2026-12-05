// The backend currently uses the same HTTP status for different conflicts.
export function isPendingCoauthorshipConflict(status: number | undefined, message: string | undefined) {
  return status === 409 && Boolean(message?.includes("confirmar el descarte de todas las solicitudes pendientes"));
}
