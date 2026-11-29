# FE-13 — Gestión de autoría de trabajos científicos

## 1. Información general

- **ID:** FE-13.
- **Responsable:** Maximiliano Calahorra.
- **Estado:** En revisión.
- **Rama:** `feature/FE-13-paper-authorship-management`.
- **Prototipo:** `0.7.5`, https://prototipo-congresos.juanchonoli.chatgpt.site/?v=0.7.5

## 2. Objetivo

Permitir al autor responsable ordenar coautores aceptados y transferir la responsabilidad de un borrador.

## 3. Alcance

Incluye ordenar autores, guardar el orden con el borrador o su envío y transferir la autoría principal mediante una confirmación. Se contemplan permisos, carga, errores y cambios concurrentes. No incluye gestión de solicitudes ni modificaciones después del primer envío.

## 4. Usuarios y permisos

El autor responsable puede realizar estas acciones sobre un trabajo `NOT_SUBMITTED`, cuando tiene permiso para editarlo. El backend valida permisos y estado.

## 5. Pantallas y flujo

En la edición del borrador se muestran los autores aceptados. Controles por coautor permiten subirlo o bajarlo, con transición suave que respeta la preferencia de movimiento reducido. El orden se guarda con las acciones existentes del formulario.

Para transferir la responsabilidad se exige guardar antes todos los cambios pendientes; una confirmación identifica al destinatario y advierte la pérdida de permisos. Tras una transferencia exitosa se vuelve a la bandeja de trabajos con confirmación.

### Referencias visuales

- Prototipo `0.7.5`: `docs/screenshots/participant-create-paper-1.png` y `docs/screenshots/participant-create-paper-2.png`.
- Los controles de orden y transferencia son incorporaciones funcionales acordadas y no figuran en las capturas.

## 6. Reglas de negocio

- El autor responsable ocupa siempre el primer lugar; sólo se reordenan los coautores aceptados.
- El orden y los presentadores se guardan juntos sin modificar las solicitudes pendientes.
- La transferencia sólo apunta a un coautor aceptado y mantiene las selecciones de presentadores.
- Una vez transferida la responsabilidad, el antiguo responsable sigue siendo coautor y pierde las acciones reservadas al responsable.
- La edición y transferencia se restringen a borradores, conforme al contrato del backend.

## 7. Datos e integración

Integración real: `GET /api/papers/{paperCode}`, `PUT /api/papers/{paperCode}/authors` y `PATCH /api/papers/{paperCode}/authors/main-author/{newMainAuthorCode}/transfer`. El PUT recibe todos los autores aceptados con `userCode`, `authorOrder` e `isPresentator`.

## 8. Validaciones y errores

Se impiden movimientos fuera de los límites, se conserva al menos un presentador y se verifican cambios concurrentes antes de guardar. Se informa si un guardado de operaciones separadas pudo quedar parcial. Las acciones se bloquean durante las solicitudes. Una transferencia requiere confirmación y no debe descartar cambios pendientes.

## 9. Criterios de aceptación

- [ ] El responsable aparece primero y sólo los coautores aceptados pueden cambiar de posición.
- [ ] El orden se guarda al guardar el borrador o enviarlo y conserva los presentadores.
- [ ] Se visualizan los movimientos y se respeta la preferencia de movimiento reducido.
- [ ] Los errores y cambios concurrentes se informan sin comunicar éxito incorrectamente.
- [ ] La transferencia exige guardar cambios y confirmar el destinatario y sus consecuencias.
- [ ] Tras transferir, el nuevo responsable queda primero y el anterior conserva su coautoría.
- [ ] No se ofrecen estas acciones después del primer envío ni a usuarios sin permisos.

## 10. Dependencias y decisiones pendientes

El contrato documentado del endpoint de transferencia debe conciliarse con su implementación: esta última mueve al nuevo responsable al primer lugar.

## 11. Notas de implementación

Reutilizar el formulario y la actualización de autores de FE-04 y FE-12. La actualización de metadatos, palabras clave y autores usa operaciones separadas y no es atómica en conjunto.

## 12. Verificación final

- [x] Ordenamiento y transferencia probados en la web por el responsable.
- [x] Compilación, verificación de TypeScript, lint de archivos modificados y pruebas de lógica de autores ejecutados correctamente.
- [ ] Completar la revisión del diff y crear la PR a `develop`.

El lint general informa errores preexistentes en otros módulos y la verificación
general de formato señala archivos con formato pendiente, incluidos archivos de
esta funcionalidad. La comprobación específica de movimiento reducido y los
escenarios de cambios concurrentes requieren validación funcional adicional.
