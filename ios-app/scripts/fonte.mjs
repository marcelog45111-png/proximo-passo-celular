// A "fonte" do SideStore (formato das fontes do AltStore): um JSON com o app e a versao nova. O SideStore
// le este endereco, mostra a atualizacao e baixa o .ipa do lancamento no GitHub.
//   node ios-app/scripts/fonte.mjs <versao> <build> <tamanho-do-ipa> <url-do-ipa> <url-do-icone> > sidestore.json
const [versao, build, tamanho, ipa, icone] = process.argv.slice(2);
const descricao = 'Treino, dieta e o Garry, ligados ao app do computador. Com o descanso na Dynamic Island, aviso do fim do descanso com o app fechado, vibração e o cardio do Apple Watch pelo Saúde.';
const fonte = {
  name: 'Próximo Passo',
  identifier: 'io.github.marcelog45111.proximopasso.fonte',
  subtitle: 'O app do iPhone do Próximo Passo',
  description: descricao,
  iconURL: icone,
  tintColor: '#30d158',
  apps: [{
    name: 'Próximo Passo',
    bundleIdentifier: 'io.github.marcelog45111.proximopasso',
    developerName: 'Próximo Passo',
    subtitle: 'Treino e dieta',
    localizedDescription: descricao,
    iconURL: icone,
    tintColor: '#30d158',
    category: 'lifestyle',
    screenshots: [],
    versions: [{
      version: versao,
      buildVersion: String(build),
      date: new Date().toISOString().slice(0, 10),
      localizedDescription: `Versão ${versao}.`,
      downloadURL: ipa,
      size: Number(tamanho),
      minOSVersion: '16.2',
    }],
    appPermissions: {
      entitlements: ['com.apple.developer.healthkit'],
      privacy: {
        NSHealthShareUsageDescription: 'Lê os treinos que o Apple Watch grava no Saúde (tempo e calorias) para preencher o cardio.',
      },
    },
  }],
  news: [],
};
process.stdout.write(`${JSON.stringify(fonte, null, 2)}\n`);
