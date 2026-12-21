import { Box, Chip, Paper, Typography } from "@mui/material";
import type { EvaluationContent } from "../types/reviewerEvaluation";

export default function ReviewContent({
  content,
  version,
  title,
}: {
  content: EvaluationContent;
  version: string;
  title: string;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
      <Typography
        component="h2"
        sx={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", mb: 2 }}
      >
        {title} · Versión {version}
      </Typography>
      <Typography variant="body2" sx={{ mb: 0.5 }}>
        Título
      </Typography>
      <Typography sx={{ fontWeight: 600, mb: 2.5 }}>{content.title}</Typography>
      <Typography variant="body2" sx={{ mb: 1 }}>
        Palabras clave
      </Typography>
      <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mb: 2.5 }}>
        {content.keywords.map((keyword) => (
          <Chip
            key={keyword}
            label={keyword}
            size="small"
            sx={{ bgcolor: "#F3E1E6" }}
          />
        ))}
      </Box>
      <Typography variant="body2" sx={{ mb: 1 }}>
        Resumen
      </Typography>
      {/* El backend sanitiza el contenido actual y la copia histórica antes de exponerlos. */}
      <Box
        sx={{
          bgcolor: "#F3EFEE",
          border: 1,
          borderColor: "divider",
          borderRadius: 1.5,
          p: 2,
          lineHeight: 1.8,
          overflowWrap: "anywhere",
          "& > :first-of-type": { mt: 0 },
          "& > :last-child": { mb: 0 },
          "& blockquote": {
            borderLeft: 3,
            borderColor: "primary.main",
            m: 0,
            pl: 2,
          },
        }}
        dangerouslySetInnerHTML={{ __html: content.summary }}
      />
    </Paper>
  );
}
