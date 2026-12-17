/**
 * O modelo de forca de cada exercicio (18/12/2026). Documentado em docs/treino/progressao-adaptativa.md
 * (formulas, fontes, o que e evidencia e o que e hipotese). Tudo aqui e puro: entra o historico, sai o
 * estado do exercicio. Nada e gravado: a cada treino novo o modelo e refeito do zero com tudo que ha
 * (e assim que ele "aprende": os parametros saem do historico e mudam quando o historico muda).
 *
 * A medida de cada treino e a 1a serie de trabalho (a mais descansada; vai a falha):
 *   forca  M = L * (1 + (r - 1)^0,85 / (c * kL)),   kL = -2,55 + 4,58 * ln(L em kg)
 *   y = ln M                            (log: a mudanca vira porcentagem)
 * A curva base e a de Marzagao (2026, preprint; 303.494 series perto da falha, 388 exercicios): o
 * fator de conversao muda com o peso (carga leve: as reps caem menos por kg a mais do que o Epley diz).
 * c e o multiplicador DA PESSOA e DO EXERCICIO (c = 1 = a curva do artigo): Nuzzo et al. (2024) mostram
 * que as reps num mesmo %1RM mudam com o exercicio, e Mitter et al. (2023) que a relacao e individual.
 * Pouco dado = c fica perto de 1.
 *
 * O estado e um filtro de Kalman de nivel + inclinacao (tendencia local linear), em semanas:
 *   nivel_t = nivel_{t-1} + inclinacao * min(dt, 2)  + ruido (qn * dt)
 *   inclinacao_t = inclinacao_{t-1}                  + ruido (qb * dt)
 *   y_t = nivel_t + erro do dia (te)
 * te e a variacao de um treino para o outro sem mudanca real (o "erro tipico" de Hopkins, 2000).
 * qn e qb dizem quanto o nivel e a tendencia podem mudar por semana: eles fazem a janela se adaptar
 * (dado velho pesa menos quando a pessoa muda rapido; mais quando e estavel). k, te, qn, qb e a
 * inclinacao inicial sao escolhidos pela verossimilhanca das PREVISOES (cada treino previsto so com o
 * que veio antes), com uma priori que segura quando ha pouco dado.
 */

const LOG_2PI = Math.log(2 * Math.PI);
const logNormal = (x, mu, sd) => -0.5 * ((x - mu) / sd) ** 2 - Math.log(sd) - 0.5 * LOG_2PI;

/** Distribuicao normal acumulada (Abramowitz e Stegun 7.1.26, erro < 1,5e-7). */
export function phi(z) {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

// Ponto de partida (antes de haver dado). k = 1 = a curva do artigo. te = 2%: o teste de reps ate a falha no supino
// varia ~4,8% em reps entre dias (coeficiente de variacao, um estudo pequeno); perto de 10 reps isso da
// ~1,2% na forca, e no treino de verdade (sem padronizar sono, horario, aquecimento) ha mais variacao:
// 2% e uma HIPOTESE de partida, corrigida pelos dados. Inclinacao inicial 0,25%/semana, desvio 1%/semana;
// o nivel pode mudar ~1%/semana sem aviso (qn) e a tendencia ~0,1%/semana (qb): forca muda devagar.
export const PADRAO = Object.freeze({ k: 1, te: 0.02, qn: 0.01 ** 2, qb: 0.001 ** 2, b0: 0.0025 });
export const PRIORI = Object.freeze({ k: 1, sdLogK: 0.35, te: 0.02, sdLogTe: 0.5, sdInclinacao: 0.01, sdLogKExercicio: 0.3, sdLogTeExercicio: 0.4 });
const GRADE = {
  k: [0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 1, 1.15, 1.3, 1.5, 1.75, 2.1],
  te: [0.01, 0.015, 0.02, 0.03, 0.045, 0.065],
  qn: [0, 0.005 ** 2, 0.01 ** 2, 0.02 ** 2],
  qb: [0, 0.001 ** 2, 0.0025 ** 2, 0.005 ** 2],
  b0: [0, 0.0025, 0.005, 0.01],
};
/** A carga sobe quando a chance de a 1a serie na carga nova chegar ao minimo da faixa e de 60% ou mais. */
export const P_SUBIR = 0.6;
/** Ganho projetado para a frente no maximo 2 semanas: numa pausa a forca nao continua subindo. */
export const PROJECAO_MAX_SEMANAS = 2;

/** O fator de conversao da curva base para uma carga (kg), com o multiplicador c (no codigo, p.k). */
export const fatorDaCarga = (carga, c = 1) => c * Math.max(2, -2.55 + 4.58 * Math.log(Math.max(carga, 1)));
const EXPOENTE = 0.85;
/** As reps que um nivel de forca (log) da numa carga. */
export function repsDoNivel(nivel, carga, c) {
  const razao = Math.exp(nivel) / carga;
  if (razao <= 1) return Math.max(0, razao);
  return 1 + (fatorDaCarga(carga, c) * (razao - 1)) ** (1 / EXPOENTE);
}
/** O nivel de forca (log) de uma serie. */
export const nivelDaSerie = (carga, reps, c) => Math.log(carga * (1 + Math.max(0, reps - 1) ** EXPOENTE / fatorDaCarga(carga, c)));
/** O desvio, em reps, de um desvio sdY no nivel (log), perto de um nivel. */
const sdEmReps = (nivel, sdY, carga, c) => Math.max(0.3, (repsDoNivel(nivel + sdY, carga, c) - repsDoNivel(nivel - sdY, carga, c)) / 2);
/** Robustez: surpresa alem de 2,5 desvios vira treino fora da curva (outra maquina, serie que nao foi a
 * falha, anotacao errada) e pesa menos no estado (Huber); a verossimilhanca e t de Student (4 g.l.). */
const HUBER = 2.5;
/** Surpresa acima de 4 desvios nao e forca que mudou: e outro aparelho, outra pegada, carga anotada
 * errada (nos dados dele: crossover 22 kg no 1o treino e 14 kg depois). O exercicio recomeca dali
 * (nivel novo, tendencia de partida). HIPOTESE: 4 desvios (por acaso, menos de 1 em 15 mil). */
export const QUEBRA = 4;
const NU = 4;
const logT = (x, mu, sd) => {
  const z = (x - mu) / sd;
  return -((NU + 1) / 2) * Math.log(1 + (z * z) / NU) - Math.log(sd) + LOG_T;
};
const lgamma = (x) => { // Lanczos
  const g = 7; const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  x -= 1; let a = c[0]; const t = x + g + 0.5; for (let i = 1; i < g + 2; i += 1) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
};
const LOG_T = lgamma((NU + 1) / 2) - lgamma(NU / 2) - 0.5 * Math.log(NU * Math.PI);

/**
 * O filtro sobre as observacoes de um exercicio, da mais velha para a mais nova:
 * obs = [{ semana, carga (efetiva, > 0), reps, censurada }]. censurada = a serie chegou no teto da faixa: a
 * pessoa pode ter parado ali (nos dados dele: supino inclinado 16x10 duas vezes e depois 22x10, o que 16x10
 * na falha nao permitiria). Entao o teto vale "pelo menos": so empurra o nivel para CIMA, e a
 * verossimilhanca e a de "r ou mais" (censura a direita, como no modelo Tobit). Devolve o estado final e, por treino, a previsao feita
 * ANTES dele (previsto, sdPrevisto), a surpresa padronizada (inov) e o nivel filtrado.
 * ll = log da verossimilhanca das previsoes em reps; llMud so nos treinos em que a carga mudou (e eles que
 * dizem algo sobre k); llMesma nos que repetiram a carga (dizem algo sobre te).
 */
export function filtrar(obs, p) {
  const R = p.te ** 2;
  let nivel = null;
  let inclinacao = p.b0;
  let P = null;
  let ll = 0;
  let llMud = 0;
  let llMesma = 0;
  let anterior = null;
  const passos = [];
  for (const o of obs) {
    const y = nivelDaSerie(o.carga, o.reps, p.k);
    if (nivel === null) {
      nivel = y;
      // O 1o treino do exercicio vale menos (familiarizacao: a confiabilidade de testes de forca melhora
      // depois das primeiras sessoes; Grgic et al., 2020). HIPOTESE: o dobro do erro tipico.
      P = [[4 * R, 0], [0, PRIORI.sdInclinacao ** 2]];
      passos.push({ ...o, y, nivel, inclinacao, Pnn: R, Pbb: P[1][1], inov: null, v: null, previsto: null, sdPrevisto: null });
      anterior = o;
      continue;
    }
    const d = Math.max(0, o.semana - anterior.semana);
    const dp = Math.min(d, PROJECAO_MAX_SEMANAS);
    const lp = nivel + inclinacao * dp;
    const P00 = P[0][0] + 2 * dp * P[0][1] + dp * dp * P[1][1] + p.qn * d;
    const P01 = P[0][1] + dp * P[1][1];
    const P11 = P[1][1] + p.qb * d;
    const S0 = P00 + R;
    const v = y - lp;
    const previsto = repsDoNivel(lp, o.carga, p.k);
    const sdPrevisto = sdEmReps(lp, Math.sqrt(S0), o.carga, p.k);
    const l = o.censurada ? Math.log(Math.max(1e-12, 1 - phi((o.reps - 0.5 - previsto) / sdPrevisto))) : logT(o.reps, previsto, sdPrevisto);
    const z0 = Math.abs(v) / Math.sqrt(S0);
    const S = z0 > HUBER ? P00 + R * (z0 / HUBER) ** 2 : S0;
    if (z0 > QUEBRA && !(o.censurada && v <= 0)) {
      ll += l;
      if (Math.abs(o.carga - anterior.carga) > 1e-9) llMud += l; else llMesma += l;
      nivel = y;
      inclinacao = p.b0;
      P = [[4 * R, 0], [0, PRIORI.sdInclinacao ** 2]];
      passos.push({ ...o, y, nivel, inclinacao, Pnn: P[0][0], Pbb: P[1][1], inov: v / Math.sqrt(S0), v, previsto, sdPrevisto, S: S0, foraDaCurva: true, quebra: true });
      anterior = o;
      continue;
    }
    if (o.censurada && v <= 0) {
      // "Pelo menos" o que o filtro ja esperava: nada novo sobre o nivel; so o tempo passa.
      ll += l;
      if (Math.abs(o.carga - anterior.carga) > 1e-9) llMud += l; else llMesma += l;
      nivel = lp;
      P = [[P00, P01], [P01, P11]];
      passos.push({ ...o, y, nivel, inclinacao, Pnn: P00, Pbb: P11, inov: v / Math.sqrt(S0), v, previsto, sdPrevisto, S: S0, foraDaCurva: false });
      anterior = o;
      continue;
    }
    ll += l;
    if (Math.abs(o.carga - anterior.carga) > 1e-9) llMud += l; else llMesma += l;
    const K0 = P00 / S;
    const K1 = P01 / S;
    nivel = lp + K0 * v;
    inclinacao += K1 * v;
    P = [[P00 - K0 * P00, P01 - K0 * P01], [P01 - K0 * P01, P11 - K1 * P01]];
    passos.push({ ...o, y, nivel, inclinacao, Pnn: P[0][0], Pbb: P[1][1], inov: v / Math.sqrt(S0), v, previsto, sdPrevisto, S: S0, foraDaCurva: z0 > HUBER });
    anterior = o;
  }
  return { nivel, inclinacao, P, ll, llMud, llMesma, passos, ultima: anterior, n: obs.length };
}

/**
 * A previsao para um treino na `semana`, numa carga: reps esperadas, o desvio delas e o nivel.
 * `ajuste` (log) soma um efeito conhecido da pessoa (ex.: musculo pouco recuperado).
 */
export function prever(est, carga, semana, p, ajuste = 0) {
  const d = Math.max(0, semana - est.ultima.semana);
  const dp = Math.min(d, PROJECAO_MAX_SEMANAS);
  const nivel = est.nivel + est.inclinacao * dp + ajuste;
  const varNivel = est.P[0][0] + 2 * dp * est.P[0][1] + dp * dp * est.P[1][1] + p.qn * d;
  const sdY = Math.sqrt(varNivel + p.te ** 2);
  const reps = repsDoNivel(nivel, carga, p.k);
  return { reps, sd: sdEmReps(nivel, sdY, carga, p.k), nivel, sdY };
}
/** Chance de a serie chegar a `min` reps (reps sao inteiras: chegar a 8 = passar de 7,5). */
export const chanceDeAtingir = (prev, min) => 1 - phi((min - 0.5 - prev.reps) / prev.sd);
/** Chance de o nivel do treino passar `nivelAlvo` (o melhor ate hoje = recorde). */
export const chanceDePassar = (prev, nivelAlvo) => 1 - phi((nivelAlvo - prev.nivel) / prev.sdY);

const logPriori = (k, te) => logNormal(Math.log(k), Math.log(PRIORI.k), PRIORI.sdLogK) + logNormal(Math.log(te), Math.log(PRIORI.te), PRIORI.sdLogTe);

/**
 * Os parametros de todos os exercicios juntos (o que um exercicio sozinho nao tem dado para dizer, o
 * conjunto diz). Busca em grade pelo maior log da verossimilhanca das previsoes + priori.
 * series = [obs de cada exercicio]. Sem nenhuma previsao possivel, o PADRAO.
 */
export function ajustarParametros(series) {
  const uteis = series.filter((o) => o.length >= 2);
  if (uteis.length === 0) return { ...PADRAO, previsoes: 0 };
  let melhor = null;
  for (const k of GRADE.k) for (const te of GRADE.te) for (const qn of GRADE.qn) for (const qb of GRADE.qb) for (const b0 of GRADE.b0) {
    const p = { k, te, qn, qb, b0 };
    let total = logPriori(k, te);
    for (const o of uteis) total += filtrar(o, p).ll;
    if (melhor === null || total > melhor.total) melhor = { p, total };
  }
  return { ...melhor.p, previsoes: uteis.reduce((t, o) => t + o.length - 1, 0) };
}

/**
 * Os parametros do exercicio: k e te proprios, puxados para os da pessoa (encolhimento). k so se move
 * com treinos em que a carga mudou; te so com treinos que repetiram a carga.
 */
export function ajustarDoExercicio(obs, pessoa) {
  const p = { k: pessoa.k, te: pessoa.te, qn: pessoa.qn, qb: pessoa.qb, b0: pessoa.b0 };
  const mudancas = obs.filter((o, i) => i > 0 && Math.abs(o.carga - obs[i - 1].carga) > 1e-9).length;
  const repeticoes = obs.length - 1 - mudancas;
  let kFonte = 'pessoa';
  if (mudancas > 0) {
    let melhor = null;
    for (const k of GRADE.k) {
      const t = filtrar(obs, { ...p, k }).llMud + logNormal(Math.log(k), Math.log(pessoa.k), PRIORI.sdLogKExercicio);
      if (melhor === null || t > melhor.t) melhor = { k, t };
    }
    p.k = melhor.k;
    kFonte = 'exercicio';
  }
  if (repeticoes > 0) {
    let melhor = null;
    for (const te of GRADE.te) {
      const t = filtrar(obs, { ...p, te }).llMesma + logNormal(Math.log(te), Math.log(pessoa.te), PRIORI.sdLogTeExercicio);
      if (melhor === null || t > melhor.t) melhor = { te, t };
    }
    p.te = melhor.te;
  }
  return { ...p, kFonte, mudancas, repeticoes };
}

/** Quantos treinos seguidos (no intervalo `semanas` entre eles) confirmam uma tendencia de `taxa` por semana. */
export function treinosParaConfirmar(te, taxa, semanas = 1) {
  if (!(taxa > 0) || !(semanas > 0)) return null;
  for (let n = 3; n <= 60; n += 1) {
    const se = (te / semanas) * Math.sqrt(12 / (n * (n * n - 1)));
    if (se * 1.645 <= taxa) return n;
  }
  return null;
}

/**
 * A classe da evolucao, com o grau de certeza. A menor mudanca que importa (delta) e o ruido da propria
 * pessoa espalhado em 4 semanas: te / 4 por semana (HIPOTESE: uma mudanca do tamanho do erro tipico
 * por mes). Posterior da inclinacao (Kalman) b ~ N(b, se):
 *  - queda confirmada: P(b < 0) >= 95% e b <= -delta, OU, na MESMA carga, o nivel de agora abaixo do
 *    melhor das ultimas 8 semanas com 95% (unilateral) e o treino de antes tambem abaixo dele (1 desvio);
 *    queda provavel: os 2 ultimos treinos 1 desvio ou mais abaixo do previsto, sem essa referencia;
 *  - evolucao confirmada: P(b > 0) >= 95% e b >= delta;  tendencia positiva: P(b > 0) >= 75%;
 *  - estavel: P(|b| < delta) >= 75% (com 3 treinos ou mais; confirmada com 90%). Nao e problema por si: para
 *    musculo em manutencao e "mantendo";
 *  - possivel estagnacao: sem recorde ha g treinos, quando, no ritmo de recordes da pessoa (taxa p), a
 *    chance de passar g treinos sem nenhum e < 20% ((1-p)^g; < 35% no musculo prioridade: avisa antes);
 *  - dados insuficientes: menos de 2 treinos, ou nada disso com a certeza pedida.
 */
export function classificar(est, p, { manutencao = false, prioridade = false, semRecorde = 0, taxaDeRecorde = 0.5 } = {}) {
  // Depois de uma quebra (outro aparelho), so o que veio dali em diante conta.
  const inicio = est.passos.reduce((i, x, k) => (x.quebra ? k : i), 0);
  const passos = est.passos.slice(inicio);
  const n = passos.length;
  const delta = p.te / 4;
  if (n < 2) return { classe: 'insuficiente', certeza: null, delta };
  const b = est.inclinacao;
  const se = Math.sqrt(Math.max(1e-12, est.P[1][1]));
  const pSobe = phi(b / se);
  const pEstavel = phi((delta - b) / se) - phi((-delta - b) / se);
  const ult = passos.at(-1);
  // O 1o treino nao entra: o nivel dele e so a medida crua (nada filtrado), e muitas vezes outra maquina
  // ou uma carga de teste (crossover 22 kg no 1o treino e 14 kg depois, nos dados dele).
  // So a MESMA carga: ai as reps falam por si e a curva carga x reps (que pode estar errada para este
  // exercicio) nao entra. Entre cargas diferentes, a queda so vem pela tendencia. (Nos dados dele: 11 kg x 12
  // e depois 14 kg x 6 -> 14 kg x 8 na polia; pela curva parecia queda, na mesma carga subiu.)
  const recentes = passos.slice(1, -2).filter((x) => ult.semana - x.semana <= 8 && Math.abs(x.carga - ult.carga) < 1e-9);
  // Treino no teto da faixa ("pelo menos") diz que a forca ali era no minimo a da medida: a referencia
  // vira a propria medida, com o ruido de uma medida (o filtro nao aprende com ela e fica incerto, o que
  // esconderia a queda que vem depois).
  const R = p.te ** 2;
  const ref = (x) => (x.censurada ? { nivel: Math.max(x.nivel, x.y), P: R } : { nivel: x.nivel, P: x.Pnn });
  let pior = null;
  let abaixo = null;
  let piorAntes = null;
  let referencia = null;
  const antes = passos.at(-2);
  for (const x of recentes) {
    const r = ref(x);
    const z = (ult.nivel - r.nivel) / Math.sqrt(ult.Pnn + r.P);
    if (pior === null || z < pior) {
      pior = z;
      abaixo = 1 - Math.exp(ult.nivel - r.nivel);
      piorAntes = (antes.nivel - r.nivel) / Math.sqrt(antes.Pnn + r.P);
      referencia = { reps: x.reps, censurada: !!x.censurada, dia: x.dia };
    }
  }
  // Dois treinos seguidos pelo menos 1 desvio abaixo do previsto: por acaso, ~2,5% (0,16 x 0,16).
  const doisAbaixo = n >= 3 && passos.at(-1).inov !== null && passos.at(-2).inov !== null && passos.at(-1).inov <= -1 && passos.at(-2).inov <= -1;
  const semChance = (1 - taxaDeRecorde) ** semRecorde;
  const base = { delta, pSobe, pEstavel, semChance, inclinacao: b, se };
  if (pSobe <= 0.05 && b <= -delta) return { ...base, classe: 'queda', certeza: 'confirmada', por: 'tendencia' };
  // Queda de nivel: o de agora abaixo do melhor recente com 95% (unilateral) E o treino de antes tambem
  // abaixo dele (1 desvio): dois treinos, nao um.
  if (pior !== null && pior <= -1.645 && piorAntes <= -1 && (doisAbaixo || n >= 4)) return { ...base, classe: 'queda', certeza: 'confirmada', por: 'nivel', abaixo, referencia, reps: ult.reps };
  if (doisAbaixo) return { ...base, classe: 'queda', certeza: 'provavel', por: 'seguidos', abaixo: 1 - Math.exp(passos.at(-1).nivel - passos.at(-3).nivel) };
  if (pSobe >= 0.95 && b >= delta) return { ...base, classe: 'evolucao', certeza: 'confirmada' };
  if (pSobe >= 0.75) return { ...base, classe: 'tendencia', certeza: 'provavel' };
  // Possivel estagnacao: sem recorde ha mais tempo do que o ritmo DELE explica por acaso. Nunca
  // "confirmada": parar de bater recorde nao prova que parou de evoluir (Meeusen 2013: so se sabe depois).
  if (!manutencao && n >= 3 && semRecorde > 0 && semChance < (prioridade ? 0.35 : 0.2)) return { ...base, classe: 'possivelEstagnacao', certeza: 'possivel' };
  // Estavel: a forca esta dentro de +-delta por semana. Em manutencao, e o objetivo cumprido.
  if (n >= 3 && pEstavel >= 0.75) return { ...base, classe: manutencao ? 'mantendo' : 'estavel', certeza: pEstavel >= 0.9 ? 'confirmada' : 'provavel' };
  return { ...base, classe: 'insuficiente', certeza: null };
}

/** Mediana e desvio robusto (MAD x 1,4826) de uma lista. */
export function robusto(xs) {
  if (xs.length === 0) return { mediana: null, sd: null, n: 0 };
  const o = [...xs].sort((a, b) => a - b);
  const med = (l) => (l.length % 2 ? l[(l.length - 1) / 2] : (l[l.length / 2 - 1] + l[l.length / 2]) / 2);
  const m = med(o);
  const mad = med(o.map((x) => Math.abs(x - m)).sort((a, b) => a - b));
  return { mediana: m, sd: mad * 1.4826, n: xs.length };
}

/**
 * O efeito da recuperacao curta NOS DADOS DA PESSOA: a surpresa (log) dos treinos feitos com o musculo
 * tendo treinado ha 2 dias ou menos contra os feitos com 3 a 14 dias. A literatura diz que treino ate a
 * falha atrasa a recuperacao em 24-48 h (Moran-Navarro et al., 2017); se isso pesa PARA ESTA PESSOA, so os
 * dados dela dizem. Confirmado com >= 4 treinos de cada lado e t de Welch <= -2.
 * amostras = [{ dias, v }] (v = surpresa em log).
 */
export function efeitoDaRecuperacao(amostras) {
  const curtos = amostras.filter((a) => a.dias !== null && a.dias <= 2).map((a) => a.v);
  const longos = amostras.filter((a) => a.dias !== null && a.dias >= 3 && a.dias <= 14).map((a) => a.v);
  const media = (l) => l.reduce((t, x) => t + x, 0) / l.length;
  const variancia = (l) => { const m = media(l); return l.reduce((t, x) => t + (x - m) ** 2, 0) / Math.max(1, l.length - 1); };
  if (curtos.length < 4 || longos.length < 4) return { confirmado: false, curtos: curtos.length, longos: longos.length, efeito: null, t: null };
  const efeito = media(curtos) - media(longos);
  const t = efeito / Math.sqrt(variancia(curtos) / curtos.length + variancia(longos) / longos.length || 1e-12);
  return { confirmado: t <= -2, curtos: curtos.length, longos: longos.length, efeito, t };
}

// Descanso entre series. Evidencia: descansos curtos derrubam as reps das series seguintes (Willardson e
// Burkett; em treinados no supino, 2 min ja nao perdem reps de forma significativa em relacao a 3 e 5); na
// hipertrofia ha um beneficio pequeno acima de 60 s e nenhuma diferenca apreciavel acima de 90 s (Singer
// et al., 2024, meta-analise bayesiana). O app usa SO o descanso programado (o que esta no plano no dia
// do treino), nunca o tempo real nem os dias sem treinar.
export const DESCANSO_SUFICIENTE_S = 120;

/**
 * Le o descanso do exercicio: a retencao (reps da 2a serie / reps da 1a, mesma carga) dos ultimos 3
 * treinos contra a retencao tipica DA PESSOA (todos os exercicios). retencoes = [{ ret, descanso }].
 */
export function lerDescanso(retencoes, descansoAtual, pessoa) {
  if (descansoAtual === null || descansoAtual === undefined) return { acao: 'feeling' };
  const ultimas = retencoes.slice(-3).map((r) => r.ret);
  if (ultimas.length < 2 || !pessoa || pessoa.n < 6 || !(pessoa.sd > 0)) return { acao: 'poucosDados', descanso: descansoAtual };
  const agora = robusto(ultimas).mediana;
  const z = (agora - pessoa.mediana) / pessoa.sd;
  // Correlacao: o mesmo exercicio com descansos programados diferentes (so os gravados).
  const porDescanso = {};
  for (const r of retencoes) if (r.descanso) (porDescanso[r.descanso] ??= []).push(r.ret);
  const grupos = Object.entries(porDescanso).filter(([, l]) => l.length >= 2).map(([d, l]) => ({ descanso: Number(d), retencao: robusto(l).mediana, n: l.length }));
  const comparacao = grupos.length >= 2 ? grupos.sort((a, b) => a.descanso - b.descanso) : null;
  if (descansoAtual < DESCANSO_SUFICIENTE_S && z <= -1) return { acao: 'aumentar', de: descansoAtual, para: DESCANSO_SUFICIENTE_S, retencao: agora, tipica: pessoa.mediana, z, comparacao };
  if (descansoAtual > 150 && z >= 0) return { acao: 'podeReduzir', de: descansoAtual, para: DESCANSO_SUFICIENTE_S, retencao: agora, tipica: pessoa.mediana, z, comparacao };
  return { acao: 'manter', descanso: descansoAtual, retencao: agora, tipica: pessoa.mediana, z, comparacao };
}
