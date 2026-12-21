import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useState } from "react";
import {
  Link as RouterLink,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { useAuth } from "../../auth/context/AuthContext";
import { ReviewerEvaluationService } from "../api/ReviewerEvaluationService";
import EvaluationForm from "../components/EvaluationForm";
import ReviewContent from "../components/ReviewContent";
import ReviewHistory from "../components/ReviewHistory";
import { formatPlannedPublication, inboxStates } from "../lib/reviewerInbox";
import type { CreateEvaluationRequest } from "../types/reviewerEvaluation";

function reviewError(error: unknown) {
  if (isAxiosError<{ message?: string }>(error)) {
    if (error.response?.status === 401)
      return "Tu sesión venció. Volvé a iniciar sesión.";
    if (error.response?.status === 403)
      return "Ya no tenés acceso a este trabajo. Revisá tu participación, institución y asignaciones en el congreso.";
    if (error.response?.status === 404)
      return "No se encontró el trabajo solicitado.";
    if (error.response?.data?.message) return error.response.data.message;
    if (!error.response)
      return "No pudimos conectar con el servidor. Si estabas emitiendo el dictamen, actualizá la consulta para comprobar si se guardó antes de reintentar.";
  }
  return "No pudimos completar la operación. Actualizá la consulta e intentá nuevamente.";
}

export default function ReviewerEvaluationPage() {
  const { congressCode = "", paperCode = "" } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(() =>
    typeof location.state?.evaluationNotice === "string"
      ? location.state.evaluationNotice
      : null,
  );
  const inboxPath = `/congresses/${encodeURIComponent(congressCode)}/reviewer-inbox`;
  const returnSearch = new URLSearchParams(location.search).get("status");
  const backPath = `${inboxPath}${returnSearch ? `?status=${encodeURIComponent(returnSearch)}` : ""}`;
  const queryKey = [
    "reviewer-evaluation",
    user?.userId,
    congressCode,
    paperCode,
  ];
  const review = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      ReviewerEvaluationService.getReview(congressCode, paperCode, signal),
    enabled: !!user && !!paperCode && !!congressCode,
    retry: false,
    refetchOnWindowFocus: "always",
  });
  const mutation = useMutation({
    mutationFn: (request: CreateEvaluationRequest) =>
      ReviewerEvaluationService.createEvaluation(paperCode, request),
    onSuccess: async (evaluation) => {
      const message = evaluation.released
        ? "El dictamen se emitió y publicó correctamente."
        : "El dictamen se guardó y está pendiente de publicación por administración.";
      setNotice(message);
      navigate(
        `${inboxPath}/${encodeURIComponent(paperCode)}/verdict${location.search}`,
        { replace: true, state: { evaluationNotice: message } },
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({
          queryKey: ["reviewer-inbox", user?.userId, congressCode],
        }),
        queryClient.invalidateQueries({
          queryKey: ["participant-paper-inbox"],
        }),
        queryClient.invalidateQueries({ queryKey: ["paper-evaluations"] }),
        queryClient.invalidateQueries({ queryKey: ["paper-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["presenter-home"] }),
      ]);
    },
    onError: async () => {
      // El servidor puede haber guardado el dictamen aunque se pierda la respuesta.
      await queryClient.invalidateQueries({ queryKey });
      await queryClient.invalidateQueries({
        queryKey: ["reviewer-inbox", user?.userId, congressCode],
      });
    },
    retry: false,
  });

  if (review.isPending)
    return (
      <Box
        role="status"
        sx={{ display: "flex", gap: 2, alignItems: "center", py: 4 }}
      >
        <CircularProgress size={24} />
        <Typography>Cargando trabajo e historial de evaluaciones…</Typography>
      </Box>
    );
  if (review.isError)
    return (
      <Stack spacing={2}>
        <Button
          component={RouterLink}
          to={backPath}
          sx={{ alignSelf: "flex-start" }}
        >
          Volver a la bandeja
        </Button>
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={() => void review.refetch()}>
              Reintentar
            </Button>
          }
        >
          {reviewError(review.error)}
        </Alert>
      </Stack>
    );

  const context = review.data;
  const reevaluation = context.status === "REVISION_PENDING";
  const pendingDecision =
    context.status === "EVALUATION_PENDING" || reevaluation;
  const readOnly = !pendingDecision || !context.canEvaluate;
  const consultVerdict = location.pathname.endsWith("/verdict");
  const showForm = context.canEvaluate && !consultVerdict;
  const title = pendingDecision
    ? reevaluation
      ? "Nueva evaluación"
      : "Evaluación"
    : "Dictamen emitido";
  return (
    <Stack spacing={3} sx={{ maxWidth: 1120, mx: "auto", pb: 4 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Typography
          variant="body2"
          sx={{ fontFamily: "var(--font-mono)", color: "text.secondary" }}
        >
          Evaluador / Pantalla de dictamen
        </Typography>
        <Chip
          label="EVA-02"
          size="small"
          sx={{ color: "primary.main", bgcolor: "#F3E1E6", borderRadius: 1 }}
        />
      </Box>
      <Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {context.congressName}
        </Typography>
        <Typography
          component="h1"
          sx={{
            fontFamily: "var(--font-serif)",
            fontSize: "1.8rem",
            fontWeight: 600,
          }}
        >
          {title} · {context.paperCode}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          {pendingDecision
            ? reevaluation
              ? "El presentador envió una versión corregida. Revisala y emití un nuevo dictamen."
              : "Revisá el contenido del trabajo y emití tu dictamen."
            : "Revisión del dictamen ya emitido para este trabajo."}
        </Typography>
      </Box>
      {notice && (
        <Alert severity="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {mutation.isError && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              disabled={mutation.isPending}
              onClick={() => void review.refetch()}
            >
              Actualizar consulta
            </Button>
          }
        >
          {reviewError(mutation.error)}
        </Alert>
      )}
      <Paper
        variant="outlined"
        sx={{
          p: 3,
          borderRadius: 2,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 2,
        }}
      >
        <Box>
          <Typography sx={{ fontWeight: 700 }}>{context.title}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {context.thematicArea}
          </Typography>
          <Chip
            label={inboxStates[context.status].label}
            size="small"
            variant="outlined"
            sx={{
              mt: 1,
              color: inboxStates[context.status].color,
              borderColor: inboxStates[context.status].color,
              borderStyle: "dashed",
              borderRadius: 1,
            }}
          />
        </Box>
        <Button
          component={RouterLink}
          to={backPath}
          variant="outlined"
          size="small"
          disabled={mutation.isPending}
        >
          Volver a la bandeja
        </Button>
      </Paper>
      <Alert severity="info">
        La identidad de los autores permanece oculta durante la evaluación.
      </Alert>
      {context.evaluationUnavailableReason && (
        <Alert severity="warning">{context.evaluationUnavailableReason}</Alert>
      )}
      {context.evaluationReleaseMode === "BATCH" && (
        <Alert severity="info">
          La publicación de dictámenes es manual. Fecha planificada:{" "}
          {formatPlannedPublication(context.plannedEvaluationReleaseDate) ??
            "sin fecha disponible"}
          . Los autores recibirán la notificación al publicarse.
        </Alert>
      )}
      {consultVerdict && context.canEvaluate && (
        <Alert
          severity="info"
          action={
            <Button
              component={RouterLink}
              to={`${inboxPath}/${encodeURIComponent(paperCode)}/evaluate${location.search}`}
              color="inherit"
            >
              {reevaluation ? "Reevaluar" : "Evaluar"}
            </Button>
          }
        >
          Hay una versión pendiente de evaluación. Desde esta consulta podés
          revisar los dictámenes anteriores.
        </Alert>
      )}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1.1fr 1fr" },
          gap: 3,
          alignItems: "start",
        }}
      >
        {context.content ? (
          <ReviewContent
            content={context.content}
            version={context.contentVersion}
            title={
              pendingDecision
                ? reevaluation
                  ? "Contenido a reevaluar"
                  : "Contenido a evaluar"
                : "Contenido evaluado"
            }
          />
        ) : (
          <Alert severity="info">
            No se guardó una copia del contenido para este dictamen anterior. El
            historial conserva el resultado y la devolución.
          </Alert>
        )}
        <Stack spacing={3}>
          {context.evaluations.length > 0 && (
            <ReviewHistory
              evaluations={context.evaluations}
              readOnly={readOnly || consultVerdict}
            />
          )}
          {showForm && (
            <EvaluationForm
              key={`${paperCode}/${context.currentVersion}`}
              version={context.currentVersion}
              correctionDeadlineDays={context.correctionDeadlineDays}
              batch={context.evaluationReleaseMode === "BATCH"}
              pending={mutation.isPending}
              onSubmit={async (request) => {
                setNotice(null);
                await mutation.mutateAsync(request);
              }}
            />
          )}
          {!showForm && context.evaluations.length === 0 && (
            <Alert severity="info">
              Este trabajo todavía no tiene un dictamen emitido.
            </Alert>
          )}
        </Stack>
      </Box>
    </Stack>
  );
}
