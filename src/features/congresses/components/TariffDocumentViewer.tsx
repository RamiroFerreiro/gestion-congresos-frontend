import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import CongressService from "../api/CongressService";

export default function TariffDocumentViewer({
  code,
  userId,
}: {
  code: string;
  userId: number;
}) {
  const query = useQuery({
    queryKey: ["tariff-document", userId, code],
    queryFn: async ({ signal }) =>
      (await CongressService.getTariffDocument(code, signal)).data,
    retry: false,
    gcTime: 0,
  });
  const attachBlob = useCallback(
    (element: HTMLIFrameElement | HTMLAnchorElement | null) => {
      if (!element || !query.data) return;
      const objectUrl = URL.createObjectURL(query.data);
      if (element instanceof HTMLAnchorElement) element.href = objectUrl;
      else element.src = objectUrl;
      return () => URL.revokeObjectURL(objectUrl);
    },
    [query.data],
  );
  if (query.isPending)
    return (
      <Box role="status">
        <CircularProgress size={20} /> Cargando aranceles…
      </Box>
    );
  if (query.isError)
    if (isAxiosError(query.error) && query.error.response?.status === 404)
      return (
        <Alert severity="info">
          El documento de aranceles no está disponible.
        </Alert>
      );
    else
      return (
        <Alert
          severity="warning"
          action={
            <Button onClick={() => void query.refetch()}>Reintentar</Button>
          }
        >
          No se pudo consultar el documento de aranceles.
        </Alert>
      );
  return (
    <Stack spacing={1.5}>
      <Typography variant="body2">
        Consultá las condiciones y los importes correspondientes a tu categoría
        y fecha de pago.
      </Typography>
      <Box
        component="iframe"
        ref={attachBlob}
        title="Documento de aranceles"
        sx={{
          width: "100%",
          height: 520,
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
        }}
      />
      <Box>
        <Button
          component="a"
          ref={attachBlob}
          download="aranceles.pdf"
          variant="outlined"
        >
          Descargar aranceles
        </Button>
      </Box>
    </Stack>
  );
}
