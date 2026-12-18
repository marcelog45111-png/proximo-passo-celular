// O treino serie a serie (09/11/2026). Pedido: "separe o numero de series como se
// fosse um jogo ... base (quanto eu fiz semana passada), ai mostra um aviso: faca +1
// rep pra progredir, e ele parabeniza quando faca mais".
//
// Uma serie por tela: a meta e o treino anterior, Comecar/Parar (o tempo da serie, com a
// regra do metodo), as repeticoes e o "Feito". Depois de
// cada serie vem o veredito (subiu, igual, abaixo) e o descanso; no fim, a conta que
// libera ou nao a carga do PROXIMO treino. As regras moram em treino.js: aqui e so tela.

import { toque } from './nativo.js';
import { campoNumero, h, icone, numeroBr, selo, cargaReps } from './dom.js';
import { ateAProximaFase, cadenciaDaSerie, intervaloAntes, METODOS, momentoDaCadencia, planoDeHoje, regraDaCarga, regraDaSerie, relogio, resultadoDoExercicio, veredito } from './treino.js';
import * as movimento from './movimento.js';

const kg = (v) => `${numeroBr(v)} kg`;
const CHANCE = { alta: 'Chance alta', media: 'Chance média', baixa: 'Chance baixa' };
const reps = (n) => `${n} ${Math.abs(n) === 1 ? 'rep' : 'reps'}`;

// O som da guia (26/11/2026): um AudioContext so, ligado no toque do "Comecar serie". No iPhone o som que
// nasce fora de um toque fica mudo; criado no toque, os apitos do relogio depois tocam.
let audio = null;
function ligarSom() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch {
    audio = null;
  }
}
const TONS = { sobe: 520, segura: 880, desce: 660, direto: 990, mais: 990 };
function bip(tipo, vezes = 1) {
  if (!audio) return;
  try {
    for (let k = 0; k < vezes; k += 1) {
      const t = audio.currentTime + k * 0.18;
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = TONS[tipo] ?? 700;
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (tipo === 'segura' ? 0.3 : 0.14));
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.32);
    }
  } catch {
    // sem som: a tela continua guiando
  }
}

let aberto = null;
/** A partida aberta agora (onde o descanso e a barra 3D devem aparecer), ou null. */
export const jogoAberto = () => aberto;

/** Prende a pagina no lugar (o iOS rola o body atras de um dialog modal); devolve quem solta. */
function prenderPagina() {
  const raiz = document.documentElement;
  const y = window.scrollY;
  raiz.style.setProperty('--preso-em', `${-y}px`);
  raiz.classList.add('jogo-aberto');
  return () => {
    raiz.classList.remove('jogo-aberto');
    raiz.style.removeProperty('--preso-em');
    window.scrollTo(0, y);
  };
}

/**
 * partida: {
 *   ex, indice, ultima, quando ('semana passada', 'anotado no plano' ou null), comecarEm (passo ou null),
 *   feitas(): a lista do dia, na ordem do roteiro; encerrado(): bool,
 *   gravar(i, {carga, reps}), desmarcar(i), encerrar(), reabrir(),
 *   remover(): tira a ultima serie a mais; noPlano(): quantos passos o plano tem,
 *   descansar(segundos | null), pararDescanso(),
 *   cena: { montar(host), atualizar(), foco(id) } | null,
 *   proximo(): a partida do proximo exercicio que falta, ou null
 * }
 */
export function abrirJogo(partida, aoFechar) {
  let o = partida;
  let mudou = false;
  let relogioDoCarimbo = null;
  let relogioDaSerie = null;
  let contando = null; // { i, desde, pausaEm, pausadoMs, pulo }: a serie com o relogio andando (ou pausado); pulo = s que a guia adiantou
  // O descanso comeca quando a serie PARA, nao no "Feito" (16/11/2026, "a regra do cronometro ta
  // zoada"): o tempo de anotar as reps comia o descanso. Guarda de qual serie ele veio, para o Feito
  // nao comecar outro por cima.
  let descansoDaSerie = null;
  const decorrido = (c) => { const agora = Date.now(); return (agora - c.desde - c.pausadoMs - (c.pausaEm ? agora - c.pausaEm : 0)) / 1000; };
  let medida = null; // { i, seg }: a serie que parou e espera as repeticoes
  const valores = new Map(); // o rascunho de cada passo (carga, reps, seg) ate o Feito
  // Toque duplo no "Feito" nao pode gravar a serie seguinte nem pular para o proximo exercicio.
  let travaAte = 0;
  const travado = () => Date.now() < travaAte;
  const travar = () => { travaAte = Date.now() + 450; };

  const num = h('span', { class: 'jogo-num', 'aria-hidden': 'true' });
  const nome = h('b', { class: 'jogo-nome' });
  const metodo = h('span', { class: 'chip' });
  const fases = h('ol', { class: 'fases', 'aria-label': 'Séries deste exercício' });
  const cena = h('div', { class: 'jogo-cena' });
  const carimbo = h('div', { class: 'carimbo', role: 'status', 'aria-live': 'polite' });
  const descanso = h('div', { class: 'jogo-descanso' });
  const corpo = h('div', { class: 'jogo-corpo' });
  // replaceChildren escreve "null" na tela: as pecas que nao valem agora ficam de fora.
  const trocarCorpo = (...pecas) => corpo.replaceChildren(...pecas.filter((p) => p !== null && p !== undefined && p !== false));
  const d = h('dialog', { class: 'jogo' },
    // Seta de voltar a esquerda (a pagina anterior: a serie de antes, ou desfazer o relogio) e o X a
    // direita, que fecha e volta ao treino (10/11/2026, pedido).
    h('div', { class: 'jogo-topo' },
      h('button', { class: 'botao-redondo', 'aria-label': 'Voltar', onclick: () => voltar() }, icone('voltar')),
      h('div', { class: 'jogo-titulo' }, num, nome, metodo),
      h('button', { class: 'botao-redondo', 'aria-label': 'Fechar e voltar ao treino', onclick: () => d.close() }, icone('fechar'))),
    // O descanso e uma ilha logo abaixo do topo, como a do iPhone (16/11/2026).
    descanso,
    fases,
    h('div', { class: 'jogo-palco' }, cena, carimbo),
    corpo);

  const plano = () => planoDeHoje(o.ex, o.ultima, o.feitas().length);
  let naTela = null; // o passo na tela (numero) ou 'fim'
  function voltar() {
    if (naTela === 'fim') { mostrarPasso(Math.max(0, plano().passos.length - 1), -1); return; }
    const i = naTela ?? 0;
    if (contando?.i === i) { contando = null; mostrarPasso(i, 0); return; }
    if (medida?.i === i && feita(o.feitas(), i) === null) { medida = null; desfazerDescanso(i); if (valores.has(i)) valores.get(i).seg = 0; mostrarPasso(i, 0); return; }
    if (i > 0) { mostrarPasso(i - 1, -1); return; }
    d.close();
  }
  const feita = (lista, i) => (lista[i] && lista[i].reps > 0 ? lista[i] : null);
  // Aquecimento pulado nao e pendente: o roteiro segue para as series de trabalho.
  // `agora`: a serie que acabou de parar e ainda espera o Feito (conta como feita na conta do descanso).
  const pendenteDepoisDe = (passos, lista, de, agora = -1) => {
    // e depois que uma serie de trabalho foi feita, aquecer ja nao faz sentido.
    const trabalhou = lista.some((x, k) => x.reps > 0 && passos[k]?.t !== 'a') || (agora !== -1 && passos[agora]?.t !== 'a');
    const falta = (i) => i !== agora && feita(lista, i) === null &&!(passos[i]?.t === 'a' && (trabalhou || o.semAquecimento?.()));
    for (let i = de; i < passos.length; i += 1) if (falta(i)) return i;
    for (let i = 0; i < de; i += 1) if (falta(i)) return i;
    return -1;
  };

  /** O descanso que comecou no Parar desta serie sai (mediu de novo, voltou). */
  function desfazerDescanso(i) {
    if (descansoDaSerie !== i) return;
    descansoDaSerie = null;
    o.pararDescanso();
  }
  /** O descanso entre esta serie e a proxima que falta (o do exercicio ou o do metodo). */
  /**
   * Bi-set (17/11/2026): depois desta serie, vai para outro exercicio do grupo? Nao no aquecimento nem no meio
   * de um drop/mini (esses continuam aqui). -> o que o.biset devolve ({ volta, descansoS, partida }) ou null.
   */
  function bisetDepois(i, k) {
    if (!o.biset) return null;
    const passos = plano().passos;
    if (passos[i]?.t === 'a') return null;
    if (k !== -1 && ['a', 'd', 'm'].includes(passos[k]?.t)) return null;
    const b = o.biset(k !== -1);
    return b && !b.mesmo ? b : null;
  }
  function descansarDepoisDe(i, agora = -1) {
    const passos = plano().passos;
    const k = pendenteDepoisDe(passos, o.feitas(), i + 1, agora);
    const b = bisetDepois(i, k);
    if (b) {
      // Para o proximo do grupo: sem descanso. Fim da volta: o descanso do grupo.
      if (!b.volta || !b.descansoS) o.pararDescanso();
      else o.descansar(b.descansoS, 'Descanso', `Fim da volta do ${o.grupoBiset?.nome ?? 'bi-set'}`);
      return;
    }
    const pausa = intervaloAntes(k === -1 ? null : passos[k], o.ex);
    if (pausa.segundos) o.descansar(pausa.segundos, pausa.rotulo, pausa.texto); else o.pararDescanso();
  }

  function desenharFases(passos, lista, atual) {
    fases.replaceChildren(...passos.map((p, i) => {
      const f = feita(lista, i);
      const v = f && p.t !== 'a' ? veredito(f, p.base) : null;
      const pulada = p.t === 'a' && !f && o.semAquecimento?.();
      return h('li', {}, h('button', {
        class: `fase-pilula${p.t === 'a' ? ' aquecimento' : ''}`, 'data-estado': i === atual ? 'atual' : f ? 'feita' : pulada ? 'pulada' : 'pendente', 'data-tipo': v?.tipo ?? (f ? 'igual' : null),
        'aria-current': i === atual ? 'step' : null,
        'aria-label': `${p.rotulo}${f ? `: ${f.reps} reps com ${kg(f.carga)}${v ? `, ${v.tipo === 'nova' ? 'primeiro registro' : v.texto}` : ''}` : pulada ? ': pulado' : ''}`,
        onclick: () => mostrarPasso(i, i < atual ? -1 : 1),
      }, h('span', { texto: p.curto })));
    }));
  }

  // A serie em tres momentos (10/11/2026, "os kg tem que vir primeiro e algo como um botao
  // comecar e parar a serie, isso serve pro tempo"): preparar (a carga primeiro, a meta e a
  // regra do metodo) -> contando (o relogio da serie e o Parar) -> anotar (as repeticoes).
  // O "Anotar sem cronometro" pula direto para o anotar; serie ja feita abre no anotar.
  function mostrarPasso(i, direcao = 1) {
    naTela = i;
    clearInterval(relogioDaSerie);
    relogioDaSerie = null;
    // Tocar numa serie que falta de um exercicio encerrado volta a valer o roteiro.
    if (o.encerrado() && feita(o.feitas(), i) === null) o.reabrir();
    const pl = plano();
    const lista = o.feitas();
    const passo = pl.passos[i];
    const proximoPasso = pl.passos[i + 1] ?? null;
    const regra = regraDaSerie(o.ex, passo, proximoPasso);
    const ja = feita(lista, i);
    // A carga ja usada hoje vale mais que a do plano (drop e a carga propria dele).
    const aquecendo = passo.t === 'a';
    // Autorregulacao (ajusteEntreSeries): a ultima serie de trabalho feita antes desta mostrou carga
    // leve ou pesada demais? Esta ja vem corrigida, com o motivo. Sai do que esta gravado, entao
    // vale tambem depois de fechar e abrir a tela.
    const anteriorFeita = (() => { for (let k = i - 1; k >= 0; k -= 1) if (lista[k]?.reps > 0 && !lista[k].t && !pl.passos[k]?.t) return lista[k]; return null; })();
    const ajuste = ja || passo.t ? null : o.ajuste?.(anteriorFeita) ?? null;
    // Na piramide cada degrau tem a sua carga: a da serie anterior nao vale para a seguinte.
    const cargaDeHoje = passo.t === 'd' || aquecendo || o.ex.metodo === 'piramide' ? null : ajuste?.carga ?? [...lista].reverse().find((s) => s.reps > 0 && !s.t)?.carga ?? null;
    // Com a carga corrigida no meio do exercicio, a meta acompanha: a carga nova, no comeco da faixa.
    const alvo = ajuste ? { carga: ajuste.carga, reps: pl.faixa.min } : passo.alvo;
    const dicaDoPasso = ajuste ? `Carga ajustada hoje: qualquer número de ${pl.faixa.min} a ${pl.faixa.max} reps vale.` : passo.dica;
    if (!valores.has(i)) valores.set(i, ja ? { carga: ja.carga, reps: ja.reps, seg: ja.seg ?? 0 } : { carga: cargaDeHoje ?? alvo.carga, reps: alvo.reps, seg: 0 });
    const primeiraDeTrabalho = !aquecendo && !passo.t && pl.passos.findIndex((p) => p.t !== 'a') === i;
    const valor = valores.get(i);
    const doTipo = pl.passos.filter((p) => p.tipo === passo.tipo).length;
    const fase = ja || medida?.i === i ? 'anotar' : contando?.i === i ? 'contando' : 'preparar';
    desenharFases(pl.passos, lista, i);

    const aoVivo = h('div', { class: 'ao-vivo', 'aria-live': 'polite' });
    const acertarAoVivo = () => {
      if (aquecendo) { aoVivo.replaceChildren(h('span', { class: 'selo' }, h('span', { texto: 'Aquecimento: não conta' }))); return; }
      const v = veredito(valor, passo.base);
      aoVivo.replaceChildren(passo.base === null
        ? h('span', { class: 'selo', 'data-tipo': 'nova' }, h('span', { texto: 'Primeiro registro' }))
        : selo(v.tipo === 'igual' ? { tipo: 'igual', texto: 'Igual ao anterior' } : v));
    };
    const campoReps = campoNumero(`${passo.rotulo}, repetições`, valor.reps, false, (v) => { valor.reps = v; acertarAoVivo(); }, 'campo-jogo grande');
    const campoCarga = campoNumero(`${passo.rotulo}, carga em kg`, valor.carga, true, (v) => { valor.carga = v; acertarAoVivo(); }, `campo-jogo${fase === 'preparar' ? ' grande' : ''}`);
    const andar = (campo, chave, quanto) => () => {
      valor[chave] = Math.max(0, Math.round((valor[chave] + quanto) * 10) / 10);
      campo.value = numeroBr(valor[chave]);
      acertarAoVivo();
      movimento.numeroMudou(campo, quanto);
    };
    const numero = (classe, unidade, campo, chave, oQue) => h('div', { class: `passo-numero ${classe}` },
      h('button', { class: 'passo-botao', 'aria-label': `Menos ${oQue}`, onclick: andar(campo, chave, -1) }, icone('menos')),
      h('label', { class: 'passo-valor' }, campo, h('span', { texto: unidade })),
      h('button', { class: 'passo-botao', 'aria-label': `Mais ${oQue}`, onclick: andar(campo, chave, 1) }, icone('mais')));

    const comecar = () => {
      if (travado()) return;
      travar();
      o.pararDescanso();
      descansoDaSerie = null;
      contando = { i, desde: Date.now(), pausaEm: null, pausadoMs: 0, pulo: 0 };
      ligarSom();
      toque('medio');
      mostrarPasso(i, 0);
    };
    // Pausa no meio da serie (16/11/2026, "nao tem pausa"): o relogio para e volta de onde estava.
    const pausar = () => {
      if (!contando) return;
      if (contando.pausaEm) { contando.pausadoMs += Date.now() - contando.pausaEm; contando.pausaEm = null; } else contando.pausaEm = Date.now();
      mostrarPasso(i, 0);
    };
    const parar = () => {
      if (travado() || !contando) return;
      travar();
      medida = { i, seg: Math.max(1, Math.round(decorrido(contando))) };
      valor.seg = medida.seg;
      contando = null;
      toque('leve');
      // O descanso conta a partir daqui: a serie acabou, anotar as reps ja e descanso.
      if (!ja) { descansarDepoisDe(i, i); descansoDaSerie = i; }
      mostrarPasso(i, 0);
    };
    const semRelogio = () => { medida = { i, seg: 0 }; valor.seg = 0; mostrarPasso(i, 0); };

    const feito = () => {
      if (travado()) return;
      if (valor.reps <= 0) { movimento.nega(campoReps); return; }
      travar();
      o.gravar(i, valor);
      toque('sucesso');
      mudou = true;
      medida = null;
      valores.delete(i);
      o.cena?.atualizar();
      const depois = plano();
      const listaDepois = o.feitas();
      const proximo = pendenteDepoisDe(depois.passos, listaDepois, i + 1);
      if (!ja && !aquecendo) estampar(veredito(valor, passo.base), passo, valor, pl.faixa);
      // A proxima serie de trabalho recalcula a carga pelo que acabou de ser gravado.
      if (!ja && !aquecendo && !passo.t) { const seguinte = depois.passos.findIndex((p, k) => k > i && !p.t && feita(listaDepois, k) === null); if (seguinte !== -1) valores.delete(seguinte); }
      // Descanso so quando o exercicio (ou o metodo) define um; pelo feeling, nenhum cronometro. Se ele ja
      // comecou no Parar desta serie, segue de onde esta (e se a pessoa pulou, continua pulado).
      if (!ja && descansoDaSerie !== i) descansarDepoisDe(i);
      descansoDaSerie = null;
      // Bi-set: a proxima serie e a do outro exercicio do grupo (sem descanso) ou a da volta seguinte.
      if (!ja) {
        const b = bisetDepois(i, proximo);
        if (b) { carregar(b.partida()); return; }
      }
      if (proximo === -1) {
        mostrarFim();
        return;
      }
      mostrarPasso(proximo, 1);
    };

    // A meta e o treino anterior num cartao so: o que vale hoje em cima, a referencia embaixo.
    const anterior = aquecendo ? null : passo.base
      ? h('p', { class: 'jogo-anterior' }, h('span', { texto: 'Treino anterior' }), h('b', {}, cargaReps(passo.base.carga, passo.base.reps)), h('span', { class: 'jogo-quando', texto: o.quando ?? '' }), passo.base.seg ? h('span', { class: 'jogo-quando', texto: `em ${relogio(passo.base.seg)}` }) : null)
      : h('p', { class: 'jogo-anterior' }, h('span', { texto: 'Treino anterior' }), h('b', { class: 'sem', texto: 'ainda não tem' }));
    // Antes da primeira serie de trabalho: a chance de evoluir hoje e o porque (analiseDoExercicio).
    const analise = o.analise ?? null;
    const chance = primeiraDeTrabalho && !ja && analise?.chance
      ? h('p', { class: 'jogo-chance' }, h('span', { class: 'chance', 'data-nivel': analise.chance.nivel, texto: CHANCE[analise.chance.nivel] }), h('span', { texto: analise.recomendacao.texto }),
        // 17/12/2026: o alerta do treino anterior (1a serie sem falha, queda grande entre series) antes da 1a serie.
        analise.alertas?.[0] ? h('span', { class: 'jogo-alerta', texto: analise.alertas[0].texto }) : null)
      : null;
    // O porque do aquecimento (o dia inteiro: frio, ja aquecido, ontem, dia cheio) no 1o degrau,
    // ou na 1a serie quando o app decidiu entrar direto.
    const entraDireto = primeiraDeTrabalho && (o.ex.aquecer ?? 0) === 0 && o.ex.aquecerModo !== 'nenhum';
    const porque = !ja && o.ex.aquecerMotivo && ((aquecendo && pl.passos.findIndex((p) => p.t === 'a') === i) || entraDireto)
      ? h('p', { class: 'jogo-porque' }, h('b', { texto: entraDireto ? 'Sem aquecimento' : 'Por que assim' }), h('span', { texto: o.ex.aquecerMotivo }))
      : null;
    const cartaoMeta = h('div', { class: 'jogo-meta', 'data-tipo': aquecendo ? 'aquecimento' : pl.tipo },
      h('span', { class: 'jogo-rotulo', texto: aquecendo ? 'Leve' : 'Meta' }),
      h('b', {}, cargaReps(alvo.carga, alvo.reps)),
      h('p', { texto: dicaDoPasso }),
      porque,
      anterior,
      chance);
    const avisoDeAjuste = ajuste ? h('p', { class: 'jogo-ajuste', role: 'status' }, icone(ajuste.carga > (lista.findLast?.((x) => x.reps > 0 && !x.t)?.carga ?? 0) ? 'subir' : 'descer'), ajuste.texto) : null;
    const titulo = h('h2', { class: 'jogo-etapa' }, passo.rotulo, doTipo > 1 ? h('small', { texto: ` de ${doTipo}` }) : null,
      h('span', { class: 'jogo-regra', 'data-ate': regra.ate, texto: regra.curto }));

    // O tipo da serie e a execucao anotada no plano (ex.: 'Lento'), sempre a mostra.
    const tipoDaSerie = () => h('div', { class: 'jogo-tipo' },
      h('span', { class: 'tipo-chip', texto: aquecendo ? 'Aquecimento · não conta' : `${METODOS[o.ex.metodo]?.nome ?? 'Série normal'}${passo.tipo !== 'serie' ? ` · ${passo.rotulo}` : ''}` }),
      execucao());
    // Tocar em "Execucao" abre o video de como fazer (16/11/2026): o do exercicio ou o da biblioteca.
    // Sem video nem nota, o chip convida a por um.
    function execucao() {
      if (!o.verExecucao) return o.ex.nota ? h('span', { class: 'tipo-chip nota' }, h('small', { texto: 'Execução' }), o.ex.nota) : null;
      const temVideo = o.temVideo?.() ?? false;
      return h('button', {
        class: `tipo-chip nota execucao${temVideo ? ' com-video' : ''}`, type: 'button',
        'aria-label': temVideo ? `Ver o vídeo da execução de ${o.ex.nome}` : `Execução de ${o.ex.nome}: pôr um vídeo`, onclick: () => o.verExecucao(),
      }, temVideo ? icone('comecar') : null, h('small', { texto: 'Execução' }), o.ex.nota || (temVideo ? 'Ver vídeo' : 'Pôr vídeo'));
    }
    const comoFazer = regra.durante && regra.durante !== o.ex.nota ? h('p', { class: 'jogo-como', texto: regra.durante }) : null;

    const algumFeito = lista.some((s) => s.reps > 0);
    // a ultima serie, e ela passou do plano (veio do "Mais uma serie" / "Adicionar serie")
    const aMaisDaVez = typeof o.noPlano === 'function' && i >= o.noPlano() && i === Math.max(lista.length, pl.passos.length) - 1;
    const acoes = h('div', { class: 'jogo-acoes' },
      fase === 'preparar' ? h('button', { class: 'botao texto', onclick: semRelogio, texto: 'Anotar sem cronômetro' })
        : ja ? h('button', { class: 'botao texto', onclick: () => { o.desmarcar(i); mudou = true; valores.delete(i); o.cena?.atualizar(); mostrarPasso(i, 1); }, texto: 'Desmarcar' })
          : fase === 'anotar' && valor.seg > 0 ? h('button', { class: 'botao texto', onclick: () => { medida = null; desfazerDescanso(i); valor.seg = 0; mostrarPasso(i, 0); }, texto: 'Medir de novo' }) : h('span'),
      aquecendo && !ja && fase !== 'contando' ? h('button', {
        class: 'botao texto', onclick: () => {
          o.pularAquecimento?.();
          const k = pendenteDepoisDe(plano().passos, o.feitas(), i);
          if (k === -1) mostrarFim(); else mostrarPasso(k, 1);
        }, texto: 'Pular aquecimento',
      }) : aMaisDaVez && !ja && fase !== 'contando' ? h('button', {
        class: 'botao texto perigo', onclick: () => {
          o.remover?.();
          mudou = true;
          valores.delete(i);
          contando = null;
          medida = null;
          o.cena?.atualizar();
          const k = pendenteDepoisDe(plano().passos, o.feitas(), 0);
          if (k === -1) mostrarFim(); else mostrarPasso(k, -1);
        }, texto: 'Tirar esta série',
      }) : algumFeito && fase !== 'contando' ? h('button', {
        class: 'botao texto', onclick: () => { o.encerrar(); mudou = true; o.cena?.atualizar(); mostrarFim(); }, texto: 'Encerrar exercício',
      }) : null);

    if (fase !== 'contando') delete corpo.dataset.pausado;
    if (fase === 'preparar') {
      corpo.dataset.fase = 'preparar';
      trocarCorpo(
        titulo,
        avisoDeAjuste,
        cartaoMeta,
        numero('carga primeiro', 'kg', campoCarga, 'carga', 'um quilo'),
        tipoDaSerie(),
        comoFazer,
        h('button', { class: 'botao principal cheio jogo-feito', onclick: comecar }, icone('comecar'), 'Começar série'),
        acoes);
    } else if (fase === 'contando') {
      corpo.dataset.fase = 'contando';
      const pausado = contando.pausaEm !== null;
      corpo.dataset.pausado = pausado ? 'sim' : '';
      const tempo = h('b', { class: 'jogo-relogio', role: 'timer', 'aria-label': pausado ? 'Tempo da série, pausado' : 'Tempo da série' });
      const cad = aquecendo ? null : cadenciaDaSerie(o.ex, { ...passo, alvo });
      const guia = cad ? guiaDaCadencia(cad, alvo, valor.carga) : null;
      const tique = () => {
        tempo.textContent = relogio(decorrido(contando));
        guia?.mostrar(decorrido(contando) + contando.pulo, !pausado);
      };
      tique();
      if (!pausado) relogioDaSerie = setInterval(tique, guia ? 100 : 250);
      trocarCorpo(
        titulo,
        h('div', { class: `jogo-contando${guia ? ' com-guia' : ''}` },
          guia?.el ?? null,
          // As repeticoes sao o numero grande enquanto a serie roda; o relogio vem embaixo, menor
          // (10/11/2026: 'a meta 13 reps grande pq ele ta escondendo'; depois 'é mais importante
          // quantas reps eu vou fazer do que o cronometro').
          guia ? null : h('div', { class: 'jogo-alvo', 'data-ate': regra.ate },
            h('span', { class: 'jogo-rotulo', texto: regra.ate === 'falha' ? 'Até a falha' : aquecendo ? 'Aquecimento' : 'Meta' }),
            h('b', {}, String(alvo.reps), h('small', { texto: ' reps' })),
            h('span', { class: 'jogo-alvo-carga', texto: `com ${kg(valor.carga)}` })),
          h('div', { class: 'jogo-tempo' }, h('span', { class: 'jogo-rotulo', texto: pausado ? 'Pausado' : 'Tempo da série' }), tempo),
          guia ? null : tipoDaSerie(),
          guia ? null : comoFazer),
        h('div', { class: 'jogo-controles' },
          h('button', { class: 'botao jogo-pausa', 'aria-pressed': pausado ? 'true' : 'false', onclick: pausar }, icone(pausado ? 'comecar' : 'pausa'), pausado ? 'Retomar' : 'Pausar'),
          h('button', { class: 'botao cheio jogo-feito jogo-parar', onclick: parar }, icone('parar'), 'Parar série')),
        acoes);
    } else {
      corpo.dataset.fase = 'anotar';
      trocarCorpo(
        titulo,
        valor.seg > 0 ? h('p', { class: 'jogo-durou' }, 'Série em ', h('b', { texto: relogio(valor.seg) }), passo.base?.seg ? ` · anterior ${relogio(passo.base.seg)}` : '') : null,
        numero('carga', 'kg', campoCarga, 'carga', 'um quilo'),
        numero('reps', 'reps', campoReps, 'reps', 'uma repetição'),
        o.ex.metodo === 'iso' && !aquecendo ? h('p', { class: 'jogo-como', texto: 'Anote só as reps diretas, as que vieram depois das 5 segurando.' }) : null,
        aoVivo,
        h('button', { class: 'botao principal cheio jogo-feito', onclick: feito }, icone('check'), ja ? 'Salvar' : 'Feito'),
        acoes);
      acertarAoVivo();
    }
    if (direcao !== 0) movimento.passoEntrou(corpo, direcao);
  }

  /**
   * A guia da isometria e do pico (26/11/2026): a palavra da vez (Sobe, Segura, Desce) bem grande, a contagem
   * de quem segura, as reps em bolinhas e o que vem depois. Anda sozinha pelo relogio da serie e apita a cada
   * troca; tocar nela pula para a proxima fase (quem subiu mais rapido nao espera o app).
   */
  function guiaDaCadencia(cad, alvo, carga) {
    const etapa = h('span', { class: 'guia-etapa' });
    const palavra = h('b', { class: 'guia-palavra' });
    const conta = h('span', { class: 'guia-conta', 'aria-hidden': 'true' });
    const pontos = h('span', { class: 'guia-pontos', 'aria-hidden': 'true' }, ...Array.from({ length: cad.reps }, () => h('i')));
    const depois = h('span', { class: 'guia-depois' });
    const iso = cad.depois === 'direto';
    let seg = 0;
    let ultima = null;
    const el = h('button', {
      class: 'guia', type: 'button', 'aria-live': 'polite', 'aria-label': 'Guia da série. Tocar pula para a próxima fase.',
      onclick: () => {
        if (!contando) return;
        contando.pulo += ateAProximaFase(cad, decorrido(contando) + contando.pulo);
        mostrar(decorrido(contando) + contando.pulo, contando.pausaEm === null);
      },
    }, etapa, palavra, conta, pontos, depois);
    function mostrar(agora, tocar = true) {
      seg = agora;
      const m = momentoDaCadencia(cad, seg);
      const chave = m.indice === -1 ? 'fim' : String(m.indice);
      const tipo = m.fase?.tipo ?? cad.depois;
      el.dataset.fase = tipo;
      if (m.indice === -1) {
        etapa.textContent = iso ? `${cad.reps} segurando: feitas` : `${cad.reps} de ${cad.reps} reps`;
        palavra.textContent = iso ? 'Direto!' : 'Meta batida';
        conta.textContent = iso ? String(alvo.reps) : '';
        depois.textContent = iso ? `reps direto, sem soltar os ${kg(carga)}` : 'Mais uma se sair limpa. Depois, Parar série.';
      } else {
        etapa.textContent = `${iso ? 'Isometria' : 'Pico'} · rep ${m.fase.rep} de ${m.fase.de}`;
        palavra.textContent = { sobe: 'Sobe', segura: 'Segura', desce: 'Desce' }[tipo];
        conta.textContent = tipo === 'segura' ? String(Math.max(1, Math.ceil(m.resta - 1e-6))) : '';
        depois.textContent = iso ? `Depois: ${alvo.reps} direto com ${kg(carga)}` : `Meta: ${alvo.reps} reps com ${kg(carga)}`;
      }
      [...pontos.children].forEach((p, k) => { p.dataset.estado = k < m.feitas ? 'feita' : k === m.feitas && m.indice !== -1 ? 'agora' : ''; });
      if (chave !== ultima) {
        if (ultima !== null && tocar) bip(tipo, m.indice === -1 ? 3 : 1);
        ultima = chave;
      }
    }
    return { el, mostrar };
  }

  /** O veredito da serie que acabou de ser feita, grande, em cima da barra. */
  function estampar(v, passo, valor, faixa) {
    const titulo = v.tipo === 'nova' ? 'Primeiro registro' : v.tipo === 'igual' ? 'Igual ao anterior' : v.texto;
    let sub = 'Na próxima, a meta é passar disso.';
    if (v.tipo === 'reps') sub = `Passou o treino anterior: ${passo.base.reps} → ${valor.reps}. Boa!`;
    if (v.tipo === 'carga') sub = `${kg(valor.carga)}: mais carga que da última vez. Boa!`;
    if (v.tipo === 'igual') sub = `${valor.reps} reps com ${kg(valor.carga)}, como da última vez.`;
    if (v.tipo === 'abaixo') {
      sub = valor.carga < passo.base.carga
        ? `Hoje ${kg(valor.carga)}; no treino anterior, ${kg(passo.base.carga)}.`
        : `Hoje ${valor.reps}; no treino anterior, ${passo.base.reps}.`;
    }
    if (!passo.t && o.ex.metodo !== 'piramide' && valor.reps >= faixa.max && v.tipo !== 'abaixo') sub += ` Teto de ${faixa.max} batido.`;
    const subiu = v.tipo === 'reps' || v.tipo === 'carga';
    carimbo.dataset.tipo = v.tipo;
    carimbo.replaceChildren(h('b', {}, subiu ? icone('subir') : null, titulo), h('span', { texto: sub }));
    clearTimeout(relogioDoCarimbo);
    relogioDoCarimbo = setTimeout(() => carimbo.replaceChildren(), 3200);
    movimento.carimbo(carimbo, subiu);
  }

  function mostrarFim() {
    naTela = 'fim';
    corpo.dataset.fase = 'fim';
    clearInterval(relogioDaSerie);
    const pl = plano();
    const lista = o.feitas();
    desenharFases(pl.passos, lista, -1);
    const r = resultadoDoExercicio(o.ex, lista, o.ultima);
    const proximo = o.proximo();
    const linhas = pl.passos.map((p, i) => ({ p, f: feita(lista, i) })).filter((x) => x.f !== null && x.p.t !== 'a');
    const cargas = linhas.filter((x) => !x.p.t).map((x) => x.f.carga);
    // o aquecimento nao entra na conta do que faltou
    const deTrabalho = pl.passos.filter((p) => p.t !== 'a').length;
    let caixa = null;
    if (r !== null && r.liberou !== null) {
      caixa = h('div', { class: 'caixa-carga liberada' },
        h('span', { class: 'caixa-icone' }, icone('liberada')),
        h('b', { texto: 'Carga liberada' }),
        h('p', { class: 'caixa-grande', texto: `Próximo treino: ${kg(r.liberou)}` }),
        h('p', { texto: `Você fechou ${regraDaCarga(o.ex)}.` }));
    } else if (r !== null && linhas.length < deTrabalho) {
      caixa = h('div', { class: 'caixa-carga' },
        h('b', { texto: `Encerrado com ${linhas.length} de ${deTrabalho}` }),
        h('p', { texto: `No próximo treino a carga continua em ${kg(Math.max(...cargas))}. Ela sobe com ${regraDaCarga(o.ex)}.` }));
    } else if (r !== null) {
      caixa = h('div', { class: 'caixa-carga' },
        h('b', { texto: `Faltam ${reps(r.faltam)} para liberar ${kg(r.nova)}` }),
        h('p', { texto: `A carga sobe com ${regraDaCarga(o.ex)}. Por enquanto, a próxima meta é +1 rep onde faltou.` }));
    }
    const liberada = r !== null && r.liberou !== null ? caixa : null;
    trocarCorpo(
      h('h2', { class: 'jogo-etapa fim', texto: 'Exercício fechado' }),
      r === null || r.tipo === 'nova'
        ? h('div', { class: 'fim-resultado' }, h('b', { texto: 'Primeiro registro' }), h('span', { texto: 'vira a referência do próximo treino' }))
        : h('div', { class: 'fim-resultado', 'data-tipo': r.tipo },
          selo(r.tipo === 'igual' ? { tipo: 'igual', texto: 'Igual ao anterior' } : r, 'grande'),
          h('span', { texto: o.quando && o.quando !== 'anotado no plano' ? `contra o treino anterior (${o.quando})` : 'contra o que estava anotado' })),
      h('ol', { class: 'fim-lista' }, linhas.map(({ p, f }) => h('li', {},
        h('span', { texto: p.rotulo }),
        cargaReps(f.carga, f.reps),
        selo(veredito(f, p.base)) ?? h('span')))),
      caixa,
      proximo
        ? h('button', { class: 'botao principal cheio jogo-feito', onclick: () => { if (!travado()) { travar(); carregar(proximo); } } }, h('span', { class: 'corta', texto: `Próximo: ${proximo.ex.nome}` }), icone('seguir'))
        : h('button', { class: 'botao principal cheio jogo-feito', onclick: () => { if (!travado()) d.close(); }, texto: 'Voltar ao treino' }),
      // O "Mais uma série" saiu (11/11/2026, junto com o "Adicionar série" do cartão: "é inútil").
      h('div', { class: 'jogo-acoes' },
        proximo ? h('button', { class: 'botao texto', onclick: () => d.close(), texto: 'Voltar ao treino' }) : null));
    movimento.fimEntrou(corpo, liberada);
  }

  function carregar(nova) {
    o = nova;
    valores.clear();
    contando = null;
    medida = null;
    num.textContent = String(o.indice + 1).padStart(2, '0');
    nome.textContent = o.ex.nome;
    // No bi-set o chip do topo diz o grupo (e o metodo, se houver).
    metodo.textContent = [o.grupoBiset?.nome, METODOS[o.ex.metodo]?.nome].filter(Boolean).join(' · ');
    metodo.hidden = !metodo.textContent;
    d.setAttribute('aria-label', `${o.ex.nome}, série a série`);
    o.cena?.montar(cena);
    o.cena?.foco(o.ex.id);
    const pl = plano();
    const i = o.comecarEm ?? pendenteDepoisDe(pl.passos, o.feitas(), 0);
    if (i === -1 || (o.comecarEm === null && o.encerrado())) mostrarFim();
    else mostrarPasso(Math.min(i, pl.passos.length - 1), 1);
  }

  // A tela da serie fica parada (10/11/2026, "eu consigo movimentar para baixo na tela do
  // iPhone, assim bugando o sistema de eu contar reps"). No Safari o arrasto dentro do
  // dialog passava para a pagina do treino atras dele e puxava a tela junto com a barra do
  // Safari; o toque no menos/mais virava rolagem. Agora a pagina de tras fica presa enquanto
  // a serie esta aberta, e o arrasto so rola o dialog quando ele nao cabe (texto grande),
  // sem o elastico das pontas.
  const soltarPagina = prenderPagina();
  let toqueY = 0;
  d.addEventListener('touchstart', (ev) => { toqueY = ev.touches[0]?.clientY ?? 0; }, { passive: true });
  d.addEventListener('touchmove', (ev) => {
    if (ev.touches.length > 1) return;
    const dy = (ev.touches[0]?.clientY ?? 0) - toqueY;
    const naoRola = d.scrollHeight <= d.clientHeight + 1;
    const noTopo = d.scrollTop <= 0 && dy > 0;
    const noFim = d.scrollTop + d.clientHeight >= d.scrollHeight - 1 && dy < 0;
    if (naoRola || noTopo || noFim) ev.preventDefault();
  }, { passive: false });

  d.addEventListener('close', () => {
    clearTimeout(relogioDoCarimbo);
    clearInterval(relogioDaSerie);
    aberto = null;
    o.cena?.foco(null);
    d.remove();
    soltarPagina();
    aoFechar({ mudou, ex: o.ex });
  });
  document.body.append(d);
  aberto = { descansoHost: descanso, cenaHost: cena };
  d.showModal();
  carregar(partida);
  movimento.jogoAbriu(d);
  return d;
}
