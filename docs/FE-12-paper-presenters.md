# FE-12 — Selección de presentadores de un trabajo científico

## 1. Información general

- **ID:** FE-12
- **Responsable:** Maximiliano Calahorra
- **Estado:** En especificación
- **Rama:** `feature/FE-12-paper-presenters`
- **Versión del prototipo:** `0.7.5`
- **URL:** https://prototipo-congresos.juanchonoli.chatgpt.site/?v=0.7.5

## 2. Objetivo

Permitir que el autor responsable indique qué autores aceptados presentarán un
trabajo en el congreso, antes de su primer envío a evaluación.

## 3. Alcance

### Incluye

- Selección mediante un control identificado por autor en el formulario FE-04.
- Visualización de la selección actual y explicación de su significado.
- Guardado junto con las acciones existentes de guardar borrador o enviar.
- Validaciones, estados de carga y tratamiento de errores y guardados parciales.
- Integración con la operación existente de actualización de autores.

### No incluye

- Agregar, reordenar autores o transferir la autoría principal.
- Modificar presentadores después del primer envío, incluida la corrección FE-06.
- Gestión administrativa de autores ni cambios en el backend desde este repositorio.

## 4. Usuarios y permisos

El autor responsable de un borrador `NOT_SUBMITTED` puede seleccionar
presentadores cuando el formulario permite editar el trabajo. El backend
conserva la validación definitiva de permisos y estado. Los coautores no pueden
modificar la selección desde esta vista.

## 5. Pantallas y flujo de usuario

En `/congresses/:congressCode/papers/new` el único autor es el responsable,
que el backend registra inicialmente como presentador. El formulario debe
informar esa condición sin permitir crear un trabajo sin presentador.

En `/congresses/:congressCode/papers/:paperCode/edit`, cada autor aceptado
muestra una casilla con la etiqueta «Presentará el trabajo». Un texto en la
sección explica que se debe seleccionar al menos una persona. Las casillas se
inicializan a partir de los valores persistidos, sin incluir solicitudes
pendientes.

«Guardar borrador» guarda la selección junto con los cambios del formulario.
«Enviar trabajo» guarda primero la selección y los demás cambios y sólo solicita
el envío cuando las operaciones requeridas hayan tenido éxito. No se incorpora
un botón independiente de guardado de presentadores.

### Referencias visuales

- Prototipo `0.7.5`, capturas `docs/screenshots/participant-create-paper-1.png`
  y `docs/screenshots/participant-create-paper-2.png`.
- La casilla de presentador y su texto son una incorporación acordada para esta
  feature; no están representados en las capturas existentes. La revisión visual
  deberá validar su integración con el formulario actual.

## 6. Reglas de negocio

- RN-01: Debe conservarse al menos un autor `ACCEPTED` como presentador.
- RN-02: Puede haber varios presentadores; el responsable puede no serlo si
  queda al menos otro autor aceptado seleccionado.
- RN-03: La selección se modifica sólo en estado `NOT_SUBMITTED` y por el
  responsable desde este flujo.
- RN-04: La creación inicial registra al responsable como presentador.
- RN-05: Las solicitudes pendientes no forman parte de la selección.
- RN-06: El backend rechaza desvincular al último presentador persistido.
- RN-07: Al modificar únicamente la selección de presentadores, se conservan el orden y la autoría principal. FE-13 incorpora el reordenamiento explícito de coautores y la transferencia de responsabilidad.

## 7. Datos e integración

**Modalidad:** backend real, commit de referencia `71aca28` en `develop`.

| Operación | Endpoint |
| --- | --- |
| Consultar trabajo y autores | `GET /api/papers/{paperCode}` |
| Actualizar autores aceptados | `PUT /api/papers/{paperCode}/authors` |

El detalle entrega `userCode`, `authorOrder`, `status`, `mainAuthor` y
`presentator`. La actualización requiere una lista con todos los autores
aceptados, cada uno con `userCode`, `authorOrder` e `isPresentator`; si no se
reordena explícitamente, se conserva el orden existente. El backend valida el conjunto y el mínimo de
presentadores, y puede notificar a los autores cuyo indicador cambió.

Los metadatos, palabras clave y autores se guardan mediante operaciones
independientes: no constituyen una transacción conjunta.

## 8. Validaciones y errores

- Impedir guardar o enviar si no hay ningún presentador seleccionado.
- Informar errores de permisos, estado, validación o cambios concurrentes sin
  mostrar éxito ni enviar el trabajo.
- Informar que puede haber cambios parcialmente guardados si alguna operación
  falla después de otras exitosas; recuperar el estado del servidor para que el
  usuario pueda revisar y reintentar sin ocultar lo sucedido.
- Deshabilitar operaciones duplicadas mientras se guarda o envía.
- Si se intenta quitar al último presentador persistido, mostrar el mensaje del
  backend y mantener el autor visible.

## 9. Criterios de aceptación

- [ ] CA-01: El responsable figura como presentador inicial al crear el trabajo.
- [ ] CA-02: Los autores aceptados muestran su selección persistida y una
      explicación accesible; los pendientes no aparecen como seleccionables.
- [ ] CA-03: Se puede elegir uno o más presentadores y desmarcar al responsable
      si queda otro autor aceptado marcado.
- [ ] CA-04: Una selección vacía impide guardar y enviar con un mensaje claro.
- [ ] CA-05: Guardar y recargar conserva la selección y el orden de autores.
- [ ] CA-06: Enviar persiste la selección antes del envío y no envía si falla.
- [ ] CA-07: No se habilita la modificación después del primer envío ni a un
      coautor desde este formulario.
- [ ] CA-08: Fallos y cambios concurrentes se informan sin éxito engañoso,
      incluyendo el caso de guardado parcial.
- [ ] CA-09: La eliminación del último presentador persistido se rechaza y se
      informa el motivo.
- [ ] CA-10: La interfaz conserva la identidad visual y es usable en escritorio.

## 10. Dependencias y decisiones pendientes

- FE-04 y el backend con la validación de presentadores integrada.
- Antes de implementar, definir en el plan técnico cómo conservar o recuperar
  cambios locales cuando se actualiza la lista de autores o falla una operación.
- La verificación visual del nuevo control se realizará sobre la implementación;
  no hay captura específica aprobada para esta adición.

## 11. Notas de implementación

Reutilizar el formulario, Axios y TanStack Query existentes. Preservar el
comportamiento de corrección FE-06 y evitar introducir una operación de
reordenamiento visible. El orden de las peticiones y el tratamiento de
resultados parciales deben revisarse antes de la implementación.

## 12. Verificación final

- [ ] Se cumplen los criterios y se revisó la integración visual.
- [ ] Se probaron creación, edición, envío, eliminación y errores relevantes.
- [ ] Se ejecutaron las verificaciones técnicas aplicables.
- [ ] Se revisaron los cambios y se documentaron limitaciones.
- [ ] La PR hacia `develop` recibió revisión.
