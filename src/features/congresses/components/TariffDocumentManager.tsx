import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import CongressService from "../api/CongressService";
import TariffDocumentViewer from "./TariffDocumentViewer";

export default function TariffDocumentManager({
  code,
  userId,
  initialAvailable,
}: {
  code: string;
  userId: number;
  initialAvailable: boolean;
}) {
  const [available, setAvailable] = useState(initialAvailable);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    error: boolean;
    text: string;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const client = useQueryClient();
  const refresh = async () => {
    await client.invalidateQueries({
      queryKey: ["tariff-document", userId, code],
    });
    await client.invalidateQueries({
      queryKey: ["congress-detail", userId, code],
      refetchType: "none",
    });
  };
  const upload = async (file: File) => {
    if (
      !file.name.toLowerCase().endsWith(".pdf") ||
      file.size === 0 ||
      file.size > 10 * 1024 * 1024
    ) {
      setMessage({
        error: true,
        text: "Seleccioná un PDF de hasta 10 MiB que no esté vacío.",
      });
      return;
    }
    setBusy(true);
    try {
      await CongressService.putTariffDocument(code, file);
      setAvailable(true);
      await refresh();
      setMessage({
        error: false,
        text: "El documento de aranceles se guardó correctamente.",
      });
    } catch {
      setMessage({
        error: true,
        text: "No se pudo guardar el PDF. Verificá el archivo y volvé a intentarlo.",
      });
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await CongressService.deleteTariffDocument(code);
      setAvailable(false);
      setConfirmDelete(false);
      await refresh();
      setMessage({ error: false, text: "El documento de aranceles se quitó." });
    } catch {
      setMessage({
        error: true,
        text: "No se pudo quitar el documento. Intentá nuevamente.",
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Stack spacing={2} sx={{ mt: 2 }}>
      <Typography component="h3" sx={{ fontWeight: 600 }}>
        Documento de aranceles
      </Typography>
      <Typography variant="body2" color="text.secondary">
        PDF opcional con importes según categoría y fecha de pago. Los cambios
        del documento se guardan por separado.
      </Typography>
      {message && (
        <Alert severity={message.error ? "error" : "success"}>
          {message.text}
        </Alert>
      )}
      {available ? (
        <TariffDocumentViewer code={code} userId={userId} />
      ) : (
        <Alert severity="info">
          Este congreso no tiene un documento de aranceles.
        </Alert>
      )}
      <Box sx={{ display: "flex", gap: 1 }}>
        <Button component="label" variant="outlined" disabled={busy}>
          {available ? "Reemplazar PDF" : "Cargar PDF"}
          <input
            hidden
            type="file"
            accept=".pdf,application/pdf"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void upload(file);
            }}
          />
        </Button>
        {available && (
          <Button
            type="button"
            color="error"
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
          >
            Quitar PDF
          </Button>
        )}
      </Box>
      <Dialog
        open={confirmDelete}
        onClose={busy ? undefined : () => setConfirmDelete(false)}
      >
        <DialogTitle>Quitar documento de aranceles</DialogTitle>
        <DialogContent>
          <DialogContentText>
            El documento dejará de estar disponible para los participantes.
            ¿Querés continuar?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setConfirmDelete(false)}>
            Cancelar
          </Button>
          <Button color="error" disabled={busy} onClick={() => void remove()}>
            Quitar
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
