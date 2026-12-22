import { useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  evaluationSchema,
  type EvaluationFormValues,
} from "../schemas/evaluationSchema";
import type {
  CreateEvaluationRequest,
  EvaluationResult,
} from "../types/reviewerEvaluation";

const results: {
  value: EvaluationResult;
  label: string;
  description: string;
}[] = [
  {
    value: "ACCEPTED",
    label: "Aprobado",
    description:
      "El trabajo cumple los requisitos y puede continuar el circuito.",
  },
  {
    value: "NEEDS_REVISION",
    label: "Con observaciones",
    description:
      "Requiere correcciones. El presentador deberá reenviar el trabajo.",
  },
  {
    value: "REJECTED",
    label: "Desaprobado",
    description: "El trabajo no cumple los requisitos.",
  },
];

export default function EvaluationForm({
  version,
  correctionDeadlineDays,
  batch,
  pending,
  onSubmit,
}: {
  version: string;
  correctionDeadlineDays: number;
  batch: boolean;
  pending: boolean;
  onSubmit: (request: CreateEvaluationRequest) => Promise<void>;
}) {
  const form = useForm<EvaluationFormValues>({
    resolver: zodResolver(evaluationSchema),
    defaultValues: { newStatus: "ACCEPTED", feedback: "", correctionDays: "" },
  });
  const result = useWatch({ control: form.control, name: "newStatus" });
  const [confirmation, setConfirmation] =
    useState<CreateEvaluationRequest | null>(null);
  const submitting = useRef(false);
  const confirm = form.handleSubmit((values) => {
    setConfirmation({
      newStatus: values.newStatus,
      feedback: values.feedback,
      expectedVersion: version,
      ...(values.newStatus === "NEEDS_REVISION" && values.correctionDays.trim()
        ? { correctionDays: Number(values.correctionDays) }
        : {}),
    });
  });

  return (
    <Stack component="form" noValidate spacing={2} onSubmit={confirm}>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
        <Typography
          component="h2"
          id="evaluation-result-label"
          sx={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", mb: 2 }}
        >
          Dictamen
        </Typography>
        <FormControl
          fullWidth
          error={!!form.formState.errors.newStatus}
          disabled={pending}
        >
          <Controller
            name="newStatus"
            control={form.control}
            render={({ field }) => (
              <RadioGroup {...field} aria-labelledby="evaluation-result-label">
                {results.map((option) => (
                  <FormControlLabel
                    key={option.value}
                    value={option.value}
                    control={<Radio size="small" />}
                    label={
                      <Box sx={{ py: 1.25 }}>
                        <Typography sx={{ fontWeight: 700 }}>
                          {option.label}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {option.description}
                        </Typography>
                      </Box>
                    }
                    sx={{
                      m: 0,
                      mb: 1,
                      pr: 2,
                      border: 1,
                      borderStyle: result === option.value ? "solid" : "dashed",
                      borderColor:
                        result === option.value ? "primary.main" : "divider",
                      borderRadius: 1.5,
                      bgcolor:
                        result === option.value ? "#F3E1E6" : "transparent",
                    }}
                  />
                ))}
              </RadioGroup>
            )}
          />
          <FormHelperText>
            {form.formState.errors.newStatus?.message}
          </FormHelperText>
        </FormControl>
      </Paper>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
        <TextField
          {...form.register("feedback")}
          label="Devolución para el presentador"
          placeholder="Escribí una devolución clara sobre el título, las palabras clave y el resumen…"
          multiline
          minRows={4}
          fullWidth
          disabled={pending}
          required={result !== "ACCEPTED"}
          error={!!form.formState.errors.feedback}
          helperText={
            form.formState.errors.feedback?.message ??
            "Opcional si el trabajo es aprobado. Obligatoria si queda con observaciones o es desaprobado."
          }
          slotProps={{ htmlInput: { maxLength: 10000 } }}
        />
        {result === "NEEDS_REVISION" && (
          <TextField
            {...form.register("correctionDays")}
            label="Días para corregir (opcional)"
            placeholder={String(correctionDeadlineDays)}
            fullWidth
            sx={{ mt: 3 }}
            disabled={pending}
            error={!!form.formState.errors.correctionDays}
            helperText={
              form.formState.errors.correctionDays?.message ??
              `Si lo dejás vacío, se usarán los ${correctionDeadlineDays} días configurados al publicar. El vencimiento se calcula desde la publicación y se limita al inicio del congreso.`
            }
            slotProps={{ htmlInput: { inputMode: "numeric" } }}
          />
        )}
      </Paper>
      <Box>
        <Button type="submit" variant="contained" disabled={pending}>
          {pending ? "Emitiendo dictamen…" : "Emitir dictamen"}
        </Button>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {batch
            ? "El dictamen quedará pendiente hasta que administración lo publique. Los autores serán notificados al publicarse."
            : "Al emitir el dictamen, se publica y se notifica por email a los autores."}
        </Typography>
      </Box>
      <Dialog
        open={!!confirmation}
        onClose={pending ? undefined : () => setConfirmation(null)}
        aria-labelledby="confirm-evaluation-title"
      >
        <DialogTitle id="confirm-evaluation-title">
          Confirmar dictamen
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            Vas a emitir «
            {
              results.find((option) => option.value === confirmation?.newStatus)
                ?.label
            }
            » para la versión {version}. El dictamen no podrá editarse después
            de enviarlo.
            {batch
              ? " Quedará pendiente de publicación."
              : " Se publicará inmediatamente."}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button disabled={pending} onClick={() => setConfirmation(null)}>
            Volver a revisar
          </Button>
          <Button
            variant="contained"
            disabled={pending}
            onClick={async () => {
              if (!confirmation || submitting.current) return;
              submitting.current = true;
              try {
                await onSubmit(confirmation);
                setConfirmation(null);
              } catch {
                setConfirmation(null);
              } finally {
                submitting.current = false;
              }
            }}
          >
            {pending ? "Emitiendo…" : "Confirmar dictamen"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
