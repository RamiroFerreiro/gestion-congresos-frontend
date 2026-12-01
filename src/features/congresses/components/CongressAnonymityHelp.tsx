import { Typography } from "@mui/material";

export default function CongressAnonymityHelp({
  singleBlind,
  id,
}: {
  singleBlind: boolean;
  id?: string;
}) {
  return (
    <Typography id={id} variant="body2" color="text.secondary" sx={{ mt: 1 }}>
      {singleBlind
        ? "Simple ciego: los evaluadores no ven la identidad de los autores. Los autores pueden conocer la identidad del evaluador."
        : "Doble ciego: los evaluadores no ven la identidad de los autores y los autores no ven la identidad del evaluador."}{" "}
      Los administradores conservan acceso a ambas identidades.
    </Typography>
  );
}
