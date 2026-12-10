# CRMSISTEM - Chatbot comercial - Etapa 2 frontend

Fecha de cierre: 2026-11-16.

## Estado

La Etapa 2 frontend queda implementada y verificada. El editor es exclusivamente administrativo, usa los contratos del backend y no escribe directamente en Firestore. Publicar sólo crea un snapshot administrativo: la interfaz muestra de forma permanente que WhatsApp está deshabilitado y el backend conserva `runtimeEnabled: false`.

## Integración realizada

- Se agregó el módulo `Chatbot` al panel administrativo existente.
- El componente conectado usa el servicio CRM autenticado; la vista no contiene reglas del motor.
- Crear, editar, duplicar, borrar lógicamente, publicar, listar versiones y restaurar respetan `expectedRevision`.
- Un HTTP 409 conserva los cambios locales y ofrece una recarga explícita.
- El editor soporta texto, número, botones, lista, ubicación y contacto; obligatoriedad, validaciones, opciones, bifurcaciones, destinos, reordenamiento e intentos máximos.
- Validación y simulación llaman a `chatbot_validate` y `chatbot_simulate`.
- El simulador incluye transferencia anticipada con `Hablar con un vendedor`.
- Los errores del backend se asocian y desplazan al paso correspondiente.
- La presentación es mobile-first y reutiliza Tailwind/DaisyUI y los componentes visuales existentes.

## Contratos backend reutilizados

- `chatbot_validate`
- `chatbot_simulate`
- `chatbot_flows_list`
- `chatbot_flow_get`
- `chatbot_flow_create`
- `chatbot_flow_update`
- `chatbot_flow_duplicate`
- `chatbot_flow_delete`
- `chatbot_flow_publish`
- `chatbot_flow_versions`
- `chatbot_flow_restore`

Todas las operaciones pasan por `/api/crmManagement` con Firebase ID token. No hay imports de Firestore en los componentes del chatbot.

## Archivos de implementación

- `src/components/AdminPanel.jsx`: navegación administrativa y montaje del módulo.
- `src/components/crm/ChatbotManagementConnected.jsx`: adaptación del servicio autenticado a la vista.
- `src/components/crm/ChatbotManagement.jsx`: CRUD, publicación, historial, concurrencia y recorrido.
- `src/components/crm/ChatbotQuestionEditor.jsx`: editor de pasos.
- `src/components/crm/ChatbotSimulator.jsx`: simulador conectado al backend.
- `src/lib/chatbotEditor.js`: operaciones locales de edición; no valida ni ejecuta el flujo.
- `src/services/crmManagement.js`: contratos HTTP.

## Archivos de prueba

- `tests/chatbotEditor.test.js`: seis pruebas unitarias de edición.
- `tests/chatbotManagement.visual.spec.js`: cuatro pruebas de interfaz en desktop y móvil.
- `tests/chatbot-preview/*`: entorno Vite aislado y API de contrato en memoria. No inicializa Auth, Firestore ni Meta.
- `playwright.chatbot.config.js`: matriz Chromium desktop/Pixel 5.
- `test-artifacts/chatbot/desktop.png` y `test-artifacts/chatbot/mobile.png`: evidencia visual local.

La API en memoria sólo es un doble de prueba de la interfaz. La validación y la máquina reales siguen probándose en el backend.

## Pruebas ejecutadas

1. `node --test tests/chatbotEditor.test.js`: 6 aprobadas, 0 fallidas.
2. `npx playwright test --config playwright.chatbot.config.js`: 4 aprobadas, 0 fallidas; desktop y Pixel 5.
3. `npm run build`: aprobado con Vite 7.1.2, 2050 módulos. No ocurrió `EPERM`.
4. Lint dirigido de todos los archivos de esta implementación: 0 errores, 4 advertencias históricas de hooks en `AdminPanel.jsx`.
5. `npm run lint` completo: falla por 3 errores preexistentes y ajenos a Chatbot: `react-refresh/only-export-components` en `src/components/admin/InventoryPanel.jsx`, y dos `no-unreachable` en `src/services/api.js`. También informa 11 advertencias existentes.
6. Backend completo después de Etapa 3: 55 pruebas aprobadas, 0 fallidas.

La prueba visual cubre creación, edición de preguntas, validación, simulación, transferencia, publicación, restauración, duplicación, borrado lógico y HTTP 409. Durante ella se detectó y corrigió que la recarga posterior al borrado limpiaba el aviso de éxito.

## Autorización

La sección sólo se monta dentro de `AdminPanel`, que ya depende del control administrativo existente. La seguridad efectiva no depende de React: el backend rechaza actores sin `isAdmin`, comprobado por las pruebas de gestión. No se modificó Auth ni el modelo de claims.

## Limitaciones y riesgos

- No se hizo una prueba contra Firestore real ni con números reales; fue deliberado.
- La prueba visual usa un doble de los contratos, no sustituye las pruebas del motor backend.
- El bundle principal conserva la advertencia existente de tamaño superior a 500 kB.
- El lint global continúa rojo por los tres errores ajenos indicados arriba.
- Las capturas completas son extensas porque documentan editor, simulador e historial en una sola imagen.

## Variables, índices y dependencias

No se agregaron dependencias, variables de entorno, reglas ni índices para Etapa 2 frontend.

## Prueba manual segura

1. Iniciar backend y frontend con credenciales de desarrollo autorizadas.
2. Ingresar como administrador y abrir `Administración > Chatbot`.
3. Crear un borrador, agregar tipos de preguntas y configurar destinos.
4. Validar y simular; comprobar errores, rutas y transferencia.
5. Guardar, publicar un snapshot y confirmar la etiqueta `runtime false`.
6. Restaurar una versión, duplicar y borrar lógicamente.
7. Abrir dos sesiones sobre el mismo flujo; guardar desde una y confirmar HTTP 409 en la otra.
8. Ingresar como vendedor y confirmar que no se muestra el panel; cualquier llamada manual al backend debe devolver 403.

## Rollback

1. Retirar el montaje/import de `ChatbotManagementConnected` en `src/components/AdminPanel.jsx`.
2. Revertir los archivos de `src/components/crm`, `src/lib/chatbotEditor.js` y las funciones chatbot de `src/services/crmManagement.js`.
3. Eliminar los archivos de prueba y esta documentación.
4. No es necesario migrar ni borrar Firestore: el frontend no creó colecciones ni cambió reglas.

No se realizó commit, push ni deploy.
