# Publicación manual y recordatorios de evaluaciones por lote

## Información general

- **Identificador en Trello:** Publicación manual y recordatorios de evaluaciones por lote.
- **Responsable:** Maximiliano Calahorra.
- **Rama:** `feature/evaluation-publication`.
- **Estado:** implementación frontend y pruebas funcionales principales realizadas.
- **Prototipo de referencia:** `0.7.5`, según la especificación existente del inicio administrativo. El botón de publicación es una incorporación acordada y no está representado en esa captura.

## Objetivo y alcance

Mantener la publicación de evaluaciones por lote bajo control de administración, con recordatorios de fecha planificada y una referencia para evaluadores. Incluye el botón y la confirmación de publicación, el recordatorio de backend y la fecha informativa en la bandeja del evaluador. La vista de emisión de dictámenes se incorpora en la ampliación descrita más adelante. No incluye publicación automática ni los ajustes pendientes de pagos.

## Usuarios y flujo

Los administradores del congreso y superadministradores pueden acceder al inicio administrativo. En modalidad `BATCH`, se ofrece «Liberar evaluaciones», con confirmación previa que explica que se publicarán todas las evaluaciones pendientes del congreso. La fecha planificada es informativa: se puede liberar manualmente antes o después. Al cancelar no se ejecuta la operación. Se muestra el resultado del servidor, incluso si no hay evaluaciones pendientes; los errores permiten reintentar. No se ofrece el botón en modalidad `IMMEDIATE`.

El backend enviará recordatorios a administradores activos y con cuenta habilitada cuando haya evaluaciones pendientes y se alcance la fecha planificada. Si aparecen pendientes más tarde o el backend se reinicia, se deberá recuperar el recordatorio. Una fecha reprogramada habilita otro recordatorio y los fallos se reintentan por destinatario. El correo no publica evaluaciones.

El evaluador ve la fecha planificada como referencia en su bandeja de un congreso por lote. Si la fecha no está disponible o es inválida, se informa sin bloquear la bandeja. La publicación sigue siendo manual.

## Integración

| Operación                  | Contrato                                                   | Estado                                                             |
| -------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------ |
| Configuración del congreso | `GET /api/congresses/{congressCode}`                       | Disponible para administración.                                    |
| Publicar lote manualmente  | `POST /api/evaluations/congress/{congressCode}/release`    | Disponible.                                                        |
| Fecha para evaluador       | `GET /api/papers/congresses/{congressCode}/reviewer-inbox` | Devuelve `evaluationReleaseMode` y `plannedEvaluationReleaseDate`. |
| Recordatorios por correo   | Procesamiento del backend                                  | Disponible; formato HTML incorporado en `b264f78`.                 |

## Criterios de aceptación

- [ ] El botón sólo aparece para modalidad por lote y después de validar el acceso administrativo.
- [ ] La confirmación explica el alcance; cancelar no publica nada.
- [ ] Un resultado exitoso o sin pendientes se muestra según la respuesta del backend; se evita el doble envío y se pueden reintentar errores.
- [ ] La fecha planificada no publica evaluaciones automáticamente.
- [ ] Los recordatorios cumplen destinatarios, reprogramación y reintentos acordados.
- [ ] El evaluador ve la fecha de referencia y se gestionan su ausencia y errores sin filtrar datos administrativos.
- [ ] Se prueban permisos, publicación, fecha, recordatorios y estados de error.

## Ampliación: pantallas del evaluador

Las capturas de EVA-02 entregadas para este incremento complementan la referencia
0.7.5. Los botones de la bandeja abren las rutas
`/congresses/:congressCode/reviewer-inbox/:paperCode/evaluate` y
`/congresses/:congressCode/reviewer-inbox/:paperCode/verdict`.

- Evaluar y reevaluar muestran título, palabras clave y resumen. La identidad de
  autores se mantiene oculta por decisión expresa del responsable.
- La reevaluación muestra el historial y las respuestas del presentador que se
  hayan registrado al reenviar correcciones; no se reconstruyen respuestas antiguas.
- Aprobar admite una devolución vacía. Con observaciones o desaprobar requieren
  devolución. El límite es de 10000 caracteres.
- Los días de corrección son opcionales y positivos. Se preservan el valor por
  defecto del congreso y el cálculo del vencimiento desde la publicación.
- Emitir requiere confirmación. Se envía la versión consultada para rechazar una
  pantalla desactualizada y se conservan los bloqueos y el límite de un dictamen
  por versión del backend.
- Ver dictamen es de consulta: muestra el resultado y el contenido guardado al
  evaluar. Los dictámenes anteriores sin copia histórica lo informan expresamente.
- `GET /api/evaluations/congress/{congressCode}/paper/{paperCode}/review` exige
  asignación actual, cuenta y participación activas e institución completa.
- `POST /api/evaluations/paper/{paperCode}` recibe `newStatus`, `feedback`,
  `expectedVersion` y opcionalmente `correctionDays`. Un congreso deshabilitado
  permite consultar asignaciones existentes, pero no emitir.
- En publicación por lote, un dictamen guardado queda en consulta hasta que
  administración lo publique; se comunica ese estado y se actualiza la bandeja.

El contenido evaluado se guarda en `evaluations.content_snapshot` como JSON.
Las respuestas y su versión y fecha se guardan en la evaluación que solicitó
la corrección. `papers.correction_response` guarda únicamente el borrador de la
respuesta, que se oculta al evaluador hasta el reenvío. El esquema configurado
con `ddl-auto=update` incorpora las columnas al arrancar el backend actualizado.

No se ejecutan pruebas automatizadas ni funcionales, según el Contexto Maestro.
Las comprobaciones de compilación, TypeScript, lint y formato se informan en la
entrega. La revisión funcional y visual queda a cargo del equipo.

## Dependencias de publicación

La copia de consulta del backend está en `b264f78`. Para bases existentes, su documentación indica aplicar `docs/evaluation-reminders-mysql.sql` antes de arrancar esa versión. El sondeo usa por defecto 60 segundos y los reintentos son por destinatario. La aceptación SMTP no garantiza entrega al buzón y puede haber un duplicado ante una interrupción después de la aceptación. La integración final será mediante PR hacia `develop`.

### Pruebas funcionales confirmadas

El responsable confirmó la fecha en la bandeja de la evaluadora, el recordatorio con dictamen pendiente, la ausencia de publicación automática, la cancelación y confirmación de la liberación manual, el resultado sin pendientes y la ausencia del botón en modalidad inmediata. También confirmó recordatorios después de crear pendientes con la fecha vencida, tras reprogramar, después de reiniciar el backend y tras una falla SMTP corregida; no se repitió el envío en los sondeos posteriores observados.

El responsable también confirmó la verificación visual de la presentación HTML del recordatorio. No se confirmó en esta sesión una prueba con múltiples administradores o participantes inactivos.
