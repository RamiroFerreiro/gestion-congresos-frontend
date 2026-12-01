# Edición de congreso para SUPER_ADMIN y ADMINISTRATOR

## Objetivo

Implementar una pantalla compartida para actualizar datos de un congreso, con información precargada, ayudas comprensibles y advertencias para cambios sensibles.

La vista conservará los estilos y componentes actuales de C4T y utilizará integración real con el backend. La especificación se encuentra en [FE-congress-edit.md](FE-congress-edit.md).

## Alcance

- Incorporar **Editar congreso** como acción principal en la cabecera de la Home administrativa, junto a **Cambiar congreso** como secundaria, y la ruta `/admin/congresses/:congressCode/edit`.
- Precargar todos los campos desde backend, conservando valores opcionales y fechas sin cambios.
- Organizar un formulario único con índice lateral:
  - Datos generales: nombre, sede, contacto y áreas temáticas.
  - Fechas clave: inscripción, presentación y realización.
  - Reglas de trabajos: límites de autores/palabras clave y repetición respecto del título.
  - Evaluación: anonimato, modalidad de publicación y fecha por lote.
- Permitir acceso directo a cada sección, manteniendo los cambios y un único guardado.
- Explicar las opciones y booleanos junto a los campos.
- Mostrar warnings junto a los campos al modificar datos sensibles. La confirmación única muestra todos los cambios con valores **Antes / Ahora**, sin repetir warnings ni consecuencias.
- Incorporar la misma explicación de simple ciego/doble ciego en creación y edición.
- Implementar carga, error, reintento, permisos, éxito, prevención de doble envío y advertencia al salir con cambios pendientes.
- Actualizar las vistas afectadas tras un guardado exitoso.
- Mantener la organización preparada para una futura sección de datos bancarios, sin implementarla ni mostrar un bloque vacío.

## Reglas relevantes

- SUPER_ADMIN puede editar cualquier congreso; ADMINISTRATOR sólo el que administra, con participación activa e institución completa.
- Usar `GET/PUT /api/congresses/{code}` con contrato completo, sin reutilizar el contrato legacy que actualiza sólo el nombre por ID numérico.
- Nombre, sede, contacto y al menos un área temática son obligatorios.
- Límites opcionales: sin valor se conserva `null`; valores informados enteros positivos y mínimo de palabras clave no mayor al máximo.
- Las fechas deben conservar rangos y cronología. Las pasadas se permiten únicamente sin cambios; las modificadas deben ser futuras.
- Cambiar fechas principales o la fecha programada de publicación activa notificaciones a participantes activos con usuarios habilitados; advertirlo sin garantizar entrega de correo.
- Cambios de anonimato, publicación, eliminación/renombrado de áreas y reglas más restrictivas se permiten con warning y confirmación, sin bloqueos nuevos por actividad.
- El backend acordado define simple ciego como autores ocultos para el evaluador y evaluador visible para los autores; doble ciego oculta ambas identidades entre las partes. Administradores conservan visibilidad.
- La explicación anterior reemplaza la interpretación diferente de simple ciego presente en la captura de creación.
- IMMEDIATE publica nuevas evaluaciones al crearlas; pasar desde BATCH no libera las que ya estaban pendientes.
- BATCH exige fecha; la implementación actual no publica automáticamente al llegar esa fecha. Cambiar de modalidad no vuelve a ocultar evaluaciones publicadas.
- La condición gratuita/paga, arancel y moneda son inmutables; actualización debe respetar esa restricción.
- No prometer migración o revalidación retroactiva de trabajos ni calcular afectados sin soporte real del backend.
- Validar la integración en Docker y la pantalla a 1366 × 768 y 1920 × 1080.

## Fuera de alcance

- Edición de datos bancarios: queda pendiente para una futura sección integrada al mismo índice.
- Cambiar condición gratuita/paga, arancel o moneda.
- Habilitar/deshabilitar el congreso dentro de este formulario.
- Liberar evaluaciones o migrar pendientes entre modalidades.
- Implementar publicación automática por fecha.
- Migrar, corregir o revalidar trabajos existentes.
- Gestión de participantes, roles, trabajos o pagos.
- Cambios generales al MainLayout o modificaciones de backend en esta tarjeta.
- Generar nuevas capturas hasta que el responsable lo solicite; se eliminaron las anteriores de esta funcionalidad.

El ID y la publicación en Trello quedan pendientes de asignar destino. El frontend está implementado, con build, TypeScript y pruebas de reglas ejecutadas en Docker. La persistencia y los permisos reales quedan pendientes de validación con una cuenta de prueba mediante inicio de sesión normal. El backend utiliza UTC para parte de las validaciones de fechas; ver los límites y la evidencia en la especificación.
