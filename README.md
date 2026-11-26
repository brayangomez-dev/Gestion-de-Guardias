# 🏢 Suite BI & FinOps — Gestor de Guardias Híbridas (Ticketing)

Aplicación Web Standalone desarrollada sobre **Google Apps Script** con interfaz reactiva bajo directrices **Apple Cupertino Human Interface Guidelines (HIG)**. Proporciona control determinístico, equitativo y automatizado sobre los turnos de asistencia presencial y remota del equipo de BI Ticketing, integrando el calendario de feriados oficiales de Venezuela (LOTTT Art. 184) y sincronización nativa con **Google Calendar** y **Google Mail**.

---

## 🚀 Características Principales

* **Rotación Continua y Equitativa:** Algoritmo determinístico que calcula la guardia presencial en oficina por turnos secuenciales entre los miembros del equipo.
* **Exclusión Automática de Feriados:** Pausa inteligente en días de asueto nacional y bancario según la **LOTTT (Art. 184)** y fuentes oficiales venezolanas, protegiendo al personal de asignaciones en días no laborables.
* **Cuadrícula Mensual Adaptable (DOM. a SÁB.):** Diseño tipo plantilla de calendario con dimensionamiento dinámico y responsivo, encabezados de Domingo a Sábado y visualización superior izquierda del día.
* **Gestión Dinámica de Destinatarios:** Módulo integrado en la interfaz para agregar, visualizar y eliminar correos electrónicos destinatarios, con persistencia central en hoja de cálculo corporativa.
* **Sincronización Bidireccional con Google Calendar:** Publicación de eventos en el calendario del equipo con notificaciones automáticas y limpieza previa de eventos obsoletos.
* **Despacho Automático de Correo Semanal:** Activador programado para ejecutarse todos los viernes a las 8:00 PM (hora de Caracas, Venezuela), despachando la planificación de la semana entrante en formato HTML corporativo.
* **Seguridad Perimetral Zero-Trust IAM:** Validación en dos capas contra la matriz central de permisos (`ACCESOS_PERMISOS`).
* **Soporte Tema Claro / Oscuro:** Conmutador estético persistente en el navegador del usuario.

---

## 🏛️ Arquitectura del Sistema

┌──────────────────────────────────────┐
                  │    Usuario / Navegador Corporativo   │
                  └──────────────────┬───────────────────┘
                                     │
                                     ▼
                         [ doGet() - Zero-Trust ]
                                     │
             ┌───────────────────────┴───────────────────────┐
             │                                               │
             ▼                                               ▼
 [ No Autorizado: 403 ]                          [ Sesión Autorizada ]
  AccesoDenegado.html                              Index.html + Canvas
             │                                               │
             │                                  ┌────────────┴────────────┐
             │                                  ▼                         ▼
             │                          Tablas & Cuadrícula       Gestor de Correos
             │                          (Cupertino Engine)      (Sheets Persistente)
             ▼                                  │                         │
 [ ACCESOS_PERMISOS ]                           ▼                         ▼
  Validación de Correo                  Google Calendar API        Gmail Notification

---

## 📋 Estructura de Hojas de Cálculo (Google Sheets)

El sistema opera con el libro central vinculado mediante su identificador (`SPREADSHEET_PERMISOS_ID`):

### 1. Pestaña de Permisos: `ACCESOS_PERMISOS`
Controla el acceso perimetral de los operadores al sistema.

| Columna | Campo | Descripción | Ejemplo |
| :---: | :--- | :--- | :--- |
| **A** | `ID_REPORTE` | Identificador único del módulo | `A-0021` |
| **B** | `NOMBRE` | Nombre del usuario operador | `Mirian Meza` |
| **C** | `DOMINIO` | Dominio o entidad corporativa | `micasino.com` |
| **D** | `VALOR` | Correo de Google Workspace | `miri8andree@gmail.com` |
| **E** | `ROL` | Privilegio asignado | `ADMINISTRADOR` / `OPERADOR` |
| **F** | `ESTADO` | Estatus de autorización | `ACCESO` |

### 2. Pestaña de Correos: `DESTINATARIOS_NOTIFICACIONES`
Almacena dinámicamente la lista de correos que reciben el rol semanal cada viernes. Esta hoja se crea de forma autónoma en el primer arranque si no existe.

| Columna | Campo | Tipo | Ejemplo |
| :---: | :--- | :--- | :--- |
| **A** | `EMAIL` | Texto (Correo válido) | `ing.informaticabj@gmail.com` |
| **B** | `NOMBRE_ALIAS` | Texto | `Brayan Gomez` |
| **C** | `FECHA_REGISTRO`| Fecha (`dd/mm/yyyy`) | `02/11/2026` |
| **D** | `ESTADO` | Texto | `ACTIVO` |

---

## 📁 Estructura del Proyecto

├── Codigo.gs # Lógica Backend, APIs, IAM, Feriados y disparadores
├── Index.html # Canvas principal, navegación por pestañas y vistas
├── Styles.html # Sistema de diseño Cupertino HIG y cuadrícula responsiva
├── JavaScript.html # Controlador reactivo de interfaz, modales y validaciones
├── AccesoDenegado.html # Pantalla de bloqueo perimetral 403 Fail-Secure
└── README.md # Documentación general del repositorio

---

## ⚙️ Guía de Instalación y Despliegue

### Paso 1: Creación del Proyecto en Google Apps Script
1. Ingresa a [script.google.com](https://script.google.com) y crea un nuevo proyecto.
2. Nómbralo: `Suite BI - Gestor de Guardias Híbridas`.

### Paso 2: Importación de Archivos
Crea en el editor los archivos con sus nombres exactos y reemplaza su contenido:
* `Codigo.gs`
* `Index.html`
* `Styles.html`
* `JavaScript.html`
* `AccesoDenegado.html`

### Paso 3: Configuración de Parámetros Globales
En `Codigo.gs`, valida que el objeto `CONFIG_APP` contenga el ID correcto de tu Google Sheets:

```javascript
const CONFIG_APP = Object.freeze({
  APP_ID: 'A-0021',
  APP_NAME: 'Guardias Operativas',
  SPREADSHEET_PERMISOS_ID: 'TU_ID_DE_GOOGLE_SHEETS_AQUI',
  SHEET_PERMISOS_NAME: 'ACCESOS_PERMISOS',
  SHEET_DESTINATARIOS_NAME: 'DESTINATARIOS_NOTIFICACIONES',
  TIMEZONE: 'America/Caracas',
  FECHA_INICIO_CICLO: new Date(2026, 10, 2, 12, 0, 0)
});

Paso 4: Despliegue como Aplicación Web (Web App)
Haz clic en el botón superior Implementar > Nueva implementación.
Tipo: Aplicación web.
Configuración:
Descripción: Producción v1.0.0
Ejecutar como: Usuario que accede a la aplicación web (o Yo según tu política corporativa).
Quién tiene acceso: Cualquier usuario de la organización (o Cualquier usuario con cuenta Google).
Haz clic en Implementar y copia la URL proporcionada.
Paso 5: Programación del Disparador de Notificaciones
Ingresa a la interfaz web desplegada con una cuenta autorizada en ACCESOS_PERMISOS.
Dirígete a la pestaña Notificaciones & Correo.
Pulsa el botón Configurar Trigger 8 PM.
El sistema programará automáticamente el envío semanal para todos los viernes a las 20:00 (GMT-4).

🗓️ Ciclo de Asignación y Feriados Venezolanos
Día de inicio del ciclo: Lunes 02/11/2026.
Secuencia fija:
Mirian Meza (ID: 0)
Brayan Gomez (ID: 1)
Javier Vargas (ID: 2)
Feriados contemplados según la LOTTT Art. 184:
01 de Enero (Año Nuevo)
Lunes y Martes de Carnaval (Móviles según Pascua)
Jueves y Viernes Santo (Móviles según Pascua)
19 de Abril (Declaración de la Independencia)
01 de Mayo (Día del Trabajador)
24 de Junio (Batalla de Carabobo)
05 de Julio (Día de la Independencia)
24 de Julio (Natalicio de Simón Bolívar)
12 de Octubre (Resistencia Indígena)
24 de Diciembre (Víspera de Navidad)
25 de Diciembre (Navidad)
31 de Diciembre (Fin de Año)
🛡️ Seguridad y Buenas Prácticas
Fail-Secure Architecture: Ante cualquier discrepancia en los registros, el acceso se deniega por defecto con código HTTP 403.
Normalización de Fechas: Las marcas temporales se visualizan de forma uniforme en formato dd/mm/yyyy.
Sanitización de Entradas: Validación por expresiones regulares en todos los campos de correo previo a la inserción en la hoja de cálculo.
Invitaciones de Calendario Seguras: Asignación con confirmación directa y envío de invitaciones únicamente al titular de la guardia.
📄 Licencia
Desarrollado para el ecosistema corporativo de operaciones de MiCasino BI Operations & FinOps. Todos los derechos reservados.

---

### Resumen de la Entrega

Hemos completado el 100% de los archivos del proyecto conforme a tus especificaciones:
1. **`Codigo.gs`**: Persistencia en la hoja `DESTINATARIOS_NOTIFICACIONES`, APIs CRUD de correos y lógica de despacho dinámico.
2. **`Index.html`**: Formulario de correos, cuadrícula de Domingo a Sábado y barra de notas inferior.
3. **`Styles.html`**: Diseño vertical estilo plantilla (Ref. Imagen 3) con dimensiones responsivas, microinteracciones y soporte claro/oscuro.
4. **`JavaScript.html`**: Conexión frontend-backend, gestión de *chips* de correos, normalización `dd/mm/yyyy` y renderizado de calendario.
5. **`README.md`**: Guía técnica completa lista para producción y publicación en GitHub.
