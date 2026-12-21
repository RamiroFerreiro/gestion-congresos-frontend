import { Alert, Box, Chip, Paper, Stack, Typography } from "@mui/material";
import { formatPlannedPublication, inboxStates } from "../lib/reviewerInbox";
import type { ReviewerEvaluation } from "../types/reviewerEvaluation";

export default function ReviewHistory({
  evaluations,
  readOnly,
}: {
  evaluations: ReviewerEvaluation[];
  readOnly: boolean;
}) {
  const chronological = [...evaluations].reverse();
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 3,
        borderRadius: 2,
        ...(readOnly ? {} : { borderLeft: 3, borderLeftColor: "#B78422" }),
      }}
    >
      <Typography
        component="h2"
        sx={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", mb: 1 }}
      >
        {readOnly ? "Dictamen emitido" : "Intercambio anterior"}
      </Typography>
      {!readOnly && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Qué solicitó la evaluación y cómo respondió el presentador.
        </Typography>
      )}
      {chronological.length === 0 ? (
        <Typography color="text.secondary">
          Todavía no se emitió un dictamen para este trabajo.
        </Typography>
      ) : (
        <Stack spacing={3} sx={{ mt: 2 }}>
          {chronological.map((evaluation, index) => (
            <Box
              key={`${evaluation.evaluatedVersion}-${evaluation.evaluationDate}`}
            >
              <Typography sx={{ fontWeight: 700 }}>
                Evaluación {index + 1}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ my: 0.5 }}
              >
                Versión {evaluation.evaluatedVersion} ·{" "}
                {formatPlannedPublication(evaluation.evaluationDate) ??
                  "Fecha no disponible"}
              </Typography>
              <Chip
                size="small"
                variant="outlined"
                label={inboxStates[evaluation.newStatus].label}
                sx={{
                  color: inboxStates[evaluation.newStatus].color,
                  borderColor: inboxStates[evaluation.newStatus].color,
                  borderStyle: "dashed",
                  borderRadius: 1,
                  mb: 1.5,
                  fontFamily: "var(--font-mono)",
                }}
              />
              {!evaluation.released && (
                <Alert severity="info" sx={{ mb: 1.5 }}>
                  Este dictamen está pendiente de publicación por
                  administración.
                </Alert>
              )}
              <Typography variant="body2" sx={{ mb: 0.75 }}>
                Devolución para el presentador
              </Typography>
              <Box
                sx={{
                  p: 2,
                  bgcolor: "#F3EFEE",
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 1.5,
                }}
              >
                <Typography
                  sx={{
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    lineHeight: 1.7,
                  }}
                >
                  {evaluation.feedback ||
                    (evaluation.newStatus === "ACCEPTED"
                      ? "Aprobado sin devolución adicional."
                      : "No se registró una devolución escrita.")}
                </Typography>
              </Box>
              {evaluation.newDeadline && (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 1 }}
                >
                  Fecha límite para corregir:{" "}
                  {formatPlannedPublication(evaluation.newDeadline)}
                  {evaluation.deadlineAdjustedToCongressStart
                    ? ". El plazo se ajustó al inicio del congreso."
                    : ""}
                </Typography>
              )}
              {!evaluation.released &&
                evaluation.newStatus === "NEEDS_REVISION" && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mt: 1 }}
                  >
                    El plazo de corrección se calculará al publicar el dictamen.
                  </Typography>
                )}
              {evaluation.responseSubmittedAt && (
                <Box
                  sx={{
                    borderLeft: 2,
                    borderLeftColor: "#7252A1",
                    ml: 2,
                    mt: 2,
                    pl: 2,
                  }}
                >
                  <Typography sx={{ fontWeight: 600, color: "#7252A1" }}>
                    Respuesta del presentador
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ my: 0.5 }}
                  >
                    Versión {evaluation.responseVersion} ·{" "}
                    {formatPlannedPublication(evaluation.responseSubmittedAt)}
                  </Typography>
                  <Typography
                    sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                  >
                    {evaluation.presenterResponse ||
                      "Se recibió la versión corregida sin una respuesta escrita adicional."}
                  </Typography>
                </Box>
              )}
            </Box>
          ))}
        </Stack>
      )}
    </Paper>
  );
}
