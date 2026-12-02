# 🏢Gestor de Guardias Híbridas (Ticketing)
![Gestor de Guardias Híbridas](lord_valdomero.jpg)
![Estado](https://img.shields.io/badge/estado-producción-success)
![Plataforma](https://img.shields.io/badge/plataforma-Google%20Apps%20Script-4285F4)
![UI](https://img.shields.io/badge/UI-Apple%20Cupertino%20HIG-lightgrey)
![TZ](https://img.shields.io/badge/TZ-America%2FCaracas-informational)
![Licencia](https://img.shields.io/badge/licencia-propietaria-red)

Aplicación Web Standalone desarrollada sobre **Google Apps Script** con interfaz reactiva bajo directrices **Apple Cupertino Human Interface Guidelines (HIG)**. Proporciona control determinístico, equitativo y automatizado sobre los turnos de asistencia presencial y remota del equipo de BI Ticketing, integrando el calendario de feriados oficiales de Venezuela (**LOTTT Art. 184**) y sincronización nativa con **Google Calendar** y **Gmail**.

---

## 📑 Tabla de Contenidos

1. [Características principales](#-características-principales)
2. [Arquitectura del sistema](#️-arquitectura-del-sistema)
3. [Requisitos](#-requisitos)
4. [Estructura del proyecto](#-estructura-del-proyecto)
5. [Hojas de cálculo](#-estructura-de-hojas-de-cálculo-google-sheets)
6. [Instalación y despliegue](#️-instalación-y-despliegue)
7. [Ciclo de asignación y feriados](#️-ciclo-de-asignación-y-feriados-venezolanos)
8. [Seguridad y buenas prácticas](#️-seguridad-y-buenas-prácticas)
9. [Referencia rápida de funciones backend](#-referencia-rápida-de-funciones-backend)
10. [Solución de problemas](#-solución-de-problemas-faq)
11. [Changelog](#-changelog)
12. [Licencia](#-licencia)

---

## 🚀 Características Principales

- **Rotación Continua y Equitativa:** Algoritmo determinístico que calcula la guardia presencial en oficina por turnos secuenciales entre los miembros del equipo.
- **Exclusión Automática de Feriados:** Pausa inteligente en días de asueto nacional y bancario según la **LOTTT (Art. 184)** y fuentes oficiales venezolanas, protegiendo al personal de asignaciones en días no laborables.
- **Cuadrícula Mensual Adaptable (DOM. a SÁB.):** Diseño tipo plantilla de calendario con dimensionamiento dinámico y responsivo, encabezados de Domingo a Sábado y visualización superior izquierda del día.
- **Gestión Dinámica de Destinatarios:** Módulo integrado en la interfaz para agregar, visualizar y eliminar correos electrónicos destinatarios, con persistencia central en hoja de cálculo corporativa.
- **Sincronización con Google Calendar (push + cleanup):** Publicación de eventos en el calendario del equipo con notificaciones automáticas y limpieza previa de eventos obsoletos generados por el propio sistema.
- **Despacho Automático de Correo Semanal:** Activador programado para ejecutarse todos los viernes a las 8:00 PM (hora de Caracas, Venezuela), despachando la planificación de la semana entrante en formato HTML corporativo.
- **Seguridad Perimetral Zero-Trust IAM:** Validación en dos capas contra la matriz central de permisos (`ACCESOS_PERMISOS`).
- **Soporte Tema Claro / Oscuro:** Conmutador estético persistente en el navegador del usuario.

---

## 🏛️ Arquitectura del Sistema

```
┌──────────────────────────────────────────────┐
│       Usuario / Navegador Corporativo        │
└──────────────────────┬───────────────────────┘
                       │
                       ▼
             ┌───────────────────┐
             │  doGet() — IAM    │
             └─────────┬─────────┘
                       │
        ┌──────────────┴───────────────┐
        │                              │
        ▼                              ▼
┌──────────────────┐         ┌──────────────────────────┐
│ No Autorizado    │         │  Sesión Autorizada       │
│ 403 Fail-Secure  │         │  Index.html + Canvas     │
│ AccesoDenegado   │         └──────────┬───────────────┘
└──────────────────┘                    │
                           ┌────────────┴────────────┐
                           ▼                         ▼
                 ┌───────────────────┐     ┌────────────────────┐
                 │ Tablas & Cuadrícula│    │ Gestor de Correos  │
                 │ Cupertino Engine  │     │ Sheets Persistente │
                 └─────────┬─────────┘     └──────────┬─────────┘
                           │                          │
                           ▼                          ▼
                 ┌───────────────────┐     ┌────────────────────┐
                 │ Google Calendar   │     │ Gmail (Notificación)│
                 │ API (push/cleanup)│     │ HTML semanal       │
                 └───────────────────┘     └────────────────────┘
                           │
                           ▼
                 ┌───────────────────┐
                 │ ACCESOS_PERMISOS  │
                 │ Matriz de acceso  │
                 └───────────────────┘
```

---

## 🧩 Requisitos

| Componente | Versión / Requisito |
|------------|---------------------|
| Cuenta | Google Workspace o Gmail personal con acceso a Google Apps Script |
| Permisos OAuth | `spreadsheets`, `calendar`, `gmail.send`, `script.external_request` |
| Navegador | Chrome / Edge / Safari actualizados |
| Google Sheets | Libro central con la hoja `ACCESOS_PERMISOS` ya provisionada |
| Zona horaria | Configurada en Apps Script como `America/Caracas` |

---

## 📁 Estructura del Proyecto

```
Suite-BI-Guardias/
├── Codigo.gs                # Backend: APIs, IAM, feriados, triggers, CRUD correos
├── Index.html               # Canvas principal, navegación por pestañas
├── Styles.html              # Sistema de diseño Cupertino HIG y cuadrícula responsiva
├── JavaScript.html          # Controlador reactivo de UI, modales y validaciones
├── AccesoDenegado.html      # Pantalla 403 Fail-Secure
├── appsscript.json          # (Autogestionado) Zona horaria y scopes OAuth
└── README.md                # Documentación general del repositorio
```

---

## 📋 Estructura de Hojas de Cálculo (Google Sheets)

El sistema opera con el libro central vinculado mediante su identificador (`SPREADSHEET_PERMISOS_ID`).

### 1. Pestaña de Permisos: `ACCESOS_PERMISOS`

Controla el acceso perimetral de los operadores al sistema.

| Columna | Campo | Tipo | Descripción | Ejemplo |
|:-------:|:------|:-----|:------------|:--------|
| **A** | `ID_REPORTE` | Texto | Identificador único del módulo | `A-0021` |
| **B** | `NOMBRE` | Texto | Nombre del usuario operador | `Mirian Meza` |
| **C** | `DOMINIO` | Texto | Dominio o entidad corporativa | `micasino.com` |
| **D** | `VALOR` | Correo | Correo Google Workspace (clave de login) | `miri8andree@gmail.com` |
| **E** | `ROL` | Enum | `ADMINISTRADOR` / `OPERADOR` | `ADMINISTRADOR` |
| **F** | `ESTADO` | Enum | Solo `ACCESO` permite login | `ACCESO` |

> ⚠️ **Fail-Secure:** cualquier fila ausente, con `ESTADO ≠ ACCESO` o con `VALOR` que no coincida con el correo del solicitante → **HTTP 403**.

### 2. Pestaña de Correos: `DESTINATARIOS_NOTIFICACIONES`

Se crea de forma autónoma en el primer arranque si no existe.

| Columna | Campo | Tipo | Obligatorio | Ejemplo |
|:-------:|:------|:-----|:-----------:|:--------|
| **A** | `EMAIL` | Correo válido (regex) | ✅ | `nombre.apellido@correo.com` |
| **B** | `NOMBRE_ALIAS` | Texto | ✅ | `Brayan Gomez` |
| **C** | `FECHA_REGISTRO` | Fecha `dd/mm/yyyy` | Auto | `02/11/2026` |
| **D** | `ESTADO` | Enum `ACTIVO` / `INACTIVO` | ✅ | `ACTIVO` |

---

## ⚙️ Instalación y Despliegue

### Paso 1 — Creación del Proyecto en Google Apps Script

1. Ingresa a [script.google.com](https://script.google.com) y crea un nuevo proyecto.
2. Nómbralo: `Suite BI - Gestor de Guardias Híbridas`.

### Paso 2 — Importación de Archivos

Crea en el editor los archivos con sus nombres exactos y reemplaza su contenido:

- `Codigo.gs`
- `Index.html`
- `Styles.html`
- `JavaScript.html`
- `AccesoDenegado.html`

### Paso 3 — Configuración de Parámetros Globales

En `Codigo.gs`, valida que el objeto `CONFIG_APP` contenga el ID correcto de tu Google Sheets:

```javascript
const CONFIG_APP = Object.freeze({
  APP_ID: 'A-0021',
  APP_NAME: 'Guardias Operativas',
  SPREADSHEET_PERMISOS_ID: 'TU_ID_DE_GOOGLE_SHEETS_AQUI',
  SHEET_PERMISOS_NAME: 'ACCESOS_PERMISOS',
  SHEET_DESTINATARIOS_NAME: 'DESTINATARIOS_NOTIFICACIONES',
  TIMEZONE: 'America/Caracas',
  // ⚠️ En JS los meses son 0-indexed → mes 10 = NOVIEMBRE.
  // Fecha: lunes 02/11/2026 a las 12:00 (mediodía) hora de Caracas.
  FECHA_INICIO_CICLO: new Date(2026, 10, 2, 12, 0, 0)
});
```

### Paso 4 — Zona Horaria del Proyecto (obligatorio)

> 🔴 **Crítico para el disparador de las 8 PM.**  
> Los triggers de Apps Script usan la **zona horaria del proyecto**, no la de `CONFIG_APP.TIMEZONE`.

1. En el editor: **⚙️ Configuración del proyecto → Zona horaria → (GMT-04:00) America/Caracas**.
2. Guarda el proyecto.

### Paso 5 — Despliegue como Aplicación Web

1. Haz clic en **Implementar → Nueva implementación**.
2. **Tipo:** Aplicación web.
3. **Configuración:**
   - **Descripción:** `Producción v1.0.0`
   - **Ejecutar como:** **Yo** *(obligatorio: los triggers de correo/Calendar se ejecutan con la identidad del deployer, no del visitante)*.
   - **Quién tiene acceso:** Cualquier usuario de la organización (o con cuenta Google, según tu política).
4. Haz clic en **Implementar** y copia la URL proporcionada.

### Paso 6 — Programación del Disparador de Notificaciones

1. Ingresa a la URL desplegada con una cuenta autorizada en `ACCESOS_PERMISOS`.
2. Dirígete a la pestaña **Notificaciones & Correo**.
3. Pulsa **Configurar Trigger 8 PM**.
4. El sistema programará el envío semanal **todos los viernes a las 20:00 (GMT-4)**.

> ℹ️ **Nota:** el trigger se crea bajo la identidad del usuario que pulsó el botón. Si el deployer cambia, reprograma el trigger para evitar envíos huérfanos.

---

## 🗓️ Ciclo de Asignación y Feriados Venezolanos

- **Día de inicio del ciclo:** Lunes **02/11/2026** (`dd/mm/yyyy`)
- **Hora de referencia:** 12:00 PM (GMT-4) — usada solo como ancla; el sistema normaliza a `dd/mm/yyyy` para visualización.

### Secuencia fija de rotación

| Orden | Miembro | ID interno |
|:-----:|:--------|:----------:|
| 1 | Mirian Meza | `0` |
| 2 | Brayan Gomez | `1` |
| 3 | Javier Vargas | `2` |

La rotación avanza **turno por turno**, saltando automáticamente cualquier fecha marcada como feriado.

### Feriados contemplados (LOTTT Art. 184)

| Fecha | Feriado | Móvil |
|:------|:--------|:-----:|
| 01 de enero | Año Nuevo | ❌ |
| Lunes de Carnaval | Carnaval | ✅ |
| Martes de Carnaval | Carnaval | ✅ |
| Jueves Santo | Semana Santa | ✅ |
| Viernes Santo | Semana Santa | ✅ |
| 19 de abril | Declaración de la Independencia | ❌ |
| 01 de mayo | Día del Trabajador | ❌ |
| 24 de junio | Batalla de Carabobo | ❌ |
| 05 de julio | Día de la Independencia | ❌ |
| 24 de julio | Natalicio de Simón Bolívar | ❌ |
| 12 de octubre | Día de la Resistencia Indígena | ❌ |
| 24 de diciembre | Víspera de Navidad | ❌ |
| 25 de diciembre | Navidad | ❌ |
| 31 de diciembre | Fin de Año | ❌ |

---

## 🛡️ Seguridad y Buenas Prácticas

- **Fail-Secure Architecture:** ante cualquier discrepancia en los registros (`ACCESOS_PERMISOS` inexistente, correo no listado, `ESTADO ≠ ACCESO`), el acceso se deniega por defecto con **HTTP 403**.
- **Validación en dos capas:** verificación de sesión en `doGet()` + verificación de `ID_REPORTE` contra la matriz de permisos en cada endpoint backend.
- **Normalización de Fechas:** todas las marcas temporales se visualizan en `dd/mm/yyyy` de forma uniforme.
- **Sanitización de Entradas:** validación por expresiones regulares en todos los campos de correo antes de su inserción en la hoja.
- **Invitaciones de Calendario Seguras:** asignación con confirmación directa y envío de invitaciones únicamente al titular de la guardia.
- **Least Privilege:** scopes OAuth restringidos a `spreadsheets`, `calendar` y `gmail.send` (no se solicitan permisos de Drive ni de contactos).

---

## 🔌 Referencia Rápida de Funciones Backend

| Función | Propósito |
|:--------|:----------|
| `doGet(e)` | Entrada HTTP, valida IAM y sirve `Index.html` o `AccesoDenegado.html` |
| `obtenerMatrizAccesos()` | Lee `ACCESOS_PERMISOS` y normaliza claves |
| `listarDestinatarios()` | Devuelve correos activos desde `DESTINATARIOS_NOTIFICACIONES` |
| `agregarDestinatario(email, alias)` | Valida regex, evita duplicados y persiste en la hoja |
| `eliminarDestinatario(email)` | Soft-delete (`ESTADO = INACTIVO`) o borrado físico según política |
| `generarCuadriculaMensual(anio, mes)` | Devuelve la matriz DOM→SÁB con guardias y feriados resueltos |
| `publicarEnCalendario()` | Push a Google Calendar + cleanup de eventos obsoletos del sistema |
| `enviarCorreoSemanal()` | Despacha HTML corporativo a destinatarios activos |
| `configurarTriggerSemanal()` | Crea el trigger de viernes 20:00 (GMT-4) |

---

## 🆘 Solución de Problemas (FAQ)

| Síntoma | Causa probable | Solución |
|:--------|:---------------|:---------|
| Acceso 403 incluso con correo correcto | `ESTADO ≠ ACCESO` o `ID_REPORTE` no coincide | Revisar fila en `ACCESOS_PERMISOS` |
| El correo semanal llega a la hora equivocada | Zona horaria del **proyecto** distinta de `America/Caracas` | Ajustar en ⚙️ Configuración del proyecto |
| El trigger no envía correo | Se creó bajo otra identidad / fue revocado | Reprogramar desde la UI con la cuenta correcta |
| Eventos duplicados en Calendar | Cleanup falló por cambio de descripción | Ejecutar `publicarEnCalendario()` manualmente |
| “Permiso denegado” al desplegar | Scopes OAuth no autorizados | Reautorizar en Implementar → Administrar implementaciones |
| Cuadrícula desalineada en móvil | Zoom del navegador ≠ 100% | Restablecer zoom o limpiar caché |

---

## 📝 Changelog

### v1.0.0 — Producción inicial
- ✅ Backend `Codigo.gs` con IAM Fail-Secure y CRUD de destinatarios.
- ✅ UI `Index.html` con formulario de correos, cuadrícula DOM→SÁB y barra de notas.
- ✅ `Styles.html` con diseño vertical Cupertino HIG, microinteracciones y tema claro/oscuro.
- ✅ `JavaScript.html` con binding frontend-backend, chips de correos y normalización `dd/mm/yyyy`.
- ✅ `AccesoDenegado.html` con bloqueo perimetral 403.
- ✅ Integración Google Calendar + Gmail + disparador semanal viernes 20:00 (GMT-4).

---

## 📄 Licencia

Desarrollado para el ecosistema corporativo de operaciones de **MiCasino BI Operations & FinOps**.  
**Todos los derechos reservados.** Prohibida su redistribución total o parcial sin autorización expresa.
