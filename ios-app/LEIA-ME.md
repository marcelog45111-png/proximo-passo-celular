# O app do iPhone (Capacitor + GitHub Actions + SideStore)

O mesmo app do PWA, empacotado como app de verdade, com recursos que o Safari não dá.
Custo: zero. O PWA continua funcionando igual, em paralelo.

## Como funciona

1. **Código**: o app web (pasta raiz) não muda. `js/nativo.js` é a ponte: no Safari ela não faz nada; dentro do
   app ela chama o plugin `PPNativo` (Swift, em `nativo/`).
2. **Compilação**: a cada push no `main`, o GitHub Actions (`.github/workflows/ios.yml`) roda num Mac
   (grátis em repositório público): o Capacitor cria o projeto, o XcodeGen gera o Xcode com o app e a
   extensão de widgets (`project.yml`), o app é testado no simulador do iPhone e sai um `.ipa` sem assinatura.
3. **Lançamento**: o `.ipa` e a fonte do SideStore (`sidestore.json`) vão para os Releases do repositório.
   Endereço fixo da fonte: `https://github.com/marcelog45111-png/proximo-passo-celular/releases/latest/download/sidestore.json`
4. **Instalação**: o SideStore assina o `.ipa` no próprio iPhone com uma conta Apple gratuita e renova a cada
   7 dias sem computador (pelo LocalDevVPN).

Nenhum segredo, chave ou dado pessoal entra no repositório nem no `.ipa`: o login e o código de recuperação
são digitados no iPhone e ficam só nele, como no PWA.

## Viabilidade de cada recurso (conta Apple gratuita + SideStore)

Fonte das permissões: tabela oficial da Apple "Supported capabilities (iOS)", coluna "Apple Developer"
(conta gratuita), conferida em 18/12/2026: App Groups, Background Modes, HealthKit e Keychain Sharing = sim;
Push Notifications, Time Sensitive Notifications e Siri = não.

| Recurso | Funciona de graça? | Nesta versão |
|---|---|---|
| Descanso na Dynamic Island | Sim. Atividade ao Vivo atualizada pelo próprio app, sem push. O relógio anda sozinho. Dynamic Island só existe do iPhone 14 Pro em diante; nos outros aparece na tela bloqueada. | Feito |
| Atividade ao Vivo na tela bloqueada | Sim, mesma extensão. | Feito |
| Aviso com o app fechado | Sim para aviso **local** (agendado no iPhone). Push vindo de servidor: não (conta paga). Aviso "urgente" (Time Sensitive): não, então ele respeita o Foco/Não Perturbe. | Feito: fim do descanso |
| Vibração | Sim, sem permissão. | Feito: começar e parar série, Feito, fim do descanso |
| Apple Saúde / Apple Watch | HealthKit está liberado na conta grátis. **Não confirmado** se o SideStore mantém essa permissão ao assinar: o app mostra em Ajustes se o Saúde respondeu. App próprio no relógio: não feito (outro alvo, mais um App ID). | Feito: "Trazer do Apple Saúde" no cardio |
| Widgets da Tela de Início e bloqueada | WidgetKit sim; para o widget ler os dados do app precisa de App Groups (liberado na conta grátis, comportamento no SideStore não confirmado). | Não feito ainda. A extensão já existe |
| Funcionar sem internet | Sim: os arquivos do app vão dentro do `.ipa`. Os dados ficam no app; sincroniza quando a rede volta. | Feito |
| Sincronizar com o computador | Sim: o mesmo código e a mesma cifra do PWA. O app instalado tem armazenamento próprio, separado do Safari: entra-se uma vez com e-mail, senha e código. | Feito |
| Animações e gestos de app nativo | O desenho e as animações atuais continuam (é a mesma página). Gestos do sistema (voltar arrastando etc.) exigiriam reescrever telas em SwiftUI: fora do escopo. Ganhos: sem barra do Safari, vibração, ícone e abertura próprios. | Parcial |

Limites da conta gratuita (SideStore): **3 apps ao mesmo tempo, contando o próprio SideStore**, e **10 App IDs
por semana**. Este app usa 2 App IDs (o app e a extensão de widgets). Cada app vale 7 dias e precisa ser
renovado (o SideStore faz isso no iPhone, com o LocalDevVPN ligado).

Sideloadly × SideStore: o Sideloadly renova só com o computador ligado na mesma rede; o SideStore renova no
próprio iPhone. Por isso o escolhido é o **SideStore**.

## O que só dá para fazer no iPhone (uma vez)

O SideStore precisa de um computador **uma única vez**, com o iPhone no cabo:

1. No Windows: instalar o **iTunes** (ou o app Apple Devices) pela Microsoft Store e o **iloader**
   (instalador oficial do SideStore, https://docs.sidestore.io → Installation).
2. Ligar o iPhone no cabo, desbloquear e tocar em **Confiar**.
3. No iloader: entrar com uma conta Apple (de preferência uma conta secundária, gratuita), instalar o
   **SideStore** e colocar o **pairing file** (Manage Pairing File → Place).

Depois, só no iPhone:

4. **Ajustes > Privacidade e Segurança > Modo de Desenvolvedor**: ligar (o iPhone reinicia).
5. **Ajustes > Geral > VPN e Gerenciamento de Dispositivo**: confiar no perfil da sua conta Apple.
6. Instalar o **LocalDevVPN** pela App Store e ligar quando o SideStore pedir.
7. No SideStore: **Sources > +** e colar o endereço da fonte (acima). Instalar o **Próximo Passo**.
8. Abrir o Próximo Passo, entrar com o e-mail e a senha e digitar o código de recuperação (está em Ajustes no
   PWA ou no app do computador).
9. No app: **Ajustes > App do iPhone > Ligar avisos e Apple Saúde**. Permitir avisos, Atividades ao Vivo e
   a leitura de Treinos no Saúde.
10. A cada 7 dias: abrir o SideStore e tocar em **Refresh All** (com o LocalDevVPN ligado), ou deixar o
    SideStore renovar sozinho. Versão nova do app aparece no SideStore como atualização.

## Para mexer

- Recurso nativo novo = um método em `nativo/PPNativo.swift` + uma função em `js/nativo.js` que não faz
  nada fora do app.
- Não dá para compilar no Windows: o teste é o Actions (o passo "Provar no simulador" guarda fotos e o
  registro em `prova-simulador`).
