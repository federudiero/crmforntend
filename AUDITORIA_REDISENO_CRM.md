# Auditoría de interfaz y navegación de CRMSISTEM

Fecha: 24 de noviembre de 2026.

## Alcance verificado

- Frontend React 19 + Vite 7, React Router, Tailwind CSS 4 y DaisyUI 5.
- Autenticación y rol resueltos en `src/pages/home.jsx`; los administradores reciben `AdminPanel` y los vendedores `SellerCrmManagement`.
- El frontend consume el contrato existente `POST /api/crmManagement` mediante `src/services/crmManagement.js`.
- El corte entre operación nueva e histórico está implementado en backend mediante `CRM_OPERATION_START_AT` y `lib/crmOperationalScope.js`.
- La oportunidad recurrente independiente está implementada en backend mediante `lib/crmOpportunityCycle.js` y sus pruebas.
- No se encontró `CRM Pintureria - Leads entrantes.xlsx`. Solo está disponible `crmbackend-master/exports/contactos-crm.xlsx`, que es una exportación distinta. No se inventaron ni migraron columnas.

## Matriz de auditoría

| Sección anterior | Componentes | Indicadores o funciones | Fuente real | Duplicación observada | Nueva ubicación | Riesgo |
|---|---|---|---|---|---|---|
| Tarjetas superiores administrativas | `AdminPanel.jsx` | Vendedores por zona y accesos | Firestore (`wabaNumbers`, `users`) | Repetía accesos con las pestañas inferiores | Configuración / Administración | Medio: escritura directa en Firestore preservada |
| Dashboard heredado | `LegacyAdminPanel` dentro de `AdminPanel.jsx` | Conversaciones, agentes, zonas, etiquetas y detalle diario | Firestore (`conversations`, `users`) | Solapaba contactos, atención y vendedores de Gestión CRM | Herramientas anteriores, accesible desde Configuración | Alto: consultas históricas y paginación propias; no se eliminó |
| Gestión CRM única y extensa | `AdminCrmManagement.jsx` | Contactos, atención, chatbot, Excel, marketing, vendedores, ventas y seguimientos | `crmManagement: dashboard` y `marketing_dashboard` | La misma pantalla concentraba casi todos los dominios | Gestión comercial, Publicidad, Vendedores e Histórico | Bajo: solo se separó presentación; contratos intactos |
| Dashboard general parcial | `ExecutiveDashboard.jsx` | Contactos, atención, calidad e inventario | `crmManagement: dashboard`, `inventory` | Repetía métricas detalladas y stock que ya tenían módulos | Inicio: cuatro KPI, embudo, prioridades y resumen publicitario | Bajo |
| Bandeja chatbot | `ChatbotInbox.jsx` | Bot, solicitudes de ayuda, pedidos y transferencias | `crmManagement: dashboard` | Pedidos y conversaciones compartían bandeja sin contexto | Conversaciones y Pedidos con vistas de entrada diferenciadas | Bajo |
| Canales de conversación | `SellerCrmManagement.jsx`, `CrmContactDetail.jsx` | Chat central, toma humana, métricas individuales y primera respuesta | `dashboard.channelMetrics`, `dashboard.centralInbox`, `detail.centralInbox` | La administración no tenía una entrada que separara ambos canales | Conversaciones / Chat central y WhatsApp Business de vendedores | Bajo: el envío sigue gobernado por flags backend |
| Editor del chatbot | `ChatbotManagementConnected.jsx`, `ChatbotManagement.jsx` | Flujos, simulación, catálogos y runtime | Acciones `chatbot_*` del mismo endpoint | No es duplicación; estaba mezclado conceptualmente con bandeja | Chatbot, con bandeja como entrada y editor separado | Medio: editor sensible; no se modificó su motor |
| Publicidad dentro de Gestión CRM | `MarketingPerformancePanel.jsx` | Inversión, impresiones, clics, atribución, CPL, ventas, facturación y ROAS | `crmManagement: marketing_dashboard`, Meta Marketing API | Repetía un bloque completo dentro del panel comercial | Publicidad | Bajo |
| Vendedores | `AdminVendors.jsx` y tabla de `AdminCrmManagement.jsx` | Configuración de número/usuario y rendimiento | Firestore / `crmManagement: dashboard` | Dos conceptos con el mismo nombre: configuración y desempeño | Vendedores = desempeño; Configuración = números y usuarios | Medio: se conservaron ambos significados separados |
| Productos y stock | `InventoryPanel.jsx` | Productos, stock, mínimos y precios | `/api/inventory` | Aparecía también como tarjetas en Inicio | Productos y stock | Bajo |
| Histórico | Filtro `scope` en `AdminCrmManagement.jsx` | Contactos anteriores al corte | `crmManagement: dashboard` con `scope=historical` | Estaba escondido como filtro dentro de Gestión CRM | Histórico independiente, solo administrador | Bajo |

## Definiciones preservadas

- **Consulta recibida:** fila incluida por el backend en el conjunto filtrado (`metrics.consultationsReceived` / `contactsInPeriod`).
- **Contacto nuevo:** oportunidad que no está marcada como cliente recurrente (`metrics.contactsReceived`).
- **Pedido confirmado:** confirmación explícita del cliente en el chatbot (`chatbotOrderConfirmed`); no equivale a venta ni pago.
- **Venta cerrada:** oportunidad marcada como vendida por la lógica existente (`metrics.sold`).
- **Facturación confirmada:** importe y moneda guardados en `crmConfirmedRevenueAmount` y `crmConfirmedRevenueCurrency`.
- **Respuesta humana:** primera respuesta confirmada por webhook, Cloud API o atención manual válida; no incluye la primera respuesta automática.
- **Contacto atribuible:** coincidencia exacta entre `source_id` del referral y un anuncio accesible. No se agregó atribución textual.
- **Resultado Meta:** acción reportada por Meta. Se mantiene separado de los contactos observados por el CRM.

## Navegación

### Anterior

1. Cuatro tarjetas superiores: Dashboard general, CRM y campañas, Chatbot, Productos y stock.
2. Dentro de CRM: Gestión CRM, Números, Dashboard, Plantillas, Etiquetas y Tareas.
3. Histórico, publicidad, vendedores y pedidos estaban dentro de pantallas extensas o filtros.

### Nueva

1. Inicio.
2. Gestión comercial / Leads y seguimiento.
3. Gestión comercial / Análisis comercial.
4. Conversaciones.
5. Chatbot.
6. Pedidos.
7. Publicidad.
8. Vendedores.
9. Productos y stock.
10. Histórico.
11. Configuración / Administración.
12. Configuración / Herramientas anteriores (compatibilidad temporal).

La selección activa y el estado contraído del sidebar se conservan en `localStorage`. En móvil el menú utiliza un drawer con fondo modal y no modifica el ancho del contenido.

Dentro de **Conversaciones** se separan expresamente:

- Chat central Cloud API: historial comercial capturado, chatbot, derivaciones y toma humana. El envío solo aparece habilitado si el backend confirma piloto, control humano y ventana de 24 horas.
- WhatsApp Business de vendedores: oportunidades y estadísticas verificadas por número. No se importan ni muestran conversaciones personales.

Dentro de **Chatbot** se mantienen bandeja, editor/simulador, catálogos y estadísticas en pestañas independientes. Las simulaciones no suman sesiones reales.

## Cambios de presentación

- Se retiraron del Inicio las tarjetas de inventario, atención detallada y clasificación completa; continúan disponibles en sus módulos.
- Publicidad completa ya no se muestra dentro del flujo principal nuevo de Gestión comercial.
- La configuración de números/vendedores se separó del rendimiento de vendedores.
- Histórico dejó de depender de descubrir el filtro `scope` y tiene una entrada administrativa propia.
- No se eliminó el panel anterior: quedó aislado como compatibilidad mientras se validan equivalencias operativas.

## Riesgos y faltantes reales

- El endpoint de dashboard limita la lista cargada; una bandeja puede representar hasta el límite informado por `coverage`. Hace falta paginación de servidor para garantías globales.
- Los estados detallados de coordinación de pedidos no existen como contrato independiente. La interfaz muestra confirmación y gestión comercial existentes, sin crear estados paralelos.
- No hay un endpoint de perfil independiente en la navegación; el correo, tema, agenda y cierre de sesión permanecen en el encabezado global.
- La ausencia del Excel original impide validar orden, nombres y semántica de sus columnas contra el archivo fuente.
- El bundle principal continúa siendo grande porque los módulos heredados se importan de forma estática. La división dinámica puede realizarse después de validar la navegación.

## Clasificación de herramientas anteriores

| Herramienta | Decisión | Motivo |
|---|---|---|
| Gestión CRM nueva, ficha, clasificación y económicos | Conservar y reubicar | Es la fuente operativa autorizada para oportunidades, seguimientos y cierres |
| Editor, simulador, runtime y catálogos del chatbot | Conservar y unificar visualmente | Comparten contrato `chatbot_*`; el motor y los flags no se modifican |
| Dashboard Firestore heredado de conversaciones/agentes | Ocultar de la navegación principal | Duplica visualmente métricas nuevas, pero mantiene consultas y detalle usados por administración |
| Números WABA y perfiles de vendedores | Reubicar en Configuración | Es configuración de identidad y permisos, no rendimiento comercial |
| Plantillas, etiquetas y tareas | Reubicar en Configuración / herramientas anteriores | Siguen teniendo operaciones propias y no deben eliminarse |
| Envíos antiguos desde `src/services/api.js` | Mantener desactivados | Las guardas impiden reactivar endpoints anteriores; la atención central usa el contrato nuevo y sus controles backend |
| Reportes generados de Playwright | Excluir de entregas futuras | Son artefactos temporales, no funcionalidad del CRM |

## Compatibilidad, seguridad y rollback

- No se cambiaron Firebase Auth, reglas de Firestore, webhooks, endpoints, payloads, permisos, catálogos, precios ni cálculos.
- No se agregaron dependencias.
- No se habilitaron envíos reales.
- No se modificó backend ni se migraron datos.
- Rollback: revertir únicamente los archivos enumerados en la entrega. No hay pasos de datos, Firestore ni variables de entorno que deshacer.
