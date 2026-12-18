// A ponte com o app nativo do iPhone (18/12/2026). O mesmo codigo roda no Safari (PWA) e dentro do app
// instalado (Capacitor). No PWA nada aqui faz efeito: toda funcao devolve sem erro e `ehNativo()` e falso.
// No app, tudo passa por um plugin so, o PPNativo (ios-app/nativo/PPNativo.swift), que o
// PPBridgeViewController registra antes da pagina carregar.
//
// O que existe do outro lado (e so isso, de proposito):
// - toque(tipo): vibracao do Taptic Engine (leve, medio, forte, sucesso, aviso, erro).
// - descanso(estado | null): Atividade ao Vivo (tela bloqueada e Dynamic Island) + aviso local no fim do
//   descanso, que toca mesmo com o app fechado. null encerra os dois.
// - cardioDoSaude(dia): os treinos que o Apple Watch gravou no app Saude naquele dia.
// - situacao(): o que esta ligado de verdade (permissoes), para a tela nunca fingir.

const plugin = () => globalThis.Capacitor?.Plugins?.PPNativo ?? null;

/** Dentro do app instalado (e nao no Safari)? */
export function ehNativo() {
  return Boolean(globalThis.Capacitor?.isNativePlatform?.() && plugin());
}

async function chamar(metodo, dados = {}) {
  const p = plugin();
  if (!p || typeof p[metodo] !== 'function') return null;
  try {
    return await p[metodo](dados);
  } catch (erro) {
    console.warn(`[pp-nativo] ${metodo}: ${erro?.message ?? erro}`);
    return { erro: String(erro?.message ?? erro) };
  }
}

const TIPOS_DE_TOQUE = new Set(['leve', 'medio', 'forte', 'sucesso', 'aviso', 'erro']);
/** Vibracao curta. No PWA nao faz nada (o iPhone nao tem navigator.vibrate). */
export function toque(tipo = 'leve') {
  if (!ehNativo()) return;
  chamar('toque', { tipo: TIPOS_DE_TOQUE.has(tipo) ? tipo : 'leve' });
}

/**
 * O descanso entre series, espelhado fora do app. `estado` e o mesmo que a ilha guarda:
 * { fim (ms), total (ms), pausadoResta (ms | null), rotulo, texto }. null = acabou ou foi pulado.
 * Chamado a cada mudanca (comecar, pausar, +15, -15); o nativo troca o que estiver valendo.
 */
export function descanso(estado) {
  if (!ehNativo()) return;
  if (!estado) { chamar('fimDoDescanso'); return; }
  chamar('descanso', {
    fim: Math.round(estado.fim),
    total: Math.round(estado.total),
    pausadoResta: typeof estado.pausadoResta === 'number' ? Math.round(estado.pausadoResta) : null,
    rotulo: String(estado.rotulo || 'Descanso').slice(0, 40),
    texto: String(estado.texto || '').slice(0, 80),
  });
}

/**
 * Os treinos que o app Saude tem no dia (AAAA-MM-DD), gravados pelo Apple Watch ou por outro app.
 * Devolve { treinos: [{ tipo, minutos, kcal, inicio }] } ou { erro }. No PWA, null.
 */
export async function cardioDoSaude(dia) {
  if (!ehNativo()) return null;
  return chamar('cardioDoSaude', { dia });
}

/** { avisos, atividadeAoVivo, saude } com o que o iPhone liberou de verdade. No PWA, null. */
export async function situacao() {
  if (!ehNativo()) return null;
  return chamar('situacao');
}

/** Pede as permissoes (avisos e Saude) de uma vez, a partir de um toque. */
export async function pedirPermissoes() {
  if (!ehNativo()) return null;
  return chamar('pedirPermissoes');
}
