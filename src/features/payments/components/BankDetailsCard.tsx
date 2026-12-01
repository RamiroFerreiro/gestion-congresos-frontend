import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import { PaymentService } from "../api/PaymentService";

interface Props {
  userId: number;
  paperCode: string;
}

export default function BankDetailsCard({ userId, paperCode }: Props) {
  const [copiedField, setCopiedField] = useState<"cbuCvu" | "alias" | null>(
    null,
  );

  const bankDetailsQuery = useQuery({
    queryKey: ["paper-bank-details", userId, paperCode],
    queryFn: ({ signal }) => PaymentService.getBankDetails(paperCode, signal),
    retry: false,
  });

  const handleCopy = async (field: "cbuCvu" | "alias", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((current) => (current === field ? null : current));
      }, 2000);
    } catch {
      // Ignorar si el navegador bloquea el portapapeles
    }
  };

  if (bankDetailsQuery.isPending) {
    return (
      <Paper
        variant="outlined"
        sx={{ p: 3, borderColor: "divider", borderRadius: 1 }}
      >
        <Box role="status" sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <CircularProgress size={20} />
          <Typography variant="body2" color="text.secondary">
            Cargando datos bancarios y arancel…
          </Typography>
        </Box>
      </Paper>
    );
  }

  if (bankDetailsQuery.isError) {
    return (
      <Alert severity="info">
        No se pudieron consultar los datos bancarios del congreso en este
        momento.
      </Alert>
    );
  }

  if (!bankDetailsQuery.data) {
    return null;
  }

  const { congressBankDetails: bank, paperTypeDetails: fee } =
    bankDetailsQuery.data;

  const formattedAmount = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: fee.currency || "ARS",
    maximumFractionDigits: 2,
  }).format(fee.amount);

  return (
    <Paper
      variant="outlined"
      sx={{ p: 3, borderColor: "divider", borderRadius: 1 }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        sx={{
          justifyContent: "space-between",
          alignItems: { xs: "flex-start", sm: "center" },
          gap: 1.5,
          mb: 2,
        }}
      >
        <Box>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1rem" }}>
            Datos bancarios y arancel
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Información de transferencia para el tipo de trabajo{" "}
            <Box
              component="span"
              sx={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}
            >
              {fee.paperType}
            </Box>
          </Typography>
        </Box>

        <Box
          sx={{
            bgcolor: "#F3E1E6",
            px: 2,
            py: 1,
            borderRadius: 1,
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", fontWeight: 600 }}
          >
            Monto a abonar ({fee.currency})
          </Typography>
          <Typography
            sx={{
              fontFamily: "var(--font-mono)",
              fontWeight: 700,
              fontSize: "1.05rem",
              color: "primary.main",
            }}
          >
            {fee.currency} {formattedAmount}
          </Typography>
        </Box>
      </Stack>

      <Divider sx={{ mb: 2.5 }} />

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
            Banco
          </Typography>
          <Typography variant="body1" sx={{ fontSize: "0.9rem" }}>
            {bank.bankName}
          </Typography>
        </Box>

        <Box>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ fontWeight: 600, mb: 0.25 }}
          >
            Titular / Entidad
          </Typography>
          <Typography variant="body1" sx={{ fontSize: "0.9rem" }}>
            {bank.accountHolder}
          </Typography>
        </Box>

        <Box>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ fontWeight: 600, mb: 0.25 }}
          >
            CBU / CVU
          </Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <Typography
              variant="body1"
              sx={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.85rem",
                overflowWrap: "anywhere",
              }}
            >
              {bank.cbuCvu}
            </Typography>
            <Button
              size="small"
              variant="outlined"
              startIcon={
                copiedField === "cbuCvu" ? (
                  <CheckIcon fontSize="small" />
                ) : (
                  <ContentCopyIcon fontSize="small" />
                )
              }
              onClick={() => void handleCopy("cbuCvu", bank.cbuCvu)}
              sx={{ minWidth: "auto", py: 0.25, px: 1, fontSize: "0.72rem" }}
            >
              {copiedField === "cbuCvu" ? "Copiado" : "Copiar"}
            </Button>
          </Box>
        </Box>

        <Box>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ fontWeight: 600, mb: 0.25 }}
          >
            Alias
          </Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <Typography
              variant="body1"
              sx={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.85rem",
                overflowWrap: "anywhere",
              }}
            >
              {bank.alias}
            </Typography>
            <Button
              size="small"
              variant="outlined"
              startIcon={
                copiedField === "alias" ? (
                  <CheckIcon fontSize="small" />
                ) : (
                  <ContentCopyIcon fontSize="small" />
                )
              }
              onClick={() => void handleCopy("alias", bank.alias)}
              sx={{ minWidth: "auto", py: 0.25, px: 1, fontSize: "0.72rem" }}
            >
              {copiedField === "alias" ? "Copiado" : "Copiar"}
            </Button>
          </Box>
        </Box>

        <Box>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ fontWeight: 600, mb: 0.25 }}
          >
            CUIT / CUIL
          </Typography>
          <Typography
            variant="body1"
            sx={{ fontFamily: "var(--font-mono)", fontSize: "0.85rem" }}
          >
            {bank.cuitCuil}
          </Typography>
        </Box>
      </Box>
    </Paper>
  );
}
