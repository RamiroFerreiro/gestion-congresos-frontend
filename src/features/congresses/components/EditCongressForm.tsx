import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  MenuItem,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type SubmitErrorHandler,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Link as RouterLink,
  useBeforeUnload,
  useBlocker,
} from "react-router-dom";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { esES } from "@mui/x-date-pickers/locales";
import "dayjs/locale/es";
import { isAxiosError } from "axios";
import { useAuth } from "../../auth/context/AuthContext";
import type { CongressDetails, UpdateCongressRequest } from "../types/congress";
import {
  congressChanges,
  editCongressSchema,
  editDateFields,
  preserveDatePrecision,
  publicationHelp,
  toEditCongressData,
  toUpdateCongressRequest,
  type EditCongressData,
  type EditDateName,
} from "../lib/congressEdit";
import { getCongressError } from "../lib/congressErrors";
import CongressDateTimeField from "./CongressDateTimeField";
import CongressLimitField from "./CongressLimitField";
import CongressAnonymityHelp from "./CongressAnonymityHelp";
import TariffDocumentManager from "./TariffDocumentManager";

const sections: {
  id: string;
  label: string;
  fields: (keyof EditCongressData)[];
}[] = [
  {
    id: "general",
    label: "Datos generales",
    fields: ["name", "place", "contactMail", "thematicAreas"],
  },
  {
    id: "dates",
    label: "Fechas clave",
    fields: editDateFields.map(({ name }) => name),
  },
  {
    id: "rules",
    label: "Reglas de trabajos",
    fields: [
      "maxNumberOfAuthors",
      "maxPapersPerMainAuthor",
      "minKeywords",
      "correctionDeadlineDays",
      "maxKeywords",
      "keywordRepetition",
    ],
  },
  {
    id: "evaluation",
    label: "Evaluación",
    fields: [
      "singleBlind",
      "evaluationReleaseMode",
      "plannedEvaluationReleaseDate",
    ],
  },
];

export default function EditCongressForm({
  congress,
  onSave,
}: {
  congress: CongressDetails;
  onSave: (payload: UpdateCongressRequest) => Promise<CongressDetails>;
}) {
  const { user } = useAuth();
  // A background refetch must never replace the snapshot being edited.
  const [original, setOriginal] = useState(congress);
  const [activeSection, setActiveSection] = useState("general");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [success, setSuccess] = useState(false);
  const submitting = useRef(false);
  const messageRef = useRef<HTMLDivElement>(null);
  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<EditCongressData>({
    defaultValues: toEditCongressData(original),
    resolver: zodResolver(editCongressSchema(toEditCongressData(original))),
    mode: "onTouched",
    reValidateMode: "onChange",
  });
  const areas = useFieldArray({ control, name: "thematicAreas" });
  const values = useWatch({ control }) as EditCongressData;
  const changes = congressChanges(values, original);
  const dirty = changes.length > 0;
  const homePath = `/admin/congresses/${encodeURIComponent(original.code)}/home`;
  const protect =
    dirty &&
    !expired &&
    Boolean(user) &&
    !user?.mustChangePassword &&
    Boolean(localStorage.getItem("token"));
  const mustCompleteFirstLogin = () => {
    try {
      return (
        JSON.parse(localStorage.getItem("user") ?? "null")
          ?.mustChangePassword === true
      );
    } catch {
      return false;
    }
  };
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      protect &&
      !mustCompleteFirstLogin() &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );
  useBeforeUnload((event) => {
    if ((protect || submitting.current) && !mustCompleteFirstLogin()) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-10% 0px -55% 0px" },
    );
    sections.forEach(({ id }) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (serverError || success) messageRef.current?.focus();
  }, [serverError, success]);
  useEffect(() => {
    if (!dirty && !saving && blocker.state === "blocked") blocker.reset();
  }, [dirty, saving, blocker]);

  const goToSection = (id: string) => {
    setActiveSection(id);
    const section = document.getElementById(id);
    section?.scrollIntoView({ block: "start" });
    section?.focus({ preventScroll: true });
  };
  const invalid: SubmitErrorHandler<EditCongressData> = (fieldErrors) => {
    const section = sections.find(({ fields }) =>
      fields.some((field) => fieldErrors[field]),
    );
    if (section) goToSection(section.id);
  };

  const persist = async (data: EditCongressData) => {
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setServerError(null);
    setSuccess(false);
    setConfirmOpen(false);
    try {
      const saved = await onSave(toUpdateCongressRequest(data, original));
      setOriginal(saved);
      reset(toEditCongressData(saved));
      setSuccess(true);
    } catch (error) {
      setExpired(isAxiosError(error) && error.response?.status === 401);
      setServerError(
        error instanceof Error && !isAxiosError(error)
          ? error.message
          : getCongressError(error),
      );
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };
  const submit = (data: EditCongressData) => {
    if (submitting.current || !congressChanges(data, original).length) return;
    setSuccess(false);
    if (congressChanges(data, original).some((change) => change.warning))
      setConfirmOpen(true);
    else void persist(data);
  };
  const warning = (field: keyof EditCongressData) => {
    const change = changes.find((item) => item.field === field && item.warning);
    return change ? (
      <Alert severity="warning" sx={{ mt: 1 }} role="status">
        {change.warning}
      </Alert>
    ) : null;
  };
  const textField = (name: "name" | "place" | "contactMail", label: string) => (
    <Box>
      <TextField
        {...register(name)}
        label={label}
        type={name === "contactMail" ? "email" : "text"}
        required
        fullWidth
        size="small"
        disabled={saving}
        error={!!errors[name]}
        helperText={errors[name]?.message}
      />
    </Box>
  );
  const dateField = (name: EditDateName, label: string) => (
    <Box key={name}>
      <Controller
        control={control}
        name={name}
        render={({ field, fieldState }) => (
          <CongressDateTimeField
            name={name}
            label={label}
            value={field.value ?? ""}
            onChange={(value) =>
              field.onChange(preserveDatePrecision(value, original[name]))
            }
            onBlur={field.onBlur}
            inputRef={field.ref}
            disabled={saving}
            error={fieldState.error?.message}
          />
        )}
      />
      {warning(name)}
    </Box>
  );
  const section = (id: string, label: string, children: ReactNode) => (
    <Paper
      component="section"
      id={id}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      variant="outlined"
      sx={{
        p: { xs: 2, md: 3 },
        borderRadius: 2,
        scrollMarginTop: 24,
        "&:focus-visible": {
          outline: "2px solid",
          outlineColor: "primary.main",
        },
      }}
    >
      <Typography
        id={`${id}-title`}
        component="h2"
        sx={{
          fontFamily: "var(--font-serif)",
          fontSize: "1.25rem",
          fontWeight: 600,
          mb: 2.5,
        }}
      >
        {label}
      </Typography>
      {children}
    </Paper>
  );

  return (
    <LocalizationProvider
      dateAdapter={AdapterDayjs}
      adapterLocale="es"
      localeText={
        esES.components.MuiLocalizationProvider.defaultProps.localeText
      }
    >
      <Box
        component="form"
        noValidate
        onChangeCapture={() => setSuccess(false)}
        onSubmit={(event) => {
          event.preventDefault();
          if (!saving && !confirmOpen && blocker.state === "unblocked")
            void handleSubmit(submit, invalid)(event);
        }}
      >
        <Stack spacing={2.5}>
          <Button
            component={RouterLink}
            to={homePath}
            disabled={saving}
            sx={{ alignSelf: "flex-start", px: 0 }}
          >
            ← Panel del congreso
          </Button>
          <Box>
            <Typography
              component="h1"
              sx={{
                fontFamily: "var(--font-serif)",
                fontSize: "1.9rem",
                fontWeight: 700,
              }}
            >
              Editar congreso
            </Typography>
            <Typography
              color="text.secondary"
              sx={{ mt: 0.75, overflowWrap: "anywhere" }}
            >
              {original.name}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontFamily: "var(--font-mono)", mt: 0.5 }}
            >
              CONGRESO · {original.code}
            </Typography>
          </Box>
          {(serverError || success) && (
            <Alert
              ref={messageRef}
              tabIndex={-1}
              severity={serverError ? "error" : "success"}
              action={
                expired ? (
                  <Button
                    component={RouterLink}
                    to="/auth/login"
                    color="inherit"
                  >
                    Iniciar sesión
                  </Button>
                ) : undefined
              }
            >
              {serverError ??
                "Los datos del congreso se guardaron correctamente."}
            </Alert>
          )}
          {Object.keys(errors).length > 0 && (
            <Alert severity="error">
              Revisá los campos marcados. El índice indica las secciones con
              errores.
            </Alert>
          )}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                md: "220px minmax(0, 1fr)",
              },
              gap: 3,
              alignItems: "start",
            }}
          >
            <Paper
              component="nav"
              aria-label="Secciones de edición del congreso"
              variant="outlined"
              sx={{
                p: 1,
                borderRadius: 2,
                position: { md: "sticky" },
                top: 24,
              }}
            >
              <Stack spacing={0.5}>
                {sections.map(({ id, label, fields }) => {
                  const changed = changes.some((change) =>
                    fields.includes(change.field),
                  );
                  const hasError = fields.some((field) => errors[field]);
                  return (
                    <Button
                      key={id}
                      type="button"
                      onClick={() => goToSection(id)}
                      aria-current={
                        activeSection === id ? "location" : undefined
                      }
                      sx={{
                        justifyContent: "space-between",
                        textAlign: "left",
                        color:
                          activeSection === id
                            ? "primary.main"
                            : "text.secondary",
                        bgcolor:
                          activeSection === id ? "action.selected" : undefined,
                        py: 1.25,
                        gap: 1,
                      }}
                    >
                      {label}
                      {hasError ? (
                        <Chip size="small" label="Error" color="error" />
                      ) : changed ? (
                        <Chip size="small" label="Editado" variant="outlined" />
                      ) : null}
                    </Button>
                  );
                })}
              </Stack>
            </Paper>
            <Stack spacing={2.5} sx={{ minWidth: 0 }}>
              <Box
                component="fieldset"
                disabled={saving}
                sx={{
                  border: 0,
                  p: 0,
                  m: 0,
                  minWidth: 0,
                  display: "grid",
                  gap: 2.5,
                }}
              >
                {section(
                  "general",
                  "Datos generales",
                  <Stack spacing={2.5}>
                    {textField("name", "Nombre del congreso")}
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                        gap: 2.5,
                      }}
                    >
                      {textField("place", "Sede")}
                      {textField("contactMail", "Correo de contacto")}
                    </Box>
                    <Box>
                      <Typography
                        component="h3"
                        sx={{ fontWeight: 600, fontSize: "0.875rem", mb: 1 }}
                      >
                        Áreas temáticas
                      </Typography>
                      <Stack spacing={1}>
                        {areas.fields.map((area, index) => (
                          <Box
                            key={area.id}
                            sx={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: 1,
                            }}
                          >
                            <TextField
                              {...register(`thematicAreas.${index}.name`)}
                              label={`Área temática ${index + 1}`}
                              required
                              fullWidth
                              size="small"
                              disabled={saving}
                              error={!!errors.thematicAreas?.[index]?.name}
                              helperText={
                                errors.thematicAreas?.[index]?.name?.message
                              }
                            />
                            <Button
                              type="button"
                              disabled={saving}
                              onClick={() => areas.remove(index)}
                              aria-label={`Quitar área temática ${index + 1}`}
                            >
                              Quitar
                            </Button>
                          </Box>
                        ))}
                        <Button
                          type="button"
                          disabled={saving}
                          variant="outlined"
                          sx={{ alignSelf: "flex-start" }}
                          onClick={() => areas.append({ name: "" })}
                        >
                          Agregar área temática
                        </Button>
                        {(errors.thematicAreas?.root?.message ||
                          errors.thematicAreas?.message) && (
                          <Typography color="error" variant="body2">
                            {errors.thematicAreas.root?.message ??
                              errors.thematicAreas.message}
                          </Typography>
                        )}
                      </Stack>
                      {warning("thematicAreas")}
                    </Box>
                    <Divider />
                    <Typography variant="body2" color="text.secondary">
                      {original.free ? "Congreso gratuito." : "Congreso pago."}{" "}
                      La condición gratuita o paga se definió al crear el
                      congreso y no se puede modificar.
                    </Typography>
                    {!original.free && user && <TariffDocumentManager code={original.code} userId={user.userId} initialAvailable={original.tariffDocumentAvailable} />}
                  </Stack>,
                )}
                {section(
                  "dates",
                  "Fechas clave",
                  <Stack spacing={2.5}>
                    <Typography variant="body2" color="text.secondary">
                      Horarios de Argentina. Podés conservar fechas pasadas; si
                      cambiás una fecha, debe ser futura. La inscripción y la
                      presentación pueden solaparse y deben finalizar antes o al comenzar el congreso.
                    </Typography>
                    {Array.from({ length: 3 }, (_, index) => (
                      <Box
                        key={index}
                        sx={{
                          display: "grid",
                          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                          gap: 2.5,
                        }}
                      >
                        {editDateFields
                          .slice(index * 2, index * 2 + 2)
                          .map(({ name, label }) => dateField(name, label))}
                      </Box>
                    ))}
                  </Stack>,
                )}
                {section(
                  "rules",
                  "Reglas de trabajos",
                  <Stack divider={<Divider />}>
                    {(
                      [
                        ["maxNumberOfAuthors", "Máximo de autores por trabajo"],
                        ["maxPapersPerMainAuthor", "Máximo de trabajos por autor principal"],
                        ["minKeywords", "Mínimo de palabras clave"],
                        ["correctionDeadlineDays", "Días para corregir trabajos"],
                        ["maxKeywords", "Máximo de palabras clave"],
                      ] as const
                    ).map(([name, label]) => (
                      <Box key={name}>
                        <Controller
                          control={control}
                          name={name}
                          render={({ field, fieldState }) => (
                            <CongressLimitField
                              id={name}
                              label={label}
                              required={name === "minKeywords" || name === "correctionDeadlineDays"}
                              value={field.value}
                              onChange={field.onChange}
                              onBlur={field.onBlur}
                              inputRef={field.ref}
                              error={fieldState.error?.message}
                              disabled={saving}
                            />
                          )}
                        />
                        {warning(name)}
                      </Box>
                    ))}
                    <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                      Los días para corregir se cuentan desde la liberación de la evaluación. Cambiarlos no modifica vencimientos ya publicados.
                    </Typography>
                    <Box sx={{ py: 2 }}>
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 2,
                        }}
                      >
                        <Box>
                          <Typography
                            component="label"
                            htmlFor="edit-keyword-repetition"
                            sx={{ fontWeight: 600 }}
                          >
                            Validar repetición de palabras clave
                          </Typography>
                          <Typography
                            id="edit-keyword-help"
                            variant="body2"
                            color="text.secondary"
                            sx={{ mt: 0.5 }}
                          >
                            Activado impide usar palabras clave que aparezcan en
                            el título. Desactivado no aplica esta restricción;
                            mantiene las demás validaciones.
                          </Typography>
                        </Box>
                        <Controller
                          control={control}
                          name="keywordRepetition"
                          render={({ field }) => (
                            <Switch
                              id="edit-keyword-repetition"
                              name={field.name}
                              checked={field.value}
                              onChange={(_, checked) => field.onChange(checked)}
                              onBlur={field.onBlur}
                              disabled={saving}
                              slotProps={{
                                input: {
                                  ref: field.ref,
                                  "aria-describedby": "edit-keyword-help",
                                },
                              }}
                            />
                          )}
                        />
                      </Box>
                      {warning("keywordRepetition")}
                    </Box>
                  </Stack>,
                )}
                {section(
                  "evaluation",
                  "Evaluación",
                  <Stack spacing={2.5}>
                    <Box>
                      <Controller
                        control={control}
                        name="singleBlind"
                        render={({ field }) => (
                          <TextField
                            select
                            label="Tipo de anonimato"
                            fullWidth
                            size="small"
                            disabled={saving}
                            value={field.value ? "single" : "double"}
                            onChange={(event) =>
                              field.onChange(event.target.value === "single")
                            }
                            onBlur={field.onBlur}
                            inputRef={field.ref}
                            slotProps={{
                              htmlInput: {
                                "aria-describedby": "edit-anonymity-help",
                              },
                            }}
                          >
                            <MenuItem value="single">Simple ciego</MenuItem>
                            <MenuItem value="double">Doble ciego</MenuItem>
                          </TextField>
                        )}
                      />
                      <CongressAnonymityHelp
                        singleBlind={values.singleBlind}
                        id="edit-anonymity-help"
                      />
                      {warning("singleBlind")}
                    </Box>
                    <Box>
                      <Controller
                        control={control}
                        name="evaluationReleaseMode"
                        render={({ field }) => (
                          <TextField
                            select
                            label="Modalidad de publicación de evaluaciones"
                            fullWidth
                            size="small"
                            disabled={saving}
                            value={field.value}
                            onChange={(event) => {
                              field.onChange(event);
                              if (event.target.value === "IMMEDIATE") {
                                setValue("plannedEvaluationReleaseDate", null, {
                                  shouldDirty: true,
                                });
                                clearErrors("plannedEvaluationReleaseDate");
                              }
                            }}
                            onBlur={field.onBlur}
                            inputRef={field.ref}
                            slotProps={{
                              htmlInput: {
                                "aria-describedby": "edit-publication-help",
                              },
                            }}
                          >
                            <MenuItem value="IMMEDIATE">Inmediata</MenuItem>
                            <MenuItem value="BATCH">Por lote</MenuItem>
                          </TextField>
                        )}
                      />
                      <Typography
                        id="edit-publication-help"
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 1 }}
                      >
                        {publicationHelp[values.evaluationReleaseMode]}
                      </Typography>
                      {warning("evaluationReleaseMode")}
                    </Box>
                    {values.evaluationReleaseMode === "BATCH"
                      ? dateField(
                          "plannedEvaluationReleaseDate",
                          "Fecha de publicación por lote",
                        )
                      : warning("plannedEvaluationReleaseDate")}
                  </Stack>,
                )}
              </Box>
            </Stack>
          </Box>
          <Paper
            variant="outlined"
            sx={{
              position: "sticky",
              bottom: 0,
              zIndex: 2,
              p: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 2,
              borderRadius: 2,
            }}
          >
            <Typography variant="body2" color="text.secondary" role="status">
              {dirty ? "Tenés cambios sin guardar." : "Sin cambios pendientes."}
            </Typography>
            <Stack direction="row" spacing={1.5}>
              <Button
                component={RouterLink}
                to={homePath}
                variant="outlined"
                disabled={saving}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={!dirty || saving || expired}
                startIcon={
                  saving ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : undefined
                }
              >
                {saving ? "Guardando…" : "Guardar cambios"}
              </Button>
            </Stack>
          </Paper>
        </Stack>
      </Box>
      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="confirm-edit-title"
        aria-describedby="confirm-edit-description"
      >
        <DialogTitle id="confirm-edit-title">
          Confirmar cambios del congreso
        </DialogTitle>
        <DialogContent dividers>
          <DialogContentText id="confirm-edit-description" sx={{ mb: 2 }}>
            Revisá los valores anteriores y actuales antes de guardar.
          </DialogContentText>
          <Stack spacing={2}>
            {changes.map((change) => (
              <Box key={change.field} sx={{ overflowWrap: "anywhere" }}>
                <Typography sx={{ fontWeight: 700 }}>{change.label}</Typography>
                <Typography variant="body2">Antes: {change.before}</Typography>
                <Typography variant="body2">Ahora: {change.after}</Typography>
              </Box>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button autoFocus onClick={() => setConfirmOpen(false)}>
            Seguir editando
          </Button>
          <Button
            variant="contained"
            disabled={saving}
            onClick={() => {
              void handleSubmit(persist, (fieldErrors) => {
                setConfirmOpen(false);
                invalid(fieldErrors);
              })();
            }}
          >
            Confirmar y guardar
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={blocker.state === "blocked"}
        onClose={() => {
          if (!saving && blocker.state === "blocked") blocker.reset();
        }}
        aria-labelledby="exit-edit-title"
        aria-describedby="exit-edit-description"
      >
        <DialogTitle id="exit-edit-title">¿Salir de la edición?</DialogTitle>
        <DialogContent>
          <DialogContentText id="exit-edit-description">
            {saving
              ? "Esperá a que termine el guardado antes de salir."
              : "Los cambios pendientes no se guardarán."}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            autoFocus
            disabled={saving}
            onClick={() => {
              if (blocker.state === "blocked") blocker.reset();
            }}
          >
            Seguir editando
          </Button>
          <Button
            variant="contained"
            disabled={saving}
            onClick={() => {
              if (blocker.state === "blocked") blocker.proceed();
            }}
          >
            Salir sin guardar
          </Button>
        </DialogActions>
      </Dialog>
    </LocalizationProvider>
  );
}
