// Nomes de exercicios para sugerir enquanto a pessoa digita (17/12/2026, "ao colocar o nome dos exercicios
// fossem salvos ... ja deixar pre-colocado caso o usuario digite e tenha na lista; caso nao tenha, ele
// adiciona na lista"). A lista base e o jeito que academia brasileira fala (com os nomes que ficam em
// ingles mesmo: crossover, pulldown, stiff, hack...). Os da pessoa (configuracao exerciciosSalvos, que
// sincroniza) e os que ja estao no plano dela vem primeiro. Puro, sem DOM: testado em test/celular.

const BASE = `
Supino reto com barra; Supino reto com halteres; Supino reto na máquina; Supino reto no Smith
Supino inclinado com barra; Supino inclinado com halteres; Supino inclinado na máquina; Supino inclinado no Smith
Supino declinado com barra; Supino declinado com halteres; Supino declinado na máquina
Supino articulado; Supino articulado inclinado; Supino fechado; Supino pegada fechada com halteres
Supino com pegada invertida; Supino unilateral com halter
Crucifixo reto com halteres; Crucifixo inclinado com halteres; Crucifixo declinado; Crucifixo na máquina
Crucifixo no cabo; Crucifixo inclinado no cabo; Peck deck; Voador; Fly na máquina
Crossover; Crossover polia alta; Crossover polia baixa; Crossover polia média
Pullover com halter; Pullover na polia; Pullover na máquina
Flexão de braço; Flexão de braço inclinada; Flexão de braço declinada; Flexão diamante; Flexão com joelhos
Paralelas; Mergulho nas paralelas; Mergulho no banco; Paralela assistida
Chest press; Press de peito na máquina; Svend press

Puxada frontal; Puxada aberta; Puxada fechada; Puxada triângulo; Puxada supinada; Puxada neutra
Puxada por trás; Puxada unilateral; Puxada alta articulada; Puxada com corda
Pulldown; Pulldown com corda; Pulldown braço estendido
Barra fixa; Barra fixa pronada; Barra fixa supinada; Barra fixa neutra; Barra fixa assistida
Remada curvada com barra; Remada curvada supinada; Remada curvada com halteres; Remada Pendlay
Remada unilateral com halter; Serrote; Remada cavalinho; Remada T; Remada T-bar
Remada baixa; Remada baixa triângulo; Remada baixa aberta; Remada sentada na máquina; Remada articulada
Remada alta; Remada alta com barra; Remada alta na polia; Remada invertida; Remada no Smith
Remada máquina unilateral; Remada na polia unilateral; Remada seal; Remada no banco inclinado
Levantamento terra; Terra convencional; Terra sumô; Terra romeno; Terra com trap bar; Rack pull
Hiperextensão lombar; Extensão lombar; Banco romano; Good morning; Bom dia

Desenvolvimento com barra; Desenvolvimento com halteres; Desenvolvimento na máquina; Desenvolvimento no Smith
Desenvolvimento Arnold; Desenvolvimento militar; Desenvolvimento por trás; Desenvolvimento sentado
Elevação lateral com halteres; Elevação lateral na polia; Elevação lateral na máquina; Elevação lateral sentado
Elevação lateral unilateral; Elevação lateral inclinada; Elevação lateral 45°
Elevação frontal com halteres; Elevação frontal com barra; Elevação frontal na polia; Elevação frontal com anilha
Crucifixo invertido; Crucifixo invertido com halteres; Crucifixo invertido na máquina; Crucifixo invertido no cabo
Voador invertido; Peck deck invertido; Face pull; Posterior de ombro na polia; Remada alta aberta
Encolhimento com barra; Encolhimento com halteres; Encolhimento na máquina; Encolhimento no Smith

Rosca direta com barra; Rosca direta barra W; Rosca direta com halteres; Rosca direta na polia
Rosca alternada; Rosca alternada sentado; Rosca simultânea; Rosca martelo; Rosca martelo na corda
Rosca martelo cruzada; Rosca concentrada; Rosca Scott; Rosca Scott com barra W; Rosca Scott unilateral
Rosca Scott na máquina; Rosca inclinada com halteres; Rosca spider; Rosca 21; Rosca inversa
Rosca no cabo unilateral; Rosca bayesiana; Rosca na máquina; Rosca Zottman; Rosca drag
Rosca de punho; Rosca de punho invertida; Flexão de punho; Extensão de punho; Rolo de punho

Tríceps pulley; Tríceps pulley com barra; Tríceps pulley com corda; Tríceps pulley com barra V
Tríceps pulley invertido; Tríceps pulley unilateral; Tríceps corda; Tríceps testa; Tríceps testa com barra W
Tríceps testa com halteres; Tríceps testa na polia; Tríceps francês; Tríceps francês com halter
Tríceps francês unilateral; Tríceps francês na polia; Tríceps coice; Tríceps coice na polia
Tríceps máquina; Tríceps mergulho; Tríceps banco; Extensão de tríceps acima da cabeça
Extensão de tríceps na polia alta; Supino fechado para tríceps; JM press

Agachamento livre; Agachamento com barra; Agachamento frontal; Agachamento no Smith; Agachamento sumô
Agachamento búlgaro; Agachamento goblet; Agachamento hack; Hack squat; Hack machine; Agachamento na máquina
Agachamento pêndulo; Agachamento sissy; Agachamento com halteres; Agachamento belt squat; Agachamento box
Agachamento afundo; Afundo; Afundo com halteres; Afundo no Smith; Afundo caminhando; Passada
Avanço; Recuo; Subida no banco; Step up
Leg press 45°; Leg press horizontal; Leg press vertical; Leg press unilateral
Cadeira extensora; Extensora; Extensora unilateral
Mesa flexora; Flexora deitada; Cadeira flexora; Flexora sentada; Flexora em pé; Flexora unilateral
Stiff; Stiff com barra; Stiff com halteres; Stiff unilateral; Nordic curl; Flexão nórdica
Cadeira adutora; Adutora; Cadeira abdutora; Abdutora; Abdução de quadril na polia; Adução na polia
Elevação pélvica; Hip thrust; Hip thrust na máquina; Ponte de glúteo; Glúteo na polia; Coice na polia
Glúteo quatro apoios; Glúteo na máquina; Extensão de quadril; Abdução de quadril deitado
Panturrilha em pé; Panturrilha sentado; Panturrilha no leg press; Panturrilha no Smith
Panturrilha unilateral; Panturrilha na máquina; Gêmeos em pé; Gêmeos sentado; Tibial anterior

Abdominal crunch; Abdominal supra; Abdominal infra; Abdominal na polia; Abdominal na máquina
Abdominal oblíquo; Abdominal bicicleta; Abdominal remador; Abdominal canivete; Abdominal declinado
Elevação de pernas; Elevação de pernas na barra; Elevação de pernas na paralela; Elevação de joelhos
Prancha; Prancha lateral; Roda abdominal; Abdominal com roda; Russian twist; Pallof press
Abdominal tesoura; Dead bug; Hollow hold; Lenhador na polia; Abdominal V-up

Clean; Power clean; Hang clean; Snatch; Arranco; Arremesso; Clean and jerk; Thruster
Kettlebell swing; Swing com kettlebell; Turkish get-up; Farmer walk; Caminhada do fazendeiro
Burpee; Polichinelo; Salto na caixa; Box jump; Corda naval; Battle rope; Pular corda
Esteira; Bicicleta ergométrica; Elíptico; Transport; Escada; Remo ergômetro; Corrida; Caminhada
`;

export const NOMES_EXERCICIOS = Object.freeze([...new Set(BASE.split(/[;\n]/).map((n) => n.trim()).filter(Boolean))]);

export const chaveDoNome = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9°]+/g, ' ').trim();

const MAX_SALVOS = 400;

/** Os nomes guardados da pessoa (configuracao exerciciosSalvos, JSON de uma lista de textos). */
export function lerNomesSalvos(texto) {
  let lista;
  try { lista = typeof texto === 'string' ? JSON.parse(texto) : texto; } catch { return []; }
  if (!Array.isArray(lista)) return [];
  const vistos = new Set();
  const saida = [];
  for (const n of lista) {
    const nome = typeof n === 'string' ? n.trim().replace(/\s+/g, ' ').slice(0, 80) : '';
    const k = chaveDoNome(nome);
    if (!k || vistos.has(k)) continue;
    vistos.add(k);
    saida.push(nome);
  }
  return saida;
}

/**
 * Guarda os nomes novos no comeco da lista. Nome que ja esta na lista base nao precisa ser guardado
 * (a base sempre aparece); o mesmo nome com outra grafia troca o antigo pela forma nova.
 */
export function guardarNomes(salvos, novos) {
  const base = new Set(NOMES_EXERCICIOS.map(chaveDoNome));
  const entram = lerNomesSalvos(novos).filter((n) => !base.has(chaveDoNome(n)));
  if (entram.length === 0) return lerNomesSalvos(salvos);
  const chaves = new Set(entram.map(chaveDoNome));
  return [...entram, ...lerNomesSalvos(salvos).filter((n) => !chaves.has(chaveDoNome(n)))].slice(0, MAX_SALVOS);
}

export function tirarNome(salvos, nome) {
  const k = chaveDoNome(nome);
  return lerNomesSalvos(salvos).filter((n) => chaveDoNome(n) !== k);
}

/** Os nomes que aparecem no plano e nas sessoes (sempre contam como da pessoa, mesmo sem ter salvo). */
export function nomesDoPlano(plano) {
  return (plano?.dias ?? []).flatMap((d) => (d.exercicios ?? []).map((e) => e.nome)).filter((n) => typeof n === 'string' && n.trim());
}

/**
 * Ate `limite` sugestoes para o texto digitado. Cada palavra digitada precisa comecar alguma palavra do
 * nome ("sup incl" acha "Supino inclinado"); nome que comeca pelo texto vem antes, os da pessoa antes
 * dos da base, o mais curto antes. O nome identico ao digitado nao aparece (ja esta escrito).
 * Cada sugestao: { nome, seu } (seu = salvo pela pessoa ou do plano dela).
 */
export function sugerirNomes(texto, { salvos = [], doPlano = [], limite = 6 } = {}) {
  const digitado = chaveDoNome(texto);
  if (digitado === '') return [];
  const termos = digitado.split(' ');
  const candidatos = [];
  const vistos = new Set();
  const somar = (lista, seu) => {
    for (const nome of lista) {
      const k = chaveDoNome(nome);
      if (!k || vistos.has(k)) continue;
      vistos.add(k);
      candidatos.push({ nome: nome.trim(), seu, k });
    }
  };
  somar(lerNomesSalvos(doPlano), true);
  somar(lerNomesSalvos(salvos), true);
  somar(NOMES_EXERCICIOS, false);
  const achados = [];
  for (const c of candidatos) {
    if (c.k === digitado) continue;
    const palavras = c.k.split(' ');
    if (!termos.every((t) => palavras.some((p) => p.startsWith(t)))) continue;
    const comeca = c.k.startsWith(digitado) ? 0 : palavras[0].startsWith(termos[0]) ? 1 : 2;
    achados.push({ ...c, nota: comeca * 10 + (c.seu ? 0 : 1) });
  }
  achados.sort((a, b) => a.nota - b.nota || a.k.length - b.k.length || a.k.localeCompare(b.k));
  return achados.slice(0, limite).map(({ nome, seu }) => ({ nome, seu }));
}

/** O nome escrito ja existe (na base, salvo ou no plano)? Devolve a forma guardada, para a tela avisar. */
export function nomeConhecido(texto, { salvos = [], doPlano = [] } = {}) {
  const k = chaveDoNome(texto);
  if (!k) return null;
  return [...lerNomesSalvos(doPlano), ...lerNomesSalvos(salvos), ...NOMES_EXERCICIOS].find((n) => chaveDoNome(n) === k) ?? null;
}
