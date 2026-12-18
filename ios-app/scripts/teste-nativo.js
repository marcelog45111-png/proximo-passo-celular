// So na compilacao do simulador (scripts/simulador.sh). Confere a ponte com o nativo e liga um descanso de
// 90 s para a Atividade ao Vivo aparecer. Escreve no console; o roteiro le "[pp-teste]".
setTimeout(async () => {
  const log = (t, v) => console.log(`[pp-teste] ${t} ${v === undefined ? '' : JSON.stringify(v)}`);
  try {
    const P = window.Capacitor?.Plugins?.PPNativo;
    log('ponte', { nativo: window.Capacitor?.isNativePlatform?.() ?? false, plugin: Boolean(P), seguro: window.isSecureContext, subtle: Boolean(window.crypto?.subtle), origem: location.origin });
    if (!P) throw new Error('sem o plugin PPNativo');
    const chave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: new Uint8Array(12) }, chave, new TextEncoder().encode('ok'));
    log('cifra', { bytes: cifrado.byteLength });
    localStorage.setItem('pp-teste', '1');
    log('armazenamento', { volta: localStorage.getItem('pp-teste') });
    await P.toque({ tipo: 'sucesso' });
    log('toque ok');
    const r = await P.descanso({ fim: Date.now() + 90000, total: 90000, pausadoResta: null, rotulo: 'Descanso', texto: 'Supino reto · série 2' });
    log('descanso', r);
    log('situacao', await P.situacao());
    log('fim ok');
    for (const s of [6, 16]) {
      await new Promise((r) => setTimeout(r, s * 1000 - (s === 16 ? 6000 : 0)));
      const raiz = document.querySelector('#app');
      const primeiro = raiz?.firstElementChild;
      log(`tela ${s}s`, {
        texto: document.body.innerText.replace(/\s+/g, ' ').slice(0, 90),
        filhos: raiz?.children.length ?? 0,
        opacidade: primeiro ? getComputedStyle(primeiro).opacity : null,
        visivel: document.visibilityState,
        gsap: Boolean(window.gsap),
        tweens: window.gsap?.globalTimeline?.getChildren?.(true, true, false).filter((x) => x.isActive()).length ?? null,
        tamanho: `${innerWidth}x${innerHeight}`,
      });
    }
  } catch (e) {
    log('erro', String(e?.message ?? e));
  }
}, 4000);
