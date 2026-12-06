# Edición de datos de un congreso

## 1. Información general

- **ID de tarjeta:** pendiente de asignar; no se reserva un número FE.
- **Estado:** frontend implementado y en validación; prueba de persistencia contra backend real pendiente de cuenta de prueba.
- **Fecha de acuerdos:** 30/11/2026.
- **Rama:** `feature/congress-edit`, desde `develop` actualizado.
- **PR:** [#37 — Edición de congresos para SUPER_ADMIN y ADMINISTRATOR](https://github.com/RamiroFerreiro/gestion-congresos-frontend/pull/37), abierta hacia `develop` y pendiente de revisión.
- **Referencias:** `SKILLS.md`, `docs/FRONTEND-WORKFLOW.md`, `docs/FRONTEND-STYLES-AND-ARCHITECTURE.md`, `docs/FE-03-super-admin-congresses.md` y el formulario de creación vigente.
- **Referencia visual:** identidad C4T y referencias existentes de creación. La navegación lateral es una adaptación acordada para edición. Por pedido del responsable, se eliminaron las capturas de esta funcionalidad y no se generarán reemplazos hasta que se soliciten.
- **Tarjeta:** [Texto para Trello](trello-congress-edit.md).

## 2. Objetivo

Permitir que el SUPER_ADMIN y el ADMINISTRATOR de un congreso actualicen sus datos con información precargada, ayudas comprensibles y advertencias proporcionales a las consecuencias de los cambios, mediante integración real con backend.

La definición se organiza en dos ejes: seguridad del cambio y organización de la experiencia de edición.

## 3. Alcance

### Incluye

- Una misma pantalla de edición para ambos roles, con permisos contextualizados por congreso.
- Datos generales: nombre, sede, correo de contacto y áreas temáticas.
- Las seis fechas de inscripción, presentación de trabajos y realización del congreso.
- Límites de autores y palabras clave, y validación de repetición respecto del título.
- Días predeterminados de corrección y gestión separada del PDF opcional de aranceles en congresos pagos.
- Tipo de anonimato, modalidad de publicación de evaluaciones y fecha de publicación por lote.
- Precarga real de todos los campos editables y conservación de valores opcionales sin configurar.
- Ayudas junto a opciones y booleanos, warnings por cambios sensibles y confirmación única antes de persistirlos.
- Carga, error, reintento, acceso denegado, congreso inexistente, guardado y éxito.
- Protección ante pérdida de cambios, prevención de doble envío y actualización de las vistas afectadas tras guardar.
- La misma explicación de simple ciego/doble ciego en creación y edición.

### No incluye

- Editar la condición gratuita/paga: es inmutable en backend.
- Consultar o modificar cuentas bancarias como parte de esta entrega.
- Habilitar/deshabilitar el congreso dentro de este formulario.
- Liberar evaluaciones, migrar pendientes entre modalidades o implementar publicación automática por fecha.
- Revalidar, migrar ni corregir masivamente trabajos existentes.
- Gestión de participantes, roles, trabajos o pagos.
- Cambios de reglas o endpoints de backend, auditoría nueva, autosave o cambios generales al MainLayout.

## 4. Usuarios y permisos

| Rol           | Acceso                                                                               |
| ------------- | ------------------------------------------------------------------------------------ |
| SUPER_ADMIN   | Editar cualquier congreso; no requiere participación ni institución en ese congreso. |
| ADMINISTRATOR | Editar el congreso que administra, con participación activa e institución completa.  |
| Otros roles   | Sin acceso a la edición.                                                             |

La interfaz debe comprobar permisos antes de habilitar la edición. El backend conserva la autorización efectiva. No se crean permisos adicionales para un rol frente al otro.

## 5. Pantallas y flujo de usuario

### Organización acordada

Formulario único con índice lateral local, independiente de la navegación global:

1. **Datos generales:** nombre, sede, contacto y áreas temáticas.
2. **Fechas clave:** inscripción, presentación de trabajos y realización.
3. **Reglas de trabajos:** autores, máximo de trabajos por autor principal, palabras clave y repetición respecto del título.
4. **Evaluación:** anonimato, publicación inmediata/por lote y fecha correspondiente.

Las secciones se presentan en una misma página. El índice lleva directamente a cada sección, identifica la sección actual y permite ubicar cambios o errores sin recorrer pasos obligatorios. No se guarda al cambiar de sección.

La estructura admitirá una futura sección **Datos bancarios**, con el mismo patrón de encabezado, ayuda, precarga y navegación. En esta entrega no se muestra una sección vacía ni se implementa su servicio. Su futuro guardado deberá contemplar que usa otro endpoint y no comparte una transacción con los datos generales.

### Flujo

- Acceso desde la gestión administrativa del congreso, manteniendo visible su identidad.
- Cargar los datos reales antes de habilitar el formulario; no mostrar valores iniciales de creación como si fueran datos del congreso.
- Mantener todos los valores al navegar entre secciones. Marcar las secciones modificadas sin sobrecargar cada campo.
- Mostrar una ayuda breve por opción. Los warnings se activan al existir una diferencia sensible respecto del original, y desaparecen si se revierte.
- Un único **Guardar cambios** para todo el formulario, deshabilitado sin cambios o durante el envío.
- Ante errores, conservar lo ingresado y dirigir al campo o sección correspondiente.
- Si existen cambios sensibles y el formulario es válido, mostrar una única confirmación con todos los cambios actuales y sus valores **Antes / Ahora**, sin repetir warnings ni consecuencias. Las advertencias permanecen junto a los campos. Cancelarla conserva el formulario; confirmarla realiza el guardado.
- Si sólo hay cambios ordinarios, guardar sin confirmación adicional.
- Tras éxito, usar los datos devueltos por backend como estado confirmado, actualizar las consultas afectadas e informar el resultado.
- Advertir antes de abandonar cambios pendientes, siguiendo el patrón existente de salida sin guardar y contemplando la navegación fuera de la pantalla.

Ruta implementada: `/admin/congresses/:congressCode/edit`. La cabecera de la Home administrativa ofrece **Editar congreso** como acción principal (`contained`), junto a **Cambiar congreso** como acción secundaria (`outlined`). Editar se muestra tras confirmar el acceso administrativo y cargar el congreso; no se duplica al final del panel. Cancelar o volver al panel navega a `/admin/congresses/:congressCode/home`, con confirmación si hay cambios pendientes.

### Referencias visuales

- `docs/screenshots/super-admin-create-congress-default-1.png`.
- `docs/screenshots/super-admin-create-congress-default-2.png`.
- `docs/screenshots/super-admin-create-congress-batch-paid-1.png`.
- `docs/screenshots/super-admin-create-congress-batch-paid-2.png`.
- Formulario vigente: `src/features/congresses/components/CongressForm.tsx`.

Conservar los componentes MUI, tokens, tipografía y fechas `DD/MM/YY HH:mm` existentes. Validar escritorio a 1366 × 768 y 1920 × 1080. El índice debe ser operable por teclado, identificar la sección activa y no ocultar el destino enfocado; en anchos menores debe conservar el acceso a todas las secciones sin desbordamiento.

## 6. Reglas de negocio y criticidad

### Reglas del backend

- Nombre, sede y contacto obligatorios; contacto con formato de correo válido.
- Al menos un área temática no vacía. Conservar la prevención de duplicados del formulario existente.
- Los límites de autores y máximos opcionales admiten `null` como «sin límite»; si se informan, deben ser enteros positivos. El mínimo de palabras clave es obligatorio, debe ser un entero de al menos 1 y no puede superar al máximo. Si un congreso anterior tiene el mínimo en `null`, se muestra vacío y debe completarse antes de guardar.
- El máximo de trabajos por autor principal se precarga y se incluye en el PUT completo. Si se reduce, se advierte que se conservan los trabajos existentes y se bloquean nuevas asignaciones de autoría principal hasta que haya cupo.
- Inicio de cada etapa estrictamente anterior al fin. Inscripción y presentación pueden solaparse; ambas terminan antes o al comenzar el congreso.
- Los días de corrección son obligatorios y positivos. Al cambiarlos se informa que los vencimientos ya liberados permanecen sin cambios.
- Una fecha pasada puede conservarse exactamente igual. Una fecha modificada debe ser futura, incluida la publicación programada si se modifica.
- BATCH requiere fecha; IMMEDIATE requiere fecha nula.
- No modificar `free`. El contrato ya no incluye `abstractAmount` ni `abstractCurrency`; el PDF opcional de aranceles se gestiona por separado.
- Un cambio en cualquiera de las seis fechas principales o en la fecha de publicación programada activa el intento de notificación por correo a participantes activos con usuarios habilitados. Esto también puede ocurrir al limpiar la fecha al pasar a IMMEDIATE. La respuesta de guardado no certifica la entrega de todos los correos.

### Tratamiento acordado de cambios

| Cambio                                          | Nivel       | Comportamiento                                                                                        |
| ----------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------- |
| Nombre, sede o contacto                         | Ordinario   | Validación junto al campo.                                                                            |
| Fechas principales o fecha de publicación       | Alto        | Warning sobre efectos en los plazos y notificación a participantes; incluir en confirmación.          |
| Eliminar o renombrar un área existente          | Alto        | Advertir sobre trabajos que usan el área; incluir en confirmación. No eliminar ni reasignar trabajos. |
| Endurecer límites de autores/palabras clave     | Alto        | Advertir sobre posteriores cargas o modificaciones de trabajos; incluir en confirmación.              |
| Activar una regla de repetición más restrictiva | Alto        | Advertir sobre próximas validaciones; incluir en confirmación.                                        |
| Cambiar anonimato                               | Alto        | Explicar visibilidad de identidades y consecuencias; incluir en confirmación.                         |
| Cambiar modalidad de publicación                | Alto        | Explicar alcance para futuras evaluaciones y pendientes; incluir en confirmación.                     |
| Cambiar gratuidad                               | No editable | Informar la restricción; el PDF de aranceles de congresos pagos puede gestionarse por separado. |

Se considera endurecimiento agregar un máximo antes ausente, reducir un máximo, agregar un mínimo antes ausente o aumentar un mínimo. Agregar áreas o relajar límites no requiere confirmación por sí solo.

**Acuerdo expreso:** permitir los cambios sensibles con warning y confirmación, sin agregar bloqueos basados en actividad. No inventar conteos de afectados ni asegurar compatibilidad con trabajos existentes sin información del backend. Las validaciones inválidas sí bloquean el guardado y no se presentan como simples warnings.

**Ajuste UX del 01/12/2026:** los warnings se muestran sólo en el formulario. La confirmación compara los valores anteriores y actuales, sin repetir las advertencias de esta tabla.

### Ayudas de opciones: comportamiento acordado del proyecto

- **Simple ciego:** «Los evaluadores no ven la identidad de los autores. Los autores pueden conocer la identidad del evaluador.»
- **Doble ciego:** «Los evaluadores no ven la identidad de los autores y los autores no ven la identidad del evaluador.»
- Aclaración compartida: «Los administradores conservan acceso a ambas identidades.»
- Warning al cambiar anonimato: afecta la visibilidad de trabajos y evaluaciones existentes según sus permisos; ocultar nuevamente una identidad no revierte una exposición anterior.
- **Publicación inmediata:** las nuevas evaluaciones se publican al crearse. Cambiar desde BATCH no libera las que ya estaban pendientes.
- **Publicación por lote:** las nuevas evaluaciones quedan pendientes de liberación; la fecha configurada no implica publicación automática en la implementación actual. Las ya publicadas no se ocultan al cambiar de modalidad.
- **Validar repetición de palabras clave:** activado impide usar palabras clave que aparezcan en el título; desactivado no aplica esa restricción, manteniendo las demás validaciones.
- **Límites vacíos:** explicar brevemente que no se configura ese límite.

Las explicaciones de anonimato se incorporarán también en creación, junto al selector. Se adopta el comportamiento actual del backend por confirmación del responsable, aunque la captura de creación describe una interpretación diferente de simple ciego. No copiar ese texto de la captura.

## 7. Datos e integración

**Modalidad:** backend real; sin mocks como fuente final de datos.

| Operación                      | Endpoint                                            | Situación                                                |
| ------------------------------ | --------------------------------------------------- | -------------------------------------------------------- |
| Precargar congreso             | `GET /api/congresses/{code}`                        | Disponible.                                              |
| Guardar datos                  | `PUT /api/congresses/{code}`                        | Disponible; requiere el DTO completo, no sólo cambios.   |
| Consultar participación propia | `GET /api/congresses/{code}/participants/me`        | Servicio frontend existente para contexto de permisos.   |
| Cuenta bancaria futura         | `GET/PUT /api/congress-bank-details/{congressCode}` | Fuera del incremento; conservar como dependencia futura. |

La respuesta del congreso incluye límites, reglas y configuración de evaluación que el tipo frontend `CongressDetails` todavía no modela completamente. El `updateCongress` legacy usa un número y un tipo con sólo `name`; adaptarlo al código del congreso y al contrato completo, revisando consumidores.

Los nombres JSON de booleanos son `free` y `singleBlind`, según el contrato documentado de creación. Conservar valores originales opcionales y no introducir defaults. No enviar datos bancarios en el PUT de esta entrega.

Las fechas locales se envían con año completo, sin conversión automática a UTC. Preservar exactamente las fechas sin cambios, incluidos segundos/fracciones recibidos aunque el control muestre minutos: truncarlos puede convertir una fecha pasada conservada en una modificación inválida y disparar notificaciones.

### Fuentes locales verificadas

En `gestion-congresos-backend/src/main/java/com/tfi/gestion_congresos_backend/`:

- `controllers/CongressController.java`: contrato y documentación de actualización.
- `dtos/congress/CongressRequestDTO.java` y `CongressResponseDTO.java`: datos y validaciones.
- `services/impl/CongressServiceImpl.java`: fechas, configuración económica, actualización y notificaciones.
- `services/impl/EvaluationServiceImpl.java`: visibilidad del evaluador, creación y liberación de evaluaciones.
- `services/impl/PaperServiceImpl.java`: visibilidad de identidades en trabajos.
- `security/SecurityEvaluator.java` y `services/validation/CongressParticipantInstitutionValidator.java`: permisos.
- `controllers/CongressBankDetailController.java`: integración bancaria futura.

## 8. Validaciones y errores

### Verificación funcional de las correcciones

El responsable confirmó el recorrido de configuración en la web con el backend
actualizado: períodos superpuestos, mínimo de palabras clave, días de corrección
y gestión del PDF de aranceles. La validación final de reglas y permisos sigue
siendo responsabilidad del backend.

- Validar al salir del campo y al guardar; actualizar la validación de un campo ya observado mientras se corrige, sin mostrar errores iniciales durante la precarga.
- Los warnings sensibles aparecen cuando el valor cambiado permite identificar su efecto; la confirmación sólo aparece tras validar el formulario.
- No reiniciar el formulario con una actualización de datos en segundo plano si hay cambios pendientes.
- Conservar datos ante errores de validación, permisos o comunicación; no anunciar éxito ante un resultado incierto.
- Distinguir falta de permisos, sesión vencida, congreso inexistente y fallo de carga con reintento.
- Si algún cambio actual es sensible, la confirmación reúne todos los cambios actuales con sus valores Antes / Ahora, sin warnings. Revertir todos los cambios sensibles elimina la necesidad de confirmar; cada warning desaparece al revertir su cambio.
- No enviar al backend mientras la confirmación está abierta; evitar envíos duplicados al confirmar.

## 9. Criterios de aceptación

- [ ] SUPER_ADMIN y ADMINISTRATOR autorizado acceden a la misma edición; los demás roles no pueden guardar.
- [ ] Todos los campos editables se precargan desde backend, incluyendo valores nulos y fechas pasadas intactas.
- [ ] El índice lateral permite acceder directamente a cada sección, ubicar errores y conservar cambios sin guardados parciales.
- [ ] Se respetan validaciones del backend y se diferencian fechas de creación y edición.
- [ ] Los cambios sensibles muestran warning junto al campo y una sola confirmación con Antes / Ahora sin warnings repetidos; revertirlos elimina la advertencia correspondiente.
- [ ] No se agregan bloqueos por actividad ni se inventan efectos retroactivos sobre trabajos.
- [ ] Se informa la notificación por cambios de fechas, incluida la programada, sin afirmar entrega garantizada.
- [ ] Creación y edición muestran la misma explicación de anonimato conforme al backend acordado.
- [ ] La ayuda de publicación explica pendientes y ausencia de automatización por fecha.
- [ ] El PUT utiliza código, contrato completo y configuración económica compatible con la inmutabilidad.
- [ ] Carga, errores, salida con cambios, doble envío y éxito se manejan sin perder datos inadvertidamente.
- [ ] Tras éxito se actualizan los datos confirmados y las vistas afectadas.
- [ ] No se incorporan cuentas bancarias, cambios de estado ni acciones de liberación; el índice admite una futura sección bancaria.
- [ ] Se verifican integración real en Docker, accesibilidad básica y las resoluciones de referencia.

## 10. Dependencias y decisiones pendientes

Las decisiones funcionales y el plan de desarrollo están aprobados. Situación de las dependencias:

- Ruta y entrada administrativa incorporadas sin modificar MainLayout.
- El mapper generado local incluye `setSingleBlind(dto.isSingleBlind())`; falta confirmar persistencia mediante PUT y GET contra backend real usando autenticación normal y un congreso de prueba.
- Se confirmó que el contenedor backend usa UTC. Sus validaciones usan `LocalDateTime.now()`, mientras otras operaciones usan `DateUtils.now()` en horario argentino. El frontend valida contra hora argentina y conserva los valores locales; cerca del límite temporal el backend puede rechazar una fecha que el frontend considera futura. Se conserva el error devuelto y no se desplazan las fechas para compensar esta diferencia. Su corrección corresponde al backend.
- El PUT no declara versión/ETag; no se garantiza detección de modificaciones simultáneas. No se implementaron fusiones automáticas.
- Asignar ID de tarjeta. El formato de Trello fue provisto por el responsable; su publicación externa requiere integración conectada y tablero/lista de destino identificados.
- La integración se realiza mediante PR hacia `develop`, con revisión de otro integrante. La publicación en Trello queda pendiente.

## 11. Notas de implementación

Se reutilizan los campos existentes de fechas/límites y React Hook Form/Zod, con reglas y serialización propias de edición. La lógica de comparación y contrato se prueba en `src/features/congresses/tests/editCongress.test.mjs`. `CongressAnonymityHelp` comparte el texto entre creación y edición.

La protección completa de salida se implementó mediante `RouterProvider` y una ruta raíz que aloja el árbol de rutas existente. El formulario usa `useBlocker` para enlaces/Atrás y advertencia nativa para recarga/cierre. El cierre de sesión y la redirección obligatoria de primer ingreso pueden continuar.

La comprobación de acceso usa el mismo endpoint del dashboard administrativo con una caché específica para edición: las invalidaciones del dashboard no desmontan el formulario. El snapshot inicial no se reemplaza por un refetch mientras el usuario edita. Tras éxito se adopta la respuesta y se invalidan las consultas afectadas para su siguiente uso.

Se levantó el entorno de `gestion-congresos-deploy/docker-compose.yml`. El volumen de dependencias estaba desactualizado; se sincronizó con `npm ci` dentro del frontend, sin modificar manifiestos del repositorio. No se modificó el código backend ni se ejecutaron cambios en datos de congresos existentes.

## 12. Verificación final

- [x] Reglas y limitaciones contrastadas con código y documentación locales.
- [x] Decisiones funcionales confirmadas por el responsable.
- [x] Texto de tarjeta preparado con el formato solicitado.
- [x] Plan de desarrollo revisado y ejecución autorizada.
- [x] Implementación frontend, build y TypeScript ejecutados en Docker.
- [x] Pruebas de reglas y contrato: 34 correctas, incluidas 10 nuevas de edición.
- [x] Capturas anteriores de edición eliminadas por pedido del responsable; sin reemplazos hasta nueva indicación.
- [x] Limitaciones reales de integración documentadas.
- [ ] Persistencia y permisos comprobados contra backend real con cuenta de prueba.
- [ ] Revisión visual del responsable.
- [x] PR [#37](https://github.com/RamiroFerreiro/gestion-congresos-frontend/pull/37) abierta hacia `develop`, sin push directo ni merge local a `develop`.

### Evidencia y límites de validación

- Ajuste UX del 01/12/2026: build y ESLint de los componentes modificados correctos en Docker. Pasaron 13 verificaciones de navegador, incluyendo un único botón Editar en cabecera como acción principal, Cambiar como secundaria y confirmación de todos los cambios Antes / Ahora sin warnings. Se conservaron las advertencias junto a los campos. No se generaron capturas.
- Pasaron 27 verificaciones de navegador usando el frontend servido por Docker con respuestas HTTP controladas; no se incorporaron mocks al producto. Incluyen precarga y nulos, acceso de ambos roles, denegación antes de consultar detalle, carga/error/reintento, errores de validación, confirmación/cancelación, conservación de valores, contrato económico, notificación por limpieza de fecha, salida por enlaces/Atrás/recarga, cierre de sesión, primer ingreso obligatorio y las dos ayudas de anonimato en el asistente de creación.
- Build, TypeScript, ESLint y Prettier de los archivos de esta entrega: correctos. El build mantiene la advertencia de tamaño del bundle. El lint general informa 8 errores en archivos ajenos al cambio; el formato general informa pendientes en 140 archivos previos. `git diff --check` de la funcionalidad pasa; la modificación preexistente de `.gitignore` conserva una línea vacía final y no se alteró.
- La integración real requiere una cuenta de prueba autorizada mediante el flujo normal de inicio de sesión. No se verificó la persistencia real ni se modificaron datos de congresos existentes; las pruebas de navegador usan respuestas HTTP controladas.
