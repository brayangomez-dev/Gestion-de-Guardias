/**
 * ============================================================================
 * ARCHIVO: Codigo.gs
 * MÓDULO: Suite BI & FinOps - Gestor de Guardias Híbridas (BI Ticketing)
 * ARQUITECTURA: Zero-Trust IAM contra ACCESOS_PERMISOS (Cols A-H)
 * ID_REPORTE: A-0021 (Guardias Operativas)
 * CONEXIÓN FERIADOS: feriados.com.ve + LOTTT Art. 184 + Google Calendar
 * DESPLIEGUE: Web App Standalone + Trigger Viernes 8:00 PM
 * ============================================================================
 */

const CONFIG_APP = Object.freeze({
  APP_ID: 'A-0021', // Conforme fila 177 de ACCESOS_PERMISOS
  APP_NAME: 'Guardias Operativas',
  SPREADSHEET_PERMISOS_ID: '1DnHS3Xr5drIUDNIK08nsbW3-i43NcOFqXQ4hZnI2VbY',
  SHEET_PERMISOS_NAME: 'ACCESOS_PERMISOS',
  CALENDAR_FERIADOS_VE: 'es.ve#holiday@group.v.calendar.google.com',
  URL_FERIADOS_WEB: 'https://www.feriados.com.ve/',
  TIMEZONE: 'America/Caracas',
  // Ciclo arranca en Noviembre de 2026 (Lunes 02/11/2026) con Mirian Meza
  FECHA_INICIO_CICLO: new Date(2026, 10, 2, 12, 0, 0),
  CACHE_IAM_TTL_OK: 600, // 10 minutos
  CACHE_IAM_TTL_DENIED: 5 // 5 segundos Fail-Secure
});

const EQUIPO = Object.freeze([
  { id: 0, nombre: "Mirian Meza",   email: "miri8andree@gmail.com", avatar: "MM" },
  { id: 1, nombre: "Brayan Gomez",  email: "ing.informaticabj@gmail.com", avatar: "BG" },
  { id: 2, nombre: "Javier Vargas", email: "javiervargas645@gmail.com", avatar: "JV" }
]);

/**
 * Punto de entrada Web App Standalone
 */
function doGet(e) {
  const userEmail = (Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || '').toLowerCase().trim();
  const iamCheck = verificarAccesoZeroTrust_(userEmail);

  if (!iamCheck.autorizado) {
    const templateDenied = HtmlService.createTemplateFromFile('AccesoDenegado');
    templateDenied.userEmail = userEmail || 'No detectado / Sesión anónima';
    templateDenied.motivo = iamCheck.motivo;
    templateDenied.appId = CONFIG_APP.APP_ID;
    templateDenied.timestamp = Utilities.formatDate(new Date(), CONFIG_APP.TIMEZONE, 'dd/MM/yyyy HH:mm:ss');
    templateDenied.scriptId = ScriptApp.getScriptId();

    return templateDenied.evaluate()
      .setTitle('Acceso Restringido - MiCasino Suite')
      .setFaviconUrl('https://micasino.com/favicon.ico')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
  }

  const template = HtmlService.createTemplateFromFile('Index');
  template.usuarioActual = {
    email: userEmail,
    rol: iamCheck.rol,
    nombre: iamCheck.nombre || userEmail.split('@')[0]
  };

  return template.evaluate()
    .setTitle('Gestión de Guardias Híbridas | MiCasino BI')
    .setFaviconUrl('https://micasino.com/favicon.ico')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Inclusión modular de fragmentos HTML
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Verificación IAM Zero-Trust contra Google Sheet con L1 Cache
 * Esquema: A=ID_REPORTE, B=NOMBRE, C=DOMINIO, D=VALOR (EMAIL), E=ROL, F=ESTADO
 */
function verificarAccesoZeroTrust_(email) {
  if (!email) return { autorizado: false, motivo: 'Usuario anónimo no identificado por Google Workspace.' };

  const cache = CacheService.getScriptCache();
  const cacheKey = 'IAM_' + Utilities.base64Encode(email).substring(0, 32);
  const cachedVal = cache.get(cacheKey);

  if (cachedVal) {
    return JSON.parse(cachedVal);
  }

  try {
    const ss = SpreadsheetApp.openById(CONFIG_APP.SPREADSHEET_PERMISOS_ID);
    const sheet = ss.getSheetByName(CONFIG_APP.SHEET_PERMISOS_NAME);
    if (!sheet) {
      return { autorizado: false, motivo: 'Pestaña ACCESOS_PERMISOS no encontrada en el centro de accesos.' };
    }

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return { autorizado: false, motivo: 'Matriz ACCESOS_PERMISOS vacía.' };
    }

    const rows = sheet.getRange(2, 1, lastRow - 1, 7).getValues();
    let match = null;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const idReporte = String(row[0] || '').trim().toUpperCase();
      const reportName = String(row[1] || '').trim();
      const valorEmail = String(row[3] || '').trim().toLowerCase();
      const rol = String(row[4] || 'OPERADOR').trim().toUpperCase();
      const estado = String(row[5] || '').trim().toUpperCase();

      if (idReporte === CONFIG_APP.APP_ID && valorEmail === email) {
        if (estado === 'ACCESO') {
          match = {
            autorizado: true,
            email: email,
            nombre: reportName || email.split('@')[0],
            rol: rol
          };
          break;
        } else {
          return { autorizado: false, motivo: `Tu estatus actual es '${estado}' (Inactivo o Bloqueado).` };
        }
      }
    }

    if (match) {
      cache.put(cacheKey, JSON.stringify(match), CONFIG_APP.CACHE_IAM_TTL_OK);
      return match;
    }

    const denied = { autorizado: false, motivo: `El correo '${email}' no tiene permiso activo para '${CONFIG_APP.APP_ID}'.` };
    cache.put(cacheKey, JSON.stringify(denied), CONFIG_APP.CACHE_IAM_TTL_DENIED);
    return denied;
  } catch (err) {
    Logger.log('Error IAM Zero-Trust: ' + err.toString());
    return { autorizado: false, motivo: 'Excepción de autenticación perimetral: ' + err.message };
  }
}

/**
 * Obtiene el mapa completo de turnos para un mes y año específico (incluye fines de semana para Google Calendar)
 */
function apiObtenerCalendarioMes(anio, mes) {
  verificarPermisoEjecucion_();

  const feriadosMap = obtenerFeriadosVenezuela_(anio, mes);
  const primerDia = new Date(anio, mes, 1);
  const ultimoDia = new Date(anio, mes + 1, 0);

  const diasSemana = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const turnos = [];
  const balance = {};
  EQUIPO.forEach(e => { balance[e.nombre] = 0; });

  for (let d = new Date(primerDia); d <= ultimoDia; d.setDate(d.getDate() + 1)) {
    const diaSem = d.getDay();
    const esFinDeSemana = (diaSem === 0 || diaSem === 6);
    const fechaIso = Utilities.formatDate(d, CONFIG_APP.TIMEZONE, "yyyy-MM-dd");
    const esFeriado = feriadosMap[fechaIso] || null;

    if (esFinDeSemana) {
      turnos.push({
        fecha: fechaIso,
        dia: diasSemana[diaSem],
        esFinDeSemana: true,
        esFeriado: !!esFeriado,
        motivoFeriado: esFeriado,
        presencial: null,
        remotos: []
      });
      continue;
    }

    if (esFeriado) {
      turnos.push({
        fecha: fechaIso,
        dia: diasSemana[diaSem],
        esFinDeSemana: false,
        esFeriado: true,
        motivoFeriado: esFeriado,
        presencial: null,
        remotos: EQUIPO.map(e => e.nombre)
      });
      continue;
    }

    const diasLaborables = contarDiasLaborablesSinFeriados_(CONFIG_APP.FECHA_INICIO_CICLO, d);
    const indiceTurno = ((diasLaborables % EQUIPO.length) + EQUIPO.length) % EQUIPO.length;

    const presencial = EQUIPO[indiceTurno];
    const remotos = EQUIPO.filter((_, idx) => idx !== indiceTurno).map(e => e.nombre);
    balance[presencial.nombre]++;

    turnos.push({
      fecha: fechaIso,
      dia: diasSemana[diaSem],
      esFinDeSemana: false,
      esFeriado: false,
      motivoFeriado: null,
      presencial: presencial,
      remotos: remotos
    });
  }

  return {
    anio: anio,
    mes: mes,
    turnos: turnos,
    balance: balance,
    equipo: EQUIPO
  };
}

/**
 * Cuenta días laborables netos (Lunes a Viernes excluyendo Feriados Nacionales)
 */
function contarDiasLaborablesSinFeriados_(fechaInicio, fechaFin) {
  let contador = 0;
  let fInicio = new Date(fechaInicio.getFullYear(), fechaInicio.getMonth(), fechaInicio.getDate(), 12, 0, 0);
  let fFin = new Date(fechaFin.getFullYear(), fechaFin.getMonth(), fechaFin.getDate(), 12, 0, 0);

  const direccion = fInicio <= fFin ? 1 : -1;
  const minYear = Math.min(fInicio.getFullYear(), fFin.getFullYear());
  const maxYear = Math.max(fInicio.getFullYear(), fFin.getFullYear());

  const feriadosCache = {};
  for (let y = minYear; y <= maxYear; y++) {
    Object.assign(feriadosCache, obtenerFeriadosVenezuela_(y, null));
  }

  let cursor = new Date(fInicio);
  while ((direccion === 1 && cursor < fFin) || (direccion === -1 && cursor > fFin)) {
    const dia = cursor.getDay();
    const cursorIso = Utilities.formatDate(cursor, CONFIG_APP.TIMEZONE, "yyyy-MM-dd");

    if (dia !== 0 && dia !== 6 && !feriadosCache[cursorIso]) {
      contador += direccion;
    }
    cursor.setDate(cursor.getDate() + direccion);
  }
  return contador;
}

/**
 * Obtiene feriados oficiales de Venezuela (feriados.com.ve + LOTTT Art. 184)
 */
function obtenerFeriadosVenezuela_(anio, mesFiltro) {
  const mapa = {};
  const cache = CacheService.getScriptCache();
  const cacheKey = `FERIADOS_VE_${anio}_${mesFiltro !== null ? mesFiltro : 'ALL'}`;
  const cachedJson = cache.get(cacheKey);

  if (cachedJson) {
    try {
      return JSON.parse(cachedJson);
    } catch (e) {}
  }

  // 1. Scraping ligero de feriados.com.ve
  if (mesFiltro !== null) {
    try {
      const url = `${CONFIG_APP.URL_FERIADOS_WEB}?mes=${mesFiltro + 1}&anio=${anio}`;
      const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      if (response.getResponseCode() === 200) {
        const html = response.getContentText();
        const regexFeriado = /(\d{1,2})\s+(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\.?\s+([^<\n\r]+)/gi;
        const mesesMap = { ene:1, feb:2, mar:3, abr:4, may:5, jun:6, jul:7, ago:8, sep:9, oct:10, nov:11, dic:12 };
        let match;
        while ((match = regexFeriado.exec(html)) !== null) {
          const diaNum = parseInt(match[1], 10);
          const mesStr = match[2].toLowerCase();
          const mesNum = mesesMap[mesStr];
          const motivo = match[3].replace(/(Puente|Pasado|\d+\s+días)/gi, '').trim();
          if (mesNum && diaNum && motivo) {
            const key = `${anio}-${String(mesNum).padStart(2, '0')}-${String(diaNum).padStart(2, '0')}`;
            mapa[key] = motivo;
          }
        }
      }
    } catch (err) {
      Logger.log("Info feriados.com.ve: " + err.toString());
    }
  }

  // 2. Feriados Oficiales LOTTT Art. 184
  const feriadosFijosLOTTT = [
    { m: 1,  d: 1,  desc: "Año Nuevo" },
    { m: 4,  d: 19, desc: "19 de abril: Declaración de la Independencia" },
    { m: 5,  d: 1,  desc: "Día del Trabajador" },
    { m: 6,  d: 24, desc: "Batalla de Carabobo" },
    { m: 7,  d: 5,  desc: "Día de la Independencia" },
    { m: 7,  d: 24, desc: "Natalicio de Simón Bolívar" },
    { m: 10, d: 12, desc: "Día de la Resistencia Indígena" },
    { m: 12, d: 24, desc: "Víspera de Navidad" },
    { m: 12, d: 25, desc: "Navidad" },
    { m: 12, d: 31, desc: "Fin de Año" }
  ];

  const pascua = calcularDomingoPascua_(anio);
  const addDias = (baseDate, days) => {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + days);
    return Utilities.formatDate(d, CONFIG_APP.TIMEZONE, "yyyy-MM-dd");
  };

  mapa[addDias(pascua, -48)] = mapa[addDias(pascua, -48)] || "Lunes de Carnaval";
  mapa[addDias(pascua, -47)] = mapa[addDias(pascua, -47)] || "Martes de Carnaval";
  mapa[addDias(pascua, -3)]  = mapa[addDias(pascua, -3)]  || "Jueves Santo";
  mapa[addDias(pascua, -2)]  = mapa[addDias(pascua, -2)]  || "Viernes Santo";

  feriadosFijosLOTTT.forEach(f => {
    if (mesFiltro === null || mesFiltro === (f.m - 1)) {
      const key = `${anio}-${String(f.m).padStart(2, '0')}-${String(f.d).padStart(2, '0')}`;
      if (!mapa[key]) mapa[key] = f.desc;
    }
  });

  cache.put(cacheKey, JSON.stringify(mapa), 21600);
  return mapa;
}

function calcularDomingoPascua_(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month, day, 12, 0, 0);
}

function apiSincronizarGoogleCalendar(anio, mes) {
  verificarPermisoEjecucion_();

  const datos = apiObtenerCalendarioMes(anio, mes);
  const calendar = CalendarApp.getDefaultCalendar();
  const inicioBusqueda = new Date(anio, mes, 0, 0, 0, 0);
  const finBusqueda = new Date(anio, mes + 1, 2, 0, 0, 0);
  const eventosExistentes = calendar.getEvents(inicioBusqueda, finBusqueda);

  let eliminados = 0;
  eventosExistentes.forEach(evento => {
    if (evento.getTitle().includes("Guardia Presencial BI")) {
      const fechaEv = evento.isAllDayEvent() ? evento.getAllDayStartDate() : evento.getStartTime();
      if (fechaEv.getFullYear() === anio && fechaEv.getMonth() === mes) {
        evento.deleteEvent();
        eliminados++;
        Utilities.sleep(100);
      }
    }
  });

  let creados = 0;
  datos.turnos.forEach(item => {
    if (item.esFeriado || item.esFinDeSemana || !item.presencial) return;

    const parts = item.fecha.split('-');
    const fechaAsegurada = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12, 0, 0);
    const titulo = `🏢 Guardia Presencial BI: ${item.presencial.nombre}`;

    calendar.createAllDayEvent(titulo, fechaAsegurada, {
      description: `Asignación presencial BI Ticketing.\nResponsable: ${item.presencial.nombre} (${item.presencial.email})`,
      guests: item.presencial.email,
      sendInvites: true
    });
    creados++;
    Utilities.sleep(120);
  });

  return { exito: true, creados: creados, eliminadosPrevios: eliminados };
}

function construirPlantillaCorreo_(esPrueba) {
  const hoy = new Date();
  const proximoLunes = new Date(hoy);
  proximoLunes.setDate(hoy.getDate() + ((1 + 7 - hoy.getDay()) % 7 || 7));

  const nombresDias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"];
  let filasHtml = "";
  const feriadosCache = obtenerFeriadosVenezuela_(proximoLunes.getFullYear(), null);

  for (let i = 0; i < 5; i++) {
    const dia = new Date(proximoLunes);
    dia.setDate(proximoLunes.getDate() + i);
    const fechaIso = Utilities.formatDate(dia, CONFIG_APP.TIMEZONE, "yyyy-MM-dd");
    const fechaTexto = Utilities.formatDate(dia, CONFIG_APP.TIMEZONE, "dd/MM/yyyy");
    const esFeriado = feriadosCache[fechaIso];
    const bgColor = (i % 2 === 0) ? "#FFFFFF" : "#F8FAFC";

    if (esFeriado) {
      filasHtml += `
        <tr style="background-color: #FEF2F2; border-bottom: 1px solid #FEE2E2;">
          <td style="padding: 12px 14px; font-weight: 600; color: #991B1B;">${nombresDias[i]}</td>
          <td style="padding: 12px 14px; color: #B91C1C; font-family: 'SF Mono', Consolas, monospace;">${fechaTexto}</td>
          <td style="padding: 12px 14px; font-style: italic; color: #991B1B;">— Oficina Cerrada —</td>
          <td style="padding: 12px 14px; text-align: right;">
            <span style="background-color: #FEE2E2; color: #991B1B; padding: 4px 12px; border-radius: 9999px; font-weight: 700; font-size: 11px; letter-spacing: 0.05em; text-transform: uppercase; border: 1px solid #FCA5A5;">
              🌴 ${esFeriado}
            </span>
          </td>
        </tr>
      `;
      continue;
    }

    const diasLaborables = contarDiasLaborablesSinFeriados_(CONFIG_APP.FECHA_INICIO_CICLO, dia);
    const indiceTurno = ((diasLaborables % EQUIPO.length) + EQUIPO.length) % EQUIPO.length;
    const presencial = EQUIPO[indiceTurno].nombre;
    const remotos = EQUIPO.filter((_, idx) => idx !== indiceTurno).map(e => e.nombre).join(" y ");

    filasHtml += `
      <tr style="background-color: ${bgColor}; border-bottom: 1px solid #E2E8F0;">
        <td style="padding: 12px 14px; font-weight: 600; color: #0F172A;">${nombresDias[i]}</td>
        <td style="padding: 12px 14px; color: #475569; font-family: 'SF Mono', Consolas, monospace;">${fechaTexto}</td>
        <td style="padding: 12px 14px;">
          <span style="background-color: #EBF5FF; color: #0071E3; padding: 4px 10px; border-radius: 9999px; font-weight: 700; font-size: 12px; border: 1px solid #BFDBFE;">
            🏢 ${presencial}
          </span>
        </td>
        <td style="padding: 12px 14px; color: #64748B; font-size: 13px;">${remotos}</td>
      </tr>
    `;
  }

  const tagPrueba = esPrueba
    ? `<div style="background-color: #FEF3C7; color: #92400E; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; font-weight: 600; font-size: 12px; border: 1px solid #FDE68A; text-align: center;">
         ⚠️ DESPACHO DE AUDITORÍA / CORREO DE PRUEBA
       </div>`
    : "";

  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="margin: 0; padding: 24px; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <div style="max-width: 640px; margin: 0 auto; background-color: #FFFFFF; border-radius: 16px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.04);">
        <div style="background-color: #0F172A; padding: 24px; border-bottom: 1px solid #1E293B;">
          <table style="width: 100%;">
            <tr>
              <td>
                <span style="color: #38BDF8; font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase;">MiCasino BI Ticketing</span>
                <h1 style="color: #FFFFFF; font-size: 20px; font-weight: 700; margin: 4px 0 0 0;">Rol Semanal de Guardia Híbrida</h1>
              </td>
              <td style="text-align: right;">
                <span style="background-color: #1E293B; color: #94A3B8; padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 500;">
                  Semana del ${Utilities.formatDate(proximoLunes, CONFIG_APP.TIMEZONE, "dd/MM/yyyy")}
                </span>
              </td>
            </tr>
          </table>
        </div>

        <div style="padding: 24px;">
          ${tagPrueba}
          <p style="color: #334155; font-size: 14px; line-height: 22px; margin: 0 0 20px 0;">
            Estimado equipo, a continuación se detalla la planificación de asistencia presencial en oficina correspondiente a la próxima semana:
          </p>

          <table style="width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid #E2E8F0; border-radius: 10px; overflow: hidden; font-size: 13px;">
            <thead>
              <tr style="background-color: #F1F5F9; color: #475569; text-transform: uppercase; font-size: 11px; letter-spacing: 0.05em;">
                <th style="padding: 10px 14px; text-align: left;">Día</th>
                <th style="padding: 10px 14px; text-align: left;">Fecha</th>
                <th style="padding: 10px 14px; text-align: left;">Presencial</th>
                <th style="padding: 10px 14px; text-align: left;">Remoto</th>
              </tr>
            </thead>
            <tbody>
              ${filasHtml}
            </tbody>
          </table>

          <div style="margin-top: 20px; padding: 14px; background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; font-size: 12px; color: #475569; line-height: 18px;">
            ℹ️ <b>Políticas de Guardia:</b> Los eventos han sido sincronizados en sus calendarios de Google Workspace. En caso de permutas o fuerza mayor, favor canalizar con antelación en el canal interno de BI Ticketing.
          </div>
        </div>

        <div style="background-color: #F8FAFC; padding: 16px 24px; border-top: 1px solid #E2E8F0; text-align: center;">
          <p style="margin: 0; color: #94A3B8; font-size: 11px;">
            Notificación automática generada por FinOps & BI Operations Suite • Caracas, Venezuela
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  return { htmlBody, proximoLunes };
}

function enviarSemanarioViernes() {
  const { htmlBody, proximoLunes } = construirPlantillaCorreo_(false);
  const correosDestino = EQUIPO.map(e => e.email).join(",");
  const asunto = `📋 Rol de Guardia Híbrida - Semana ${Utilities.formatDate(proximoLunes, CONFIG_APP.TIMEZONE, "dd/MM/yyyy")}`;

  MailApp.sendEmail({
    to: correosDestino,
    subject: asunto,
    htmlBody: htmlBody
  });

  Logger.log(`✅ Despacho programado de viernes 8 PM enviado a: ${correosDestino}`);
}

function apiEnviarCorreoPrueba() {
  verificarPermisoEjecucion_();

  const { htmlBody, proximoLunes } = construirPlantillaCorreo_(true);
  const correosDestino = EQUIPO.map(e => e.email).join(",");
  const asunto = `[AUDITORÍA / PRUEBA] Rol de Guardia Híbrida - Semana ${Utilities.formatDate(proximoLunes, CONFIG_APP.TIMEZONE, "dd/MM/yyyy")}`;

  MailApp.sendEmail({
    to: correosDestino,
    subject: asunto,
    htmlBody: htmlBody
  });

  return {
    exito: true,
    destinatarios: correosDestino,
    fechaSemana: Utilities.formatDate(proximoLunes, CONFIG_APP.TIMEZONE, "dd/MM/yyyy")
  };
}

function apiConfigurarTriggerViernes8PM() {
  verificarPermisoEjecucion_();

  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(t => {
    if (t.getHandlerFunction() === 'enviarSemanarioViernes') {
      ScriptApp.deleteTrigger(t);
    }
  });

  ScriptApp.newTrigger('enviarSemanarioViernes')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.FRIDAY)
    .atHour(20)
    .nearMinute(0)
    .inTimezone(CONFIG_APP.TIMEZONE)
    .create();

  return { exito: true, mensaje: 'Activador programado con éxito: Todos los viernes a las 8:00 PM (America/Caracas).' };
}

function verificarPermisoEjecucion_() {
  const email = (Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || '').toLowerCase().trim();
  const iam = verificarAccesoZeroTrust_(email);
  if (!iam.autorizado) {
    throw new Error('ACCESO DENEGADO (Zero-Trust): Tu usuario no posee permisos para ejecutar esta acción.');
  }
}