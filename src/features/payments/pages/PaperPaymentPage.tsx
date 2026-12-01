import { useState } from "react";
import { Link as RouterLink, useLocation, useParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import { useAuth } from "../../auth/context/AuthContext";
import CongressService from "../../congresses/api/CongressService";
import { abstractBookKey } from "../../abstract-book/lib/abstractBookQueries";
import { PaymentService } from "../api/PaymentService";
import { paymentRecordOptions } from "../lib/paymentQueries";
import { getPaymentError } from "../lib/paymentErrors";
import {
  receiptSchema,
  reviewSchema,
  type ReceiptValues,
  type ReviewValues,
} from "../schemas/paymentSchemas";
import PaymentStatusChip from "../components/PaymentStatusChip";
import ReceiptViewer from "../components/ReceiptViewer";
import BankDetailsCard from "../components/BankDetailsCard";

/**
 * Pantalla de gestión y evaluación del comprobante de pago.
 * Ruta: /congresses/:congressCode/payments/:paperCode
 *
 * Comportamiento diferenciado por rol:
 * - Expositor: visualiza el comprobante y puede subir/reemplazar el archivo si es autor principal
 *   y el pago no está APPROVED.
 * - Administrador / Súper Administrador: visualiza el comprobante y puede aprobarlo o rechazarlo
 *   con observaciones (sin sección de carga/reemplazo).
 */
export default function PaperPaymentPage() {
  const { congressCode = "", paperCode = "" } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const client = useQueryClient();
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const form = useForm<ReceiptValues>({ resolver: zodResolver(receiptSchema) });
  const selectedFile = useWatch({ control: form.control, name: "file" });

  const reviewForm = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { status: "APPROVED", observations: "" },
  });
  const reviewStatus = useWatch({ control: reviewForm.control, name: "status" });
  const reviewObservations = useWatch({
    control: reviewForm.control,
    name: "observations",
  });

  // ── Datos principales y participación en el congreso ─────────────────────────
  const options = paymentRecordOptions(user!.userId, congressCode, paperCode);
  const record = useQuery(options);

  const participation = useQuery({
    queryKey: ["congress-participation", user?.userId, congressCode],
    queryFn: async ({ signal }) => {
      try {
        return (await CongressService.getMyParticipation(congressCode, signal))
          .data;
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) return null;
        throw error;
      }
    },
    enabled: Boolean(user && congressCode),
    retry: false,
  });

  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: options.queryKey }),
      client.invalidateQueries({
        queryKey: ["payment-receipt", user!.userId, paperCode],
      }),
      client.invalidateQueries({
        queryKey: ["participant-paper-inbox", user!.userId, congressCode],
      }),
      client.invalidateQueries({
        queryKey: ["accepted-payment-papers", user!.userId, congressCode],
      }),
      client.invalidateQueries({
        queryKey: abstractBookKey(user!.userId, congressCode),
      }),
    ]);
  };

  // ── Mutación de subida (Expositor) ───────────────────────────────────────────
  const upload = useMutation({
    mutationFn: (values: ReceiptValues) =>
      PaymentService.upload(paperCode, values.file),
    onSuccess: async (payment) => {
      client.setQueryData(options.queryKey, (prev) =>
        prev ? { ...prev, payment } : prev,
      );
      form.reset();
      setActionSuccess(
        "Comprobante enviado correctamente. Está pendiente de revisión por la administración.",
      );
      await refresh();
    },
    onError: () => {
      void refresh();
    },
  });

  // ── Mutación de evaluación (Administrador) ───────────────────────────────────
  const reviewMutation = useMutation({
    mutationFn: (values: ReviewValues) =>
      PaymentService.review(paperCode, values),
    onSuccess: async (payment) => {
      client.setQueryData(options.queryKey, (prev) =>
        prev ? { ...prev, payment } : prev,
      );
      reviewForm.reset({ status: "APPROVED", observations: "" });
      setActionSuccess(
        payment.status === "APPROVED"
          ? "Comprobante aprobado correctamente. El pago quedó verificado."
          : "Comprobante rechazado. Se notificaron las observaciones.",
      );
      await refresh();
    },
    onError: () => {
      void refresh();
    },
  });

  // ── Mutación de eliminación (Expositor en PENDING_APPROVAL) ──────────────────
  const deleteMutation = useMutation({
    mutationFn: () => PaymentService.deleteReceipt(paperCode),
    onSuccess: async () => {
      setDeleteConfirmOpen(false);
      form.reset();
      client.removeQueries({
        queryKey: ["payment-receipt", user!.userId, paperCode],
      });
      setActionSuccess(
        "Comprobante eliminado correctamente. Podés subir un nuevo archivo.",
      );
      await refresh();
    },
    onError: () => {
      void refresh();
    },
  });

  // ── Rol y navegación de retorno ──────────────────────────────────────────────
  const participant = participation.data?.active ? participation.data : null;
  const isAdmin =
    user?.superAdmin === true || participant?.role === "ADMINISTRATOR";

  const fromPath = (location.state as { from?: string } | null)?.from;
  const backTo =
    fromPath ??
    (isAdmin
      ? `/congresses/${encodeURIComponent(congressCode)}/payments`
      : `/congresses/${encodeURIComponent(congressCode)}/my-papers`);
  const backLabel = fromPath
    ? "Volver al detalle del trabajo"
    : isAdmin
      ? "Volver a control de pagos"
      : "Volver a mis trabajos";

  // ── Estados de carga / error de la query principal ──────────────────────────
  if (!user || !congressCode || !paperCode) return null;

  if (record.isPending || participation.isPending) {
    return (
      <Box
        role="status"
        sx={{ display: "flex", alignItems: "center", gap: 2, py: 6 }}
      >
        <CircularProgress size={24} />
        <Typography>Consultando el comprobante…</Typography>
      </Box>
    );
  }

  if (record.isError) {
    const is403 =
      isAxiosError(record.error) && record.error.response?.status === 403;
    return (
      <Stack spacing={2}>
        <Button
          component={RouterLink}
          to={backTo}
          startIcon={<ArrowBackIcon />}
          sx={{ alignSelf: "flex-start" }}
        >
          {backLabel}
        </Button>
        <Alert
          severity="error"
          action={
            !is403 && (
              <Button
                color="inherit"
                size="small"
                onClick={() => void record.refetch()}
              >
                Reintentar
              </Button>
            )
          }
        >
          {getPaymentError(record.error)}
        </Alert>
      </Stack>
    );
  }

  // ── Lógica de permisos ───────────────────────────────────────────────────────
  const { paper, payment } = record.data;

  const isMainAuthor = paper.authors.some(
    (a) =>
      a.mainAuthor &&
      a.status === "ACCEPTED" &&
      a.email.toLowerCase() === user.email.toLowerCase(),
  );

  const isCoauthor = paper.authors.some(
    (a) =>
      !a.mainAuthor &&
      a.status === "ACCEPTED" &&
      a.email.toLowerCase() === user.email.toLowerCase(),
  );

  const canUpload =
    !isAdmin &&
    paper.status === "ACCEPTED" &&
    isMainAuthor &&
    payment.status !== "APPROVED";

  const hasFile = payment.status !== null && payment.fileName !== null;
  const isReplacing = hasFile && canUpload;
  const canDelete =
    !isAdmin &&
    isMainAuthor &&
    hasFile &&
    payment.status === "PENDING_APPROVAL";

  const canEvaluate =
    isAdmin &&
    hasFile &&
    (payment.status === "PENDING_APPROVAL" || payment.status === "REJECTED");

  // ── Helpers de formato ───────────────────────────────────────────────────────
  const formatDate = (iso: string | null) => {
    if (!iso) return "—";
    const date = new Date(iso);
    if (isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("es-AR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  };

  const formatAmount = (amount: number | null) => {
    if (amount === null) return "—";
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
    }).format(amount);
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <Stack spacing={3} sx={{ maxWidth: 860, width: "100%", mx: "auto" }}>
      {/* ① Encabezado de navegación */}
      <Box>
        <Button
          component={RouterLink}
          to={backTo}
          startIcon={<ArrowBackIcon />}
          sx={{ mb: 2 }}
        >
          {backLabel}
        </Button>

        {/* ② Título del trabajo */}
        <Typography
          sx={{
            fontFamily: "var(--font-mono)",
            fontSize: "0.78rem",
            color: "text.secondary",
            mb: 0.5,
          }}
        >
          {paper.code}
        </Typography>
        <Typography
          component="h1"
          sx={{
            fontFamily: "var(--font-serif)",
            fontSize: "1.6rem",
            fontWeight: 600,
            lineHeight: 1.3,
          }}
        >
          {paper.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Comprobante de pago
        </Typography>
      </Box>

      {/* Alerta de éxito tras subida o evaluación */}
      {actionSuccess && (
        <Alert severity="success" onClose={() => setActionSuccess(null)}>
          {actionSuccess}
        </Alert>
      )}

      {/* ③ Tarjeta de metadatos + estado */}
      <Paper
        variant="outlined"
        sx={{ p: 3, borderColor: "divider", borderRadius: 1 }}
      >
        <Stack
          direction="row"
          sx={{
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 2,
            mb: 2,
          }}
        >
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1rem" }}>
            Estado del pago
          </Typography>
          <PaymentStatusChip status={payment.status} />
        </Stack>

        <Divider sx={{ mb: 2.5 }} />

        {/* Metadatos en grilla */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
            gap: 2,
          }}
        >
          <Box>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontWeight: 600, mb: 0.25 }}
            >
              Monto abonado
            </Typography>
            <Typography
              variant="body1"
              sx={{ fontFamily: "var(--font-mono)", fontSize: "0.9rem" }}
            >
              {formatAmount(payment.amountPaid)}
            </Typography>
          </Box>

          <Box>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontWeight: 600, mb: 0.25 }}
            >
              Nombre del archivo
            </Typography>
            <Typography
              variant="body1"
              sx={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.82rem",
                overflowWrap: "anywhere",
              }}
            >
              {payment.fileName ?? "—"}
            </Typography>
          </Box>

          <Box>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontWeight: 600, mb: 0.25 }}
            >
              Fecha de subida
            </Typography>
            <Typography variant="body1" sx={{ fontSize: "0.9rem" }}>
              {formatDate(payment.uploadDate)}
            </Typography>
          </Box>

          <Box>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontWeight: 600, mb: 0.25 }}
            >
              Subido por
            </Typography>
            <Typography variant="body1" sx={{ fontSize: "0.9rem" }}>
              {payment.createdBy ?? "—"}
            </Typography>
          </Box>
        </Box>

        {/* Observaciones del administrador */}
        {payment.observations && (
          <Alert
            severity={payment.status === "REJECTED" ? "error" : "info"}
            sx={{ mt: 2.5 }}
          >
            <Typography component="span" sx={{ fontWeight: 700 }}>
              {payment.status === "REJECTED"
                ? "Motivo del rechazo: "
                : "Observaciones del administrador: "}
            </Typography>
            {payment.observations}
          </Alert>
        )}

        {/* Aviso de pago definitivo */}
        {payment.status === "APPROVED" && (
          <Alert severity="success" sx={{ mt: 2.5 }}>
            El pago fue verificado y aprobado. El comprobante y su estado son
            definitivos y no pueden modificarse.
          </Alert>
        )}

        {/* Sin comprobante todavía */}
        {payment.status === null && (
          <Alert severity="info" sx={{ mt: 2.5 }}>
            {isAdmin
              ? "El expositor todavía no ha adjuntado ningún comprobante de pago para este trabajo."
              : "Todavía no se cargó ningún comprobante para este trabajo."}
          </Alert>
        )}

        {/* Acción de eliminar comprobante (solo Expositor en PENDING_APPROVAL) */}
        {canDelete && (
          <Box sx={{ mt: 2.5, display: "flex", justifyContent: "flex-end" }}>
            <Button
              variant="outlined"
              color="error"
              size="small"
              disabled={deleteMutation.isPending || upload.isPending}
              onClick={() => {
                deleteMutation.reset();
                setActionSuccess(null);
                setDeleteConfirmOpen(true);
              }}
            >
              Eliminar comprobante
            </Button>
          </Box>
        )}
      </Paper>

      {/* ④ Datos bancarios y arancel del congreso */}
      <BankDetailsCard userId={user.userId} paperCode={paperCode} />

      {/* ④ Visor del comprobante — solo si existe un archivo */}
      {hasFile && (
        <Paper
          variant="outlined"
          sx={{ p: 3, borderColor: "divider", borderRadius: 1 }}
        >
          <Typography
            component="h2"
            sx={{ fontWeight: 700, fontSize: "1rem", mb: 2 }}
          >
            Comprobante cargado
          </Typography>
          <ReceiptViewer
            userId={user.userId}
            paperCode={paperCode}
            fileName={payment.fileName}
          />
        </Paper>
      )}

      {/* ⑤ Sección de evaluación del administrador */}
      {canEvaluate && (
        <Paper
          variant="outlined"
          sx={{ p: 3, borderColor: "divider", borderRadius: 1 }}
        >
          <Typography
            component="h2"
            sx={{ fontWeight: 700, fontSize: "1rem", mb: 1 }}
          >
            Evaluación del comprobante
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2.5 }}>
            Revisá el archivo adjunto y emití el dictamen correspondiente. Si
            rechazás el comprobante, debés indicar el motivo para que el autor
            pueda corregirlo.
          </Typography>

          <Box
            component="form"
            onSubmit={reviewForm.handleSubmit((values) => {
              setActionSuccess(null);
              reviewMutation.mutate(values);
            })}
            noValidate
          >
            <Stack spacing={2.5}>
              {/* Selector de decisión */}
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <Button
                  type="button"
                  variant={
                    reviewStatus === "APPROVED" ? "contained" : "outlined"
                  }
                  color="success"
                  disabled={reviewMutation.isPending}
                  onClick={() => {
                    reviewForm.setValue("status", "APPROVED", {
                      shouldValidate: true,
                    });
                    reviewForm.clearErrors("observations");
                  }}
                >
                  Aprobar comprobante
                </Button>
                <Button
                  type="button"
                  variant={
                    reviewStatus === "REJECTED" ? "contained" : "outlined"
                  }
                  color="error"
                  disabled={reviewMutation.isPending}
                  onClick={() =>
                    reviewForm.setValue("status", "REJECTED", {
                      shouldValidate: true,
                    })
                  }
                >
                  Rechazar comprobante
                </Button>
              </Stack>

              {/* Campo de observaciones */}
              <TextField
                {...reviewForm.register("observations")}
                label={
                  reviewStatus === "REJECTED"
                    ? "Motivo del rechazo"
                    : "Observaciones (opcional)"
                }
                required={reviewStatus === "REJECTED"}
                fullWidth
                multiline
                minRows={3}
                disabled={reviewMutation.isPending}
                error={Boolean(reviewForm.formState.errors.observations)}
                helperText={
                  reviewForm.formState.errors.observations?.message ??
                  `${(reviewObservations ?? "").length}/255 caracteres`
                }
                slotProps={{ htmlInput: { maxLength: 255 } }}
              />

              {reviewMutation.isError && (
                <Alert severity="error">
                  {getPaymentError(reviewMutation.error)}
                </Alert>
              )}

              <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                <Button
                  type="submit"
                  variant="contained"
                  color={reviewStatus === "REJECTED" ? "error" : "primary"}
                  disabled={reviewMutation.isPending || record.isFetching}
                  startIcon={
                    reviewMutation.isPending ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : undefined
                  }
                >
                  {reviewMutation.isPending
                    ? "Guardando evaluación…"
                    : reviewStatus === "REJECTED"
                      ? "Confirmar rechazo"
                      : "Confirmar aprobación"}
                </Button>
              </Box>
            </Stack>
          </Box>
        </Paper>
      )}

      {/* ⑥ Sección de carga / reemplazo (solo Expositor autor principal) */}
      {canUpload && (
        <Paper
          variant="outlined"
          sx={{ p: 3, borderColor: "divider", borderRadius: 1 }}
        >
          <Typography
            component="h2"
            sx={{ fontWeight: 700, fontSize: "1rem", mb: 1 }}
          >
            {isReplacing ? "Reemplazar comprobante" : "Cargar comprobante"}
          </Typography>

          {isReplacing && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              Al subir un nuevo archivo reemplazarás el comprobante actual y el
              pago volverá a estado <strong>Pendiente de revisión</strong>.
            </Alert>
          )}

          {!isReplacing && (
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              Adjuntá el comprobante de pago en PDF, PNG o JPG. Será revisado
              por la administración del congreso.
            </Typography>
          )}

          <Box
            component="form"
            onSubmit={form.handleSubmit((values) => {
              setActionSuccess(null);
              upload.mutate(values);
            })}
            noValidate
          >
            <Stack spacing={2}>
              {/* Archivo seleccionado */}
              {selectedFile && (
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    flexWrap: "wrap",
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.78rem",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {selectedFile.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    · {Math.ceil(selectedFile.size / 1024)} KB
                  </Typography>
                  <Button
                    size="small"
                    color="inherit"
                    disabled={upload.isPending}
                    onClick={() => {
                      form.reset();
                      upload.reset();
                    }}
                    sx={{ minWidth: "auto", px: 0.75, fontSize: "0.72rem" }}
                  >
                    Quitar
                  </Button>
                </Box>
              )}

              {/* Error de validación del campo file */}
              {form.formState.errors.file && (
                <Typography role="alert" variant="body2" color="error">
                  {form.formState.errors.file.message}
                </Typography>
              )}

              {/* Error de la mutación */}
              {upload.isError && (
                <Alert severity="error">{getPaymentError(upload.error)}</Alert>
              )}

              {/* Fila inferior: Seleccionar archivo (izq) y Subir/Reemplazar (der) */}
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 2,
                  width: "100%",
                  pt: 0.5,
                }}
              >
                <Button
                  component="label"
                  variant="outlined"
                  startIcon={<UploadFileIcon />}
                  disabled={upload.isPending}
                >
                  Seleccionar archivo
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    aria-label="Seleccionar comprobante de pago"
                    hidden
                    onChange={(e) => {
                      upload.reset();
                      setActionSuccess(null);
                      const selected = e.target.files?.[0];
                      if (selected)
                        form.setValue("file", selected, {
                          shouldValidate: true,
                        });
                      e.target.value = "";
                    }}
                  />
                </Button>

                <Button
                  type="submit"
                  variant="contained"
                  disabled={upload.isPending || record.isFetching}
                  startIcon={
                    upload.isPending ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : undefined
                  }
                >
                  {upload.isPending
                    ? "Enviando…"
                    : isReplacing
                      ? "Reemplazar comprobante"
                      : "Subir comprobante"}
                </Button>
              </Box>
            </Stack>
          </Box>
        </Paper>
      )}

      {/* Aviso para coautores (no mainAuthor) cuando el pago no está aprobado */}
      {!isAdmin &&
        isCoauthor &&
        !isMainAuthor &&
        payment.status !== "APPROVED" && (
          <Alert severity="info">
            Solo el autor principal puede cargar o reemplazar el comprobante de
            pago.
          </Alert>
        )}

      {/* Diálogo de confirmación para eliminar comprobante */}
      <Dialog
        open={deleteConfirmOpen}
        onClose={() => {
          if (!deleteMutation.isPending) setDeleteConfirmOpen(false);
        }}
        aria-labelledby="delete-receipt-dialog-title"
      >
        <DialogTitle id="delete-receipt-dialog-title">
          Eliminar comprobante
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            ¿Estás seguro de que deseas eliminar este comprobante? Esta acción
            eliminará el archivo cargado.
          </DialogContentText>
          {deleteMutation.isError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {getPaymentError(deleteMutation.error)}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setDeleteConfirmOpen(false)}
            disabled={deleteMutation.isPending}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={deleteMutation.isPending}
            startIcon={
              deleteMutation.isPending ? (
                <CircularProgress size={16} color="inherit" />
              ) : undefined
            }
            onClick={() => deleteMutation.mutate()}
          >
            {deleteMutation.isPending ? "Eliminando…" : "Confirmar eliminación"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
