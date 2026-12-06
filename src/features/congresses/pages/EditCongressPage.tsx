import { Alert, Box, Button, Skeleton, Stack, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Link as RouterLink, useLocation, useParams } from "react-router-dom";
import { useAuth } from "../../auth/context/AuthContext";
import CongressService from "../api/CongressService";
import EditCongressForm from "../components/EditCongressForm";
import { congressEditResponseSchema } from "../lib/congressEdit";
import { getCongressError } from "../lib/congressErrors";
import type { CongressDetails, UpdateCongressRequest } from "../types/congress";

function readCongress(data: CongressDetails, code: string): CongressDetails {
  const parsed = congressEditResponseSchema.safeParse(data);
  if (!parsed.success || parsed.data.code !== code)
    throw new Error(
      "No pudimos verificar los datos completos del congreso. Recargá la pantalla antes de continuar.",
    );
  return parsed.data;
}

export default function EditCongressPage() {
  const { congressCode = "" } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const client = useQueryClient();
  // Same contextual permission check as the admin home, isolated from background
  // dashboard invalidations so they cannot unmount an in-progress form.
  const permission = useQuery({
    queryKey: ["congress-edit-permission", user?.userId, congressCode],
    queryFn: async ({ signal }) => {
      const { data } = await CongressService.getDashboard(congressCode, signal);
      if (data.congressCode !== congressCode)
        throw new Error("No pudimos verificar el permiso para este congreso.");
      return true;
    },
    enabled: Boolean(user) && Boolean(congressCode.trim()),
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const detailKey = ["congress-detail", user?.userId, congressCode];
  const congress = useQuery({
    queryKey: detailKey,
    queryFn: async ({ signal }) =>
      readCongress(
        (await CongressService.getCongressByCode(congressCode, signal)).data,
        congressCode,
      ),
    enabled: Boolean(user) && permission.isSuccess && !permission.isFetching,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const mutation = useMutation({
    retry: false,
    mutationFn: async (payload: UpdateCongressRequest) => {
      if (!user)
        throw new Error(
          "Tu sesión venció. Volvé a iniciar sesión para continuar.",
        );
      const response = await CongressService.updateCongress(
        congressCode,
        payload,
      );
      let saved: CongressDetails;
      try {
        saved = readCongress(response.data, congressCode);
      } catch {
        throw new Error(
          "El servidor respondió al guardado, pero no pudimos verificar el resultado. Recargá antes de volver a guardar.",
        );
      }
      client.setQueryData(detailKey, saved);
      await client.invalidateQueries({
        predicate: ({ queryKey }) => {
          const key = queryKey[0];
          if (key === "congress-edit-permission") return false;
          if (queryKey.includes(congressCode)) return true;
          return (
            [
              "my-congresses",
              "available-congresses",
              "paper-detail",
              "paper-evaluations",
            ].includes(String(key)) && queryKey[1] === user.userId
          );
        },
        // Refresh on next use; a background read must not make a successful PUT
        // appear to fail, or overwrite another mounted form's pending input.
        refetchType: "none",
      });
      return saved;
    },
  });
  if (!user) return null;
  const error = permission.error ?? congress.error;
  const status = isAxiosError(error) ? error.response?.status : undefined;

  return (
    <Box
      sx={{ maxWidth: 1280, mx: "auto", px: { xs: 2, md: 4 }, pt: 2, pb: 4 }}
    >
      {location.state?.tariffUploadError && <Alert severity="warning" sx={{ mb: 2 }}>El congreso se creó correctamente, pero no se pudo cargar el PDF de aranceles. Podés volver a seleccionarlo en esta pantalla.</Alert>}
      {!congressCode.trim() ? (
        <Alert severity="error">Elegí un congreso desde Mis congresos.</Alert>
      ) : error ? (
        <Stack spacing={2}>
          <Typography
            component="h1"
            sx={{ fontFamily: "var(--font-serif)", fontSize: "1.9rem" }}
          >
            Editar congreso
          </Typography>
          <Alert
            severity="error"
            action={
              status === 401 ? (
                <Button component={RouterLink} to="/auth/login" color="inherit">
                  Iniciar sesión
                </Button>
              ) : status !== 403 && status !== 404 ? (
                <Button
                  color="inherit"
                  onClick={() => {
                    if (permission.isError) void permission.refetch();
                    else void congress.refetch();
                  }}
                >
                  Reintentar
                </Button>
              ) : undefined
            }
          >
            {status === 404
              ? "No encontramos el congreso o una participación activa que permita acceder."
              : error instanceof Error && !isAxiosError(error)
                ? error.message
                : getCongressError(error)}
          </Alert>
          <Button
            component={RouterLink}
            to="/my-congresses"
            sx={{ alignSelf: "flex-start" }}
          >
            Volver a Mis congresos
          </Button>
        </Stack>
      ) : permission.isSuccess && !permission.isFetching && congress.data ? (
        <EditCongressForm
          key={`${user.userId}-${congressCode}`}
          congress={congress.data}
          onSave={mutation.mutateAsync}
        />
      ) : (
        <Stack
          spacing={2}
          role="status"
          aria-label="Cargando datos del congreso"
        >
          <Skeleton height={60} />
          <Skeleton height={35} width="60%" />
          <Skeleton variant="rounded" height={320} />
          <Typography variant="body2" color="text.secondary">
            Cargando datos del congreso…
          </Typography>
        </Stack>
      )}
    </Box>
  );
}
