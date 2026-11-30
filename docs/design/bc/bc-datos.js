/*
 * Datos de los bounded contexts de AtaraxiaDive para las páginas de arquitectura.
 * Extraídos de src/<bc> (clases, puertos, adaptadores y dependencias de constructor) y curados a mano
 * (agrupación de casos de uso, descripciones, desviaciones). Si el código cambia, hay que actualizarlos.
 */
const GUARDAS_JWT = "Dependencias FastAPI que validan el JWT y el rol (JuezDep, OrganizadorDep, AtletaDep). Viven en shared.api y dependen de identidad.api.";
const ES_STORE = { id: "p_es", t: "EventStore", s: "shared.domain", file: "shared/domain/ports/event_store_port.py", kind: "puerto de salida",
  d: "Contrato del event store: append, load, load_from, load_all_streams_with_prefix, load_all_events_ordered. Definido en shared.domain.ports." };
const ES_ADP = { id: "a_es", t: "SQLiteEventStore", s: "shared.infrastructure", file: "shared/infrastructure/event_store/sqlite_event_store.py",
  d: "Event store sobre SQLite (ADR-008): tabla events, un stream por agregado." };

window.BCDATA = {
  orden: ["competencia", "resultados", "notificaciones", "registro", "torneo", "identidad"],

  // ================================================================== COMPETENCIA
  competencia: {
    nombre: "Competencia", tipo: "Core Domain", persist: "Event Sourcing", db: "competencia.db", vista: "hex",
    resumen: "Ciclo de la competencia: grilla de salida, llamado de atletas, resultados, DNS, tarjetas y correcciones. Estado derivado de eventos.",
    evidencia: "SQLiteEventStore sobre competencia.db; agregados Competencia y Performance reconstruidos desde eventos; 18 comandos y 10 consultas; 8 puertos con su adaptador.",
    capas: { domain: 46, application: 27, infrastructure: 11, api: 4 },
    actores: [
      { id: "e_cli", t: "Juez / Organizador", s: "cliente HTTP con JWT", d: "Actores humanos que operan la competencia desde el navegador." },
      { id: "e_pwa", t: "Frontend PWA", s: "React · offline-first", d: "Aplicación web que consume la API REST del BC." }
    ],
    conductores: [
      { id: "d_router", t: "CompetenciaRouter", s: "24 endpoints /competencia", file: "api/router.py",
        d: "Adaptador conductor HTTP (FastAPI). Traduce requests a Commands/Queries y respuestas a JSON. Expone los hooks de integración hacia otros BC.",
        items: ["POST /competencia · /generar-grilla · /ajustar-grilla · /confirmar-grilla", "POST /iniciar · /llamar · /registrar-ap · /registrar-resultado · /registrar-dns", "POST /asignar-tarjeta · /resolver-revision · /finalizar", "GET /estado · /grilla · /progreso · /events · /performance/actual · /andariveles"] },
      { id: "d_schemas", t: "Schemas Pydantic", s: "16 modelos *Body", file: "api/schemas.py", d: "Validación y contrato de entrada de los endpoints (GenerarGrillaBody, RegistrarResultadoBody, AsignarTarjetaBody…)." },
      { id: "d_deps", t: "Dependencies (DI)", s: "arma handlers y adaptadores", file: "api/dependencies.py", d: "Fábrica de handlers: instancia los casos de uso con el event store y los adaptadores.",
        warn: "La capa api importa competencia.infrastructure (13 imports) y competencia.domain (14). Es la raíz de composición del BC, pero CLAUDE.md §2 dice que api solo importa application." },
      { id: "d_exc", t: "Exception handlers", s: "DomainError → 4xx", file: "api/exception_handlers.py", d: "Traduce errores de dominio (DomainError y derivados) a respuestas HTTP 409/422 (RFC 7807, ADR-012)." },
      { id: "d_jwt", t: "Guardas por rol", s: "shared.api · JuezDep…", file: "shared/api/dependencies.py", d: GUARDAS_JWT }
    ],
    entrada: { cmd: { t: "Commands", s: "Command DTO → handler" }, qry: { t: "Queries", s: "Query DTO → handler" } },
    comandos: [
      { id: "c_prep", t: "Preparar grilla", s: "5 comandos", file: "application/commands/", uses: ["p_es", "p_pap", "p_dsc", "p_cxt"],
        items: ["GenerarGrillaHandler", "AjustarGrillaHandler", "ConfirmarGrillaHandler", "AsignarJuezPerformanceHandler", "ConfigurarIntervaloOTHandler"], d: "Genera la grilla de salida desde los AP, la ajusta, la confirma y configura jueces e intervalo OT." },
      { id: "c_exec", t: "Ejecutar competencia", s: "5 comandos", file: "application/commands/", uses: ["p_es", "p_cest", "p_and", "p_dsc", "p_pest", "p_hfin"],
        items: ["IniciarCompetenciaHandler", "LlamarAtletaHandler", "RegistrarAPHandler", "RegistrarResultadoHandler", "RegistrarDNSHandler"], d: "Ciclo de ejecución. RegistrarDNS puede cerrar la competencia y dispara el hook de finalización." },
      { id: "c_tarj", t: "Tarjetas y revisión", s: "2 comandos", file: "application/commands/", uses: ["p_es", "p_pest", "p_hfin"], items: ["AsignarTarjetaHandler", "ResolverRevisionHandler"], d: "Asigna la tarjeta (blanca, amarilla, roja) y resuelve la revisión amarilla. Puede finalizar la competencia." },
      { id: "c_corr", t: "Correcciones", s: "2 comandos", file: "application/commands/", uses: ["p_es"], items: ["CorregirResultadoHandler", "CorregirResultadoTrasDNSHandler"], d: "Correcciones posteriores al resultado, incluida la corrección tras un DNS." },
      { id: "c_cierre", t: "Cierre manual", s: "1 comando", file: "application/commands/finalizar_competencia_manual.py", uses: ["p_es", "p_pest"], items: ["FinalizarCompetenciaManualHandler"], d: "Finalización manual de la competencia por el organizador." }
    ],
    consultas: [
      { id: "q_estado", t: "Estado y progreso", s: "5 consultas", file: "application/queries/", uses: ["p_es", "p_dsc", "p_atl", "p_and"],
        items: ["ObtenerEstadoCompetenciaHandler", "ObtenerProgresoHandler", "ObtenerPerformanceActualHandler", "ObtenerProximasPerformancesHandler", "ObtenerAndarivelesActivosHandler"], d: "Estado de la competencia y de la performance en curso." },
      { id: "q_grilla", t: "Grilla y torneo", s: "2 consultas", file: "application/queries/", uses: ["p_es", "p_atl", "p_cxt"], items: ["ObtenerGrillaHandler", "ObtenerCompetenciasPorTorneoHandler"], d: "Grilla de salida con nombres de atletas y listado de competencias de un torneo (proyección)." },
      { id: "q_audit", t: "Auditoría", s: "2 consultas", file: "application/queries/", uses: ["p_es", "p_atl"], items: ["ObtenerEventosHandler", "ObtenerAuditLogHandler"], d: "Stream de eventos y log de auditoría por performance (ADR-018: hash SHA-256)." }
    ],
    dominio: [
      { id: "dm_comp", t: "Competencia", s: "AggregateRoot", file: "domain/aggregates/competencia.py", d: "Aggregate raíz. Gobierna grilla, intervalo OT y el ciclo de la competencia. Estado derivado de eventos.", items: ["Estados: Preparación → Grilla confirmada → En ejecución → Finalizada"] },
      { id: "dm_perf", t: "Performance", s: "AggregateRoot", file: "domain/aggregates/performance.py", d: "Aggregate raíz de cada intento del atleta: AP, llamado, resultado, DNS, tarjeta y correcciones.", items: ["Estados: AnunciadaAP → Llamada → Ejecutada / DNS", "Tarjetas: blanca, blanca con penalizaciones, amarilla, roja"] },
      { id: "dm_grilla", t: "GrillaDeSalida", s: "entidad", file: "domain/entities/grilla_de_salida.py", d: "Orden de salida de los atletas (AP descendente) y andariveles." },
      { id: "dm_serv", t: "CalculadorHash", s: "servicio de dominio", file: "domain/services/", d: "CalculadorHashCompetencia: hash SHA-256 para la auditoría (ADR-018)." },
      { id: "dm_vo", t: "Value Objects", s: "AP · RPFinal · Tarjeta…", file: "domain/value_objects/", d: "Tipos inmutables del lenguaje ubicuo.", items: ["AP, RPFinal, EntradaGrilla, CambioGrilla", "TarjetaAsignacion, ResolucionTarjeta, PenalizacionTecnica", "IntervaloDisciplina, Disciplina", "Enums: EstadoCompetencia, EstadoPerformance, TipoTarjeta, MotivoDQ, TipoPenalizacion"] },
      { id: "dm_ev", t: "Eventos de dominio", s: "15 eventos", file: "domain/events/", d: "Hechos inmutables que se persisten en el event store.", items: ["APRegistrado, AtletaLlamado, ResultadoRegistrado, DNSRegistrado", "TarjetaAsignada, RevisionResuelta, ResultadoCorregido, ResultadoCorregidoTrasDNS", "GrillaDeSalidaGenerada, GrillaDeSalidaAjustada, GrillaConfirmada", "CompetenciaIniciada, CompetenciaFinalizada, IntervaloOTConfigurado, JuezPerformanceAsignado"] },
      { id: "dm_err", t: "Errores de dominio", s: "DomainError + 21", file: "domain/exceptions.py", d: "Invariantes violadas: EstadoInvalidoParaLlamar, MotivoDQObligatorio, GrillaYaConfirmada…" },
      { id: "dm_base", t: "Base compartida", s: "AggregateRoot · DomainEvent", file: "shared/domain/base/", d: "Clases base del Shared Kernel: AggregateRoot (aplica y acumula eventos) y DomainEvent." }
    ],
    externos: {
      db:    { t: "competencia.db", s: "events · competencias_por_torneo", cyl: true, d: "Base SQLite propia del BC (ADR-007). Contiene la tabla events (event store) y la proyección competencias_por_torneo." },
      reg:   { t: "BC Registro", s: "InscripcionRepositoryPort", warn: true, d: "Otro bounded context. Se accede por un puerto que pertenece a Registro." },
      regdb: { t: "registro.db", s: "tabla atletas (lectura)", cyl: true, warn: true, d: "Base de otro BC leída directamente." },
      enum:  { t: "Enum Disciplina", s: "sin I/O", d: "Valor derivado en memoria." },
      resnot:{ t: "BC Resultados · Notif.", s: "P-08 · P-09 · P-11", d: "Resultados calcula el ranking leyendo los streams de Competencia; Notificaciones envía los emails." },
      regap: { t: "BC Registro", s: "DeclararAPInscripcion", warn: true, d: "Registro actualiza el AP de la inscripción." }
    },
    puertos: [
      { p: ES_STORE, a: ES_ADP, x: "db" },
      { p: { id: "p_pest", t: "PerformancesEstado", s: "puerto", d: "Consulta el estado agregado de las performances de una competencia. Método: get_estado." },
        a: { id: "a_pest", t: "PerformancesEstadoAdapter", s: "lee streams performance-*", file: "infrastructure/repositories/performances_estado_adapter.py", d: "Reconstruye el estado de cada performance leyendo sus streams del event store." }, x: "db" },
      { p: { id: "p_cest", t: "CompetenciaEstado", s: "puerto", d: "Estado de la competencia. Métodos: is_plazo_vencido, is_grilla_confirmada, is_en_ejecucion." },
        a: { id: "a_cest", t: "CompetenciaEstadoAdapter", s: "(+ stub de SP1)", file: "infrastructure/repositories/competencia_estado_adapter.py", d: "Deriva el estado del stream de la competencia. Existe además StubCompetenciaEstadoAdapter (infrastructure/competencia_estado_stub.py), implementación fija de SP1." }, x: "db" },
      { p: { id: "p_and", t: "AndarivelesActivos", s: "puerto", d: "Andariveles ocupados por performances en curso. Métodos: get_andariveles_activos, is_andarivel_activo." },
        a: { id: "a_and", t: "AndarivelesActivosAdapter", s: "lee event store", file: "infrastructure/repositories/andariveles_activos_adapter.py", d: "Calcula andariveles activos desde los eventos de las performances." }, x: "db" },
      { p: { id: "p_cxt", t: "CompetenciasPorTorneo", s: "proyección", d: "Proyección competencia ↔ torneo. Métodos: guardar, listar_por_torneo, obtener_por_competencia_id. También la usa el BC Resultados." },
        a: { id: "a_cxt", t: "SQLiteCompetenciasPorTorneo", s: "tabla de proyección", file: "infrastructure/repositories/sqlite_competencias_por_torneo.py", d: "Read model relacional en competencia.db (tabla competencias_por_torneo), fuera del event store." }, x: "db" },
      { p: { id: "p_pap", t: "PerformancesAP", s: "puerto", d: "Performances con AP declarado para armar la grilla. Método: get_performances_con_ap." },
        a: { id: "a_pap", t: "PerformancesAPAdapter", s: "usa puerto de Registro", file: "infrastructure/repositories/performances_ap_adapter.py", d: "Obtiene los AP de las inscripciones para generar la grilla.",
          warn: "Importa registro.domain.ports.InscripcionRepositoryPort: dependencia directa de otro BC. El context map dice que Competencia no consulta a Registro y opera sobre su copia local (Participante)." }, x: "reg" },
      { p: { id: "p_atl", t: "AtletaNombre", s: "puerto", d: "Resuelve el nombre del atleta para mostrar. Método: get_nombre." },
        a: { id: "a_atl", t: "AtletaNombreAdapter", s: "SQL a registro.db", file: "infrastructure/repositories/atleta_nombre_adapter.py", d: "Consulta el nombre completo del atleta.",
          warn: "Abre registro.db con SQL directo. ADR-007 dice que cada BC accede solo a su propio archivo y que la comunicación va por puertos." }, x: "regdb" },
      { p: { id: "p_dsc", t: "DisciplinaDescriptor", s: "puerto", d: "Descriptor de la disciplina (unidad, reglas). Método: describe." },
        a: { id: "a_dsc", t: "DisciplinaDescriptorAdapter", s: "sin I/O", file: "infrastructure/repositories/disciplina_descriptor_adapter.py", d: "Deriva el descriptor directamente del enum Disciplina; no toca ninguna base." }, x: "enum" },
      { p: { id: "p_hfin", t: "Hook OnFinalizada", s: "callable inyectado", kind: "hook", file: "api/router.py", d: "Callback async (competencia_id, disciplina, torneo_id) que los handlers invocan al finalizar una disciplina." },
        a: { id: "a_hfin", t: "callback en app.py", s: "build_on_finalizada_callback", file: "app.py",
          d: "Raíz de composición: calcula ranking (P-08), overall (P-09) y notifica resultados (P-11). Es la integración real con Resultados y Notificaciones: llamada síncrona en proceso, no un bus de eventos.",
          warn: "El context map describe un evento CompetenciaFinalizada en un bus. En el código es un callback global configurado desde app.py." }, x: "resnot" },
      { p: { id: "p_hap", t: "Hook APRegistrado", s: "callable inyectado", kind: "hook", file: "api/router.py", d: "Callback async que el router invoca tras registrar un AP: (competencia_id, atleta_id, disciplina, valor_ap)." },
        a: { id: "a_hap", t: "callback en app.py", s: "build_on_ap_registrado_callback", file: "app.py", d: "Propaga el AP a la inscripción en Registro (DeclararAPInscripcionHandler).",
          warn: "Competencia llama a Registro de forma síncrona: sentido inverso al del context map (Registro → Competencia por ACL)." }, x: "regap" }
    ],
    notas: [
      { t: "Regla de dependencias dentro del BC", h: "<span class='ok'>✓ domain</span> no importa application, infrastructure ni api.<br><span class='ok'>✓ application</span> no importa infrastructure (solo puertos).<br><span class='mal'>✗ api</span> importa infrastructure (13 imports) y domain (14): CLAUDE.md §2 pide solo application." },
      { t: "Dependencias hacia otros BC", h: "<span class='mal'>✗</span> <code>PerformancesAPAdapter</code> usa el puerto de repositorio de Registro.<br><span class='mal'>✗</span> <code>AtletaNombreAdapter</code> lee <code>registro.db</code> con SQL directo.<br><span class='mal'>✗</span> El hook <code>APRegistrado</code> llama a Registro (sentido inverso al context map)." }
    ]
  },

  // ================================================================== RESULTADOS
  resultados: {
    nombre: "Resultados", tipo: "Supporting", persist: "Event Sourcing", db: "resultados.db", vista: "hex",
    resumen: "Rankings por disciplina y Overall por torneo, calculados al finalizar cada competencia y publicados/exportados. La documentación lo rotula «CRUD + proyecciones».",
    evidencia: "Agregados RankingCompetencia y RankingOverall (AggregateRoot) persistidos como streams ranking-{competencia}-{disciplina} en resultados.db (tabla events); 2 ACL propias (Competencia y Registro).",
    capas: { domain: 10, application: 6, infrastructure: 4, api: 1 },
    actores: [
      { id: "e_cli", t: "Organizador / Atleta", s: "cliente HTTP con JWT", d: "Consultan rankings, overall y exportan resultados." },
      { id: "e_pwa", t: "Frontend PWA", s: "portal del atleta · público", d: "Muestra rankings y podios." }
    ],
    conductores: [
      { id: "d_router", t: "ResultadosRouter", s: "3 endpoints /resultados", file: "api/router.py", d: "Adaptador HTTP de lectura y exportación.", items: ["GET /{competencia_id}/ranking (persistido o, si falta, provisional)", "GET /{torneo_id}/overall", "GET /{torneo_id}/export"],
        warn: "El router importa infraestructura (event store, puertos de Competencia y Torneo) para armar los handlers." },
      { id: "d_cb", t: "Callback de Competencia", s: "on_finalizada (app.py)", file: "app.py", d: "Conductor no HTTP: al finalizar una disciplina, app.py arma CalcularRankingHandler (P-08) y CalcularOverallHandler (P-09) y los ejecuta." },
      { id: "d_jwt", t: "Guardas por rol", s: "shared.api", file: "shared/api/dependencies.py", d: GUARDAS_JWT }
    ],
    entrada: { cmd: { t: "Commands", s: "CalcularRanking · CalcularOverall" }, qry: { t: "Queries", s: "Query DTO → handler" } },
    comandos: [
      { id: "c_rank", t: "Calcular ranking", s: "CalcularRankingHandler", file: "application/commands/calcular_ranking.py", uses: ["p_es", "p_rc", "p_ac", "p_dd"], d: "Calcula el ranking de una disciplina (P-08) con el algoritmo FAAS y lo persiste como agregado.",
        warn: "Importa DisciplinaDescriptorAdapter de resultados.infrastructure (application → infrastructure)." },
      { id: "c_over", t: "Calcular overall", s: "CalcularOverallHandler", file: "application/commands/calcular_overall.py", uses: ["p_es", "p_cxt"], d: "Consolida el overall del torneo cuando todas sus disciplinas finalizaron (P-09)." }
    ],
    consultas: [
      { id: "q_rank", t: "Ranking", s: "2 consultas", file: "application/queries/", uses: ["p_es", "p_ac", "p_cstore"], items: ["ObtenerRankingHandler (persistido)", "ObtenerRankingProvisionalHandler (desde eventos de Competencia)"], d: "Ranking publicado y ranking provisional calculado en tiempo real." },
      { id: "q_over", t: "Overall", s: "ObtenerOverallHandler", file: "application/queries/obtener_overall.py", uses: ["p_es"], d: "Overall del torneo por categoría." },
      { id: "q_exp", t: "Exportación", s: "ExportarResultadosHandler", file: "application/queries/exportar_resultados.py", uses: ["p_es", "p_cstore", "p_cxt", "p_tr", "p_ai"], d: "Consolida los resultados exportables de todas las disciplinas de un torneo.",
        warn: "Importa AtletaInfoAdapter y DisciplinaDescriptorAdapter de resultados.infrastructure (application → infrastructure)." }
    ],
    dominio: [
      { id: "dm_rc", t: "RankingCompetencia", s: "AggregateRoot", file: "domain/aggregates/ranking_competencia.py", d: "Ranking de una disciplina: puntos por categoría, desempates, DNS y rojas al final, podio. Stream ranking-{competencia}-{disciplina}." },
      { id: "dm_ro", t: "RankingOverall", s: "AggregateRoot", file: "domain/aggregates/ranking_overall.py", d: "Suma de puntos por categoría entre las disciplinas del torneo." },
      { id: "dm_vo", t: "Value Objects", s: "EntradaRanking · EntradaOverall", file: "domain/value_objects/", d: "Filas inmutables de ranking y overall.",
        items: ["Importan Categoria de registro.domain (5 archivos del dominio)"] , warn: "El dominio de Resultados importa registro.domain.value_objects.categoria (25 referencias). ADR-022 propone moverlo a shared." },
      { id: "dm_ev", t: "Eventos de dominio", s: "2 eventos", file: "domain/events/", d: "ResultadosCalculados y RankingOverallCalculado." },
      { id: "dm_alg", t: "AlgoritmoPuntajeFAAS", s: "servicio de dominio", file: "domain/services/algoritmo_faas.py", d: "Implementa el puerto AlgoritmoPuntaje (contrato en domain/ports) con la fórmula FAAS." },
      { id: "dm_err", t: "Errores de dominio", s: "DomainError + 4", file: "domain/exceptions.py", d: "ResultadosIncompletos, RankingYaCalculado, TorneoNoEncontrado, DisciplinasNoFinalizadas." },
      { id: "dm_base", t: "Base compartida", s: "AggregateRoot · DomainEvent", file: "shared/domain/base/", d: "Clases base del Shared Kernel." }
    ],
    externos: {
      db:    { t: "resultados.db", s: "events (rankings)", cyl: true, d: "Base propia: streams de los agregados de ranking." },
      cdb:   { t: "competencia.db", s: "event store de Competencia", cyl: true, warn: true, d: "Se leen los streams performance-{competencia}-* de otro BC." },
      rdb:   { t: "registro.db", s: "tabla atletas (lectura)", cyl: true, warn: true, d: "Base de otro BC leída directamente." },
      comp:  { t: "BC Competencia", s: "puertos de Competencia", warn: true, d: "Resultados implementa o consume puertos definidos en competencia.domain." },
      torn:  { t: "BC Torneo", s: "TorneoRepositoryPort", warn: true, d: "Resultados consume un puerto definido en torneo.domain." },
      enum:  { t: "Enum Disciplina", s: "sin I/O", d: "Valor derivado en memoria." }
    },
    puertos: [
      { p: ES_STORE, a: Object.assign({}, ES_ADP, { d: "Event store usado como persistencia de los rankings (resultados.db). Se instancia en app.py, no dentro del BC." }), x: "db" },
      { p: { id: "p_rc", t: "ResultadosCompetencia", s: "puerto (ACL)", file: "domain/ports/resultados_competencia_port.py", d: "ACL: consulta los resultados finales de Competencia. Define ResultadoFinal, el DTO del modelo propio." },
        a: { id: "a_rc", t: "ResultadosCompetenciaAdapter", s: "traduce streams ajenos", file: "infrastructure/repositories/resultados_competencia_adapter.py", d: "Lee los streams performance-* del event store de Competencia y los traduce a ResultadoFinal.",
          warn: "ACL con fuga: la traducción al modelo propio es correcta, pero se hace leyendo el event store de otro BC." }, x: "cdb" },
      { p: { id: "p_cstore", t: "EventStore (Competencia)", s: "puerto compartido", d: "Handlers de consulta reciben además el event store de Competencia para calcular el ranking provisional y exportar." },
        a: { id: "a_cstore", t: "SQLiteEventStore", s: "sobre competencia.db", file: "app.py / resultados/api/router.py", d: "Se abre competencia.db con COMPETENCIA_DB_PATH desde el router y app.py." }, x: "cdb" },
      { p: { id: "p_ac", t: "AtletaCategoria", s: "puerto (ACL)", file: "domain/ports/resultados_competencia_port.py", d: "ACL: consulta la categoría de un atleta en Registro." },
        a: { id: "a_ac", t: "AtletaCategoriaAdapter", s: "SQL a registro.db", file: "infrastructure/repositories/atleta_categoria_adapter.py", d: "Resuelve la categoría por atleta_id consultando registro.db.",
          warn: "Lee la base de otro BC con SQL e importa Categoria de registro.domain." }, x: "rdb" },
      { p: { id: "p_ai", t: "AtletaInfo (sin puerto)", s: "adaptador directo", file: "infrastructure/repositories/atleta_info_adapter.py", d: "No existe un puerto: ExportarResultadosHandler usa directamente el adaptador." },
        a: { id: "a_ai", t: "AtletaInfoAdapter", s: "SQL a registro.db", file: "infrastructure/repositories/atleta_info_adapter.py", d: "Nombre, categoría y club del atleta para la exportación.",
          warn: "Adaptador sin puerto, importado desde application, y con SQL a la base de otro BC." }, x: "rdb", warnP: true },
      { p: { id: "p_cxt", t: "CompetenciasPorTorneo", s: "puerto de Competencia", d: "Puerto definido en competencia.domain; Resultados lo recibe por una fábrica que configura app.py.", warn: "Puerto de otro BC (competencia.domain.ports)." },
        a: { id: "a_cxt", t: "SQLiteCompetenciasPorTorneo", s: "implementa Competencia", file: "competencia/infrastructure/...", d: "Implementación de Competencia, inyectada por configure_resultados_cross_bc_dependencies." }, x: "comp" },
      { p: { id: "p_dd", t: "DisciplinaDescriptor", s: "puerto de Competencia", d: "Puerto definido en competencia.domain.", warn: "Puerto de otro BC." },
        a: { id: "a_dd", t: "DisciplinaDescriptorAdapter", s: "sin I/O", file: "infrastructure/repositories/disciplina_descriptor_adapter.py", d: "Deriva el descriptor del enum Disciplina." }, x: "enum" },
      { p: { id: "p_tr", t: "TorneoRepository", s: "puerto de Torneo", d: "Puerto definido en torneo.domain.", warn: "Puerto de otro BC (torneo.domain.ports)." },
        a: { id: "a_tr", t: "SQLiteTorneoRepository", s: "implementa Torneo", file: "torneo/infrastructure/...", d: "Implementación de Torneo, inyectada por la fábrica de app.py." }, x: "torn" }
    ],
    notas: [
      { t: "Regla de dependencias dentro del BC", h: "<span class='ok'>✓ domain</span> no importa application, infrastructure ni api.<br><span class='mal'>✗ application</span> importa infrastructure (3 imports: <code>DisciplinaDescriptorAdapter</code>, <code>AtletaInfoAdapter</code>).<br><span class='mal'>✗ api</span> importa infrastructure (2) y domain (1)." },
      { t: "Desviación respecto de la documentación", h: "ADR-005 y el context map lo describen como «CRUD + proyecciones». En el código es Event Sourcing: sus agregados de ranking se persisten como streams en <code>resultados.db</code>." }
    ]
  },

  // ================================================================== NOTIFICACIONES
  notificaciones: {
    nombre: "Notificaciones", tipo: "Generic", persist: "Event Sourcing", db: "notificaciones.db", vista: "hex",
    resumen: "Envío de emails con garantía exactly-once: el agregado Notificacion registra Solicitada → Enviada/Fallida y evita duplicados (ADR-017). No tiene capa API: se dispara por callbacks.",
    evidencia: "Event store propio (notificaciones_events) y agregado Notificacion (AggregateRoot); políticas P-10 y P-11; EmailPort con adaptadores Resend y Logging.",
    capas: { domain: 12, application: 5, infrastructure: 6, api: 0 },
    actores: [
      { id: "e_reg", t: "BC Registro", s: "inscripción confirmada", d: "Invoca el callback on_inscripcion_confirmada tras confirmar una inscripción." },
      { id: "e_res", t: "BC Resultados", s: "resultados publicados", d: "app.py invoca la política P-11 tras calcular el ranking de una disciplina." },
      { id: "e_id", t: "BC Identidad", s: "usa EmailPort directo", d: "Identidad importa EmailPort y value objects de Notificaciones para sus emails de registro y reseteo." }
    ],
    conductores: [
      { id: "d_cb", t: "Callbacks (app.py)", s: "ACL en composition root", file: "app.py", d: "Traducen datos de Registro, Torneo y Resultados a los eventos de entrada de Notificaciones (InscripcionConfirmada, ResultadosPublicados).",
        items: ["build_on_inscripcion_confirmada_callback → PoliticaP10Handler", "_notificar_resultados_p11 → PoliticaP11Handler"] },
      { id: "d_email", t: "EmailPort (uso directo)", s: "importado por Identidad", file: "domain/ports/email_port.py", d: "Identidad usa el puerto y los value objects ContenidoEmail y Destinatario sin pasar por callbacks.",
        warn: "Un BC genérico depende de otro: el context map dice que ningún BC depende de Notificaciones en runtime." }
    ],
    entrada: { cmd: { t: "Eventos de entrada", s: "InscripcionConfirmada · ResultadosPublicados" }, qry: { t: "Sin consultas", s: "no hay capa de lectura" } },
    comandos: [
      { id: "c_pol", t: "Políticas de entrada", s: "P-10 · P-11", file: "application/policies/", uses: ["p_rep", "p_tpl"], items: ["PoliticaP10Handler (InscripcionConfirmada → email al atleta)", "PoliticaP11Handler (ResultadosPublicados → emails por atleta y podio)"], d: "Orquestan la reacción a un evento de otro BC: crean la notificación y la envían." },
      { id: "c_env", t: "Solicitar y enviar", s: "2 comandos", file: "application/commands/", uses: ["p_rep", "p_email"], items: ["SolicitarEnvioHandler (idempotencia: no crea si ya hay NotificacionEnviada)", "EnviarNotificacionHandler (envía y registra Enviada o Fallida)"], d: "Ciclo de vida de la notificación." }
    ],
    consultas: [],
    dominio: [
      { id: "dm_not", t: "Notificacion", s: "AggregateRoot", file: "domain/aggregates/notificacion.py", d: "Ciclo Solicitada → Enviada | Fallida. Encapsula la invariante de idempotencia: solicitar_envio devuelve None si ya hay una NotificacionEnviada para ese evento fuente (ADR-017)." },
      { id: "dm_vo", t: "Value Objects", s: "5 tipos", file: "domain/value_objects/", d: "Tipos inmutables del dominio.", items: ["CanalEnvio (EMAIL, PUSH)", "ContenidoEmail", "Destinatario", "EventoFuenteId", "NotificacionId"] },
      { id: "dm_ev", t: "Eventos de dominio", s: "3 eventos", file: "domain/events/", d: "NotificacionSolicitada, NotificacionEnviada y NotificacionFallida." },
      { id: "dm_err", t: "Errores de dominio", s: "NotificacionesDomainError + 3", file: "domain/exceptions.py", d: "DestinatarioInvalido, ContenidoEmailInvalido, EstadoNotificacionInvalido." },
      { id: "dm_base", t: "Base compartida", s: "AggregateRoot · DomainEvent", file: "shared/domain/base/", d: "Clases base del Shared Kernel." }
    ],
    externos: {
      db:   { t: "notificaciones.db", s: "notificaciones_events", cyl: true, d: "Base propia con el event store de notificaciones." },
      mail: { t: "Resend (API HTTP)", s: "o log en desarrollo", d: "Proveedor de email (ADR-016). LoggingEmailAdapter solo registra en el log." },
      tpl:  { t: "Plantillas", s: "sin I/O", d: "Plantillas de email en memoria." }
    },
    puertos: [
      { p: { id: "p_rep", t: "NotificacionRepository", s: "puerto", file: "domain/ports/notificacion_repository.py", d: "Persistencia del agregado Notificacion." },
        a: { id: "a_rep", t: "SQLiteNotificacionRepository", s: "+ SQLiteNotificacionEventStore", file: "infrastructure/repositories/sqlite_notificacion_repository.py", d: "Repositorio sobre un event store propio (infrastructure/event_store/sqlite_notificacion_event_store.py)." }, x: "db" },
      { p: { id: "p_email", t: "Email", s: "puerto", file: "domain/ports/email_port.py", d: "Envío de email. Lo usan los handlers y también Identidad." },
        a: { id: "a_email", t: "ResendEmailAdapter", s: "o LoggingEmailAdapter", file: "infrastructure/email/resend_email_adapter.py", d: "Adaptador sobre la API HTTP de Resend; LoggingEmailAdapter lo reemplaza en desarrollo y smoke tests." }, x: "mail" },
      { p: { id: "p_tpl", t: "Templates", s: "Protocol", file: "application/policies/", d: "InscripcionConfirmadaTemplatePort y ResultadosPublicadosTemplatePort (Protocol, definidos en application)." },
        a: { id: "a_tpl", t: "Templates de email", s: "2 plantillas", file: "infrastructure/templates/", d: "InscripcionConfirmadaTemplate y ResultadosPublicadosTemplate." }, x: "tpl" }
    ],
    notas: [
      { t: "Regla de dependencias dentro del BC", h: "<span class='ok'>✓ domain</span> no importa application, infrastructure ni api.<br><span class='ok'>✓ application</span> no importa infrastructure.<br>No tiene capa <b>api</b>: nada la expone por HTTP." },
      { t: "Cómo se activa", h: "Solo existen las políticas <b>P-10</b> (inscripción confirmada) y <b>P-11</b> (resultados publicados), disparadas por callbacks de <code>app.py</code>. El context map prevé también TorneoCerrado, TorneoCancelado y eventos de Competencia: no están implementados." }
    ]
  },

  // ================================================================== REGISTRO
  registro: {
    nombre: "Registro", tipo: "Supporting", persist: "CRUD", db: "registro.db", vista: "capas",
    resumen: "Atletas, jueces, organizadores e inscripciones a torneos, con AP declarado, apto médico, constancia de pago y cancelaciones.",
    evidencia: "4 repositorios SQLite sobre registro.db; sin event store. Persistencia, torneo y adjuntos detrás de puertos (6 puertos).",
    capas: { domain: 15, application: 15, infrastructure: 7, api: 1 },
    actores: [
      { id: "e_cli", t: "Atleta / Juez / Organizador", s: "cliente HTTP con JWT", d: "Cada rol gestiona su perfil; el atleta se inscribe a torneos." },
      { id: "e_pwa", t: "Frontend PWA", s: "portal atleta · organizador", d: "Consume la API /registro." }
    ],
    conductores: [
      { id: "d_router", t: "RegistroRouter", s: "23 endpoints /registro", file: "api/router.py", d: "Adaptador HTTP. Además arma los handlers y conecta el hook de notificaciones.",
        items: ["Atletas: POST /atletas · GET/PATCH /atletas/me · GET /atletas/{id}", "Inscripciones: POST/DELETE /inscripciones · /ap · /apto-medico · /constancia-pago · /aceptacion · /detalle", "Torneo: GET /torneos/{id}/inscriptos · /inscriptos-info · /inscriptos-detalle", "Jueces y organizadores: POST · GET/PATCH /me"],
        warn: "El router importa infraestructura (6) y dominio (6): arma los repositorios y adaptadores." },
      { id: "d_jwt", t: "Guardas por rol", s: "identidad.api.get_current_user", file: "identidad/api/dependencies.py", d: "Importa get_current_user de identidad.api directamente (no pasa por shared.api).", warn: "Dependencia directa de otro BC." }
    ],
    entrada: { cmd: { t: "Commands", s: "Command DTO → handler" }, qry: { t: "Queries", s: "Query DTO → handler" } },
    comandos: [
      { id: "c_atl", t: "Atletas", s: "2 comandos", file: "application/commands/", uses: ["p_atl"], items: ["RegistrarAtletaHandler", "ActualizarAtletaHandler"], d: "Alta y actualización del perfil del atleta." },
      { id: "c_jo", t: "Jueces y organizadores", s: "4 comandos", file: "application/commands/", uses: ["p_juez", "p_org"], items: ["RegistrarJuezHandler", "ActualizarJuezHandler", "RegistrarOrganizadorHandler", "ActualizarOrganizadorHandler"], d: "Alta y actualización de jueces y organizadores." },
      { id: "c_insc", t: "Inscripciones", s: "4 comandos", file: "application/commands/", uses: ["p_insc", "p_torn", "p_hook"], items: ["InscribirAtletaHandler (valida contra Torneo y dispara el hook)", "CancelarInscripcionHandler", "CambiarAceptacionInscripcionHandler", "DeclararAPInscripcionHandler"], d: "Ciclo de la inscripción: inscribir, cancelar, aceptar y declarar el AP." }
    ],
    consultas: [
      { id: "q_perf", t: "Perfiles", s: "3 consultas", file: "application/queries/", uses: ["p_atl", "p_juez", "p_org"], items: ["ObtenerAtletaHandler", "ObtenerJuezHandler", "ObtenerOrganizadorHandler"], d: "Lectura de perfiles." },
      { id: "q_insc", t: "Inscripciones", s: "2 consultas", file: "application/queries/", uses: ["p_insc", "p_atl"], items: ["ListarInscriptosHandler", "VerificarCompletitudAPHandler"], d: "Listado de inscriptos y verificación de que los AP estén completos (la usa Torneo antes de cerrar inscripciones)." }
    ],
    dominio: [
      { id: "dm_atl", t: "Atleta", s: "aggregate", file: "domain/aggregates/atleta.py", d: "Persona con datos personales, brevet y categoría." },
      { id: "dm_insc", t: "Inscripcion", s: "aggregate", file: "domain/aggregates/inscripcion.py", d: "Inscripción de un atleta a un torneo: disciplinas, AP declarado, apto médico, constancia de pago y aceptación.", items: ["Estados: ACTIVA, CANCELADA"] },
      { id: "dm_jo", n: 2, t: "Juez · Organizador", s: "aggregates", file: "domain/aggregates/", d: "Perfiles de juez y de organizador." },
      { id: "dm_vo", t: "Value Objects", s: "APDeclarado · Categoria…", file: "domain/value_objects/", d: "Tipos inmutables.", items: ["APDeclarado", "Categoria (la usa también Resultados)", "EstadoAceptacion", "EstadoInscripcion"] },
      { id: "dm_err", t: "Excepciones de dominio", s: "14 excepciones", file: "domain/exceptions.py", d: "AtletaYaRegistrado, AtletaYaInscripto, PlazoCancelacionVencido, APIncompletoParaPreparacion…" }
    ],
    externos: {
      db:    { t: "registro.db", s: "atletas · inscripciones…", cyl: true, d: "Base SQLite propia del BC." },
      tdb:   { t: "torneo.db", s: "lectura (ACL)", cyl: true, warn: true, d: "Base de Torneo leída directamente." },
      fs:    { t: "Sistema de archivos", s: "data/adjuntos", d: "Apto médico y constancia de pago." },
      ident: { t: "BC Identidad", s: "invoca PerfilRegistro", warn: true, d: "Identidad usa este adaptador para completar el registro de un usuario." },
      notif: { t: "BC Notificaciones", s: "política P-10", d: "Recibe la confirmación de inscripción por callback desde app.py." }
    },
    puertos: [
      { p: { id: "p_atl", t: "AtletaRepository", s: "puerto", file: "domain/ports/atleta_repository_port.py", d: "Persistencia del agregado Atleta." },
        a: { id: "a_atl", t: "SQLiteAtletaRepository", s: "repositorio SQLite", file: "infrastructure/repositories/sqlite_atleta_repository.py", d: "Repositorio sobre registro.db." }, x: "db" },
      { p: { id: "p_insc", t: "InscripcionRepository", s: "puerto", file: "domain/ports/inscripcion_repository_port.py", d: "Persistencia del agregado Inscripcion. También lo usa Competencia." },
        a: { id: "a_insc", t: "SQLiteInscripcionRepository", s: "repositorio SQLite", file: "infrastructure/repositories/sqlite_inscripcion_repository.py", d: "Repositorio sobre registro.db." }, x: "db" },
      { p: { id: "p_juez", t: "JuezRepository", s: "puerto", file: "domain/ports/juez_repository_port.py", d: "Persistencia del agregado Juez." },
        a: { id: "a_juez", t: "SQLiteJuezRepository", s: "repositorio SQLite", file: "infrastructure/repositories/sqlite_juez_repository.py", d: "Repositorio sobre registro.db." }, x: "db" },
      { p: { id: "p_org", t: "OrganizadorRepository", s: "puerto", file: "domain/ports/organizador_repository_port.py", d: "Persistencia del agregado Organizador." },
        a: { id: "a_org", t: "SQLiteOrganizadorRepository", s: "repositorio SQLite", file: "infrastructure/repositories/sqlite_organizador_repository.py", d: "Repositorio sobre registro.db." }, x: "db" },
      { p: { id: "p_torn", t: "TorneoConsulta", s: "puerto (ACL)", file: "domain/ports/torneo_consulta_port.py", d: "ACL read-only sobre Torneo para validar inscripciones." },
        a: { id: "a_torn", t: "SQLiteTorneoConsulta", s: "lee torneo.db", file: "infrastructure/acl/sqlite_torneo_consulta.py", d: "Traduce al modelo de Registro, pero leyendo torneo.db directamente.",
          warn: "ACL con fuga: la traducción es correcta, pero depende del esquema físico de otro BC." }, x: "tdb" },
      { p: { id: "p_adj", t: "AdjuntoStorage", s: "puerto", file: "domain/ports/adjunto_storage_port.py", d: "Almacenamiento de apto médico y constancia de pago." },
        a: { id: "a_adj", t: "LocalAdjuntoStorage", s: "disco local", file: "infrastructure/adjuntos/local_adjunto_storage.py", d: "Guarda los archivos en el sistema de archivos local." }, x: "fs" },
      { p: { id: "p_perf", t: "PerfilRegistro (de Identidad)", s: "puerto ajeno", file: "identidad/domain/ports/perfil_registro_port.py", d: "Puerto definido por Identidad: Registro lo implementa para que Identidad cree el perfil al registrar un usuario.", warn: "Puerto definido en otro BC (identidad.domain.ports)." },
        a: { id: "a_perf", t: "PerfilRegistroAdapter", s: "implementa puerto de Identidad", file: "infrastructure/perfil_registro_adapter.py", d: "Crea atleta, juez u organizador según el rol del usuario.",
          warn: "Importa PerfilRegistroPort y Rol de identidad.domain." }, x: "ident" },
      { p: { id: "p_hook", t: "Hook InscripcionConfirmada", s: "callable inyectado", kind: "hook", file: "api/router.py", d: "Callback async que InscribirAtletaHandler invoca al confirmar la inscripción." },
        a: { id: "a_hook", t: "callback en app.py", s: "build_on_inscripcion_confirmada_callback", file: "app.py", d: "Traduce la inscripción a InscripcionConfirmada y ejecuta la política P-10 de Notificaciones." }, x: "notif" }
    ],
    notas: [
      { t: "Regla de dependencias dentro del BC", h: "<span class='ok'>✓ domain</span> no importa application, infrastructure ni api.<br><span class='ok'>✓ application</span> no importa infrastructure (solo puertos).<br><span class='mal'>✗ api</span> importa infrastructure (6) y domain (6): arma los repositorios." },
      { t: "Por qué se muestra en capas", h: "Sus puertos propios son sobre todo <b>repositorios</b> (4 de 6) que aíslan SQLite. El resto del BC se lee mejor como una pila API → aplicación → dominio con la persistencia invertida por puertos. La vista hexagonal sigue disponible." }
    ]
  },

  // ================================================================== TORNEO
  torneo: {
    nombre: "Torneo", tipo: "Supporting", persist: "CRUD", db: "torneo.db", vista: "capas",
    resumen: "Ciclo de vida del torneo (creación, inscripciones, ejecución, premiación, cierre/cancelación), sus disciplinas y los jueces asignados.",
    evidencia: "SQLiteTorneoRepository sobre torneo.db; un único puerto de salida (TorneoRepositoryPort) más hooks inyectados para precondiciones y acciones de transición; sin event store.",
    capas: { domain: 9, application: 7, infrastructure: 1, api: 2 },
    actores: [
      { id: "e_cli", t: "Organizador / Juez", s: "cliente HTTP con JWT", d: "El organizador gestiona el torneo; el juez consulta sus disciplinas." },
      { id: "e_pwa", t: "Frontend PWA", s: "portal organizador", d: "Consume la API /torneos." }
    ],
    conductores: [
      { id: "d_router", t: "TorneoRouter", s: "15 endpoints /torneos", file: "api/router.py", d: "Adaptador HTTP; arma los handlers y conecta los hooks de transición.",
        items: ["CRUD: POST · GET · GET/PUT /{id}", "Transiciones: PUT /abrir-inscripcion · /cerrar-inscripcion · /iniciar-ejecucion · /volver-preparacion · /iniciar-premiacion · /cerrar · /cancelar", "Disciplinas y jueces: PUT/GET /{id}/disciplinas · PUT …/disciplinas/{d}/juez · GET /jueces/{juez_id}/disciplinas"],
        warn: "El router importa infraestructura (1) y dominio (4)." },
      { id: "d_exc", t: "Exception handlers", s: "errores → HTTP", file: "api/exception_handlers.py", d: "Traduce excepciones de dominio a respuestas HTTP.", warn: "Importa APIncompletoParaPreparacion de registro.domain: conformismo con el modelo de Registro." },
      { id: "d_jwt", t: "Guardas por rol", s: "shared.api", file: "shared/api/dependencies.py", d: GUARDAS_JWT }
    ],
    entrada: { cmd: { t: "Commands", s: "Command DTO → handler" }, qry: { t: "Queries", s: "Query DTO → handler" } },
    comandos: [
      { id: "c_ciclo", t: "Ciclo de vida", s: "7 transiciones", file: "application/commands/", uses: ["p_repo", "p_hpre", "p_hpost"], items: ["AbrirInscripcionHandler", "CerrarInscripcionHandler (precondición: AP completos)", "IniciarEjecucionHandler (precondición + post-acción)", "VolverAPreparacionHandler", "IniciarPremiacionHandler (precondición)", "CerrarTorneoHandler", "CancelarTorneoHandler"], d: "Cada transición hereda de _TransicionHandler y cambia el estado del agregado." },
      { id: "c_alta", t: "Alta y edición", s: "2 comandos", file: "application/commands/", uses: ["p_repo"], items: ["CrearTorneoHandler", "ActualizarTorneoHandler"], d: "Crea y actualiza los datos del torneo." },
      { id: "c_disc", t: "Disciplinas y jueces", s: "2 comandos", file: "application/commands/", uses: ["p_repo"], items: ["AsignarDisciplinasHandler", "AsignarJuezHandler"], d: "Define las disciplinas del torneo y asigna un juez a cada una." }
    ],
    consultas: [
      { id: "q_torn", t: "Torneos", s: "2 consultas", file: "application/queries/", uses: ["p_repo"], items: ["ObtenerTorneoHandler", "ListarTorneosHandler"], d: "Lectura de torneos." },
      { id: "q_juez", t: "Disciplinas de un juez", s: "1 consulta", file: "application/queries/", uses: ["p_repo"], items: ["ObtenerDisciplinasDeJuezHandler"], d: "Disciplinas que tiene asignadas un juez en un torneo." }
    ],
    dominio: [
      { id: "dm_torn", t: "Torneo", s: "aggregate", file: "domain/aggregates/torneo.py", d: "Aggregate único del BC: máquina de estados y asignación de disciplinas y jueces.", items: ["Estados: CREADO → INSCRIPCION_ABIERTA → PREPARACION → EJECUCION → PREMIACION → CERRADO", "CANCELADO", "Operaciones: abrir_inscripcion, cerrar_inscripcion, iniciar_ejecucion, volver_a_preparacion, iniciar_premiacion, cerrar, cancelar, asignar_disciplinas, asignar_juez"] },
      { id: "dm_vo", t: "Value Objects", s: "6 tipos", file: "domain/value_objects/", d: "Tipos inmutables del torneo.", items: ["Sede", "EntidadOrganizadora", "DisciplinaTorneo", "EstadoTorneo", "GrupoEtario", "TipoReglamento"] },
      { id: "dm_err", t: "Excepciones de dominio", s: "9 excepciones", file: "domain/exceptions.py", d: "TransicionEstadoInvalida, PremiacionNoPermitida, EjecucionNoPermitida, TorneoCerrado, DisciplinaNoEnTorneo…" }
    ],
    externos: {
      db:    { t: "torneo.db", s: "torneos · disciplinas", cyl: true, d: "Base SQLite propia del BC." },
      reg:   { t: "BC Registro", s: "completitud de AP", warn: true, d: "La precondición de cierre de inscripciones consulta si todos los AP están declarados (VerificarCompletitudAP)." },
      comp:  { t: "BC Competencia", s: "estado de las competencias", warn: true, d: "Las precondiciones leen el event store y la proyección de Competencia; la post-acción inicia las competencias listas." }
    },
    puertos: [
      { p: { id: "p_repo", t: "TorneoRepository", s: "puerto", file: "domain/ports/torneo_repository_port.py", d: "Persistencia del agregado Torneo. También lo consume Resultados." },
        a: { id: "a_repo", t: "SQLiteTorneoRepository", s: "repositorio SQLite", file: "infrastructure/repositories/sqlite_torneo_repository.py", d: "Repositorio sobre torneo.db, incluidos los catálogos de entidad organizadora y sede." }, x: "db" },
      { p: { id: "p_hpre", t: "Hooks de precondición", s: "3 callables inyectados", kind: "hook", file: "api/router.py", d: "cierre de inscripción, ejecución y premiación: chequean otros BC antes de permitir la transición." },
        a: { id: "a_hpre", t: "callbacks en app.py", s: "build_*_precondition", file: "app.py", d: "Cierre de inscripción verifica AP completos en Registro; ejecución y premiación leen el estado de las competencias en el event store de Competencia.",
          warn: "Torneo (supporting) condiciona sus transiciones al estado de Registro y Competencia por callbacks y lecturas directas de sus bases. No figura en el context map." }, x: "comp" },
      { p: { id: "p_hpost", t: "Hook post-acción", s: "callable inyectado", kind: "hook", file: "api/router.py", d: "Se ejecuta tras iniciar la ejecución del torneo." },
        a: { id: "a_hpost", t: "callback en app.py", s: "build_ejecucion_post_action", file: "app.py", d: "Inicia las competencias listas (IniciarCompetenciaHandler) cuando el torneo entra en ejecución.", warn: "Torneo dispara comandos de Competencia: relación no documentada." }, x: "comp" }
    ],
    notas: [
      { t: "Regla de dependencias dentro del BC", h: "<span class='ok'>✓ domain</span> no importa application, infrastructure ni api.<br><span class='ok'>✓ application</span> no importa infrastructure (solo el puerto).<br><span class='mal'>✗ api</span> importa infrastructure (1) y domain (4)." },
      { t: "Por qué se muestra en capas", h: "Tiene un <b>único puerto de persistencia</b>. Es la pila clásica API → aplicación → dominio → infraestructura, con la dependencia hacia SQLite invertida por un puerto. La vista hexagonal sigue disponible." },
      { t: "Relaciones no documentadas", h: "Los hooks conectan Torneo con <b>Registro</b> y <b>Competencia</b> desde <code>app.py</code>. El context map solo muestra Torneo como upstream de Registro y Resultados." }
    ]
  },

  // ================================================================== IDENTIDAD
  identidad: {
    nombre: "Identidad", tipo: "Generic", persist: "CRUD", db: "identidad.db", vista: "capas",
    resumen: "Usuarios, roles múltiples (organizador, juez, atleta, admin), autenticación con JWT y recuperación de contraseña.",
    evidencia: "SQLiteUsuarioRepository sobre identidad.db; JWT y bcrypt como adaptadores de servicios técnicos; sin event store. 4 puertos propios y uso del EmailPort de Notificaciones.",
    capas: { domain: 7, application: 7, infrastructure: 3, api: 2 },
    actores: [
      { id: "e_cli", t: "Cualquier usuario", s: "registro · login · reseteo", d: "Se registra, inicia sesión, cambia o recupera su contraseña y gestiona sus roles." },
      { id: "e_pwa", t: "Frontend PWA", s: "login y registro", d: "Consume la API /auth." },
      { id: "e_bc", t: "Otros BC", s: "consumen el JWT", d: "Competencia, Registro, Resultados y Torneo validan el token con las guardas de identidad.api." }
    ],
    conductores: [
      { id: "d_router", t: "AuthRouter", s: "9 endpoints /auth", file: "api/router.py", d: "Adaptador HTTP de autenticación y roles.", items: ["POST /registro · /login · /cambiar-password · /solicitar-reset · /reset-password", "POST /me/roles · DELETE /me/roles/{rol}", "GET /me/token · GET /usuarios"],
        warn: "El router importa infraestructura de Notificaciones (LoggingEmailAdapter) y de identidad." },
      { id: "d_deps", t: "Dependencies / guardas", s: "get_current_user · JuezDep…", file: "api/dependencies.py", d: "Open Host Service del JWT: get_current_user y las dependencias por rol que importan los demás BC (a través de shared.api).", items: ["configure_identity_dependencies(...) las configura desde app.py"] }
    ],
    entrada: { cmd: { t: "Commands", s: "Command DTO → handler" }, qry: { t: "Sin consultas", s: "no hay handlers de lectura" } },
    comandos: [
      { id: "c_acc", t: "Registro y acceso", s: "2 comandos", file: "application/commands/", uses: ["p_user", "p_hash", "p_tok", "p_mail", "p_perf"], items: ["RegistrarUsuarioHandler (crea el perfil en Registro y envía el email de bienvenida)", "AutenticarUsuarioHandler (emite el JWT)"], d: "Alta de usuario y login." },
      { id: "c_pw", t: "Contraseñas", s: "3 comandos", file: "application/commands/", uses: ["p_user", "p_hash", "p_tok", "p_mail"], items: ["CambiarPasswordHandler", "SolicitarResetPasswordHandler", "ResetPasswordHandler"], d: "Cambio y recuperación de contraseña (ADR-019)." },
      { id: "c_rol", t: "Roles", s: "2 comandos", file: "application/commands/", uses: ["p_user"], items: ["AgregarRolHandler", "QuitarRolHandler"], d: "Modelo multi-rol (ADR-020)." }
    ],
    consultas: [],
    dominio: [
      { id: "dm_usr", t: "Usuario", s: "aggregate", file: "domain/aggregates/usuario.py", d: "Aggregate único: credenciales, roles múltiples y estado." },
      { id: "dm_rol", t: "Rol", s: "enum", file: "domain/value_objects/rol.py", d: "Roles del sistema.", items: ["ORGANIZADOR", "JUEZ", "ATLETA", "ADMIN"] },
      { id: "dm_err", t: "Excepciones de dominio", s: "16 excepciones", file: "domain/exceptions.py", d: "EmailYaRegistrado, CredencialesInvalidas, UltimoRolNoRemovible, TokenInvalido…" }
    ],
    externos: {
      db:    { t: "identidad.db", s: "usuarios · roles", cyl: true, d: "Base SQLite propia del BC." },
      bcr:   { t: "bcrypt", s: "biblioteca", d: "Hash de contraseñas." },
      jwt:   { t: "PyJWT", s: "biblioteca", d: "Firma y verificación de tokens." },
      reg:   { t: "BC Registro", s: "crea el perfil", warn: true, d: "Registro implementa PerfilRegistroPort y crea atleta, juez u organizador." },
      notif: { t: "BC Notificaciones", s: "EmailPort · Resend", warn: true, d: "Identidad usa el puerto y el adaptador de email de Notificaciones." }
    },
    puertos: [
      { p: { id: "p_user", t: "UsuarioRepository", s: "puerto", file: "domain/ports/usuario_repository_port.py", d: "Persistencia del agregado Usuario." },
        a: { id: "a_user", t: "SQLiteUsuarioRepository", s: "repositorio SQLite", file: "infrastructure/repositories/sqlite_usuario_repository.py", d: "Repositorio sobre identidad.db." }, x: "db" },
      { p: { id: "p_hash", t: "PasswordHashing", s: "puerto", file: "domain/ports/password_hashing_port.py", d: "Hash y verificación de contraseñas." },
        a: { id: "a_hash", t: "BcryptPasswordHasher", s: "bcrypt", file: "infrastructure/bcrypt_password_hasher.py", d: "Adaptador con bcrypt." }, x: "bcr" },
      { p: { id: "p_tok", t: "TokenService", s: "puerto", file: "domain/ports/token_service_port.py", d: "Generación y verificación de tokens de autenticación." },
        a: { id: "a_tok", t: "JWTService", s: "PyJWT", file: "infrastructure/jwt_service.py", d: "Genera y verifica JWT (INV-ID-04/05)." }, x: "jwt" },
      { p: { id: "p_perf", t: "PerfilRegistro", s: "puerto propio", file: "domain/ports/perfil_registro_port.py", d: "Contrato que Identidad necesita de Registro para crear el perfil al registrar un usuario." },
        a: { id: "a_perf", t: "PerfilRegistroAdapter", s: "implementado por Registro", file: "registro/infrastructure/perfil_registro_adapter.py", d: "Vive en el BC Registro, que importa este puerto.", warn: "El adaptador está en otro BC: Identidad depende de Registro en runtime y Registro importa Identidad (dependencia mutua)." }, x: "reg" },
      { p: { id: "p_mail", t: "Email (de Notificaciones)", s: "puerto ajeno", file: "notificaciones/domain/ports/email_port.py", d: "Puerto y value objects (ContenidoEmail, Destinatario) importados de Notificaciones.", warn: "Puerto de otro BC (notificaciones.domain.ports)." },
        a: { id: "a_mail", t: "Logging / ResendEmailAdapter", s: "de Notificaciones", file: "notificaciones/infrastructure/email/", d: "Identidad importa LoggingEmailAdapter desde su capa api.", warn: "Infraestructura de otro BC importada desde la api." }, x: "notif" }
    ],
    notas: [
      { t: "Regla de dependencias dentro del BC", h: "<span class='ok'>✓ domain</span> no importa application, infrastructure ni api.<br><span class='ok'>✓ application</span> no importa infrastructure (solo puertos).<br><span class='mal'>✗ api</span> importa infrastructure (3) y domain (12)." },
      { t: "Por qué se muestra en capas", h: "Un solo agregado y puertos técnicos (repositorio, hash, token). La pila API → aplicación → dominio con inversión hacia infraestructura describe mejor el BC. La vista hexagonal sigue disponible." },
      { t: "Open Host Service", h: "Sus guardas (<code>get_current_user</code>, <code>JuezDep</code>…) son el protocolo que consumen los demás BC. <code>shared/api</code> las reexporta y por eso el Shared Kernel depende de Identidad." }
    ]
  }
};
