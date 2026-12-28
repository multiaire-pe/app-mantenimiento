# Producto

Qué hace la plataforma y para quién. El detalle de cada módulo está en `MODULES.md`.

## Quién la usa

| Persona | Usa | Para |
|---|---|---|
| Administración | la web | planificar, registrar, exportar y configurar |
| Supervisores | la web, solo en las apps que tienen asignadas | operar su módulo |
| Técnicos | el bot de Telegram | marcar asistencia, registrar actividades con fotos, observaciones y parámetros |

La web no está pensada para técnicos.

## Módulos

| Módulo | Archivo | Qué resuelve |
|---|---|---|
| Inicio | `index.html` | Entrada con las apps que cada rol puede abrir |
| Inv. Equipos | `inventario_multiaire.html` | Equipos por cliente y sede |
| Mantenimiento | `mantenimiento_multiaire.html` | Actividades por equipo y período, fotos y parámetros |
| Itinerario | `itinerario.html` | Visitas y actividades de cada técnico por día |
| Insumos | `insumos.html` | Herramientas y materiales: existencias, movimientos y verificación |
| Asistencia | `asistencia_multiaire.html` | Marcajes, horas extra, feriados y ausencias |
| Rendición de Caja | `comprobantes.html` | Lectura de comprobantes por foto |
| Proveedores | `proveedores.html` | Directorio e historial de compras |
| Observaciones | `observaciones.html` | Hallazgos en equipos |
| Personal | `personal.html` | Expediente del colaborador |
| Clientes | `clientes.html` | Ficha, contrato, sedes y actividades por tipo de equipo |
| Informes | `informes.html` | Informe de mantenimiento por sede y período |
| Operatividad | `operatividad.html` | Porcentaje de equipos operativos por sede |
| KPIs | `kpis.html` | Desempeño de técnicos |
| Configuración | `configuracion.html` | Respaldo, tipos de trabajo y feriados |
| Toma de parámetros | `parametros.html` | Mini App de Telegram |
| Marcar asistencia | `asistencia_app.html` | Mini App de Telegram |

En el inicio, **Configuración es siempre la última tarjeta**.

## Decisiones de producto

- El bot no pregunta quién hizo una actividad: sale de la planificación del itinerario.
- Ir a la misma sede no convierte una actividad en trabajo de cuadrilla. Cuenta para quien la tiene asignada o para quien la registró.
- Los KPIs miden desde el 21-dic-2026.
- WhatsApp está apagado; el canal de los técnicos es Telegram.
- Tottus trabaja por bimestres.
