// Treino com sobrecarga progressiva (04/11/2026). Regras puras.
//
// O plano mora na configuracao `treinoPlano` e cada dia treinado em
// `treinoSessao:<dia>`: as duas sincronizam com o computador como qualquer
// configuracao. A progressao e a dupla, pela faixa de repeticoes de cada
// exercicio (a que o usuario anotou no treino dele; sem faixa, 8 a 12):
// fechou o topo da faixa em todas as series -> sobe a carga e volta ao comeco
// da faixa; senao, mesma carga e uma repeticao a mais onde ficou abaixo.

export const FAIXA_PADRAO = { min: 8, max: 12 };
export const NOMES_DOS_DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const SIGLAS_DOS_DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/**
 * Metodos de treino (09/11/2026), so para o exercicio em que a pessoa escolher.
 * Cada um muda o roteiro (o que vem depois de cada serie), o descanso e a regra
 * que libera a carga. Em `series`: no myo-reps conta as mini-series e no
 * rest-pause as pausas (a ativacao e a serie principal vem antes, sempre uma).
 */
export const METODOS = {
  fst7: { nome: 'FST-7', resumo: '7 séries com a mesma carga e só 30 a 45 s de descanso.', rotulo: 'Séries', series: 7, descansoS: 40 },
  myo: { nome: 'Myo-reps', resumo: 'Uma série de ativação e mini-séries curtas, com 20 s entre elas.', rotulo: 'Mini-séries', series: 4, descansoS: 20, faixa: { min: 12, max: 20 } },
  drop: { nome: 'Drop set', resumo: 'Depois da última série, baixa a carga e continua sem descanso.', rotulo: 'Séries', drops: 2 },
  restpause: { nome: 'Rest-pause', resumo: 'Uma série principal e pausas de 20 s com a mesma carga.', rotulo: 'Pausas', series: 2, descansoS: 20 },
  // Os tres do Jorlan (16/11/2026, docs/treino/metodo-jorlan.md). Cada serie continua sendo UMA linha
  // (carga e reps): no iso as reps anotadas sao as diretas; no alternado + simultaneo, o total; na
  // piramide cada degrau tem a sua carga e a sua meta, e cada degrau sobe sozinho.
  iso: { nome: 'Isometria + direta', resumo: '5 reps segurando 3 s no pico e, sem soltar a carga, as reps direto. Conta como uma série; anote as diretas.', rotulo: 'Séries', series: 3, faixa: { min: 8, max: 10 }, isoReps: 5, isoS: 3 },
  altsim: { nome: 'Alternado + simultâneo', resumo: 'Metade das reps alternando os braços (cada lado conta 1) e a outra metade com os dois juntos, sem parar.', rotulo: 'Séries', series: 4, faixa: { min: 12, max: 16 } },
  piramide: { nome: 'Pirâmide', resumo: '15, 12, 10 e 8 reps, subindo a carga a cada série. Cada degrau tem a sua carga e sobe sozinho.', rotulo: 'Séries', series: 4, faixa: { min: 8, max: 15 } },
  // 26/11/2026: "ta faltando exercicio de falha, e pico de contracao". A conta da carga e a da serie comum
  // (o teto em todas as series); muda o que a tela pede durante a serie.
  falha: { nome: 'Até a falha', resumo: 'Todas as séries até não sair mais nenhuma rep limpa. Anote todas as que saíram.', rotulo: 'Séries', series: 3 },
  pico: { nome: 'Pico de contração', resumo: 'Em cada rep: sobe, segura 2 s no pico apertando o músculo e desce devagar. O app guia o ritmo.', rotulo: 'Séries', series: 3, faixa: { min: 10, max: 12 }, picoS: 2 },
};

/** A meta de cada degrau da piramide: 15, 12, 10, 8 e, se houver mais, 6. */
export const alvoDaPiramide = (k) => [15, 12, 10, 8][k] ?? 6;

const numero = (v, padrao = null) => (typeof v === 'number' && Number.isFinite(v) ? v : padrao);
// t: 'm' = mini-serie ou pausa (mesma carga), 'd' = drop, 'a' = aquecimento (nunca conta na evolucao).
// Sem t e serie de trabalho.
// seg: quanto a serie durou, do "Comecar serie" ao "Parar" (10/11/2026); so quando medida.
const serie = (s) => {
  const seg = Math.round(numero(s?.seg, 0));
  return {
    carga: numero(s?.carga, 0),
    reps: Math.max(0, Math.round(numero(s?.reps, 0))),
    ...(s?.t === 'm' || s?.t === 'd' || s?.t === 'a' ? { t: s.t } : {}),
    ...(seg > 0 && seg < 3600 ? { seg } : {}),
  };
};

function lerExercicio(e) {
  if (typeof e !== 'object' || e === null || typeof e.id !== 'string' || typeof e.nome !== 'string' || e.nome.trim() === '') return null;
  const min = numero(e.faixa?.min);
  const max = numero(e.faixa?.max);
  const metodo = typeof e.metodo === 'string' && Object.hasOwn(METODOS, e.metodo) ? e.metodo : null;
  return {
    id: e.id,
    nome: e.nome.trim(),
    faixa: min !== null && max !== null && min > 0 && max >= min ? { min, max } : null,
    series: Math.min(10, Math.max(1, Math.round(numero(e.series, 3)))),
    metodo,
    drops: metodo === 'drop' ? Math.min(4, Math.max(1, Math.round(numero(e.drops, METODOS.drop.drops)))) : 0,
    // Descanso entre as series deste exercicio, escolhido no Editar treino (10/11/2026). null = pelo
    // feeling: sem cronometro. Os intervalos do metodo (drop, myo, rest-pause, FST-7) valem sempre.
    descansoS: numero(e.descansoS) !== null && e.descansoS >= 15 && e.descansoS <= 600 ? Math.round(e.descansoS) : null,
    nota: typeof e.nota === 'string' ? e.nota : '',
    // O link do video da execucao (16/11/2026; execucao.js). Vazio = vale o da biblioteca, se houver.
    video: typeof e.video === 'string' && /^https:\/\//i.test(e.video.trim()) ? e.video.trim() : '',
    aquecimento: Array.isArray(e.aquecimento) ? e.aquecimento.map(serie).filter((s) => s.reps > 0) : [],
    // Como aquecer, escolhido no Editar treino: auto (a regra do dia), nenhum ou manual (a lista
    // acima). Sem escolha: manual se ha lista, senao auto.
    aquecimentoModo: MODOS_DE_AQUECIMENTO.includes(e.aquecimentoModo) ? e.aquecimentoModo : null,
    // O musculo escolhido quando o nome nao diz (ou diz errado); null = pelo nome.
    musculo: typeof e.musculo === 'string' && Object.hasOwn(MUSCULOS, e.musculo) ? e.musculo : null,
    // A referencia anotada (o que a pessoa fazia antes do app). `cargas` (11/11/2026, importar com IA):
    // uma carga por serie quando elas mudam ("40/35/30"); sem ela, `carga` vale para todas.
    referencia: e.referencia && typeof e.referencia === 'object' ? referenciaDe(e.referencia) : null,
    // Desde quando o exercicio e feito deste jeito (16/11/2026): trocou o metodo ou a faixa, as series
    // de antes nao servem de treino anterior (eram outra coisa). null = vale tudo.
    desde: typeof e.desde === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.desde) ? e.desde : null,
    // Bi-set (17/11/2026): feito junto com o PROXIMO exercicio do dia, sem descanso entre eles. Dois
    // seguidos ligados = tri-set; mais = giant set (gruposDeBiset).
    biset: e.biset === true,
  };
}

// Cada exercicio leva quantas series de aquecimento o dia pede (pela ordem do treino).
// Sem sessao nem carga: a previsao pela ordem do plano (treinoComAquecimento refina para hoje).
const comAquecimento = (exercicios) => {
  const regra = aquecimentoDoDia(exercicios);
  return exercicios.map((ex, i) => ({ ...ex, ...regra[i] }));
};

/** O plano gravado, conferido. Nunca lanca; plano estragado vira vazio. */
export function lerPlanoTreino(texto) {
  let bruto;
  try {
    bruto = typeof texto === 'string' ? JSON.parse(texto) : texto;
  } catch {
    return { dias: [] };
  }
  const dias = Array.isArray(bruto?.dias) ? bruto.dias : [];
  return {
    dias: dias
      .filter((d) => typeof d?.id === 'string' && Number.isInteger(d.diaSemana) && d.diaSemana >= 0 && d.diaSemana <= 6)
      .map((d) => ({
        id: d.id,
        diaSemana: d.diaSemana,
        nome: typeof d.nome === 'string' && d.nome.trim() !== '' ? d.nome.trim() : NOMES_DOS_DIAS[d.diaSemana],
        nota: typeof d.nota === 'string' ? d.nota : '',
        exercicios: comAquecimento((Array.isArray(d.exercicios) ? d.exercicios : []).map(lerExercicio).filter((e) => e !== null)),
      }))
      .sort((a, b) => ((a.diaSemana + 6) % 7) - ((b.diaSemana + 6) % 7)),
  };
}

export const INTENSIDADES_DO_CARDIO = { leve: 'Leve', moderada: 'Moderada', forte: 'Forte' };
const umCardio = (c, i) => {
  const minutos = numero(c?.minutos);
  if (minutos === null || minutos <= 0) return null;
  const kcal = numero(c.kcal);
  return {
    id: typeof c.id === 'string' && c.id !== '' ? c.id : `c${i + 1}`,
    tipo: typeof c.tipo === 'string' ? c.tipo : '',
    minutos,
    kcal: kcal !== null && kcal > 0 ? kcal : null,
    intensidade: c.intensidade in INTENSIDADES_DO_CARDIO ? c.intensidade : null,
  };
};

/** A soma do dia: { tipo: 'Esteira + Bicicleta', minutos, kcal } ou null sem cardio. */
export function resumoDoCardio(cardios) {
  if (!Array.isArray(cardios) || cardios.length === 0) return null;
  const kcal = cardios.reduce((n, c) => n + (c.kcal ?? 0), 0);
  return { tipo: [...new Set(cardios.map((c) => c.tipo || 'Cardio'))].join(' + '), minutos: cardios.reduce((n, c) => n + c.minutos, 0), kcal: kcal > 0 ? kcal : null };
}

export function lerSessao(texto) {
  try {
    const s = typeof texto === 'string' ? JSON.parse(texto) : texto;
    if (typeof s?.dia !== 'string') return null;
    const exercicios = {};
    for (const [id, lista] of Object.entries(s.exercicios ?? {})) {
      if (Array.isArray(lista)) exercicios[id] = lista.map(serie);
    }
    // Cardio e extra e pode ter mais de um no dia (11/11/2026, "melhorar a parte do cardio,
    // podendo ser adicional"). Sessao de antes disso: o `cardio` unico vira o primeiro da lista.
    const cardios = (Array.isArray(s.cardios) ? s.cardios : s.cardio ? [s.cardio] : []).map(umCardio).filter((c) => c !== null);
    return {
      dia: s.dia,
      treinoId: typeof s.treinoId === 'string' ? s.treinoId : null,
      exercicios,
      cardios,
      // o resumo de sempre (soma do dia), para quem ainda le so ele
      cardio: resumoDoCardio(cardios),
      // exercicios que a pessoa encerrou antes de fazer o roteiro inteiro
      encerrados: (Array.isArray(s.encerrados) ? s.encerrados : []).filter((id) => typeof id === 'string'),
      // exercicios em que a pessoa pulou o aquecimento hoje
      semAquecimento: (Array.isArray(s.semAquecimento) ? s.semAquecimento : []).filter((id) => typeof id === 'string'),
      // quantas series de aquecimento cada exercicio tinha quando comecou (a lista segue o roteiro).
      // Sessao de antes disso: as linhas de aquecimento que ja estao na lista.
      aquecer: Object.fromEntries(Object.entries(exercicios).filter(([, l]) => l.length > 0).map(([id, l]) => {
        const n = s.aquecer?.[id];
        return [id, Number.isInteger(n) && n >= 0 && n <= 20 ? n : l.filter((x) => x.t === 'a').length];
      })),
      atualizadoEm: typeof s.atualizadoEm === 'string' ? s.atualizadoEm : '',
    };
  } catch {
    return null;
  }
}

/** Todas as sessoes guardadas nas configuracoes, da mais nova para a mais velha. */
export function sessoesDoConfig(config) {
  return Object.entries(config)
    .filter(([k]) => k.startsWith('treinoSessao:'))
    .map(([, v]) => lerSessao(v))
    .filter((s) => s !== null)
    .sort((a, b) => (a.dia < b.dia ? 1 : -1));
}

// As series que contam: feitas e de trabalho (o aquecimento fica sempre de fora da evolucao).
const feitas = (lista) => (lista ?? []).filter((s) => s.reps > 0 && s.t !== 'a');
export const seriesDeTrabalho = feitas;

/** A ultima vez que o exercicio foi feito antes do dia, ou a referencia anotada no plano. */
export function ultimaVez(exercicio, sessoes, antesDe) {
  for (const s of sessoes) {
    if (s.dia >= antesDe || (exercicio.desde && s.dia < exercicio.desde)) continue;
    const series = feitas(s.exercicios[exercicio.id]);
    if (series.length > 0) return { dia: s.dia, series };
  }
  const ref = exercicio.referencia;
  if (ref && ref.reps.length > 0) return { dia: null, series: ref.reps.map((reps, i) => ({ carga: ref.cargas?.[i] ?? ref.carga, reps })) };
  return null;
}

function referenciaDe(r) {
  const carga = numero(r.carga, 0);
  const cargas = Array.isArray(r.cargas) ? r.cargas : [];
  // so a carga (importada de uma ficha sem repeticoes feitas): guia a carga do 1o treino, sem inventar reps
  if (!Array.isArray(r.reps) || r.reps.length === 0) {
    const so = cargas.map((c) => numero(c, null)).filter((c) => c !== null);
    return { carga, reps: [], ...(so.some((c) => c !== carga) ? { cargas: so } : {}) };
  }
  const pares = (Array.isArray(r.reps) ? r.reps : []).map((reps, i) => [Math.round(numero(reps, 0)), numero(cargas[i], null)]).filter(([reps]) => reps > 0);
  const porSerie = pares.some(([, c]) => c !== null && c !== carga);
  return { carga, reps: pares.map(([reps]) => reps), ...(porSerie ? { cargas: pares.map(([, c]) => c ?? carga) } : {}) };
}

/** Quanto sobe a carga: pouco nos halteres leves, mais nas maquinas. */
export function passoDeCarga(carga) {
  if (carga < 10) return 1;
  if (carga < 30) return 2;
  return 5;
}

const arredondar = (v) => Math.round(v * 10) / 10;
const fmtNumero = (v) => String(arredondar(v)).replace('.', ',');
const fmtKg = (v) => `${fmtNumero(v)} kg`;
const plural = (n, um, varios) => (Math.abs(n) === 1 ? um : varios);

/** A faixa de repeticoes do exercicio: a anotada, a do metodo ou 8 a 12. */
export const faixaDe = (exercicio) => exercicio.faixa ?? METODOS[exercicio.metodo]?.faixa ?? FAIXA_PADRAO;

// ---------------------------------------------------------------------------
// A progressao inteligente (17/12/2026, pedido: "logica mais inteligente, precisa e personalizada ...
// identificar padroes de evolucao, estagnacao e regressao, respeitar as particularidades de cada usuario
// ... evitando progressoes precipitadas"). As regras dele (memoria do treino): toda serie de trabalho vai
// a FALHA e RIR nao serve (a falha e a regua); a fadiga se controla com series, descanso e escolha do
// exercicio, nunca "parando antes"; o descanso entre os treinos do mesmo musculo pesa; triceps e
// prioridade e perna/biceps ficam em manutencao (cada pessoa escolhe os dela em Ajustes).
// Medido nos 27 treinos dele (06/11 a 15/12/2026), a regra antiga errava em quatro pontos:
//  1. pedia o teto em TODAS as series, mas na falha as reps caem de uma serie para a outra (frances
//     17x12, 17x10: "~23 treinos" para subir);
//  2. subia para uma carga que nao cabia (puxada 55x10/9/8 -> 60 kg, que pela forca dele da ~7 reps; a
//     polia foi de 11 para 14 kg porque a maquina pula de 3 em 3 e deu 14x6);
//  3. peso do corpo valia zero (paralela, barra fixa): forca 0, sem recorde nem estagnacao;
//  4. comparava treinos com numero diferente de series (soma de reps).
// Nos metodos de serie a serie (normal, ate a falha, pico, iso, drop, alternado + simultaneo):
//  - FECHOU a carga = a 1a serie (a mais descansada, a que mostra a forca) chegou no teto da faixa, todas
//    as series do plano foram feitas nessa carga e nenhuma caiu abaixo do minimo;
//  - a carga nova e a proxima que a pessoa ja usou neste exercicio (ate 2 passos acima: o pino da
//    maquina dela) ou um passo da tabela;
//  - so SOBE se a carga nova CABE: pela forca da 1a serie (Epley sobre a carga efetiva), a 1a serie na
//    carga nova da pelo menos o minimo. Nao cabe = fica e passa do teto ate caber;
//  - tentou essa carga nas ultimas 6 semanas e a 1a serie nao chegou ao minimo: so tenta de novo com
//    folga (teto + 2 na 1a serie).
// FST-7, myo-reps, rest-pause e piramide continuam com a regra de cada metodo.

const SERIE_A_SERIE = new Set([null, 'falha', 'pico', 'iso', 'drop', 'altsim']);
/** O exercicio usa a progressao inteligente (os metodos de serie a serie)? */
export const progressaoInteligente = (ex) => SERIE_A_SERIE.has(ex.metodo ?? null);

// Quanto do peso do corpo o exercicio levanta (a carga anotada e o que se pendura a mais).
const PESO_DO_CORPO = [
  [/assistid|graviton|maquina|aparelho/, 0],
  [/mergulho no banco|triceps banco|triceps mergulho/, 0.5],
  [/barra fixa|pull ?up|chin ?up|paralela|mergulho|\bdips?\b/, 1],
  [/flexao de braco|flexao diamante|flexao inclinada|flexao declinada|flexao com|push ?up/, 0.65],
];
export const PESO_CORPORAL_PADRAO = 75;
export function fracaoDoCorpo(ex) {
  const t = SEM_ACENTO(ex.nome ?? '');
  for (const [re, f] of PESO_DO_CORPO) if (re.test(t)) return f;
  return 0;
}
/** A carga que o musculo move: a anotada mais a parte do peso do corpo (barra fixa, paralela...). */
export function cargaEfetiva(ex, carga) {
  const f = fracaoDoCorpo(ex);
  return f > 0 ? carga + f * (ex.contexto?.pesoCorporal ?? PESO_CORPORAL_PADRAO) : carga;
}
/** A forca de uma serie (Epley sobre a carga efetiva). Sem carga nenhuma, as proprias reps. */
export function forcaDaSerie(ex, s) {
  const c = cargaEfetiva(ex, s.carga);
  return c > 0 ? forcaEstimada(c, s.reps) : s.reps;
}
/** Quantas reps a forca da numa carga (Epley ao contrario). null sem carga para comparar. */
export function repsPrevistas(ex, forca, carga) {
  const c = cargaEfetiva(ex, carga);
  if (!(c > 0) || !(forca > 0)) return null;
  return Math.max(0, Math.min(40, Math.round(30 * (forca / c - 1))));
}
/** As reps na carga atual que fazem a carga nova dar `alvo` reps. */
export function repsParaCaber(ex, carga, nova, alvo) {
  const atual = cargaEfetiva(ex, carga);
  if (!(atual > 0)) return null;
  return Math.max(1, Math.ceil(30 * ((cargaEfetiva(ex, nova) * (1 + alvo / 30)) / atual - 1) - 1e-9));
}
/** A proxima carga: a que a pessoa ja usou logo acima (o pino da maquina dela) ou um passo. */
export function proximaCarga(ex, carga) {
  const passo = passoDeCarga(carga);
  const acima = (ex.contexto?.cargas ?? []).filter((c) => c > carga + 1e-9 && c <= carga + 2 * passo + 1e-9);
  return acima.length > 0 ? Math.min(...acima) : arredondar(carga + passo);
}
/** As reps que a serie k precisa para a carga subir (a 1a no teto, as outras no minimo). */
export function metaParaSubir(ex, k) {
  const faixa = faixaDe(ex);
  if (ex.metodo === 'piramide') return alvoDaPiramide(k);
  if (progressaoInteligente(ex)) return k === 0 ? faixa.max : faixa.min;
  return faixa.max;
}

/** Quantas repeticoes tem cada mini-serie do myo-reps: perto de um quarto do teto, de 3 a 5. */
export const alvoDaMini = (faixa) => Math.min(5, Math.max(3, Math.round(faixa.max / 4)));

/**
 * O roteiro do exercicio: um passo por serie, na ordem em que acontecem. A lista
 * gravada na sessao segue a mesma ordem. `descansoS` e o descanso ANTES do passo:
 * null usa o descanso dos Ajustes, 0 e sem descanso. `total` estica o roteiro
 * quando a pessoa fez series a mais.
 */
export function roteiro(exercicio, total = 0) {
  const m = exercicio.metodo;
  const passos = [];
  const por = (tipo, rotulo, curto, descansoS = null) => passos.push({
    tipo, ...(tipo === 'mini' || tipo === 'pausa' ? { t: 'm' } : tipo === 'drop' ? { t: 'd' } : {}), rotulo, curto, descansoS,
  });
  const mini = () => { const i = passos.filter((p) => p.tipo === 'mini').length + 1; por('mini', `Mini ${i}`, `M${i}`, METODOS.myo.descansoS); };
  const pausa = () => { const i = passos.filter((p) => p.tipo === 'pausa').length + 1; por('pausa', `Pausa ${i}`, `P${i}`, METODOS.restpause.descansoS); };
  const drop = () => { const i = passos.filter((p) => p.tipo === 'drop').length + 1; por('drop', `Drop ${i}`, `D${i}`, 0); };
  const normal = () => { const i = passos.filter((p) => p.tipo === 'serie').length + 1; por('serie', `Série ${i}`, String(i), m === 'fst7' && i > 1 ? METODOS.fst7.descansoS : null); };

  // O aquecimento vem antes de tudo (10/11/2026). Quantas series: as anotadas no plano ou
  // as que a regra do dia decidiu (aquecimentoDoDia, gravado em `aquecer`).
  const nAquecer = exercicio.aquecer ?? exercicio.aquecimento?.length ?? 0;
  for (let i = 1; i <= nAquecer; i += 1) passos.push({ tipo: 'aquecimento', t: 'a', rotulo: `Aquecimento ${i}`, curto: `A${i}`, descansoS: null });

  if (m === 'myo') {
    por('ativacao', 'Ativação', 'At');
    for (let i = 0; i < exercicio.series; i += 1) mini();
  } else if (m === 'restpause') {
    por('serie', 'Série principal', '1');
    for (let i = 0; i < exercicio.series; i += 1) pausa();
  } else {
    for (let i = 0; i < exercicio.series; i += 1) normal();
    if (m === 'drop') for (let i = 0; i < exercicio.drops; i += 1) drop();
  }
  const extra = m === 'myo' ? mini : m === 'restpause' ? pausa : m === 'drop' ? drop : normal;
  while (passos.length < total) extra();
  return passos;
}

/**
 * A conta que libera a carga, sobre as series de um dia. A carga de trabalho e a
 * mais pesada entre as series sem tipo (aquecimento mais leve fica de fora).
 *  - normal, FST-7 e drop set: o teto da faixa em todas as series (drops nao contam);
 *  - myo-reps: a ativacao no teto e todas as minis no alvo;
 *  - rest-pause: a serie principal no teto, com as pausas feitas.
 * `faltam` e quantas repeticoes separam o dia da carga nova.
 */
export function progressao(exercicio, series) {
  const validas = feitas(series);
  const semTipo = validas.filter((s) => !s.t);
  if (semTipo.length === 0) return null;
  const faixa = faixaDe(exercicio);
  const carga = Math.max(...semTipo.map((s) => s.carga));
  const trabalho = semTipo.filter((s) => s.carga === carga);
  const minis = validas.filter((s) => s.t === 'm');
  let faltam = 0;
  let completo;
  if (exercicio.metodo === 'piramide') {
    // Cada degrau contra a meta dele, na ordem (15, 12, 10, 8), com a carga que tiver.
    for (let i = 0; i < exercicio.series; i += 1) faltam += Math.max(0, alvoDaPiramide(i) - (semTipo[i]?.reps ?? 0));
    completo = semTipo.length >= exercicio.series;
  } else if (exercicio.metodo === 'myo' || exercicio.metodo === 'restpause') {
    faltam = Math.max(0, faixa.max - trabalho[0].reps);
    if (exercicio.metodo === 'myo') {
      const alvo = alvoDaMini(faixa);
      for (let i = 0; i < exercicio.series; i += 1) faltam += Math.max(0, alvo - (minis[i]?.reps ?? 0));
    }
    completo = minis.length >= exercicio.series;
  } else if (progressaoInteligente(exercicio)) {
    // A 1a serie no teto e as outras no minimo, todas na carga de trabalho (serie de recuo, mais leve
    // depois da pesada, nao fecha a carga). Depois: a carga nova cabe? tentou ha pouco e nao coube?
    faltam = Math.max(0, faixa.max - trabalho[0].reps);
    for (let i = 1; i < exercicio.series; i += 1) faltam += Math.max(0, faixa.min - (trabalho[i]?.reps ?? 0));
    completo = trabalho.length >= exercicio.series;
    const fechou = completo && faltam === 0;
    const nova = proximaCarga(exercicio, carga);
    const previstas = repsPrevistas(exercicio, forcaDaSerie(exercicio, trabalho[0]), nova);
    let segura = null;
    // Cabe = a 1a serie na carga nova da o minimo (1 rep abaixo ainda vale: a dupla progressao recomeca
    // dali). Mais longe que isso e salto grande: fica, e diz qual carga intermediaria ja caberia.
    if (fechou && previstas !== null && previstas < faixa.min - 1) {
      const f1 = forcaDaSerie(exercicio, trabalho[0]);
      const passo = passoDeCarga(carga);
      const meio = [arredondar(carga + passo), Math.round((carga + passo / 2) * 2) / 2]
        .filter((c) => c > carga && c < nova - 1e-9)
        .find((c) => (repsPrevistas(exercicio, f1, c) ?? 0) >= faixa.min - 1) ?? null;
      segura = { motivo: 'naoCabe', previstas, precisa: repsParaCaber(exercicio, carga, nova, faixa.min - 1.5), meio };
    } else if (fechou && (exercicio.contexto?.falhas ?? []).some((c) => Math.abs(c - nova) < 1e-9) && trabalho[0].reps < faixa.max + 2) {
      segura = { motivo: 'tentou', previstas, precisa: faixa.max + 2 };
    }
    return { carga, nova, sobe: fechou && segura === null, faltam, completo, fechou, segura, previstas };
  } else {
    for (let i = 0; i < exercicio.series; i += 1) faltam += Math.max(0, faixa.max - (trabalho[i]?.reps ?? 0));
    completo = trabalho.length >= exercicio.series;
  }
  return { carga, nova: arredondar(carga + passoDeCarga(carga)), sobe: completo && faltam === 0, faltam, completo, fechou: completo && faltam === 0, segura: null, previstas: null };
}

/** O exercicio esta fechado no dia: fez o roteiro inteiro, ou a pessoa encerrou antes (com algo feito). */
/**
 * Os grupos de bi-set do dia (17/11/2026): exercicios seguidos ligados pelo `biset` do anterior. Devolve
 * um Map id -> { ids (na ordem), pos, nome } so para quem esta num grupo. 2 = Bi-set, 3 = Tri-set, 4+ = Giant set.
 */
export function gruposDeBiset(exercicios) {
  const mapa = new Map();
  let atual = [];
  const fechar = () => {
    if (atual.length >= 2) {
      const ids = atual.map((e) => e.id);
      const nome = ids.length === 2 ? 'Bi-set' : ids.length === 3 ? 'Tri-set' : 'Giant set';
      atual.forEach((e, pos) => mapa.set(e.id, { ids, pos, nome }));
    }
    atual = [];
  };
  exercicios.forEach((e, i) => {
    atual.push(e);
    if (!(e.biset && i < exercicios.length - 1)) fechar();
  });
  fechar();
  return mapa;
}

/**
 * Para onde ir depois de uma serie dentro de um bi-set: o proximo do grupo (na ordem) que ainda tem serie,
 * sem descanso; se nenhum depois dele tem, volta para o primeiro que tem (fim da volta: com descanso).
 * `pendente(id)` diz se o exercicio ainda tem serie a fazer. null = nao esta num grupo ou nada falta.
 * -> { id, volta } (volta = comeca a proxima volta, depois do descanso)
 */
export function proximoNoBiset(grupo, atualId, pendente) {
  if (!grupo) return null;
  const pos = grupo.ids.indexOf(atualId);
  if (pos === -1) return null;
  for (let k = pos + 1; k < grupo.ids.length; k += 1) if (pendente(grupo.ids[k])) return { id: grupo.ids[k], volta: false };
  for (let k = 0; k <= pos; k += 1) if (pendente(grupo.ids[k])) return { id: grupo.ids[k], volta: true };
  return null;
}

export function completoNaSessao(exercicio, sessao) {
  const n = feitas(sessao.exercicios[exercicio.id]).length;
  return n >= roteiro(exercicio).filter((p) => p.t !== 'a').length || (n > 0 && (sessao.encerrados ?? []).includes(exercicio.id));
}

/** A regra que libera a carga, em uma linha, para a tela. */
export function regraDaCarga(exercicio) {
  const faixa = faixaDe(exercicio);
  const n = exercicio.series;
  if (exercicio.metodo === 'myo') return `${faixa.max} na ativação e ${n} ${plural(n, 'mini', 'minis')} de ${alvoDaMini(faixa)}`;
  if (exercicio.metodo === 'restpause') return `${faixa.max} na série principal, com as pausas feitas`;
  // A progressao inteligente: a 1a serie no teto e as outras no minimo (todas ate a falha).
  const outras = n > 1 ? ` e ${faixa.min} ou mais ${n === 2 ? 'na 2ª' : 'nas outras'}` : '';
  if (exercicio.metodo === 'drop') return `${faixa.max} na 1ª série${outras} (os drops não contam)`;
  if (exercicio.metodo === 'piramide') return 'as reps de cada degrau (15, 12, 10, 8): cada degrau sobe a carga sozinho';
  if (exercicio.metodo === 'iso') return `${faixa.max} diretas na 1ª série${outras}, depois das ${METODOS.iso.isoReps} segurando`;
  if (exercicio.metodo === 'pico') return `${faixa.max} na 1ª série${outras}, segurando ${METODOS.pico.picoS} s no pico`;
  if (exercicio.metodo === 'fst7') return `${faixa.max} em todas as ${n} séries`;
  return n === 1 ? `${faixa.max} na série` : `${faixa.max} na 1ª série${outras}`;
}

/**
 * O treino de hoje no exercicio, passo a passo. Cada passo traz a `base` (o que foi
 * feito nele da ultima vez, ou null), o `alvo` de hoje e a `dica` que explica o alvo.
 * tipo:
 *  - 'primeira': nada anotado ainda;
 *  - 'subir': a ultima vez liberou a carga;
 *  - 'bater': mesma carga, uma repeticao a mais onde ficou abaixo do teto.
 */
export function planoDeHoje(exercicio, ultima, total = 0) {
  const faixa = faixaDe(exercicio);
  const p = ultima ? progressao(exercicio, ultima.series) : null;
  const validas = ultima ? feitas(ultima.series) : [];
  const trabalho = p ? validas.filter((s) => !s.t && s.carga === p.carga) : [];
  const anteriores = { m: validas.filter((s) => s.t === 'm'), d: validas.filter((s) => s.t === 'd') };
  const tipo = p === null ? 'primeira' : p.sobe ? 'subir' : 'bater';
  const carga = p === null ? null : p.sobe ? p.nova : p.carga;
  const inteligente = progressaoInteligente(exercicio);
  const queda = exercicio.contexto?.perfil?.queda ?? QUEDA_PADRAO;
  const cargaDeHoje = cargaDeTrabalhoDeHoje(exercicio, ultima);
  const vez = { w: 0, m: 0, d: 0 };
  let cargaDoDrop = cargaDeHoje;
  let cargaDoDegrau = cargaDeHoje;
  let alvoPrincipal = faixa.min;

  let iAquecimento = 0;
  const passos = roteiro(exercicio, total).map((passo) => {
    if (passo.t === 'a') {
      const degrau = degrauDeAquecimento(exercicio, iAquecimento, cargaDeHoje);
      iAquecimento += 1;
      return { ...passo, base: null, alvo: degrau.alvo, dica: degrau.dica, fracao: degrau.fracao };
    }
    if (passo.t === 'd') {
      const base = anteriores.d[vez.d] ?? null;
      vez.d += 1;
      // Mesma carga de trabalho da ultima vez: repete os drops de la. Senao, 20% a menos a cada um.
      // Um drop so e o do Jorlan (16/11/2026): metade da carga e o dobro de reps. Mais de um: 20% a cada.
      const umSo = exercicio.drops === 1;
      cargaDoDrop = base && tipo === 'bater' ? base.carga : Math.round(cargaDoDrop * (umSo ? 0.5 : 0.8));
      return { ...passo, base, alvo: { carga: cargaDoDrop, reps: base ? base.reps + 1 : umSo ? faixa.min * 2 : faixa.min }, dica: base ? 'Carga mais baixa: passe o treino anterior.' : 'Carga mais baixa: vá até onde der.' };
    }
    if (passo.t === 'm') {
      const base = anteriores.m[vez.m] ?? null;
      vez.m += 1;
      if (passo.tipo === 'mini') {
        const reps = alvoDaMini(faixa);
        return { ...passo, base, alvo: { carga: cargaDeHoje, reps }, dica: `Mini de ${reps} com a mesma carga.` };
      }
      return { ...passo, base, alvo: { carga: cargaDeHoje, reps: base ? base.reps + 1 : Math.max(1, Math.round(alvoPrincipal / 3)) }, dica: base ? '+1 rep sobre o treino anterior, com a mesma carga.' : 'Mesma carga, até onde der.' };
    }
    if (exercicio.metodo === 'piramide') {
      // Cada degrau e a sua dupla progressao: bateu a meta dele, sobe a carga dele; senao, repete a carga.
      const k = vez.w;
      vez.w += 1;
      const base = validas.filter((s) => !s.t)[k] ?? null;
      const meta = alvoDaPiramide(k);
      const fechou = base !== null && base.reps >= meta;
      const anotada = exercicio.referencia?.cargas?.[k] ?? null;
      // Degrau sem historico depois de outro: um passo acima do anterior (17/11/2026, revisao: antes ficavam
      // todos na mesma carga, com o texto dizendo 'mais pesada que a anterior').
      const subiDoAnterior = k > 0 && cargaDoDegrau > 0 ? arredondar(cargaDoDegrau + passoDeCarga(cargaDoDegrau)) : cargaDoDegrau;
      const carga = base ? (fechou ? arredondar(base.carga + passoDeCarga(base.carga)) : base.carga) : anotada ?? subiDoAnterior;
      cargaDoDegrau = carga;
      const dica = base === null ? `Degrau de ${meta}: uma carga que dê ${meta}, mais pesada que a anterior.`
        : fechou ? `Fechou ${meta} com ${fmtKg(base.carga)}: este degrau sobe para ${fmtKg(carga)}.`
          : `Mesma carga do treino anterior: busque ${meta}.`;
      return { ...passo, base, alvo: { carga, reps: meta }, dica };
    }
    const base = trabalho[vez.w] ?? null;
    const k = vez.w;
    vez.w += 1;
    let reps = faixa.min;
    let dica = 'Primeiro registro: até a falha. O que sair vira a referência do próximo treino.';
    if (inteligente && tipo === 'subir') {
      // A meta da carga nova sai da forca: a 1a serie no previsto; as outras caem como as suas caem.
      const r1 = Math.min(faixa.max, Math.max(faixa.min, p.previstas ?? faixa.min));
      reps = k === 0 ? r1 : Math.max(faixa.min, Math.round(r1 * queda ** k));
      dica = k === 0 ? `Carga nova: pela sua força, ~${r1} reps. Até a falha; de ${faixa.min} a ${faixa.max} vale.`
        : `Até a falha. Aqui o que conta é ${faixa.min} ou mais.`;
    } else if (inteligente && tipo === 'bater') {
      const antes = base?.reps ?? trabalho[trabalho.length - 1]?.reps ?? faixa.min;
      const teto = k === 0 && p.segura ? Math.max(faixa.max, p.segura.precisa ?? faixa.max) : faixa.max;
      reps = Math.min(teto, Math.max(faixa.min, antes + 1));
      if (k === 0 && p.segura) dica = `Passe do teto: com ${p.segura.precisa} na 1ª série, ${fmtKg(p.nova)} cabe.`;
      else if (k === 0) dica = antes >= faixa.max ? `Repita o teto de ${faixa.max}: é a 1ª série que libera a carga.` : `+${reps - antes} ${plural(reps - antes, 'rep', 'reps')} sobre o treino anterior. A 1ª série é a que libera a carga.`;
      else dica = antes >= faixa.min ? `Até a falha; aqui basta ${faixa.min} ou mais (+1 se sair).` : `+${reps - antes} ${plural(reps - antes, 'rep', 'reps')}: chegue a ${faixa.min}.`;
    } else if (tipo === 'subir') {
      dica = `Carga nova. Qualquer número de ${faixa.min} a ${faixa.max} vale.`;
    } else if (tipo === 'bater') {
      const antes = base?.reps ?? trabalho[trabalho.length - 1]?.reps ?? faixa.min;
      reps = Math.min(faixa.max, Math.max(faixa.min, antes + 1));
      dica = antes >= faixa.max
        ? `Repita o teto de ${faixa.max}.`
        : `+${reps - antes} ${plural(reps - antes, 'rep', 'reps')} sobre o treino anterior para progredir.`;
    }
    alvoPrincipal = reps;
    return { ...passo, base, alvo: { carga: cargaDeHoje, reps }, dica };
  });

  let texto = `Escolha uma carga que dê ${faixa.min}–${faixa.max} repetições, até a falha.`;
  if (exercicio.metodo === 'piramide') {
    const sobem = passos.filter((x) => !x.t && x.base && x.base.reps >= x.alvo.reps).length;
    texto = `Pirâmide ${passos.filter((x) => !x.t).map((x) => x.alvo.reps).join('-')}: suba a carga a cada série.${sobem > 0 ? ` ${sobem} ${plural(sobem, 'degrau sobe', 'degraus sobem')} hoje.` : ''}`;
    return { tipo, carga, faixa, passos, texto };
  }
  if (inteligente && tipo === 'subir') {
    const r1 = passos.find((x) => !x.t)?.alvo.reps ?? faixa.min;
    texto = `Suba para ${fmtKg(carga)}: você fechou ${faixa.max} na 1ª série com ${fmtKg(p.carga)}. Pela sua força, ~${r1} reps.`;
    return { tipo, carga, faixa, passos, texto, segura: null };
  }
  if (inteligente && tipo === 'bater' && p.segura) {
    texto = p.segura.motivo === 'naoCabe'
      ? `Mantenha ${fmtKg(carga)}: ${fmtKg(p.nova)} ainda não cabe (daria ~${p.segura.previstas} reps). Cabe com ${p.segura.precisa} na 1ª série.${p.segura.meio ? ` Se tiver ${fmtKg(p.segura.meio)}, ela já serve.` : ''}`
      : `Mantenha ${fmtKg(carga)}: na última tentativa com ${fmtKg(p.nova)} a 1ª série não chegou a ${faixa.min}. Suba com folga: ${p.segura.precisa} na 1ª.`;
    return { tipo, carga, faixa, passos, texto, segura: p.segura };
  }
  if (tipo === 'subir') {
    const motivo = exercicio.metodo === 'myo' ? `ativação em ${faixa.max} e minis completas`
      : exercicio.metodo === 'restpause' ? `a série principal chegou a ${faixa.max}`
        : `você fechou ${faixa.max} em todas as séries`;
    texto = `Suba para ${fmtKg(carga)}: ${motivo}.`;
  } else if (tipo === 'bater') {
    const reps = passos.filter((x) => !x.t).map((x) => x.alvo.reps);
    const resto = exercicio.metodo === 'myo' ? ` na ativação, depois ${exercicio.series} ${plural(exercicio.series, 'mini', 'minis')} de ${alvoDaMini(faixa)}`
      : exercicio.metodo === 'restpause' ? ' na série principal, depois as pausas'
        : exercicio.metodo === 'drop' ? `, depois ${exercicio.drops} ${plural(exercicio.drops, 'drop', 'drops')}` : '';
    texto = `Mantenha ${fmtKg(carga)} e busque ${reps.join(', ')}${resto}.`;
  }
  return { tipo, carga, faixa, passos, texto, segura: p?.segura ?? null };
}

/** O resumo do plano de hoje: a carga, as repeticoes de cada passo e a frase. */
export function sugestao(exercicio, ultima) {
  const plano = planoDeHoje(exercicio, ultima);
  return { tipo: plano.tipo, carga: plano.carga, reps: plano.passos.filter((p) => p.t !== 'a').map((p) => p.alvo.reps), texto: plano.texto };
}

/**
 * Uma serie contra a base dela. tipo: 'carga' (mais peso), 'reps' (mais
 * repeticoes com o mesmo peso), 'igual', 'abaixo' ou 'nova' (nao havia base).
 */
export function veredito(feita, base) {
  if (!base) return { tipo: 'nova', texto: 'Primeiro registro' };
  const dCarga = arredondar(feita.carga - base.carga);
  const dReps = feita.reps - base.reps;
  if (dCarga > 0) return { tipo: 'carga', texto: `+${fmtNumero(dCarga)} kg` };
  if (dCarga < 0) return { tipo: 'abaixo', texto: `−${fmtNumero(-dCarga)} kg` };
  if (dReps > 0) return { tipo: 'reps', texto: `+${dReps} ${plural(dReps, 'rep', 'reps')}` };
  if (dReps < 0) return { tipo: 'abaixo', texto: `−${-dReps} ${plural(dReps, 'rep', 'reps')}` };
  return { tipo: 'igual', texto: 'Igual' };
}

/**
 * O exercicio de hoje contra a ultima vez: subiu a carga, fez mais repeticoes no
 * total, ficou igual ou abaixo. `liberou` e a carga do proximo treino quando o dia
 * fechou a regra; senao, `faltam` diz quantas repeticoes faltaram.
 */
export function resultadoDoExercicio(exercicio, series, ultima) {
  const hoje = progressao(exercicio, series);
  if (hoje === null) return null;
  const antes = ultima ? progressao(exercicio, ultima.series) : null;
  const fim = { liberou: hoje.sobe ? hoje.nova : null, faltam: hoje.faltam, nova: hoje.nova, segura: hoje.segura ?? null };
  if (antes === null) return { tipo: 'nova', texto: 'Primeiro registro', ...fim };
  // Piramide: degrau com degrau. Somou carga nos degraus? Isso e o que conta; senao, as reps.
  if (exercicio.metodo === 'piramide') {
    const a = feitas(series).filter((s) => !s.t);
    const b = feitas(ultima.series).filter((s) => !s.t);
    let dCarga = 0;
    let dReps = 0;
    b.forEach((base, i) => { if (a[i]) { dCarga += a[i].carga - base.carga; dReps += a[i].reps - base.reps; } });
    const v = dCarga !== 0 ? veredito({ carga: dCarga, reps: 0 }, { carga: 0, reps: 0 }) : veredito({ carga: 0, reps: dReps }, { carga: 0, reps: 0 });
    return { tipo: v.tipo, texto: v.texto, ...fim };
  }
  // Com a mesma carga, compara serie com serie (trabalho com trabalho, mini com mini,
  // drop com drop). Serie a mais, sem base, nao conta; serie do roteiro de hoje que
  // existia na base e nao foi feita conta como zero.
  const grupos = (lista, carga) => {
    const v = feitas(lista);
    return { w: v.filter((s) => !s.t && (exercicio.metodo === 'piramide' || s.carga === carga)), m: v.filter((s) => s.t === 'm'), d: v.filter((s) => s.t === 'd') };
  };
  const a = grupos(series, hoje.carga);
  const b = grupos(ultima.series, antes.carga);
  const pedidos = { w: 0, m: 0, d: 0 };
  for (const p of roteiro(exercicio)) if (p.t !== 'a') pedidos[p.t ?? 'w'] += 1;
  let dReps = 0;
  for (const k of ['w', 'm', 'd']) {
    b[k].forEach((base, i) => {
      if (a[k][i]) dReps += a[k][i].reps - base.reps;
      else if (i < pedidos[k]) dReps -= base.reps;
    });
  }
  const v = veredito({ carga: hoje.carga, reps: dReps }, { carga: antes.carga, reps: 0 });
  return { tipo: v.tipo, texto: v.texto, ...fim };
}

export function textoDasSeries(series) {
  if (series.length === 0) return '';
  const cargas = [...new Set(series.map((s) => s.carga))];
  if (cargas.length === 1) return `${fmtKg(cargas[0])} · ${series.map((s) => s.reps).join(', ')}`;
  return series.map((s) => `${s.reps} com ${fmtKg(s.carga)}`).join(' · ');
}

/** Volume (carga × repeticoes) de uma lista de series, para comparar treinos. */
export const volume = (series) => series.reduce((t, s) => t + s.carga * s.reps, 0);

/** O treino do dia da semana, ou null se for descanso. */
export const treinoDoDia = (plano, diaSemana) => plano.dias.find((d) => d.diaSemana === diaSemana) ?? null;

export function novoId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Quando foi o treino anterior, do jeito que se fala (10/11/2026, pedido: "e treino
 * anterior e tem que ser mostrada a data tipo 1 semana passada, (2), mes passado").
 * Dias corridos entre os dois dias logicos ('AAAA-MM-DD'). null = anotado no plano.
 */
export function quandoRelativo(dia, hoje) {
  if (dia === null) return 'anotado no plano';
  const n = Math.round((Date.UTC(...partesDoDia(hoje)) - Date.UTC(...partesDoDia(dia))) / 86_400_000);
  if (n <= 0) return 'hoje';
  if (n === 1) return 'ontem';
  if (n < 7) return `há ${n} dias`;
  if (n < 14) return 'semana passada';
  if (n < 30) return `há ${Math.floor(n / 7)} semanas`;
  if (n < 60) return 'mês passado';
  if (n < 365) return `há ${Math.floor(n / 30)} meses`;
  return n < 730 ? 'ano passado' : `há ${Math.floor(n / 365)} anos`;
}
const partesDoDia = (dia) => { const [a, m, d] = dia.split('-').map(Number); return [a, m - 1, d]; };

/**
 * As regras do tempo de cada serie (10/11/2026, pedido: "um botao comecar e parar a
 * serie, isso serve pro tempo, pq o tempo tem caracteristicas do tipo de serie que e,
 * se e drop, myo etc, tem que esse sistema com regras"). A serie e medida do
 * "Comecar" ao "Parar"; o que muda com o metodo e ATE ONDE ir e o que vem DEPOIS.
 *
 *  - serie comum: ate a meta de repeticoes; depois, o descanso do exercicio (ou nenhum: pelo feeling);
 *  - FST-7: ate a meta, mesma carga nas 7; entre elas so 30 a 45 s (40);
 *  - drop set: as series de trabalho ate a meta; a ultima e cada drop ate a falha;
 *    entre elas nao ha descanso, so 10 s para baixar a carga;
 *  - myo-reps: ativacao ate ficar a 1-2 reps da falha; minis com o alvo curto;
 *    entre elas 20 s (3 a 5 respiracoes fundas);
 *  - rest-pause: a principal ate a falha; pausas de 20 s e de novo ate a falha.
 *
 * regraDaSerie -> { ate: 'meta' | 'falha', curto, durante }
 * intervaloAntes(proximo, exercicio) -> { segundos (null = sem cronometro: o descanso do exercicio e pelo feeling), rotulo, texto }
 */
export const TROCA_DE_CARGA_S = 10;

export function regraDaSerie(exercicio, passo, proximo = null) {
  const faixa = faixaDe(exercicio);
  const nota = exercicio.nota ? ` · ${exercicio.nota}` : '';
  if (passo.tipo === 'aquecimento') return { ate: 'aquecimento', curto: 'Aquecimento', durante: 'Leve e controlado, longe da falha: prepara o músculo e a articulação.' };
  if (passo.tipo === 'drop') return { ate: 'falha', curto: 'Até a falha', durante: `${fmtKg(passo.alvo.carga)}, sem descanso: vá até a falha.` };
  if (passo.tipo === 'ativacao') return { ate: 'falha', curto: 'Quase a falha', durante: `Ativação: pare a 1–2 reps da falha (${faixa.min}–${faixa.max} reps)${nota}.` };
  if (passo.tipo === 'mini') return { ate: 'meta', curto: 'Até a meta', durante: `Mini de ${passo.alvo.reps} com a mesma carga. Não saiu ${passo.alvo.reps}? Encerre as minis.` };
  if (passo.tipo === 'pausa') return { ate: 'falha', curto: 'Até a falha', durante: 'Mesma carga, de novo até a falha.' };
  if (exercicio.metodo === 'restpause') return { ate: 'falha', curto: 'Até a falha', durante: `Série principal: até a falha, com boa técnica${nota}.` };
  if (exercicio.metodo === 'drop' && proximo?.tipo === 'drop') {
    return { ate: 'falha', curto: 'Até a falha', durante: `Última antes dos drops: até a falha. Ao parar, baixe para ${fmtKg(proximo.alvo.carga)}.` };
  }
  if (exercicio.metodo === 'fst7') return { ate: 'meta', curto: 'Até a meta', durante: `Mesma carga nas 7 séries, descanso curto entre elas${nota}.` };
  if (exercicio.metodo === 'iso') return { ate: 'meta', curto: 'Iso + direta', durante: `${METODOS.iso.isoReps} reps segurando ${METODOS.iso.isoS} s no pico e, sem soltar, ${passo.alvo.reps} direto${nota}.` };
  if (exercicio.metodo === 'falha') return { ate: 'falha', curto: 'Até a falha', durante: `Vá até não sair mais nenhuma rep limpa e anote todas${nota}.` };
  if (exercicio.metodo === 'pico') return { ate: 'meta', curto: `Pico ${METODOS.pico.picoS} s`, durante: `Cada rep: sobe, segura ${METODOS.pico.picoS} s no pico apertando e desce devagar${nota}.` };
  if (exercicio.metodo === 'altsim') return { ate: 'meta', curto: 'Alt + junto', durante: `Metade alternando (cada lado conta 1), metade com os dois juntos, sem parar${nota}.` };
  if (exercicio.metodo === 'piramide') return { ate: 'meta', curto: 'Pirâmide', durante: `Degrau de ${passo.alvo.reps}: carga mais pesada que a anterior${nota}.` };
  // Serie comum: a meta ja esta no cartao; aqui so a nota do exercicio, se houver.
  return { ate: 'meta', curto: 'Até a meta', durante: exercicio.nota };
}

export const DESCANSOS = [45, 60, 90, 120, 150, 180, 240, 300];

/**
 * A cadencia guiada (26/11/2026, "a serie que tem isometria ta muito ruim acompanhar"). Com a carga na mao
 * nao da para tocar no celular, entao o app conta o ritmo pelo relogio da serie (o mesmo do Comecar, que ja
 * respeita a pausa) e apita a cada troca:
 *  - isometria + direta: 5 reps de sobe / segura 3 s / desce; depois, sem soltar, as reps direto (sem ritmo);
 *  - pico de contracao: cada rep da meta com sobe / segura 2 s / desce devagar; depois, mais se der.
 * Aquecimento, drop e mini nao tem guia. -> null ou { fases: [{ tipo, s, rep, de }], reps, depois, total }
 * tipo 'sobe' | 'segura' | 'desce'; depois 'direto' (iso) ou 'mais' (pico); total = segundos das fases.
 */
export const RITMO = { iso: { sobe: 1.5, desce: 1.5 }, pico: { sobe: 1, desce: 2 } };

export function cadenciaDaSerie(exercicio, passo) {
  if (!passo || passo.t) return null;
  const m = exercicio.metodo;
  if (m !== 'iso' && m !== 'pico') return null;
  const reps = m === 'iso' ? METODOS.iso.isoReps : Math.max(1, passo.alvo?.reps ?? faixaDe(exercicio).max);
  const segura = m === 'iso' ? METODOS.iso.isoS : METODOS.pico.picoS;
  const fases = [];
  for (let rep = 1; rep <= reps; rep += 1) {
    fases.push({ tipo: 'sobe', s: RITMO[m].sobe, rep, de: reps });
    fases.push({ tipo: 'segura', s: segura, rep, de: reps });
    fases.push({ tipo: 'desce', s: RITMO[m].desce, rep, de: reps });
  }
  return { fases, reps, depois: m === 'iso' ? 'direto' : 'mais', total: fases.reduce((t, f) => t + f.s, 0) };
}

/** Onde a cadencia esta aos `seg` segundos: { indice (-1 = acabou), fase, resta (s ate a proxima troca), feitas }. */
export function momentoDaCadencia(cadencia, seg) {
  let t = Math.max(0, seg);
  for (let i = 0; i < cadencia.fases.length; i += 1) {
    const f = cadencia.fases[i];
    if (t < f.s) return { indice: i, fase: f, resta: f.s - t, feitas: f.rep - 1 };
    t -= f.s;
  }
  return { indice: -1, fase: null, resta: 0, feitas: cadencia.reps };
}

/** Quanto falta, aos `seg`, para comecar a fase seguinte (o toque na guia pula para ela). */
export function ateAProximaFase(cadencia, seg) {
  const m = momentoDaCadencia(cadencia, seg);
  return m.indice === -1 ? 0 : m.resta;
}

/** O intervalo antes do proximo passo (null = acabou o exercicio). segundos null = sem cronometro. */
export function intervaloAntes(proximo, exercicio = null) {
  const doExercicio = { segundos: exercicio?.descansoS ?? null, rotulo: 'Descanso', texto: '' };
  if (proximo === null) return doExercicio;
  // Entre os degraus do aquecimento nao ha cronometro: troca a carga e segue.
  if (proximo.tipo === 'aquecimento') return { segundos: null, rotulo: 'Descanso', texto: '' };
  if (proximo.tipo === 'drop') return { segundos: TROCA_DE_CARGA_S, rotulo: 'Troca de carga', texto: `Baixe para ${fmtKg(proximo.alvo.carga)}` };
  if (proximo.tipo === 'mini') return { segundos: proximo.descansoS, rotulo: 'Respire', texto: '3 a 5 respirações fundas' };
  if (proximo.tipo === 'pausa') return { segundos: proximo.descansoS, rotulo: 'Pausa', texto: 'Solte a carga e volte' };
  if (proximo.descansoS !== null) return { segundos: proximo.descansoS, rotulo: 'Descanso curto', texto: '30 a 45 s no FST-7' };
  return doExercicio;
}

/** 75 -> '1:15'. */
export const relogio = (seg) => `${Math.floor(seg / 60)}:${String(Math.floor(seg % 60)).padStart(2, '0')}`;

// ---------------------------------------------------------------------------
// Aquecimento (10/11/2026). Primeiro pedido: "nao faz sentido comecar no pull down sem series
// de aquecimento, pre ativamento do musculo". Segundo, no mesmo dia: "o aquecimento deve
// englobar uma logica global a todas as series do dia, fadiga acumulada e a ordem dos
// exercicios ... e a opcao de aquecimento pode ser tirada ou editada".
//
// A conta anda pelo dia inteiro: primeiro os exercicios ja comecados, na ordem em que foram
// feitos de verdade (a ordem da sessao), depois os que faltam, na ordem do plano. Por musculo
// ela guarda:
//  - calor: series feitas nele hoje (aquecimento e trabalho); o composto passa meio calor
//    para quem ajuda (peito -> triceps e ombro; costas -> biceps; quadriceps -> gluteo...);
//  - series pesadas: de composto ate 10 reps, nele;
// e o total de series de trabalho do dia (o corpo ja quente).
// Para cada exercicio no automatico:
//  1. frio, o exercicio pede: composto ate 6 reps 4 degraus, ate 10 3, ate 15 2, mais 1;
//     isolado ate 12 reps 2, mais 1. Cada degrau mais pesado e com menos reps;
//  2. quente (calor >= 2): composto pesado faz 1 serie-ponte (70% x 4) para sentir a carga
//     nova, a nao ser que o musculo ja tenha 9+ series pesadas (ai so gastaria energia);
//     o resto entra direto. Morno (so ajudou em outro exercicio): um degrau a menos
//     (composto fica com 1, isolado pode entrar direto);
//  3. musculo treinado ontem ou anteontem e ainda frio ou morno: um degrau leve a mais (ainda
//     recuperando, sobe mais devagar), ate 4;
//  4. com 12+ series de trabalho no dia: um degrau a menos, nunca abaixo de 1 (o corpo ja
//     esta quente; falta so acostumar o musculo com a carga);
//  5. com a carga de hoje: degrau sem carga, na carga de trabalho ou com a mesma carga de
//     outro degrau sai (fica o mais pesado).
// A pessoa escolhe no Editar treino: automatico, sem aquecimento ou do jeito dela (carga x
// reps). Exercicio ja comecado hoje fica com o aquecimento de quando comecou (`sessao.aquecer`),
// porque a lista gravada segue o roteiro. Aquecimento nunca conta na evolucao nem na carga.

const SEM_ACENTO = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Os musculos que o app conhece, com o nome da tela. */
export const MUSCULOS = {
  peito: 'Peito', costas: 'Costas', ombro: 'Ombro', triceps: 'Tríceps', biceps: 'Bíceps', antebraco: 'Antebraço',
  trapezio: 'Trapézio', quadriceps: 'Quadríceps', posterior: 'Posterior de coxa', gluteo: 'Glúteo', adutores: 'Adutores',
  panturrilha: 'Panturrilha', lombar: 'Lombar', abdomen: 'Abdômen',
};
// Ordem importa: o primeiro que casar vence ("posterior de ombro" antes de "posterior", "leg
// curl" antes de "curl", "remada alta" antes de "remada"). [nome, musculo, quando e composto]
const GRUPOS = [
  [/panturrilha|gemeos|soleo/, 'panturrilha', null],
  [/gluteo|hip thrust|elevacao pelvica|abdutora|abducao/, 'gluteo', /hip thrust|elevacao pelvica/],
  [/adutora|adutor|aducao/, 'adutores', null],
  [/encolhimento|trapezio|remada alta/, 'trapezio', /remada alta/],
  [/posterior de ombro|deltoide|crucifixo inverso|face pull|elevacao lateral|elevacao frontal|(?<!puxada )frontal|desenvolvimento|arnold|militar|overhead|shoulder/, 'ombro', /desenvolvimento|arnold|militar|overhead|shoulder press/],
  [/triceps|frances|testa|coice|anjo|corda|mergulho no banco|pushdown/, 'triceps', null],
  [/flexora|leg curl|stiff|terra|romeno|good morning|nordic/, 'posterior', /stiff|terra|romeno|good morning/],
  [/rosca|biceps|martelo|scott|curl/, 'biceps', null],
  [/supino|crucifixo|crossover|voador|peck|pec deck|paralela|flexao|inclinado|declinado|chest|fly/, 'peito', /supino|paralela|flexao|inclinado|declinado|chest press/],
  [/pull.?down|puxada|remada|barra fixa|serrote|unilateral|pullover|graviton|pulley|t.?bar|cavalinho/, 'costas', /pull.?down|puxada|remada|barra fixa|serrote|unilateral|graviton|t.?bar|cavalinho/],
  [/agachamento|leg press|leg 45|hack|afundo|bulgaro|passada|extensora|sissy|squat/, 'quadriceps', /agachamento|leg press|leg 45|hack|afundo|bulgaro|passada|squat/],
  [/lombar|hiperextensao|banco romano/, 'lombar', null],
  [/abdominal|abdomen|prancha|crunch|infra|obliquo|elevacao de pernas/, 'abdomen', null],
  [/antebraco|punho/, 'antebraco', null],
];
// Concordancia: 'costas frias', 'adutores aquecidos', 'panturrilha treinada'.
const GENERO = { costas: 'fp', adutores: 'mp', panturrilha: 'f', lombar: 'f' };
const concorda = (grupo, palavra) => { const g = GENERO[grupo] ?? 'm'; const base = g[0] === 'f' ? palavra.replace(/o$/, 'a') : palavra; return g[1] === 'p' ? `${base}s` : base; };
const COMPOSTOS = GRUPOS.map(([, , c]) => c).filter(Boolean);
// Quem, sendo composto, ja deixa outro musculo aquecido.
const AQUECE_TAMBEM = { peito: ['triceps', 'ombro'], ombro: ['triceps'], costas: ['biceps'], quadriceps: ['gluteo', 'posterior', 'adutores'], posterior: ['gluteo', 'lombar'], gluteo: ['posterior'] };

/** O musculo do exercicio pelo nome. Nome que nao casa vira um grupo so dele (isolado). */
export function grupoDoExercicio(nome) {
  const t = SEM_ACENTO(nome);
  for (const [re, grupo, composto] of GRUPOS) if (re.test(t)) return { grupo, composto: composto ? composto.test(t) : false };
  return { grupo: `outro:${t}`, composto: false };
}

/**
 * O musculo que vale: o escolhido no Editar treino ou o do nome. Nome desconhecido sem escolha
 * fica num grupo so dele, e composto se a faixa for pesada (ate 8 reps).
 */
export function musculoDoExercicio(ex) {
  const pelo = grupoDoExercicio(ex.nome);
  const conhecido = !pelo.grupo.startsWith('outro:');
  if (ex.musculo && Object.hasOwn(MUSCULOS, ex.musculo)) {
    if (ex.musculo === pelo.grupo) return { ...pelo, reconhecido: true };
    const composto = COMPOSTOS.some((re) => re.test(SEM_ACENTO(ex.nome))) || (!conhecido && faixaDe(ex).max <= 8);
    return { grupo: ex.musculo, composto, reconhecido: true };
  }
  if (conhecido) return { ...pelo, reconhecido: true };
  return { grupo: pelo.grupo, composto: faixaDe(ex).max <= 8, reconhecido: false };
}

const RAMPAS = {
  4: [[0.4, 10], [0.55, 6], [0.7, 4], [0.85, 2]],
  3: [[0.4, 10], [0.6, 6], [0.8, 3]],
  2: [[0.5, 10], [0.75, 5]],
  1: [[0.6, 8]],
};
const PONTE = [[0.7, 4]];
const PESADAS_SEM_PONTE = 9;
const DIA_CHEIO = 12;
export const MODOS_DE_AQUECIMENTO = ['auto', 'nenhum', 'manual'];

/** A carga do degrau, no passo de carga do exercicio (nunca abaixo de zero). */
export function cargaDoDegrau(cargaDeTrabalho, fracao) {
  if (cargaDeTrabalho <= 0) return 0;
  const passo = passoDeCarga(cargaDeTrabalho);
  return Math.max(0, Math.round((cargaDeTrabalho * fracao) / passo) * passo);
}

const pedeFrio = (composto, max) => (composto ? (max <= 6 ? 4 : max <= 10 ? 3 : max <= 15 ? 2 : 1) : (max <= 12 ? 2 : 1));

/** Os degraus de uma tabela, com a carga de hoje (sem carga conhecida, so a fracao). */
function degrausDaTabela(tabela, cargaDeTrabalho, limpar) {
  const lista = tabela.map(([fracao, reps]) => ({ fracao, reps, carga: cargaDeTrabalho > 0 ? cargaDoDegrau(cargaDeTrabalho, fracao) : null }));
  if (!limpar || !(cargaDeTrabalho > 0)) return lista;
  return lista.filter((d, i) => d.carga > 0 && d.carga < cargaDeTrabalho && lista.slice(i + 1).every((o) => o.carga !== d.carga));
}

const juntarNomes = (nomes) => (nomes.length <= 1 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);
const degraus = (n) => `${n} ${n === 1 ? 'degrau' : 'degraus'}`;

/**
 * O aquecimento de cada exercicio do dia, olhando o dia inteiro. `exercicios` na ordem do
 * plano; a resposta vem na mesma ordem. ctx (tudo opcional):
 *  - sessao: a de hoje (a ordem real, as series feitas e o aquecimento de quem ja comecou);
 *  - recentes: {musculo: dias atras} dos musculos treinados ontem e anteontem;
 *  - cargas: {exId: carga de trabalho de hoje}, para tirar degrau repetido;
 *  - agora: o exercicio que a pessoa esta comecando (entra logo depois dos ja comecados).
 * Cada item: { aquecer (quantos), aquecerModo (rampa, ponte, direto, manual, nenhum),
 * aquecerDegraus [{carga|null, reps, fracao|null}], aquecerMotivo, grupo, composto }.
 */
export function aquecimentoDoDia(exercicios, ctx = {}) {
  const sessao = ctx.sessao ?? null;
  const listaDe = (ex) => sessao?.exercicios?.[ex.id] ?? [];
  const comecou = (ex) => listaDe(ex).some((s) => s.reps > 0);
  const ordemDaSessao = Object.keys(sessao?.exercicios ?? {});
  const comecados = exercicios.filter(comecou).sort((a, b) => ordemDaSessao.indexOf(a.id) - ordemDaSessao.indexOf(b.id));
  // o que a pessoa esta comecando agora vem logo depois dos ja comecados, fora da ordem do plano
  const agora = exercicios.find((e) => e.id === ctx.agora && !comecou(e)) ?? null;
  const ordem = [...comecados, ...(agora ? [agora] : []), ...exercicios.filter((e) => !comecou(e) && e !== agora)];

  const calor = {};
  const pesadas = {};
  const quem = {};
  let doDia = 0;
  const somar = (tabela, g, v) => { tabela[g] = (tabela[g] ?? 0) + v; };
  const resposta = new Map();

  for (const ex of ordem) {
    const { grupo, composto } = musculoDoExercicio(ex);
    const max = faixaDe(ex).max;
    const nome = MUSCULOS[grupo] ?? ex.nome;
    const carga = ctx.cargas?.[ex.id] ?? 0;
    const escolha = MODOS_DE_AQUECIMENTO.includes(ex.aquecimentoModo) ? ex.aquecimentoModo : ex.aquecimento?.length > 0 ? 'manual' : 'auto';
    let modo;
    let lista;
    let motivo;

    if (escolha === 'nenhum') {
      modo = 'nenhum';
      lista = [];
      motivo = 'Sem aquecimento: escolhido no Editar treino.';
    } else if (escolha === 'manual' && ex.aquecimento?.length > 0) {
      modo = 'manual';
      lista = ex.aquecimento.map((s) => ({ carga: s.carga, reps: s.reps, fracao: null }));
      motivo = 'O seu aquecimento, anotado no Editar treino.';
    } else {
      const c = calor[grupo] ?? 0;
      const deQuem = quem[grupo]?.length ? ` (${juntarNomes([...new Set(quem[grupo])])})` : '';
      const extras = [];
      let n;
      let principal;
      if (c >= 2) {
        if (composto && max <= 10 && (pesadas[grupo] ?? 0) < PESADAS_SEM_PONTE) {
          modo = 'ponte';
          n = 1;
          principal = `${nome} ${concorda(grupo, 'já aquecido')}${deQuem}: só uma série-ponte para sentir a carga pesada.`;
        } else {
          modo = 'direto';
          n = 0;
          principal = composto && max <= 10
            ? `${nome} já fez ${Math.round(pesadas[grupo])} séries pesadas hoje: entra direto, sem gastar energia.`
            : `${nome} ${concorda(grupo, 'já aquecido')}${deQuem}: entra direto.`;
        }
      } else {
        n = pedeFrio(composto, max);
        if (c > 0) n = Math.max(composto ? 1 : 0, n - 1);
        const dias = ctx.recentes?.[grupo];
        if (dias && n > 0 && n < 4) {
          n += 1;
          extras.push(`${nome} ${concorda(grupo, 'treinado')} ${dias === 1 ? 'ontem' : 'anteontem'}: um degrau leve a mais.`);
        }
        if (doDia >= DIA_CHEIO && n > 1) {
          n -= 1;
          extras.push(`Já são ${doDia} séries hoje: corpo quente, subida mais curta.`);
        }
        modo = n > 0 ? 'rampa' : 'direto';
        const quantos = n === 0 ? 'entra direto' : `subida em ${degraus(n)}`;
        principal = c > 0 ? `${nome} já trabalhou ajudando${deQuem}: ${quantos}.`
          : doDia === 0 && ex === ordem[0] ? `Primeiro exercício do treino, ${nome.toLowerCase()} ${concorda(grupo, 'frio')}: ${quantos}.`
            : `${nome} ainda ${concorda(grupo, 'frio')} hoje: ${quantos}.`;
      }
      lista = n > 0 ? degrausDaTabela(modo === 'ponte' ? PONTE : RAMPAS[n], carga, true) : [];
      if (lista.length < n) extras.push(lista.length === 0 ? 'Com a carga de hoje, aquecer não muda nada: entra direto.' : 'Com a carga de hoje, os degraus repetidos saíram.');
      if (lista.length === 0) modo = 'direto';
      motivo = [principal, ...extras].join(' ');
    }

    // Exercicio ja comecado hoje: o aquecimento fica como estava (a lista gravada segue o roteiro).
    const fixo = sessao?.aquecer?.[ex.id];
    if (typeof fixo === 'number' && fixo !== lista.length) {
      lista = ex.aquecimento?.length === fixo && escolha !== 'nenhum'
        ? ex.aquecimento.map((s) => ({ carga: s.carga, reps: s.reps, fracao: null }))
        : degrausDaTabela(RAMPAS[Math.min(4, Math.max(1, fixo))], carga, false).slice(0, fixo);
      while (lista.length < fixo) lista.push({ ...lista.at(-1) });
      modo = fixo === 0 ? 'direto' : modo === 'manual' ? 'manual' : 'rampa';
      motivo = fixo === 0 ? 'Você começou este exercício sem aquecimento hoje.' : 'Mantido como estava quando você começou o exercício.';
    }

    // O que o exercicio deixa no corpo: feito (comecado) ou o que o plano manda (ainda nao).
    const gravada = listaDe(ex);
    const trabalhoPlano = roteiro({ ...ex, aquecer: 0, aquecimento: [] }).length;
    const feitas = gravada.filter((s) => s.reps > 0 && s.t !== 'a').length;
    const encerrado = (sessao?.encerrados ?? []).includes(ex.id);
    const trabalho = comecou(ex) ? (encerrado ? feitas : Math.max(feitas, trabalhoPlano)) : trabalhoPlano;
    const aquecidas = comecou(ex) ? gravada.filter((s) => s.reps > 0 && s.t === 'a').length : lista.length;
    somar(calor, grupo, aquecidas + trabalho);
    if (composto && max <= 10) somar(pesadas, grupo, trabalho);
    (quem[grupo] ??= []).push(ex.nome);
    if (composto) {
      for (const g of AQUECE_TAMBEM[grupo] ?? []) {
        somar(calor, g, trabalho / 2);
        (quem[g] ??= []).push(ex.nome);
      }
    }
    doDia += trabalho;
    resposta.set(ex.id, { aquecer: lista.length, aquecerModo: modo, aquecerDegraus: lista, aquecerMotivo: motivo, grupo, composto });
  }
  return exercicios.map((ex) => resposta.get(ex.id));
}

/** A carga de trabalho de hoje no exercicio (a mesma conta do planoDeHoje). */
export function cargaDeTrabalhoDeHoje(exercicio, ultima) {
  // Piramide (17/11/2026, revisao): a referencia do dia e o 1o degrau, o mais leve. Pela carga mais pesada,
  // o ultimo degrau do aquecimento chegava na carga da Serie 1 (18 kg x 5 e depois 18 kg x 15).
  if (exercicio.metodo === 'piramide') {
    const primeiro = ultima ? feitas(ultima.series).filter((s) => !s.t)[0] ?? null : null;
    if (primeiro) return primeiro.reps >= alvoDaPiramide(0) ? arredondar(primeiro.carga + passoDeCarga(primeiro.carga)) : primeiro.carga;
    return exercicio.referencia?.cargas?.[0] ?? exercicio.referencia?.carga ?? 0;
  }
  const p = ultima ? progressao(exercicio, ultima.series) : null;
  const carga = p === null ? null : p.sobe ? p.nova : p.carga;
  return carga ?? exercicio.referencia?.carga ?? 0;
}

/** {musculo: dias atras} dos musculos com series de trabalho ontem e anteontem. */
export function musculosRecentes(plano, sessoes, hoje) {
  const porId = new Map(plano.dias.flatMap((d) => d.exercicios.map((e) => [e.id, e])));
  const recentes = {};
  for (const s of sessoes) {
    const dias = diasEntre(s.dia, hoje);
    if (dias < 1 || dias > 2) continue;
    for (const [id, lista] of Object.entries(s.exercicios)) {
      const ex = porId.get(id);
      if (!ex || feitas(lista).length === 0) continue;
      const { grupo } = musculoDoExercicio(ex);
      recentes[grupo] = Math.min(recentes[grupo] ?? 9, dias);
    }
  }
  return recentes;
}

/**
 * O treino do dia com o aquecimento decidido pelo dia inteiro: a ordem real da sessao, o que
 * cada musculo ja fez, o que foi treinado ontem e a carga de hoje de cada exercicio.
 */
export function treinoComAquecimento(treino, { sessao = null, sessoes = [], plano = null, hoje = null, agora = null, pesoCorporal = null, prioridades = {} } = {}) {
  if (!treino) return treino;
  // O contexto da progressao (17/12/2026) vai em cada exercicio: a progressao e a leitura usam.
  const dia = hoje ?? '9999-12-31';
  const perfil = perfilDeTreino(plano ?? { dias: [treino] }, sessoes, dia, pesoCorporal);
  const comContexto = treino.exercicios.map((ex) => ({ ...ex, contexto: contextoDoExercicio(ex, { sessoes, hoje: dia, plano: plano ?? { dias: [treino] }, pesoCorporal, prioridades, perfil }) }));
  const cargas = {};
  for (const ex of comContexto) cargas[ex.id] = cargaDeTrabalhoDeHoje(ex, ultimaVez(ex, sessoes, dia));
  const recentes = plano && hoje ? musculosRecentes(plano, sessoes, hoje) : null;
  const regra = aquecimentoDoDia(comContexto, { sessao, cargas, recentes, agora });
  return { ...treino, exercicios: comContexto.map((ex, i) => ({ ...ex, ...regra[i] })) };
}

/** O alvo e a dica do degrau i do aquecimento, com a carga de trabalho de hoje. */
export function degrauDeAquecimento(exercicio, i, cargaDeTrabalho) {
  const lista = exercicio.aquecerDegraus ?? (exercicio.aquecimento?.length > 0
    ? exercicio.aquecimento.map((s) => ({ carga: s.carga, reps: s.reps, fracao: null }))
    : degrausDaTabela(RAMPAS[Math.min(4, Math.max(1, exercicio.aquecer ?? 1))], cargaDeTrabalho, false));
  const d = lista[Math.min(i, lista.length - 1)] ?? { carga: 0, reps: 8, fracao: null };
  const carga = d.fracao !== null && d.fracao !== undefined ? cargaDoDegrau(cargaDeTrabalho, d.fracao) : d.carga ?? 0;
  const ultimo = i === lista.length - 1;
  const dica = exercicio.aquecerModo === 'manual' || d.fracao === null || d.fracao === undefined
    ? 'O seu aquecimento. Leve, longe da falha; não conta na evolução.'
    : exercicio.aquecerModo === 'ponte' ? 'Série-ponte: sinta a carga pesada sem cansar. Não conta na evolução.'
      : ultimo && lista.length > 1 ? 'Último degrau: pesado e rápido, sem cansar. Não conta na evolução.'
        : `${Math.round(d.fracao * 100)}% da carga de trabalho, leve e longe da falha.`;
  return { alvo: { carga, reps: d.reps }, fracao: d.fracao ?? null, dica };
}

// ---------------------------------------------------------------------------
// A evolucao do exercicio (10/11/2026, pedido: "o app tem que ser inteligente o suficiente
// pra entender se o individuo vai evoluir no treino"). Tudo sai das sessoes gravadas:
//  - forca estimada (1RM de Epley: carga x (1 + reps/30)) da melhor serie de trabalho de
//    cada treino; com mais de 12 reps a estimativa e menos confiavel, mas a mesma conta no
//    mesmo exercicio serve para comparar;
//  - tendencia: reta de minimos quadrados da forca contra o tempo (kg por semana), com 3
//    treinos ou mais nas ultimas 8 semanas; sobe/cai se passa de 0,5% por semana;
//  - recorde: o treino que passou a melhor forca anterior em mais de 1% (ou mais reps com
//    a mesma carga); 3 treinos seguidos sem recorde = estagnado (convencao de 3-4 treinos);
//  - queda: forca 3% abaixo do treino anterior em 2 treinos seguidos = sinal de fadiga;
//  - previsao: reps que faltam para a carga subir / ganho medio de reps por treino com a
//    mesma carga = treinos ate subir;
//  - chance de evoluir hoje (alta, media, baixa) e UMA recomendacao, nesta ordem: carga
//    liberada > queda > estagnado > subindo > faltam reps > manter.
// A recomendacao e conselho: nada muda sozinho no plano.

export const forcaEstimada = (carga, reps) => (reps <= 0 ? 0 : carga * (1 + reps / 30));
const diasEntre = (a, b) => Math.round((Date.UTC(...partesDoDia(b)) - Date.UTC(...partesDoDia(a))) / 86_400_000);

/**
 * Cada treino do exercicio (do mais velho ao mais novo). forca = a melhor serie de trabalho (Epley sobre
 * a carga efetiva: peso do corpo conta); indice = a media da forca das 2 primeiras series de trabalho (o
 * que compara treinos com 2 e com 3 series: a 3a, mais cansada, nao puxa a conta para baixo); s1 = as reps
 * da 1a serie na carga de trabalho; carga/reps/series = a carga de trabalho e o que saiu nela.
 */
export function historicoDoExercicio(exercicio, sessoes, antesDe) {
  const linhas = [];
  for (const s of sessoes) {
    if (s.dia >= antesDe) continue;
    const trabalho = feitas(s.exercicios[exercicio.id]).filter((x) => !x.t);
    if (trabalho.length === 0) continue;
    const carga = Math.max(...trabalho.map((x) => x.carga));
    const naCarga = trabalho.filter((x) => x.carga === carga);
    const forcas = trabalho.map((x) => forcaDaSerie(exercicio, x));
    const duas = forcas.slice(0, 2);
    linhas.push({
      dia: s.dia, carga, reps: naCarga.reduce((t, x) => t + x.reps, 0), series: naCarga.length,
      forca: arredondar(Math.max(...forcas)), indice: arredondar(duas.reduce((t, f) => t + f, 0) / duas.length),
      s1: naCarga[0].reps, s2: naCarga[1]?.reps ?? null, trabalho,
    });
  }
  return linhas.sort((a, b) => (a.dia < b.dia ? -1 : 1));
}

const mediana = (xs) => {
  if (xs.length === 0) return null;
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

/**
 * Tendencia robusta: Theil-Sen (a mediana das inclinacoes entre todos os pares, por semana; um treino
 * fora da curva nao vira a reta) e o tau de Kendall (quanto os treinos concordam na direcao, -1 a 1).
 */
export function tendenciaRobusta(pontos) {
  const inclinacoes = [];
  let concordam = 0;
  let pares = 0;
  for (let i = 0; i < pontos.length; i += 1) {
    for (let j = i + 1; j < pontos.length; j += 1) {
      const dx = pontos[j].x - pontos[i].x;
      if (dx <= 0) continue;
      const dy = pontos[j].y - pontos[i].y;
      inclinacoes.push(dy / dx);
      pares += 1;
      concordam += Math.sign(dy);
    }
  }
  return { porSemana: (mediana(inclinacoes) ?? 0) * 7, tau: pares > 0 ? concordam / pares : 0 };
}

// O perfil de quem treina (17/12/2026): sai dos treinos dele, nao de tabela.
//  - queda: quanto as reps caem da 1a para a 2a serie na mesma carga (mediana de todos os exercicios).
//    Na falha isso e normal; serve para a meta de cada serie e para ver quando um exercicio cai demais;
//  - limite: quantos treinos sem recorde ja e estagnacao PARA ELE: 1,5x o intervalo normal entre os
//    recordes dele (mediana), de 3 a 6. Quem bate recorde todo treino estagna com 3; quem leva 3
//    treinos para cada recorde, so com 5;
//  - treinos: quantos treinos anotados entraram na conta.
export const QUEDA_PADRAO = 0.85;
export function perfilDeTreino(plano, sessoes, hoje = '9999-12-31', pesoCorporal = null) {
  const quedas = [];
  const intervalos = [];
  let treinos = 0;
  for (const ex of plano.dias.flatMap((d) => d.exercicios)) {
    if (!progressaoInteligente(ex)) continue;
    const comPeso = { ...ex, contexto: { pesoCorporal } };
    const hist = historicoDoExercicio(comPeso, sessoes, hoje);
    treinos += hist.length;
    for (const h of hist) if (h.s2 !== null && h.s1 > 0) quedas.push(Math.min(1.2, Math.max(0.4, h.s2 / h.s1)));
    let melhor = null;
    let desde = 0;
    for (const h of hist) {
      if (melhor === null) { melhor = h.indice; continue; }
      desde += 1;
      if (h.indice > melhor * 1.01) { intervalos.push(desde); desde = 0; melhor = h.indice; }
    }
  }
  const q = quedas.length >= 4 ? mediana(quedas) : QUEDA_PADRAO;
  const intervalo = intervalos.length >= 3 ? mediana(intervalos) : null;
  return {
    queda: Math.round(Math.min(1, q) * 100) / 100,
    limite: intervalo === null ? 3 : Math.min(6, Math.max(3, Math.ceil(intervalo * 1.5))),
    intervaloEntreRecordes: intervalo,
    treinos,
  };
}

/** Quantos dias o musculo descansou antes do dia (o ultimo treino com serie de trabalho nele). */
function descansoDoMusculo(grupo, sessoes, dia, porId) {
  let melhor = null;
  for (const s of sessoes) {
    if (s.dia >= dia) continue;
    const treinou = Object.entries(s.exercicios).some(([id, l]) => {
      const e = porId.get(id);
      return e && feitas(l).length > 0 && musculoDoExercicio(e).grupo === grupo;
    });
    if (treinou) { const d = diasEntre(s.dia, dia); if (melhor === null || d < melhor) melhor = d; }
  }
  return melhor;
}

/**
 * O contexto de cada exercicio, para a progressao e a leitura: o peso do corpo, as cargas que a pessoa
 * ja usou nele (o pino da maquina), as cargas que tentou e nao couberam (6 semanas), o perfil, a
 * prioridade do musculo e quantos dias o musculo descansou antes de cada treino dele e antes de hoje.
 */
export function contextoDoExercicio(ex, { sessoes = [], hoje = '9999-12-31', plano = null, pesoCorporal = null, prioridades = {}, perfil = null } = {}) {
  const faixa = faixaDe(ex);
  const cargas = new Set();
  const ultimaEm = new Map();
  for (const s of [...sessoes].sort((a, b) => (a.dia < b.dia ? -1 : 1))) {
    if (s.dia >= hoje) continue;
    const trabalho = feitas(s.exercicios[ex.id]).filter((x) => !x.t);
    if (trabalho.length === 0) continue;
    for (const x of trabalho) cargas.add(x.carga);
    const top = Math.max(...trabalho.map((x) => x.carga));
    if (diasEntre(s.dia, hoje) <= 42) ultimaEm.set(top, trabalho.find((x) => x.carga === top).reps);
  }
  if (ex.referencia?.carga > 0) cargas.add(ex.referencia.carga);
  const falhas = [...ultimaEm].filter(([, r1]) => r1 < faixa.min).map(([c]) => c);
  const { grupo } = musculoDoExercicio(ex);
  const porId = plano ? new Map(plano.dias.flatMap((d) => d.exercicios.map((e) => [e.id, e]))) : null;
  const descansos = {};
  if (porId) for (const s of sessoes) if (s.dia < hoje && feitas(s.exercicios[ex.id]).length > 0) descansos[s.dia] = descansoDoMusculo(grupo, sessoes, s.dia, porId);
  return {
    pesoCorporal: pesoCorporal > 0 ? pesoCorporal : null,
    cargas: [...cargas].sort((a, b) => a - b),
    falhas,
    perfil,
    grupo,
    prioridade: prioridades?.[grupo] === 'prioridade' || prioridades?.[grupo] === 'manutencao' ? prioridades[grupo] : null,
    descansos,
    descansoHoje: porId ? descansoDoMusculo(grupo, sessoes, hoje, porId) : null,
  };
}

const NIVEIS = ['baixa', 'media', 'alta'];
const baixarChance = (c, motivo) => (c ? { nivel: NIVEIS[Math.max(0, NIVEIS.indexOf(c.nivel) - 1)], motivo } : c);

/**
 * A leitura da evolucao do exercicio (refeita em 17/12/2026). Sobre o historico do jeito de agora:
 *  - recorde: forca da melhor serie ou indice (2 primeiras series) passou o melhor em 1%, ou a 1a serie
 *    fez mais reps numa carga ja usada; `estagnado` = treinos seguidos sem recorde;
 *  - tendencia: Theil-Sen + Kendall no indice das ultimas 8 semanas (3 treinos ou mais). Sobe/cai so
 *    com 0,5%/semana E os treinos concordando (tau >= 0,3): oscilacao nao vira tendencia;
 *  - regressao: os 2 ultimos treinos 3% abaixo da base (a mediana dos 3 de antes). Volta de pausa
 *    (mais de 14 dias sem o exercicio) nao e regressao: e destreino, e a leitura diz isso;
 *  - causa provavel: o musculo tinha treinado na vespera (descanso de 1 dia ou menos);
 *  - alertas: a 1a serie parou antes da falha (a 2a, na mesma carga, fez mais reps); queda entre series
 *    muito maior que a normal da pessoa (descanso curto);
 *  - estagnacao no limite DA PESSOA (perfil), um treino antes no musculo prioridade; musculo em
 *    manutencao nao estagna (segurar a forca ja cumpre);
 *  - chance de evoluir hoje cai um nivel se o musculo treinou ontem ou se faz tempo.
 * Recomendacao (uma so, nesta ordem): carga liberada > teto fechado sem caber > regressao > estagnacao >
 * manutencao > subindo > quanto falta > manter. Nada muda sozinho no plano; a fadiga se resolve com
 * series e descanso (a falha continua sendo a regua), nunca com "parar antes".
 */
export function analiseDoExercicio(exercicio, sessoes, hoje) {
  const ctx = exercicio.contexto ?? {};
  const todos = historicoDoExercicio(exercicio, exercicio.desde ? sessoes.filter((s) => s.dia >= exercicio.desde) : sessoes, hoje);
  // Treino sem carga anotada (0 kg) num exercicio que nao e de peso do corpo conta em reps, nao em kg:
  // misturado com os de carga, viraria uma queda falsa. Havendo treino com carga, so eles entram.
  const hist = fracaoDoCorpo(exercicio) === 0 && todos.some((h) => h.carga > 0) ? todos.filter((h) => h.carga > 0) : todos;
  const ultima = ultimaVez(exercicio, sessoes, hoje);
  const prog = ultima ? progressao(exercicio, ultima.series) : null;
  const faixa = faixaDe(exercicio);
  const inteligente = progressaoInteligente(exercicio);
  const base = { treinos: hist.length, historico: hist.slice(-8).map(({ trabalho, ...h }) => h), alertas: [] };
  if (hist.length === 0) {
    if (prog?.sobe) {
      return { ...base, fase: 'inicio', tendencia: null, estagnado: 0, recorde: null, previsao: null, chance: { nivel: 'alta', motivo: 'o anotado no plano já fecha o teto' },
        recomendacao: { tipo: 'subir', texto: `Carga liberada: suba para ${fmtKg(prog.nova)}.` } };
    }
    return { ...base, fase: 'inicio', tendencia: null, estagnado: 0, recorde: null, previsao: null, chance: null,
      recomendacao: { tipo: 'primeira', texto: `Primeiro registro: uma carga que dê ${faixa.min}–${faixa.max} reps até a falha. O que sair vira a referência.` } };
  }
  const n = hist.length;
  const ult = hist[n - 1];

  // Recordes, do mais velho ao mais novo.
  let melhor = null;
  let melhorIndice = 0;
  let semRecorde = 0;
  const s1NaCarga = new Map();
  for (const h of hist) {
    const s1Antes = s1NaCarga.get(h.carga);
    const recorde = melhor === null || h.forca > melhor.forca * 1.01 || h.indice > melhorIndice * 1.01 || (s1Antes !== undefined && h.s1 > s1Antes);
    if (recorde) semRecorde = 0; else semRecorde += 1;
    if (melhor === null || h.forca > melhor.forca) melhor = h;
    melhorIndice = Math.max(melhorIndice, h.indice);
    s1NaCarga.set(h.carga, Math.max(s1Antes ?? 0, h.s1));
  }

  // Tendencia robusta nas ultimas 8 semanas.
  const recentes = hist.filter((h) => diasEntre(h.dia, hoje) <= 56);
  let tendencia = null;
  if (recentes.length >= 3) {
    const t = tendenciaRobusta(recentes.map((h) => ({ x: diasEntre(recentes[0].dia, h.dia), y: h.indice })));
    const media = recentes.reduce((s, h) => s + h.indice, 0) / recentes.length;
    const pct = media > 0 ? (t.porSemana / media) * 100 : 0;
    const direcao = pct >= 0.5 && t.tau >= 0.3 ? 'sobe' : pct <= -0.5 && t.tau <= -0.3 ? 'cai' : 'estavel';
    tendencia = { kgSemana: arredondar(t.porSemana), pctSemana: arredondar(pct), direcao, confianca: recentes.length >= 5 && Math.abs(t.tau) >= 0.6 ? 'alta' : 'media', treinos: recentes.length };
  }

  // Regressao: os 2 ultimos abaixo da base. A pausa longa antes deles e destreino, nao regressao.
  const pausa = n >= 2 ? diasEntre(hist[n - 2].dia, ult.dia) : 0;
  let regressao = null;
  if (n >= 5) {
    // Base robusta: a mediana dos 3 treinos de antes (um treino estranho la atras nao vira base).
    const baseIdx = mediana(hist.slice(n - 5, n - 2).map((h) => h.indice));
    if (baseIdx > 0 && ult.indice < baseIdx * 0.97 && hist[n - 2].indice < baseIdx * 0.97) regressao = { pct: arredondar((1 - ult.indice / baseIdx) * 100) };
  } else if (n >= 3) {
    // Pouco historico: duas quedas seguidas de mais de 3%, cada treino contra o anterior.
    const [a, b, c] = hist.slice(n - 3);
    if (b.indice < a.indice * 0.97 && c.indice < b.indice * 0.97) regressao = { pct: arredondar((1 - c.indice / a.indice) * 100) };
  }
  const causa = regressao
    ? (pausa > 14 ? 'pausa' : (ctx.descansos?.[ult.dia] ?? 9) <= 1 || (ctx.descansos?.[hist[n - 2].dia] ?? 9) <= 1 ? 'descanso' : null)
    : null;

  // Alertas do ultimo treino (na falha, o desempenho diz o que aconteceu).
  const alertas = [];
  if (inteligente) {
    const naCarga = ult.trabalho.filter((x) => x.carga === ult.carga);
    const k = naCarga.findIndex((x, i) => i > 0 && x.reps > naCarga[0].reps);
    if (k > 0) alertas.push({ tipo: 'falha', texto: `No treino anterior a ${k + 1}ª série fez ${naCarga[k].reps} e a 1ª ${naCarga[0].reps}, com a mesma carga: a 1ª parou antes da falha. Leve a 1ª até a falha: é ela que libera a carga.` });
    const queda = ctx.perfil?.queda ?? QUEDA_PADRAO;
    if (k <= 0 && ult.s2 !== null && ult.s1 >= 4 && ult.s2 / ult.s1 < queda - 0.2) {
      alertas.push({ tipo: 'descanso', texto: `Da 1ª para a 2ª série caiu de ${ult.s1} para ${ult.s2} reps, bem mais que o seu normal (~${Math.round((1 - queda) * 100)}%). Descanse mais entre as séries${exercicio.descansoS && exercicio.descansoS < 150 ? ` (hoje ${relogio(exercicio.descansoS)}; tente 2:30–3:00)` : ''}.` });
    }
  }

  // Previsao: no ritmo de reps da 1a serie na mesma carga, quantos treinos ate fechar.
  const ganhos = [];
  for (let i = 1; i < n; i += 1) if (hist[i].carga === hist[i - 1].carga) ganhos.push(hist[i].s1 - hist[i - 1].s1);
  const ganhoMedio = ganhos.length > 0 ? ganhos.reduce((t, g) => t + g, 0) / ganhos.length : null;
  let previsao = null;
  if (prog && !prog.sobe && (prog.faltam > 0 || prog.segura)) {
    const falta1 = prog.segura ? Math.max(0, (prog.segura.precisa ?? faixa.max) - ult.s1) : inteligente ? Math.max(0, faixa.max - ult.s1) : prog.faltam;
    previsao = { faltam: prog.faltam, treinos: ganhoMedio !== null && ganhoMedio > 0 && falta1 > 0 ? Math.max(1, Math.ceil(falta1 / ganhoMedio)) : null, cargaNova: prog.nova };
  }

  const manutencao = ctx.prioridade === 'manutencao';
  const prioridade = ctx.prioridade === 'prioridade';
  const limite = Math.max(2, (ctx.perfil?.limite ?? 3) - (prioridade ? 1 : 0));
  const estagnado = !manutencao && semRecorde >= limite;
  const fase = regressao ? 'regredindo' : estagnado ? 'estagnado' : manutencao && tendencia?.direcao !== 'sobe' ? 'manutencao'
    : tendencia?.direcao === 'sobe' || semRecorde === 0 ? 'evoluindo' : 'estavel';

  let recomendacao;
  let chance;
  if (prog?.sobe) {
    const r1 = prog.previstas !== null && prog.previstas !== undefined ? Math.min(faixa.max, Math.max(faixa.min, prog.previstas)) : null;
    recomendacao = { tipo: 'subir', texto: `Carga liberada: suba para ${fmtKg(prog.nova)}.${r1 ? ` Pela sua força, ~${r1} reps na 1ª série.` : ''} Qualquer número de ${faixa.min} a ${faixa.max} vale.` };
    chance = { nivel: 'alta', motivo: 'o último treino fechou a carga' };
  } else if (prog?.fechou && prog.segura) {
    recomendacao = { tipo: 'segura', texto: prog.segura.motivo === 'naoCabe'
      ? `Teto fechado com ${fmtKg(prog.carga)}, mas ${fmtKg(prog.nova)} (+${Math.round((prog.nova / prog.carga - 1) * 100)}%) ainda daria ~${prog.segura.previstas} reps. Fique e passe do teto: com ${prog.segura.precisa} na 1ª série ela cabe.${prog.segura.meio ? ` Se tiver ${fmtKg(prog.segura.meio)}, já serve.` : ''}`
      : `Teto fechado, mas a última tentativa com ${fmtKg(prog.nova)} não chegou a ${faixa.min} na 1ª. Suba com folga: ${prog.segura.precisa} na 1ª série.` };
    chance = { nivel: 'alta', motivo: 'você já fecha o teto nesta carga' };
  } else if (regressao) {
    const porque = causa === 'pausa' ? ` Vinha de ${pausa} dias sem o exercício: é destreino, volta em 1–2 treinos.`
      : causa === 'descanso' ? ' O músculo tinha treinado na véspera: falta recuperação, não força.' : '';
    recomendacao = { tipo: 'queda', texto: `A força caiu nos 2 últimos treinos (${fmtNumero(regressao.pct)}% abaixo da sua base).${porque} Hoje mantenha ${fmtKg(ult.carga)}, todas até a falha, com 1 série a menos. Se cair de novo, uma semana com metade das séries.` };
    chance = { nivel: 'baixa', motivo: 'queda nos 2 últimos treinos' };
  } else if (estagnado) {
    recomendacao = { tipo: 'estagnado', texto: `${semRecorde} treinos sem recorde${ctx.perfil?.intervaloEntreRecordes ? (ctx.perfil.intervaloEntreRecordes <= 1 ? ' (você costuma bater recorde quase todo treino)' : ` (o seu normal é 1 recorde a cada ${fmtNumero(ctx.perfil.intervaloEntreRecordes)} treinos)`) : ''}. Mude uma coisa só por 2–3 semanas: 1 série a menos (todas até a falha) para recuperar, mais descanso entre as séries, ou um método (Pico de contração, Isometria).${prioridade ? ' É músculo prioridade: vale fazê-lo no começo do treino.' : ''}` };
    chance = { nivel: 'baixa', motivo: `${semRecorde} treinos sem recorde` };
  } else if (manutencao && tendencia?.direcao !== 'sobe' && !(previsao?.treinos)) {
    recomendacao = { tipo: 'manutencao', texto: `Em manutenção: segurar a força já cumpre. A carga sobe quando a regra liberar (${regraDaCarga(exercicio)}).` };
    chance = { nivel: 'media', motivo: 'músculo em manutenção' };
  } else if (tendencia?.direcao === 'sobe') {
    recomendacao = { tipo: 'sobe', texto: `Evoluindo: +${fmtNumero(tendencia.pctSemana)}% por semana na força (${tendencia.treinos} treinos). Siga o plano.` };
    chance = { nivel: 'alta', motivo: 'força subindo nas últimas semanas' };
  } else if (previsao) {
    recomendacao = { tipo: 'faltam', texto: previsao.treinos
      ? `A carga sobe para ${fmtKg(previsao.cargaNova)} com ${regraDaCarga(exercicio)}: no seu ritmo, ~${previsao.treinos} ${plural(previsao.treinos, 'treino', 'treinos')}.`
      : `A carga sobe para ${fmtKg(previsao.cargaNova)} com ${regraDaCarga(exercicio)}. Busque +1 rep onde ficou abaixo.` };
    chance = semRecorde === 0 ? { nivel: 'alta', motivo: 'o último treino foi recorde' } : { nivel: 'media', motivo: 'o último treino não passou o anterior' };
  } else {
    recomendacao = { tipo: 'manter', texto: 'Mantenha a carga e busque +1 rep onde ficou abaixo, todas até a falha.' };
    chance = { nivel: 'media', motivo: 'pouco histórico' };
  }
  if (n < 2 && chance.nivel === 'alta' && !prog?.sobe) chance = { nivel: 'media', motivo: 'só um treino anotado' };
  // Hoje: o musculo descansou pouco, ou faz tempo que o exercicio nao e feito.
  const longe = diasEntre(ult.dia, hoje);
  if (ctx.descansoHoje !== null && ctx.descansoHoje !== undefined && ctx.descansoHoje <= 1) chance = baixarChance(chance, 'o músculo treinou ontem');
  else if (longe > 14 && longe < 3650) chance = baixarChance(chance, `faz ${longe} dias que não faz este exercício`);
  return { ...base, alertas, fase, tendencia, estagnado: semRecorde, limite, recorde: melhor ? (({ trabalho, ...h }) => h)(melhor) : null, previsao, chance, recomendacao, regressao, causa };
}

/**
 * Ajuste no meio do exercicio (autorregulacao): uma serie de trabalho mostra se a carga
 * do dia esta certa. Passou do teto da faixa em 3 reps ou mais: leve, a proxima sobe um
 * passo. Ficou 2 reps ou mais abaixo do minimo: pesada, desce um passo. Devolve
 * { carga, texto } ou null.
 */
export function ajusteEntreSeries(exercicio, serieFeita) {
  // Piramide (cada degrau tem a sua carga) e FST-7 (mesma carga nas 7, 17/11/2026 revisao) nao ajustam no meio.
  if (!serieFeita || serieFeita.t || serieFeita.carga <= 0 || exercicio.metodo === 'piramide' || exercicio.metodo === 'fst7') return null;
  const faixa = faixaDe(exercicio);
  const passo = passoDeCarga(serieFeita.carga);
  if (serieFeita.reps >= faixa.max + 3) {
    const acima = proximaCarga(exercicio, serieFeita.carga);
    return { carga: acima, texto: `${serieFeita.reps} reps passou o teto de ${faixa.max}: a carga está leve. Próxima com ${fmtKg(acima)}.` };
  }
  if (serieFeita.reps <= faixa.min - 2 && serieFeita.carga - passo > 0) {
    return { carga: arredondar(serieFeita.carga - passo), texto: `${serieFeita.reps} reps ficou abaixo de ${faixa.min}: a carga está pesada. Próxima com ${fmtKg(serieFeita.carga - passo)}.` };
  }
  return null;
}

// ---------------------------------------------------------------------------
// A evolucao por semana (11/11/2026, pedido: "ao clicar no esta semana quero uma planilha de
// evolucao do treino ao longo de cada semana" e "se for no historico a trajetoria do exercicio
// especifico"). Semana = segunda a domingo. Em cada semana, cada exercicio vale pela MELHOR serie
// de trabalho (forca estimada de Epley, a mesma da leitura da evolucao); aquecimento, minis e
// drops ficam de fora. Comparacao com a ultima semana em que o exercicio foi feito:
// sobe/cai so com mais de 1% de diferenca na forca (abaixo disso e igual). Recorde = passou a
// melhor forca de todas as semanas anteriores em mais de 1%.

const somarAoDia = (dia, n) => new Date(Date.UTC(...((p) => [p[0], p[1], p[2] + n])(partesDoDia(dia)))).toISOString().slice(0, 10);
/** A segunda-feira da semana do dia (semana de segunda a domingo). */
export const segundaDaSemana = (dia) => somarAoDia(dia, -((new Date(Date.UTC(...partesDoDia(dia))).getUTCDay() + 6) % 7));
const MESES_CURTOS_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/** "3–9 nov" ou "27 out–2 nov". */
export function rotuloDeSemana(inicio) {
  const fim = somarAoDia(inicio, 6);
  const mes = (d) => MESES_CURTOS_PT[Number(d.slice(5, 7)) - 1];
  const dia = (d) => Number(d.slice(8));
  return mes(inicio) === mes(fim) ? `${dia(inicio)}–${dia(fim)} ${mes(fim)}` : `${dia(inicio)} ${mes(inicio)}–${dia(fim)} ${mes(fim)}`;
}

const melhorDaLista = (lista) => {
  let melhor = null;
  for (const s of feitas(lista).filter((x) => !x.t)) {
    const f = forcaEstimada(s.carga, s.reps);
    if (melhor === null || f > melhor.forca) melhor = { carga: s.carga, reps: s.reps, forca: arredondar(f) };
  }
  return melhor;
};
const comparar = (agora, antes) => (antes === null ? null : agora > antes * 1.01 ? 'sobe' : agora < antes * 0.99 ? 'cai' : 'igual');

/**
 * As ultimas `n` semanas (da mais velha a esta), com os numeros de cada uma e, por exercicio do
 * plano, a melhor serie da semana. Exercicio de sessao que nao esta mais no plano fica de fora.
 * { semanas: [{inicio, rotulo, atual, treinos, series, volume, recordes}],
 *   linhas: [{id, nome, treino, celulas: [null | {carga, reps, forca, series, delta, recorde}]}] }
 */
export function planilhaSemanal(plano, sessoes, hoje, n = 6) {
  const estaSemana = segundaDaSemana(hoje);
  const inicios = Array.from({ length: n }, (_, i) => somarAoDia(estaSemana, -7 * (n - 1 - i)));
  const primeira = inicios[0];
  const exercicios = plano.dias.flatMap((d) => d.exercicios.map((e) => ({ ...e, treino: d.nome })));
  const ids = new Set(exercicios.map((e) => e.id));
  const semanas = inicios.map((inicio, i) => ({ inicio, rotulo: rotuloDeSemana(inicio), atual: i === n - 1, treinos: 0, series: 0, volume: 0, recordes: 0 }));
  const porExercicio = new Map(exercicios.map((e) => [e.id, Array.from({ length: n }, () => null)]));
  const melhorAntes = new Map(); // a melhor forca de cada exercicio antes da janela
  const ultimaAntes = new Map(); // e a do ultimo treino dele antes da janela
  for (const s of [...sessoes].sort((a, b) => (a.dia < b.dia ? -1 : 1))) {
    if (s.dia > hoje) continue;
    if (s.dia < primeira) {
      for (const [id, lista] of Object.entries(s.exercicios)) {
        const m = melhorDaLista(lista);
        if (!m) continue;
        if (m.forca > (melhorAntes.get(id) ?? 0)) melhorAntes.set(id, m.forca);
        ultimaAntes.set(id, m.forca);
      }
      continue;
    }
    const i = inicios.indexOf(segundaDaSemana(s.dia));
    if (i === -1) continue;
    let treinou = false;
    for (const [id, lista] of Object.entries(s.exercicios)) {
      const trabalho = feitas(lista);
      if (trabalho.length === 0) continue;
      treinou = true;
      semanas[i].series += trabalho.length;
      semanas[i].volume += volume(trabalho);
      if (!ids.has(id)) continue;
      const m = melhorDaLista(lista);
      if (!m) continue;
      const celulas = porExercicio.get(id);
      const antes = celulas[i];
      celulas[i] = { ...(antes === null || m.forca > antes.forca ? m : antes), series: (antes?.series ?? 0) + trabalho.length };
    }
    if (treinou) semanas[i].treinos += 1;
  }
  const linhas = exercicios.map((e) => {
    const celulas = porExercicio.get(e.id);
    let ultima = ultimaAntes.get(e.id) ?? null;
    let melhor = melhorAntes.get(e.id) ?? null;
    const comDelta = celulas.map((c, i) => {
      if (c === null) return null;
      const delta = comparar(c.forca, ultima);
      const recorde = melhor !== null && c.forca > melhor * 1.01;
      if (recorde) semanas[i].recordes += 1;
      ultima = c.forca;
      melhor = Math.max(melhor ?? 0, c.forca);
      return { ...c, delta, recorde };
    });
    return { id: e.id, nome: e.nome, treino: e.treino, celulas: comDelta };
  });
  for (const s of semanas) s.volume = Math.round(s.volume);
  return { semanas, linhas };
}

/** Esta semana contra a passada, ate o mesmo dia (semana em andamento contra o mesmo trecho). */
export function resumoDaSemana(sessoes, hoje) {
  const inicio = segundaDaSemana(hoje);
  const dias = diasEntre(inicio, hoje);
  const passadaInicio = somarAoDia(inicio, -7);
  const passadaAte = somarAoDia(passadaInicio, dias);
  const conta = (de, ate) => {
    const r = { treinos: 0, series: 0, volume: 0 };
    for (const s of sessoes) {
      if (s.dia < de || s.dia > ate) continue;
      const trabalho = Object.values(s.exercicios).flatMap((l) => feitas(l));
      if (trabalho.length === 0) continue;
      r.treinos += 1;
      r.series += trabalho.length;
      r.volume += volume(trabalho);
    }
    r.volume = Math.round(r.volume);
    return r;
  };
  return { agora: conta(inicio, hoje), antes: conta(passadaInicio, passadaAte), ateODia: dias };
}

/** A trajetoria do exercicio: cada treino (do mais velho ao mais novo) com forca, carga e reps. */
export function trajetoriaDoExercicio(exercicio, sessoes) {
  return historicoDoExercicio(exercicio, sessoes, '9999-12-31').map((p, i, todos) => ({
    ...p,
    subiuCarga: i > 0 && p.carga > todos[i - 1].carga,
    recorde: i > 0 && p.forca > Math.max(...todos.slice(0, i).map((x) => x.forca)) * 1.01,
  }));
}
