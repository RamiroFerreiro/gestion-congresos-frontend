import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import { Controller, useForm, useWatch } from "react-hook-form";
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
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useAuth } from "../../auth/context/AuthContext";
import { PaperSubmissionService } from "../api/PaperSubmissionService";
import PaperSummaryEditor from "../components/PaperSummaryEditor";
import { createPaperSubmissionSchema } from "../schemas/paperSubmissionSchema";
import {
  getSubmissionAvailability,
  type SubmissionAvailability,
} from "../utils/submissionAvailability";
import { acceptedAuthorSnapshot, presenterUpdates } from "../utils/paperPresenters";
import { isPendingCoauthorshipConflict } from "../utils/submissionConflicts";
import type {
  CreatePaperRequest,
  PaperCongressRules,
  PaperDetail,
  PaperEvaluation,
  PaperSubmissionFormValues,
  UpdatePaperRequest,
} from "../types/paperSubmission";

type SubmissionNotice = {
  message: string;
  severity: "success" | "error";
};

type SubmissionMode = "submission" | "correction";

function getLoadError(error: unknown) {
  if (isAxiosError(error)) {
    if (error.response?.status === 404) {
      return "No se encontró el congreso o no tenés una participación activa en él.";
    }
    if (error.response?.status === 401) {
      return "Tu sesión no es válida. Volvé a iniciar sesión para continuar.";
    }
    if (error.response?.status === 403) {
      return "No tenés permisos para crear trabajos en este congreso.";
    }
  }

  return "No se pudo cargar la información necesaria para operar el trabajo.";
}

function getMutationError(error: unknown) {
  if (error instanceof DraftSaveError) return error.message;
  if (isAxiosError<{ message?: string }>(error)) {
    if (error.response?.data?.message) return error.response.data.message;
  }

  return "No se pudo completar la operación. Revisá los datos e intentá nuevamente.";
}

class DraftSaveError extends Error {}

function hasPendingAuthorRequests(error: unknown) {
  return isAxiosError<{ message?: string }>(error) &&
    isPendingCoauthorshipConflict(error.response?.status, error.response?.data?.message);
}

function normalizeKeyword(keyword: string) {
  return keyword.replace(/\s+/gu, " ").trim().toLocaleLowerCase("es-AR");
}

function getCorrectionAvailability(
  congress: PaperCongressRules,
  evaluation: PaperEvaluation | undefined,
  now = new Date(),
): SubmissionAvailability {
  if (!congress.enabled) {
    return {
      isOpen: false,
      message: "El congreso se encuentra deshabilitado para corregir trabajos.",
    };
  }

  if (!evaluation || !evaluation.newDeadline) {
    return {
      isOpen: false,
      message:
        "No hay una evaluación liberada con fecha límite disponible para esta corrección.",
    };
  }

  const deadline = new Date(evaluation.newDeadline);
  if (Number.isNaN(deadline.getTime())) {
    return {
      isOpen: false,
      message: "La fecha límite de corrección no es válida.",
    };
  }

  if (now > deadline) {
    return {
      isOpen: false,
      message: "La fecha límite para reenviar la corrección ya venció.",
    };
  }

  return { isOpen: true, message: null };
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no disponible";

  return new Intl.DateTimeFormat("es-AR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

interface PaperSubmissionFormProps {
  congress: PaperCongressRules;
  responsibleAuthor: {
    fullName: string;
    institution: string | null;
  };
  paper?: PaperDetail;
  mode: SubmissionMode;
  correctionEvaluation?: PaperEvaluation;
  canSave: boolean;
  canSubmit: boolean;
  canRemoveAuthors: boolean;
  isSaving: boolean;
  isRemovingAuthor: boolean;
  onSave: (values: PaperSubmissionFormValues, presenters: string[], order: string[], baseline: string) => Promise<void>;
  onSubmitPaper: (values: PaperSubmissionFormValues, presenters: string[], order: string[], baseline: string) => Promise<void>;
  onRemoveAuthor: (authorUserCode: string) => Promise<void>;
  onTransferAuthor: (authorUserCode: string, baseline: string) => Promise<void>;
}

function getKeywordRule(congress: PaperCongressRules) {
  const min = congress.minKeywords;
  const max = congress.maxKeywords;
  const titleRule = !congress.keywordRepetition ? ", sin repetir el título" : "";

  if (min && max) return `Entre ${min} y ${max}${titleRule}`;
  if (min) return `Mínimo ${min}${titleRule}`;
  if (max) return `Hasta ${max}${titleRule}`;

  return !congress.keywordRepetition
    ? "Sin repetir el título"
    : "Sin límite definido";
}

function CongressRequirements({ congress }: { congress: PaperCongressRules }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        borderColor: "divider",
        borderLeft: 3,
        borderLeftColor: "primary.main",
        borderRadius: 1.5,
        px: 2.75,
        py: 2.25,
      }}
    >
      <Typography
        component="h2"
        sx={{
          fontFamily: "var(--font-serif)",
          fontSize: "1.2rem",
          fontWeight: 600,
        }}
      >
        Requisitos del congreso
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        Estas condiciones fueron definidas por la organización y se validarán al
        enviar el trabajo.
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
          gap: 3,
          mt: 2,
        }}
      >
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            Palabras clave
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.25 }}>
            {getKeywordRule(congress)}
          </Typography>
        </Box>
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            Autores
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.25 }}>
            Hasta {congress.maxNumberOfAuthors} por trabajo
          </Typography>
        </Box>
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            Trabajos por autor principal
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.25 }}>
            {congress.maxPapersPerMainAuthor == null
              ? "Sin límite"
              : `Hasta ${congress.maxPapersPerMainAuthor} en este congreso, incluidos los borradores.`}
          </Typography>
        </Box>
      </Box>
    </Paper>
  );
}

function PaperAuthors({
  maxNumberOfAuthors,
  responsibleAuthor,
  paper,
  canRemoveAuthors,
  showAuthorActions,
  readOnly,
  isBusy,
  selectedPresenters,
  authorOrder,
  onMoveAuthor,
  onTransferAuthor,
  onTogglePresenter,
  onRemoveAuthor,
}: {
  maxNumberOfAuthors: number;
  responsibleAuthor: PaperSubmissionFormProps["responsibleAuthor"];
  paper?: PaperDetail;
  canRemoveAuthors: boolean;
  showAuthorActions: boolean;
  readOnly: boolean;
  isBusy: boolean;
  selectedPresenters: string[];
  authorOrder: string[];
  onMoveAuthor: (userCode: string, direction: -1 | 1) => void;
  onTransferAuthor: (userCode: string, fullName: string) => void;
  onTogglePresenter: (userCode: string, checked: boolean) => void;
  onRemoveAuthor: (authorUserCode: string) => Promise<void>;
}) {
  const acceptedAuthors = paper
    ? [...paper.authors]
        .filter((author) => author.status === "ACCEPTED")
        .sort((first, second) => authorOrder.indexOf(first.userCode) - authorOrder.indexOf(second.userCode))
    : [];
  const authors =
    acceptedAuthors.length > 0
      ? acceptedAuthors
      : [
          {
            userCode: "responsible-author",
            fullName: responsibleAuthor.fullName,
            institution:
              responsibleAuthor.institution || "Institución sin informar",
            mainAuthor: true,
          },
        ];

  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  const previousPositions = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    rowRefs.current.forEach((element, code) => {
      const previous = previousPositions.current.get(code);
      if (previous === undefined) return;
      const offset = previous - element.getBoundingClientRect().top;
      if (offset) element.animate([{ transform: `translateY(${offset}px)` }, { transform: "translateY(0)" }], { duration: 220, easing: "ease-out" });
    });
    previousPositions.current.clear();
  }, [authorOrder]);

  const moveAuthor = (code: string, direction: -1 | 1) => {
    rowRefs.current.forEach((element, key) => previousPositions.current.set(key, element.getBoundingClientRect().top));
    onMoveAuthor(code, direction);
  };

  return (
    <Paper
      variant="outlined"
      sx={{ borderColor: "divider", borderRadius: 2, p: 3 }}
    >
      <Typography
        component="h2"
        sx={{
          fontFamily: "var(--font-serif)",
          fontSize: "1.45rem",
          fontWeight: 600,
        }}
      >
        Autores
        <Box
          component="span"
          sx={{ color: "text.secondary", fontSize: "1.1rem" }}
        >
          {" "}
          — {authors.length} de {maxNumberOfAuthors} autores
        </Box>
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        {readOnly
          ? "Se indican los autores que presentarán el trabajo en el congreso."
          : "Seleccioná al menos un autor que presentará el trabajo en el congreso."}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        {readOnly
          ? "Los autores aceptados se conservan sin cambios durante la corrección del trabajo."
          : paper
            ? "Se muestran los autores aceptados. Los coautores se incorporan mediante solicitudes externas al trabajo."
            : "Al guardar el borrador, figurás como autor responsable. Podrás recibir y gestionar solicitudes de coautoría desde la bandeja de trabajos."}
      </Typography>
      {showAuthorActions && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          Usá las flechas para ordenar los coautores. El responsable permanece primero y el orden se guarda junto con el borrador.
        </Typography>
      )}
      <Stack spacing={1.5} sx={{ mt: 2.25 }}>
        {authors.map((author, index) => (
          <Box
            key={author.userCode}
            ref={(element: HTMLDivElement | null) => {
              if (element) rowRefs.current.set(author.userCode, element);
              else rowRefs.current.delete(author.userCode);
            }}
            sx={{
              display: "grid",
              gridTemplateColumns: showAuthorActions
                ? "minmax(0, 1fr) minmax(0, 1fr) auto 80px 130px 40px"
                : "minmax(0, 1fr) minmax(0, 1fr) auto",
              gap: 2,
              alignItems: "center",
            }}
          >
            <TextField
              label={author.mainAuthor ? "Autor responsable" : "Coautor"}
              value={author.fullName}
              fullWidth
              slotProps={{ input: { readOnly: true } }}
            />
            <TextField
              label="Institución"
              value={author.institution || "Institución sin informar"}
              fullWidth
              slotProps={{ input: { readOnly: true } }}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={
                    !paper || selectedPresenters.includes(author.userCode)
                  }
                  disabled={!paper || readOnly || !canRemoveAuthors || isBusy}
                  onChange={(_, checked) =>
                    onTogglePresenter(author.userCode, checked)
                  }
                  slotProps={{
                    input: {
                      "aria-label": `${author.fullName} presentará el trabajo`,
                    },
                  }}
                />
              }
              label="Presentará el trabajo"
            />
            {showAuthorActions && (
              <Box sx={{ display: "flex" }}>
                {!author.mainAuthor && (
                  <>
                    <IconButton aria-label={`Subir a ${author.fullName}`} disabled={!canRemoveAuthors || isBusy || index <= 1} onClick={() => moveAuthor(author.userCode, -1)}><ArrowUpwardIcon /></IconButton>
                    <IconButton aria-label={`Bajar a ${author.fullName}`} disabled={!canRemoveAuthors || isBusy || index === authors.length - 1} onClick={() => moveAuthor(author.userCode, 1)}><ArrowDownwardIcon /></IconButton>
                  </>
                )}
              </Box>
            )}
            {showAuthorActions && (
              <Box>
                {!author.mainAuthor && (
                  <Button size="small" disabled={!canRemoveAuthors || isBusy} onClick={() => onTransferAuthor(author.userCode, author.fullName)}>
                    Hacer responsable
                  </Button>
                )}
              </Box>
            )}
            {!author.mainAuthor && paper && showAuthorActions && (
              <Button
                aria-label={`Quitar a ${author.fullName} del trabajo`}
                color="error"
                disabled={!canRemoveAuthors || isBusy}
                onClick={() => void onRemoveAuthor(author.userCode)}
                sx={{ minWidth: 40, px: 1, fontSize: "1.5rem" }}
              >
                ×
              </Button>
            )}
            {author.mainAuthor && showAuthorActions && (
              <Box aria-hidden="true" sx={{ width: 40 }} />
            )}
          </Box>
        ))}
      </Stack>
    </Paper>
  );
}

function CorrectionReview({ evaluation }: { evaluation: PaperEvaluation }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        borderColor: "#B78422",
        borderLeft: 3,
        borderRadius: 1.5,
        p: 2.75,
      }}
    >
      <Typography
        component="h2"
        sx={{
          fontFamily: "var(--font-serif)",
          fontSize: "1.2rem",
          fontWeight: 600,
        }}
      >
        Observación a corregir
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        Evaluación de la versión {evaluation.evaluatedVersion} ·{" "}
        {formatDateTime(evaluation.evaluationDate)}
        {evaluation.evaluatorFullName
          ? ` · ${evaluation.evaluatorFullName}`
          : ""}
      </Typography>
      <Box
        sx={{
          bgcolor: "#F3EFEE",
          border: 1,
          borderColor: "divider",
          borderRadius: 1.5,
          mt: 1.75,
          px: 2,
          py: 1.5,
        }}
      >
        <Typography sx={{ whiteSpace: "pre-wrap", lineHeight: 1.65 }}>
          {evaluation.feedback}
        </Typography>
      </Box>
      {evaluation.newDeadline && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.25 }}>
          Fecha límite para corregir: {formatDateTime(evaluation.newDeadline)}
          {evaluation.deadlineAdjustedToCongressStart && " · El plazo se ajustó al inicio del congreso."}
        </Typography>
      )}
    </Paper>
  );
}

function PaperSubmissionForm({
  congress,
  responsibleAuthor,
  paper,
  mode,
  correctionEvaluation,
  canSave,
  canSubmit,
  canRemoveAuthors,
  isSaving,
  isRemovingAuthor,
  onSave,
  onSubmitPaper,
  onRemoveAuthor,
  onTransferAuthor,
}: PaperSubmissionFormProps) {
  const [pendingKeyword, setPendingKeyword] = useState("");
  const [pendingConfirmation, setPendingConfirmation] = useState<{
    values: PaperSubmissionFormValues;
    presenters: string[];
    order: string[];
    baseline: string;
  } | null>(null);
  const confirmingSubmission = useRef(false);
  const [transferTarget, setTransferTarget] = useState<{ userCode: string; fullName: string } | null>(null);
  const [transferWarning, setTransferWarning] = useState(false);
  const authorBaseline = useRef(paper ? acceptedAuthorSnapshot(paper.authors) : "");
  const [selectedOrder, setSelectedOrder] = useState<string[]>(() =>
    paper?.authors.filter((author) => author.status === "ACCEPTED")
      .sort((a, b) => a.authorOrder - b.authorOrder).map((author) => author.userCode) ?? [],
  );
  const [selectedPresenters, setSelectedPresenters] = useState<string[]>(() =>
    paper?.authors
      .filter((author) => author.status === "ACCEPTED" && author.presentator)
      .map((author) => author.userCode) ?? [],
  );
  const form = useForm<PaperSubmissionFormValues>({
    resolver: zodResolver(createPaperSubmissionSchema(congress)),
    defaultValues: {
      title: "",
      thematicArea: "",
      keywords: [],
      summary: "",
      correctionResponse: "",
    },
  });
  // RHF needs a dirty-fields subscription to preserve edits during refetches.
  const { dirtyFields } = form.formState;
  void dirtyFields;

  useEffect(() => {
    if (!paper) return;

    form.reset({
      title: paper.title,
      thematicArea: paper.thematicArea,
      keywords: paper.keywords,
      summary: paper.summary,
      correctionResponse: paper.correctionResponse ?? "",
    }, { keepDirtyValues: true });
  }, [form, paper]);

  const keywords = useWatch({ control: form.control, name: "keywords" });
  const addPendingKeyword = () => {
    const keyword = pendingKeyword.replace(/\s+/gu, " ").trim();
    if (!keyword) {
      setPendingKeyword("");
      return true;
    }
    const current = form.getValues("keywords");
    if (current.some((item) => normalizeKeyword(item) === normalizeKeyword(keyword))) {
      form.setError("keywords", { message: "No repitas palabras clave." });
      return false;
    }
    if (current.length >= congress.maxKeywords) {
      form.setError("keywords", {
        message: `El congreso permite hasta ${congress.maxKeywords} palabras clave.`,
      });
      return false;
    }
    form.setValue("keywords", [...current, keyword], {
      shouldDirty: true,
      shouldValidate: true,
    });
    setPendingKeyword("");
    return true;
  };

  const submitWithPendingKeyword = (submit: (values: PaperSubmissionFormValues) => Promise<void>) => {
    if (!addPendingKeyword()) return;
    void form.handleSubmit(submit)();
  };

  const handleSubmitPaper = async (values: PaperSubmissionFormValues) => {
    const strictValidation = createPaperSubmissionSchema(congress, {
      enforceMinimumKeywords: true,
    }).safeParse(values);

    if (!strictValidation.success) {
      for (const issue of strictValidation.error.issues) {
        const field = issue.path[0];
        if (
          field === "title" ||
          field === "thematicArea" ||
          field === "keywords" ||
          field === "summary"
        ) {
          form.setError(field, { message: issue.message });
        }
      }
      return;
    }

    setPendingConfirmation({
      values,
      presenters: activePresenters,
      order: activeOrder,
      baseline: authorBaseline.current,
    });
  };
  const isBusy = isSaving || isRemovingAuthor;
  const isCorrection = mode === "correction";
  const acceptedCodes = new Set(
    paper?.authors
      .filter((author) => author.status === "ACCEPTED")
      .map((author) => author.userCode) ?? [],
  );
  const activePresenters = selectedPresenters.filter((code) =>
    acceptedCodes.has(code),
  );
  const activeOrder = [
    ...selectedOrder.filter((code) => acceptedCodes.has(code)),
    ...[...acceptedCodes].filter((code) => !selectedOrder.includes(code)),
  ];
  useEffect(() => {
    if (!paper) return;
    const accepted = paper.authors.filter((author) => author.status === "ACCEPTED").sort((a, b) => a.authorOrder - b.authorOrder);
    const codes = new Set(accepted.map((author) => author.userCode));
    const order = [...selectedOrder.filter((code) => codes.has(code)), ...[...codes].filter((code) => !selectedOrder.includes(code))];
    if (accepted.every((author, index) => order[index] === author.userCode && selectedPresenters.includes(author.userCode) === author.presentator) && accepted.length === order.length) {
      authorBaseline.current = acceptedAuthorSnapshot(paper.authors);
    }
  }, [paper, selectedOrder, selectedPresenters]);
  const selectionEmpty = !!paper && activePresenters.length === 0;
  const cancelPath = paper
    ? `/congresses/${encodeURIComponent(paper.congressCode)}/papers/${encodeURIComponent(paper.code)}`
    : "/my-congresses";

  return (
    <Stack
      component="form"
      noValidate
      spacing={3}
      onSubmit={(event) => event.preventDefault()}
    >
      <Box>
        <Typography
          variant="body2"
          sx={{
            color: "text.secondary",
            fontFamily: "var(--font-mono)",
            letterSpacing: "0.04em",
            mb: 0.75,
          }}
        >
          {congress.name}
        </Typography>
        <Typography
          component="h1"
          sx={{
            fontFamily: "var(--font-serif)",
            fontSize: "2rem",
            fontWeight: 600,
          }}
        >
          {isCorrection
            ? "Corrección del trabajo"
            : "Envío de trabajo científico"}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          {isCorrection
            ? "Actualizá la versión solicitada antes de la fecha límite de corrección."
            : "Completá la información que será evaluada por el congreso."}
        </Typography>
      </Box>

      {isCorrection && correctionEvaluation && (
        <CorrectionReview evaluation={correctionEvaluation} />
      )}

      <CongressRequirements congress={congress} />

      <Paper
        variant="outlined"
        sx={{ borderColor: "divider", borderRadius: 2, p: 3 }}
      >
        <Stack spacing={2.5}>
          <Typography
            component="h2"
            sx={{ fontFamily: "var(--font-serif)", fontSize: "1.45rem" }}
          >
            Datos del trabajo
          </Typography>
          <TextField
            {...form.register("title")}
            label="Título del trabajo"
            placeholder="Ej.: Efecto del envasado activo en frutas mínimamente procesadas"
            required
            fullWidth
            disabled={!canSave || isBusy}
            error={!!form.formState.errors.title}
            helperText={form.formState.errors.title?.message}
          />
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
              gap: 2,
            }}
          >
            <Controller
              control={form.control}
              name="thematicArea"
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  select
                  label="Área temática"
                  required
                  fullWidth
                  disabled={!canSave || isBusy}
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                >
                  {congress.thematicAreas.map((area) => (
                    <MenuItem key={area} value={area}>
                      {area}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            <Box>
              <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                <TextField
                  value={pendingKeyword}
                  onChange={(event) => {
                    setPendingKeyword(event.target.value);
                    form.clearErrors("keywords");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      addPendingKeyword();
                    }
                  }}
                  label="Palabras clave"
                  placeholder="Escribí una palabra clave"
                  required
                  fullWidth
                  disabled={!canSave || isBusy}
                  error={!!form.formState.errors.keywords}
                  helperText={
                    form.formState.errors.keywords?.message ||
                    `Agregá cada palabra con Enter o con el botón. ${getKeywordRule(congress)}.`
                  }
                />
                <Button
                  type="button"
                  variant="outlined"
                  disabled={!canSave || isBusy || !pendingKeyword.trim()}
                  onClick={addPendingKeyword}
                >
                  Agregar
                </Button>
              </Box>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
                {keywords.map((keyword, index) => (
                  <Chip
                    key={`${keyword}-${index}`}
                    label={keyword}
                    size="small"
                    disabled={!canSave || isBusy}
                    onDelete={() =>
                      form.setValue(
                        "keywords",
                        form.getValues("keywords").filter((_, itemIndex) => itemIndex !== index),
                        { shouldDirty: true, shouldValidate: true },
                      )
                    }
                    sx={{ bgcolor: "#F3E1E6", color: "text.primary", fontWeight: 600 }}
                  />
                ))}
              </Box>
            </Box>
          </Box>
        </Stack>
      </Paper>

      <PaperAuthors
        maxNumberOfAuthors={congress.maxNumberOfAuthors}
        responsibleAuthor={responsibleAuthor}
        paper={paper}
        canRemoveAuthors={canRemoveAuthors}
        showAuthorActions={!!paper && !isCorrection && paper.status === "NOT_SUBMITTED" && canRemoveAuthors}
        readOnly={isCorrection}
        isBusy={isBusy}
        selectedPresenters={activePresenters}
        authorOrder={activeOrder}
        onTransferAuthor={(userCode, fullName) => {
          if (!paper) return;
          const values = form.getValues();
          const authors = paper.authors.filter((author) => author.status === "ACCEPTED");
          const hasChanges = values.title !== paper.title || values.thematicArea !== paper.thematicArea || values.summary !== paper.summary || JSON.stringify(values.keywords) !== JSON.stringify(paper.keywords) || !!pendingKeyword.trim() || authors.some((author) => activePresenters.includes(author.userCode) !== author.presentator || activeOrder.indexOf(author.userCode) + 1 !== author.authorOrder) || acceptedAuthorSnapshot(paper.authors) !== authorBaseline.current;
          if (hasChanges) {
            setTransferWarning(true);
            return;
          }
          setTransferWarning(false);
          setTransferTarget({ userCode, fullName });
        }}
        onMoveAuthor={(code, direction) => {
          const index = activeOrder.indexOf(code);
          const target = index + direction;
          if (index <= 0 || target <= 0 || target >= activeOrder.length) return;
          const next = [...activeOrder];
          [next[index], next[target]] = [next[target], next[index]];
          setSelectedOrder(next);
        }}
        onTogglePresenter={(userCode, checked) =>
          setSelectedPresenters((current) =>
            checked
              ? [...current, userCode]
              : current.filter((code) => code !== userCode),
          )
        }
        onRemoveAuthor={onRemoveAuthor}
      />
      {transferWarning && (
        <Alert severity="warning" onClose={() => setTransferWarning(false)}>
          Guardá los cambios pendientes del trabajo, incluidos el orden y los presentadores, antes de transferir la responsabilidad.
        </Alert>
      )}
      <Dialog open={!!transferTarget} onClose={isBusy ? undefined : () => setTransferTarget(null)} aria-labelledby="transfer-author-title" aria-describedby="transfer-author-description">
        <DialogTitle id="transfer-author-title">Transferir responsabilidad</DialogTitle>
        <DialogContent>
          <DialogContentText id="transfer-author-description">
            ¿Querés que {transferTarget?.fullName} sea el nuevo autor responsable? Seguirás siendo coautor, pero dejarás de poder editar y enviar este borrador.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button disabled={isBusy} onClick={() => setTransferTarget(null)}>Cancelar</Button>
          <Button variant="contained" disabled={isBusy || !canRemoveAuthors} onClick={() => {
            if (transferTarget) void onTransferAuthor(transferTarget.userCode, authorBaseline.current).then(() => setTransferTarget(null));
          }}>Transferir responsabilidad</Button>
        </DialogActions>
      </Dialog>
      {!isCorrection && selectionEmpty && (
        <Alert severity="error">Seleccioná al menos un presentador.</Alert>
      )}
      <Dialog
        open={!!pendingConfirmation}
        onClose={isBusy ? undefined : () => setPendingConfirmation(null)}
        aria-labelledby="confirm-submission-title"
        aria-describedby="confirm-submission-description"
      >
        <DialogTitle id="confirm-submission-title">
          {isCorrection ? "Confirmar reenvío" : "Confirmar envío"}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="confirm-submission-description">
            {isCorrection
              ? "La versión corregida se enviará a evaluación y no podrás modificarla, salvo que se soliciten nuevas correcciones. ¿Querés continuar?"
              : "El trabajo se enviará a evaluación y no podrás modificarlo, salvo que se soliciten correcciones. ¿Querés continuar?"}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button disabled={isBusy} onClick={() => setPendingConfirmation(null)}>
            Volver al trabajo
          </Button>
          <Button
            variant="contained"
            disabled={isBusy || !canSubmit}
            onClick={() => {
              if (!pendingConfirmation || confirmingSubmission.current) return;
              confirmingSubmission.current = true;
              const { values, presenters, order, baseline } = pendingConfirmation;
              setPendingConfirmation(null);
              void onSubmitPaper(values, presenters, order, baseline).finally(() => {
                confirmingSubmission.current = false;
              });
            }}
          >
            {isCorrection ? "Reenviar a evaluación" : "Enviar a evaluación"}
          </Button>
        </DialogActions>
      </Dialog>

      <Paper
        variant="outlined"
        sx={{ borderColor: "divider", borderRadius: 2, p: 3 }}
      >
        <Typography
          component="h2"
          sx={{
            fontFamily: "var(--font-serif)",
            fontSize: "1.45rem",
            fontWeight: 600,
          }}
        >
          Resumen
        </Typography>
        <Box sx={{ mt: 2 }}>
          <Controller
            control={form.control}
            name="summary"
            render={({ field, fieldState }) => (
              <PaperSummaryEditor
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                disabled={!canSave || isBusy}
              />
            )}
          />
        </Box>
      </Paper>

      {isCorrection && (
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
          <TextField
            {...form.register("correctionResponse")}
            label="Respuesta al evaluador (opcional)"
            placeholder="Explicá qué corregiste en esta versión. Evitá incluir nombres u otros datos que identifiquen a los autores."
            multiline
            minRows={3}
            fullWidth
            disabled={!canSave || isBusy}
            error={!!form.formState.errors.correctionResponse}
            helperText={form.formState.errors.correctionResponse?.message ?? "La respuesta se guarda con los cambios y se comparte con el evaluador al reenviar la versión corregida."}
            slotProps={{ htmlInput: { maxLength: 10000 } }}
          />
        </Paper>
      )}
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        <Button
          variant="contained"
          disabled={
            !canSubmit || isBusy || (!isCorrection && selectionEmpty)
          }
          onClick={() => submitWithPendingKeyword(handleSubmitPaper)}
        >
          {isCorrection ? "Reenviar versión corregida" : "Enviar trabajo"}
        </Button>
        <Button
          variant="outlined"
          disabled={
            !canSave || isBusy || (!isCorrection && selectionEmpty)
          }
          onClick={() => submitWithPendingKeyword((values) => onSave(values, activePresenters, activeOrder, authorBaseline.current))}
        >
          {isCorrection ? "Guardar cambios" : "Guardar borrador"}
        </Button>
        <Button component={RouterLink} to={cancelPath} color="inherit">
          Cancelar
        </Button>
      </Box>
    </Stack>
  );
}

export default function PaperSubmissionPage() {
  const { congressCode = "", paperCode } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isCorrection = !!paperCode && location.pathname.endsWith("/correction");
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<SubmissionNotice | null>(null);
  const [isPersistingDraft, setIsPersistingDraft] = useState(false);
  const [authorToRemove, setAuthorToRemove] = useState<{
    userCode: string;
    fullName: string;
  } | null>(null);
  const [isRedirectingAfterSubmission, setIsRedirectingAfterSubmission] =
    useState(false);
  const submissionRedirectTimeout = useRef<number | null>(null);
  const [pendingSubmissionCode, setPendingSubmissionCode] = useState<
    string | null
  >(null);
  const routeNotice = location.state?.paperSubmissionNotice as
    SubmissionNotice | undefined;
  const routePendingSubmissionCode = location.state
    ?.paperSubmissionPendingCode as string | undefined;
  const paperQueryKey = ["paper-submission-paper", user?.userId, paperCode];
  const congress = useQuery({
    queryKey: ["paper-submission-congress", user?.userId, congressCode],
    queryFn: ({ signal }) =>
      PaperSubmissionService.getCongressRules(congressCode, signal),
    enabled: !!user && !!congressCode,
    retry: false,
  });
  const paper = useQuery({
    queryKey: paperQueryKey,
    queryFn: ({ signal }) =>
      PaperSubmissionService.getPaper(paperCode!, signal),
    enabled: !!user && !!paperCode,
    retry: false,
  });
  const correctionEvaluations = useQuery({
    queryKey: ["paper-correction-evaluations", user?.userId, paperCode],
    queryFn: ({ signal }) =>
      PaperSubmissionService.getEvaluations(paperCode!, signal),
    enabled:
      !!user &&
      !!paperCode &&
      isCorrection &&
      paper.isSuccess &&
      paper.data?.congressCode === congressCode,
    retry: false,
  });
  const participation = useQuery({
    queryKey: ["paper-submission-participation", user?.userId, congressCode],
    queryFn: ({ signal }) =>
      PaperSubmissionService.getMyParticipation(congressCode, signal),
    enabled: !!user && !!congressCode,
    retry: false,
  });
  const createPaper = useMutation({
    mutationFn: (payload: CreatePaperRequest) =>
      PaperSubmissionService.createPaper(payload),
  });
  const updatePaper = useMutation({
    mutationFn: ({
      paperCode: code,
      payload,
    }: {
      paperCode: string;
      payload: UpdatePaperRequest;
    }) => PaperSubmissionService.updatePaper(code, payload),
  });
  const removeAuthor = useMutation({
    mutationFn: ({
      paperCode: code,
      authorUserCode,
    }: {
      paperCode: string;
      authorUserCode: string;
    }) => PaperSubmissionService.removeAuthor(code, authorUserCode),
  });
  const transferAuthor = useMutation({
    mutationFn: ({ paperCode: code, authorUserCode }: { paperCode: string; authorUserCode: string }) =>
      PaperSubmissionService.transferMainAuthor(code, authorUserCode),
  });
  const submitPaper = useMutation({
    mutationFn: ({
      paperCode: code,
      confirmDiscardPendingRequests = false,
    }: {
      paperCode: string;
      confirmDiscardPendingRequests?: boolean;
    }) =>
      PaperSubmissionService.submitPaper(code, confirmDiscardPendingRequests),
  });

  useEffect(
    () => () => {
      if (submissionRedirectTimeout.current !== null) {
        window.clearTimeout(submissionRedirectTimeout.current);
      }
    },
    [],
  );

  if (!user) return null;

  if (
    congress.isPending ||
    participation.isPending ||
    (!!paperCode && paper.isPending) ||
    (isCorrection && correctionEvaluations.isPending)
  ) {
    return (
      <Box
        role="status"
        sx={{ display: "flex", alignItems: "center", gap: 2, py: 4 }}
      >
        <CircularProgress size={24} />
        <Typography>Cargando información del congreso…</Typography>
      </Box>
    );
  }

  if (
    congress.isError ||
    participation.isError ||
    (!!paperCode && paper.isError) ||
    (isCorrection && correctionEvaluations.isError)
  ) {
    return (
      <Stack spacing={2}>
        <Button
          component={RouterLink}
          to="/my-congresses"
          sx={{ alignSelf: "flex-start" }}
        >
          Volver a mis congresos
        </Button>
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              onClick={() => {
                void congress.refetch();
                void participation.refetch();
                void paper.refetch();
                void correctionEvaluations.refetch();
              }}
            >
              Reintentar
            </Button>
          }
        >
          {getLoadError(
            congress.error ??
              participation.error ??
              paper.error ??
              correctionEvaluations.error,
          )}
        </Alert>
      </Stack>
    );
  }

  const participant = participation.data;
  const canAccessSubmission =
    participant.active &&
    !!participant.institution?.trim() &&
    (participant.role === "LISTENER" || participant.role === "EXPOSITOR");

  if (!canAccessSubmission) {
    return (
      <Stack spacing={2}>
        <Button
          component={RouterLink}
          to="/my-congresses"
          sx={{ alignSelf: "flex-start" }}
        >
          Volver a mis congresos
        </Button>
        <Alert severity="warning">
          Para crear un trabajo necesitás una participación activa como LISTENER
          o EXPOSITOR y una institución informada en este congreso.
        </Alert>
      </Stack>
    );
  }

  if (paper.data && paper.data.congressCode !== congressCode) {
    return (
      <Alert severity="error">
        El trabajo no pertenece al congreso seleccionado.
      </Alert>
    );
  }

  const isResponsible =
    !paper.data ||
    paper.data.authors.some(
      (author) =>
        author.mainAuthor && author.userCode === participant.user.code,
    );
  const latestCorrectionEvaluation = correctionEvaluations.data?.find(
    (evaluation) => evaluation.newStatus === "NEEDS_REVISION",
  );
  const canEditPaper =
    (!isCorrection && !paper.data) ||
    (!isCorrection &&
      paper.data?.status === "NOT_SUBMITTED" &&
      isResponsible) ||
    (isCorrection && paper.data?.status === "NEEDS_REVISION" && isResponsible);
  const submissionAvailability = isCorrection
    ? getCorrectionAvailability(congress.data, latestCorrectionEvaluation)
    : getSubmissionAvailability(congress.data);
  const acceptedAuthorCount = paper.data
    ? paper.data.authors.filter((author) => author.status === "ACCEPTED").length
    : 1;
  const exceedsAuthorLimit =
    acceptedAuthorCount > congress.data.maxNumberOfAuthors;
  const canSave = canEditPaper && submissionAvailability.isOpen;
  const canSubmit = canSave && !exceedsAuthorLimit;
  const canRemoveAuthors = canSave && !isCorrection;
  const isBusy =
    isPersistingDraft ||
    createPaper.isPending ||
    updatePaper.isPending ||
    removeAuthor.isPending ||
    transferAuthor.isPending ||
    submitPaper.isPending ||
    isRedirectingAfterSubmission;
  const displayedNotice = notice ?? routeNotice;
  const displayedPendingSubmissionCode =
    pendingSubmissionCode ?? routePendingSubmissionCode;
  const editPath = (newPaperCode: string) =>
    `/congresses/${encodeURIComponent(congressCode)}/papers/${encodeURIComponent(newPaperCode)}/edit`;
  const detailPath = (currentPaperCode: string) =>
    `/congresses/${encodeURIComponent(congressCode)}/papers/${encodeURIComponent(currentPaperCode)}`;
  const inboxPath = `/congresses/${encodeURIComponent(congressCode)}/my-papers`;
  const refreshPaper = async () => {
    await queryClient.invalidateQueries({ queryKey: paperQueryKey });
    await paper.refetch();
  };
  const clearRoutePendingSubmission = () => {
    if (!routePendingSubmissionCode) return;
    navigate(location.pathname, {
      replace: true,
      state: routeNotice ? { paperSubmissionNotice: routeNotice } : null,
    });
  };
  const closeNotice = () => {
    setNotice(null);
    if (routeNotice) {
      navigate(location.pathname, {
        replace: true,
        state: routePendingSubmissionCode
          ? { paperSubmissionPendingCode: routePendingSubmissionCode }
          : null,
      });
    }
  };
  const buildCreatePayload = (
    values: PaperSubmissionFormValues,
  ): CreatePaperRequest => ({
    title: values.title.trim(),
    thematicArea: values.thematicArea,
    summary: values.summary,
    keywords: values.keywords,
    congressCode,
    authorUserCodes: [participant.user.code],
  });
  const moveToCreatedPaper = (
    createdPaper: PaperDetail,
    nextNotice: SubmissionNotice,
  ) => {
    navigate(editPath(createdPaper.code), {
      replace: true,
      state: { paperSubmissionNotice: nextNotice },
    });
  };
  const redirectToInboxAfterSubmission = () => {
    setNotice({
      message: "El trabajo se envió a evaluación correctamente.",
      severity: "success",
    });
    setIsRedirectingAfterSubmission(true);
    void queryClient.invalidateQueries({
      queryKey: ["participant-paper-inbox", user.userId, congressCode],
    });

    if (submissionRedirectTimeout.current !== null) {
      window.clearTimeout(submissionRedirectTimeout.current);
    }

    submissionRedirectTimeout.current = window.setTimeout(() => {
      navigate(inboxPath, { replace: true });
    }, 3500);
  };
  const persistExistingDraft = async (
    values: PaperSubmissionFormValues,
    presenters: string[],
    order: string[],
    baseline: string,
  ) => {
    if (!paper.data) return;

    const currentPaper = paper.data;

    let mutationStarted = false;
    try {
      if (!isCorrection) {
        const latestPaper = await PaperSubmissionService.getPaper(currentPaper.code);
        if (acceptedAuthorSnapshot(latestPaper.authors) !== baseline || acceptedAuthorSnapshot(latestPaper.authors) !== acceptedAuthorSnapshot(currentPaper.authors)) {
          throw new DraftSaveError(
            "Los autores o presentadores cambiaron. Revisá la lista actualizada y tu selección antes de volver a guardar.",
          );
        }
        const authors = currentPaper.authors.filter(
          (author) => author.status === "ACCEPTED",
        );
        const selectionChanged = authors.some(
          (author) => author.presentator !== presenters.includes(author.userCode),
        );
        const orderChanged = authors.some((author) => order.indexOf(author.userCode) + 1 !== author.authorOrder);
        if (selectionChanged || orderChanged) {
          mutationStarted = true;
          await PaperSubmissionService.updateAuthors(
            currentPaper.code,
            presenterUpdates(authors, presenters, order),
          );
        }
      }
      mutationStarted = true;
      await updatePaper.mutateAsync({
        paperCode: currentPaper.code,
        payload: {
          title: values.title.trim(),
          thematicArea: values.thematicArea,
          summary: values.summary,
          ...(isCorrection ? { correctionResponse: values.correctionResponse ?? "" } : {}),
        },
      });
      await PaperSubmissionService.replaceKeywords(currentPaper.code, values.keywords);
    } catch (error) {
      if (error instanceof DraftSaveError) throw error;
      const reason = isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message || "No se pudo guardar el borrador."
        : "No se pudo guardar el borrador.";
      throw new DraftSaveError(
        mutationStarted
          ? `${reason} Algunos cambios podrían haberse guardado. Revisá el trabajo antes de reintentar.`
          : reason,
      );
    } finally {
      await refreshPaper();
    }
  };
  const completeSubmission = async (code: string) => {
    await submitPaper.mutateAsync({ paperCode: code });
    redirectToInboxAfterSubmission();
  };
  const requestSubmission = async (
    code: string,
    createdPaper?: PaperDetail,
  ) => {
    try {
      await completeSubmission(code);
    } catch (error) {
      if (hasPendingAuthorRequests(error)) {
        if (createdPaper) {
          navigate(editPath(code), {
            replace: true,
            state: { paperSubmissionPendingCode: code },
          });
        } else {
          setPendingSubmissionCode(code);
        }
        return;
      }
      throw error;
    }
  };
  const handleSave = async (values: PaperSubmissionFormValues, presenters: string[], order: string[], baseline: string) => {
    if (isBusy) return;
    setIsPersistingDraft(true);
    try {
      if (paper.data) {
        await persistExistingDraft(values, presenters, order, baseline);
        setNotice({
          message: isCorrection
            ? "Los cambios de la corrección se guardaron correctamente."
            : "El borrador se actualizó correctamente.",
          severity: "success",
        });
        return;
      }

      const createdPaper = await createPaper.mutateAsync(
        buildCreatePayload(values),
      );
      moveToCreatedPaper(createdPaper, {
        message: "El borrador se guardó correctamente. Podés recibir y gestionar solicitudes de coautoría desde la bandeja de trabajos.",
        severity: "success",
      });
    } catch (error) {
      setNotice({ message: getMutationError(error), severity: "error" });
    } finally {
      setIsPersistingDraft(false);
    }
  };
  const handleSubmitPaper = async (values: PaperSubmissionFormValues, presenters: string[], order: string[], baseline: string) => {
    if (isBusy) return;
    setIsPersistingDraft(true);
    try {
      if (paper.data) {
        await persistExistingDraft(values, presenters, order, baseline);
        if (isCorrection) {
          await submitPaper.mutateAsync({ paperCode: paper.data.code });
          navigate(detailPath(paper.data.code), {
            replace: true,
            state: {
              paperDetailNotice: {
                message:
                  "La versión corregida se envió a evaluación correctamente.",
                severity: "success",
              },
            },
          });
          return;
        }
        await requestSubmission(paper.data.code);
        return;
      }

      const createdPaper = await createPaper.mutateAsync(
        buildCreatePayload(values),
      );
      await requestSubmission(createdPaper.code, createdPaper);
    } catch (error) {
      setNotice({ message: getMutationError(error), severity: "error" });
    } finally {
      setIsPersistingDraft(false);
    }
  };
  const handleRemoveAuthor = async (authorUserCode: string) => {
    const author = paper.data?.authors.find(
      (item) =>
        item.userCode === authorUserCode &&
        !item.mainAuthor &&
        item.status === "ACCEPTED",
    );
    if (!author || !canRemoveAuthors) return;
    setAuthorToRemove({ userCode: author.userCode, fullName: author.fullName });
  };
  const handleTransferAuthor = async (authorUserCode: string, baseline: string) => {
    if (!paper.data || !canRemoveAuthors || isBusy) return;
    setIsPersistingDraft(true);
    try {
      const latest = await PaperSubmissionService.getPaper(paper.data.code);
      if (latest.status !== "NOT_SUBMITTED" || acceptedAuthorSnapshot(latest.authors) !== baseline || !latest.authors.some((author) => author.mainAuthor && author.userCode === participant.user.code) || !latest.authors.some((author) => author.userCode === authorUserCode && author.status === "ACCEPTED" && !author.mainAuthor)) {
        throw new DraftSaveError("El trabajo o sus autores cambiaron. Recargá la página y revisá los datos antes de transferir la responsabilidad.");
      }
      await transferAuthor.mutateAsync({ paperCode: paper.data.code, authorUserCode });
      void queryClient.invalidateQueries({ queryKey: ["participant-paper-inbox", user.userId, congressCode] });
      void queryClient.invalidateQueries({ queryKey: paperQueryKey });
      navigate(inboxPath, { replace: true, state: { paperInboxNotice: "La responsabilidad se transfirió correctamente. Seguís siendo coautor del trabajo." } });
    } catch (error) {
      const message = isAxiosError<{ message?: string }>(error) && error.response?.status === 403
        ? "Ya no tenés permisos para transferir la responsabilidad de este trabajo."
        : error instanceof DraftSaveError ? error.message : getMutationError(error);
      setNotice({ message, severity: "error" });
    } finally {
      setIsPersistingDraft(false);
    }
  };
  const confirmRemoveAuthor = async () => {
    if (!paper.data || !authorToRemove || !canRemoveAuthors || isBusy) return;

    try {
      await removeAuthor.mutateAsync({
        paperCode: paper.data.code,
        authorUserCode: authorToRemove.userCode,
      });
      setAuthorToRemove(null);
      await refreshPaper();
      setNotice({ message: "El coautor fue eliminado.", severity: "success" });
    } catch (error) {
      setAuthorToRemove(null);
      const message = isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message
        : undefined;
      setNotice({
        message:
          message || "No se pudo desvincular al coautor. Intentá nuevamente.",
        severity: "error",
      });
    }
  };
  const closePendingSubmissionDialog = () => {
    setPendingSubmissionCode(null);
    clearRoutePendingSubmission();
  };
  const confirmPendingSubmission = async () => {
    if (!displayedPendingSubmissionCode) return;

    try {
      await submitPaper.mutateAsync({
        paperCode: displayedPendingSubmissionCode,
        confirmDiscardPendingRequests: true,
      });
      setPendingSubmissionCode(null);
      clearRoutePendingSubmission();
      redirectToInboxAfterSubmission();
    } catch (error) {
      setNotice({ message: getMutationError(error), severity: "error" });
    }
  };

  return (
    <>
      {!submissionAvailability.isOpen && submissionAvailability.message && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          {submissionAvailability.message}
        </Alert>
      )}
      {exceedsAuthorLimit && (
        <Alert severity="error" sx={{ mb: 3 }}>
          El trabajo tiene {acceptedAuthorCount} autores aceptados y el congreso
          admite un máximo de {congress.data.maxNumberOfAuthors}.
        </Alert>
      )}
      {paper.data && !canEditPaper && (
        <Alert
          severity={
            paper.data.status === "UNDER_EVALUATION" ? "success" : "info"
          }
          sx={{ mb: 3 }}
        >
          {isCorrection
            ? paper.data.status !== "NEEDS_REVISION"
              ? "Este trabajo no se encuentra disponible para corrección."
              : "Sólo el autor responsable puede corregir y reenviar este trabajo."
            : paper.data.status === "UNDER_EVALUATION"
              ? "Este trabajo ya fue enviado a evaluación y no admite cambios."
              : "Sólo el autor responsable puede editar este borrador."}
        </Alert>
      )}
      <PaperSubmissionForm
        key={paper.data?.code ?? "new"}
        congress={congress.data}
        responsibleAuthor={{
          fullName: `${participant.user.lastName}, ${participant.user.firstName}`,
          institution: participant.institution,
        }}
        paper={paper.data}
        mode={isCorrection ? "correction" : "submission"}
        correctionEvaluation={latestCorrectionEvaluation}
        canSave={canSave}
        canSubmit={canSubmit}
        canRemoveAuthors={canRemoveAuthors}
        isSaving={isBusy}
        isRemovingAuthor={removeAuthor.isPending}
        onSave={handleSave}
        onSubmitPaper={handleSubmitPaper}
        onRemoveAuthor={handleRemoveAuthor}
        onTransferAuthor={handleTransferAuthor}
      />
      <Dialog
        open={!!authorToRemove}
        onClose={isBusy ? undefined : () => setAuthorToRemove(null)}
        aria-labelledby="remove-coauthor-title"
        aria-describedby="remove-coauthor-description"
      >
        <DialogTitle id="remove-coauthor-title">
          Desvincular coautor
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="remove-coauthor-description">
            ¿Querés desvincular a {authorToRemove?.fullName} de este trabajo?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button disabled={isBusy} onClick={() => setAuthorToRemove(null)}>
            Cancelar
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={isBusy || !canRemoveAuthors}
            onClick={() => void confirmRemoveAuthor()}
          >
            Desvincular
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!isCorrection && !!displayedPendingSubmissionCode}
        onClose={isBusy ? undefined : closePendingSubmissionDialog}
      >
        <DialogTitle>Solicitudes de coautoría pendientes</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Hay solicitudes de incorporación pendientes. Si continuás, se
            descartarán y el trabajo se enviará a evaluación.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button disabled={isBusy} onClick={closePendingSubmissionDialog}>
            Volver al borrador
          </Button>
          <Button
            variant="contained"
            disabled={isBusy}
            onClick={() => void confirmPendingSubmission()}
          >
            Descartar y enviar
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={!!displayedNotice}
        autoHideDuration={6000}
        onClose={closeNotice}
      >
        <Alert
          severity={displayedNotice?.severity}
          variant="filled"
          onClose={closeNotice}
          sx={{ width: "100%" }}
        >
          {displayedNotice?.message}
        </Alert>
      </Snackbar>
    </>
  );
}
