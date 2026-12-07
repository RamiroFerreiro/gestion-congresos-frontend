import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { EvaluationService } from "../../papers/api/EvaluationService";
import { getCongressError } from "../lib/congressErrors";

export default function EvaluationReleasePanel({
  congressCode,
}: {
  congressCode: string;
}) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const inFlight = useRef(false);
  const client = useQueryClient();
  const release = useMutation({
    mutationFn: () => EvaluationService.releasePending(congressCode),
    retry: false,
    onSuccess: (data) => {
      setOpen(false);
      setResult(data.message);
      void client.invalidateQueries({
        predicate: ({ queryKey }) =>
          [
            "admin-congress-dashboard",
            "congress-detail",
            "reviewer-inbox",
            "participant-paper-inbox",
            "paper-detail",
            "paper-evaluations",
            "presenter-home",
          ].includes(String(queryKey[0])),
      });
    },
  });
  const confirm = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await release.mutateAsync();
    } catch {
      /* The dialog displays the error. */
    } finally {
      inFlight.current = false;
    }
  };
  const close = () => {
    if (!release.isPending) {
      setOpen(false);
      release.reset();
    }
  };

  return (
    <Paper
      component="section"
      variant="outlined"
      sx={{ p: 2.5, borderColor: "divider", borderRadius: 2 }}
    >
      <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
        <Typography
          component="h2"
          sx={{
            fontFamily: "var(--font-serif)",
            fontSize: "1.2rem",
            fontWeight: 600,
          }}
        >
          Publicación de evaluaciones
        </Typography>
        <Typography variant="body2" color="text.secondary">
          La publicación por lote es manual. La fecha planificada es informativa
          y no libera evaluaciones automáticamente.
        </Typography>
        {result && (
          <Alert severity="success" onClose={() => setResult(null)}>
            {result}
          </Alert>
        )}
        <Box>
          <Button
            type="button"
            variant="outlined"
            onClick={() => {
              setResult(null);
              release.reset();
              setOpen(true);
            }}
          >
            Liberar evaluaciones
          </Button>
        </Box>
      </Stack>
      <Dialog
        open={open}
        onClose={close}
        aria-labelledby="release-evaluations-title"
        aria-describedby="release-evaluations-description"
      >
        <DialogTitle id="release-evaluations-title">
          Liberar evaluaciones pendientes
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="release-evaluations-description">
            Se publicarán todas las evaluaciones pendientes de este congreso y
            sus resultados quedarán disponibles para los autores. ¿Querés
            continuar?
          </DialogContentText>
          {release.isError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {getCongressError(release.error)}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={release.isPending} onClick={close}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            disabled={release.isPending}
            onClick={() => void confirm()}
          >
            {release.isPending ? "Liberando…" : "Confirmar liberación"}
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
