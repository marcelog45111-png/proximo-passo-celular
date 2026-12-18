import ActivityKit
import Capacitor
import Foundation
import HealthKit
import UIKit
import UserNotifications

/// O plugin unico do app (js/nativo.js e o outro lado). Cada metodo faz uma coisa de verdade
/// ou devolve um erro dizendo por que nao fez: a tela nunca finge.
@objc(PPNativo)
public class PPNativo: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PPNativo"
    public let jsName = "PPNativo"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "toque", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "descanso", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "fimDoDescanso", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cardioDoSaude", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "situacao", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pedirPermissoes", returnType: CAPPluginReturnPromise),
    ]

    private let saude = HKHealthStore()
    private static let idDoAviso = "pp-descanso-fim"

    // MARK: Vibracao

    @objc func toque(_ call: CAPPluginCall) {
        let tipo = call.getString("tipo") ?? "leve"
        DispatchQueue.main.async {
            switch tipo {
            case "sucesso": UINotificationFeedbackGenerator().notificationOccurred(.success)
            case "aviso": UINotificationFeedbackGenerator().notificationOccurred(.warning)
            case "erro": UINotificationFeedbackGenerator().notificationOccurred(.error)
            case "medio": UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            case "forte": UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
            default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
            }
            call.resolve()
        }
    }

    // MARK: Descanso (aviso local + Atividade ao Vivo)

    @objc func descanso(_ call: CAPPluginCall) {
        guard let fimMs = call.getDouble("fim"), let totalMs = call.getDouble("total"), totalMs > 0 else {
            call.reject("O descanso veio sem fim ou sem duração.")
            return
        }
        let estado = DescansoAtributos.ContentState(
            fim: Date(timeIntervalSince1970: fimMs / 1000),
            total: totalMs / 1000,
            pausadoResta: call.getDouble("pausadoResta").map { max(0, $0 / 1000) },
            rotulo: call.getString("rotulo") ?? "Descanso",
            texto: call.getString("texto") ?? ""
        )
        agendarAviso(estado)
        Task { @MainActor in
            let erro = await self.mostrarAtividade(estado)
            call.resolve(erro == nil ? ["atividade": true] : ["atividade": false, "motivo": erro!])
        }
    }

    @objc func fimDoDescanso(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.idDoAviso])
        Task { @MainActor in
            for atividade in Activity<DescansoAtributos>.activities {
                await atividade.end(nil, dismissalPolicy: .immediate)
            }
            call.resolve()
        }
    }

    /// O aviso do fim do descanso: toca mesmo com o app fechado ou o iPhone bloqueado.
    /// Pausado = nenhum aviso (o tempo parou). Na primeira vez, pede a permissao.
    private func agendarAviso(_ estado: DescansoAtributos.ContentState) {
        let centro = UNUserNotificationCenter.current()
        centro.removePendingNotificationRequests(withIdentifiers: [Self.idDoAviso])
        guard estado.pausadoResta == nil else { return }
        let falta = estado.fim.timeIntervalSinceNow
        guard falta > 1 else { return }

        let agendar = {
            let conteudo = UNMutableNotificationContent()
            conteudo.title = estado.rotulo == "Descanso" ? "Descanso acabou" : "\(estado.rotulo): acabou"
            conteudo.body = estado.texto.isEmpty ? "Hora da próxima série." : estado.texto
            conteudo.sound = .default
            conteudo.interruptionLevel = .active
            let gatilho = UNTimeIntervalNotificationTrigger(timeInterval: falta, repeats: false)
            centro.add(UNNotificationRequest(identifier: Self.idDoAviso, content: conteudo, trigger: gatilho))
        }
        centro.getNotificationSettings { ajustes in
            switch ajustes.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                agendar()
            case .notDetermined:
                centro.requestAuthorization(options: [.alert, .sound]) { liberou, _ in
                    if liberou { agendar() }
                }
            default:
                break
            }
        }
    }

    /// Comeca a atividade ou troca a que ja esta na tela. Devolve o motivo quando nao deu.
    @MainActor
    private func mostrarAtividade(_ estado: DescansoAtributos.ContentState) async -> String? {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            return "Atividades ao Vivo desligadas (Ajustes do iPhone > Próximo Passo)."
        }
        // Correndo: fica "velha" no fim, e a tela mostra "Acabou". Pausada: vale ate mexer de novo.
        let velhaEm = estado.pausadoResta == nil ? estado.fim : Date().addingTimeInterval(8 * 3600)
        let conteudo = ActivityContent(state: estado, staleDate: velhaEm)
        let abertas = Activity<DescansoAtributos>.activities
        if let atual = abertas.first {
            await atual.update(conteudo)
            for sobra in abertas.dropFirst() {
                await sobra.end(nil, dismissalPolicy: .immediate)
            }
            return nil
        }
        do {
            _ = try Activity.request(attributes: DescansoAtributos(nome: "Descanso"), content: conteudo, pushType: nil)
            return nil
        } catch {
            return error.localizedDescription
        }
    }

    // MARK: Apple Saude (o que o Apple Watch gravou)

    @objc func cardioDoSaude(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.resolve(["erro": "O app Saúde não existe neste aparelho."])
            return
        }
        guard let texto = call.getString("dia"), let inicio = Self.inicioDoDia(texto) else {
            call.resolve(["erro": "Dia inválido."])
            return
        }
        let fim = Calendar.current.date(byAdding: .day, value: 1, to: inicio)!
        saude.requestAuthorization(toShare: [], read: Self.tiposLidos) { _, erro in
            if let erro {
                call.resolve(["erro": erro.localizedDescription])
                return
            }
            let filtro = HKQuery.predicateForSamples(withStart: inicio, end: fim, options: .strictStartDate)
            let ordem = [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]
            let busca = HKSampleQuery(sampleType: .workoutType(), predicate: filtro, limit: 50, sortDescriptors: ordem) { _, amostras, erro in
                if let erro {
                    call.resolve(["erro": erro.localizedDescription])
                    return
                }
                let energia = HKQuantityType(.activeEnergyBurned)
                let treinos: [[String: Any]] = (amostras as? [HKWorkout] ?? []).map { treino in
                    let kcal = treino.statistics(for: energia)?.sumQuantity()?.doubleValue(for: .kilocalorie()) ?? 0
                    return [
                        "tipo": Self.nomeDoTipo(treino.workoutActivityType),
                        "minutos": (treino.duration / 60 * 10).rounded() / 10,
                        "kcal": kcal.rounded(),
                        "inicio": ISO8601DateFormatter().string(from: treino.startDate),
                    ]
                }
                call.resolve(["treinos": treinos])
            }
            self.saude.execute(busca)
        }
    }

    private static let tiposLidos: Set<HKObjectType> = [HKObjectType.workoutType(), HKQuantityType(.activeEnergyBurned)]

    private static func inicioDoDia(_ texto: String) -> Date? {
        let formato = DateFormatter()
        formato.calendar = Calendar(identifier: .gregorian)
        formato.locale = Locale(identifier: "en_US_POSIX")
        formato.timeZone = .current
        formato.dateFormat = "yyyy-MM-dd"
        return formato.date(from: texto).map { Calendar.current.startOfDay(for: $0) }
    }

    private static func nomeDoTipo(_ tipo: HKWorkoutActivityType) -> String {
        switch tipo {
        case .running: return "corrida"
        case .walking, .hiking: return "caminhada"
        case .cycling: return "bicicleta"
        case .elliptical: return "eliptico"
        case .stairClimbing, .stairs, .stepTraining: return "escada"
        case .traditionalStrengthTraining, .functionalStrengthTraining, .coreTraining: return "forca"
        default: return "outro"
        }
    }

    // MARK: O que esta ligado de verdade

    @objc func situacao(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { ajustes in
            let avisos: String
            switch ajustes.authorizationStatus {
            case .authorized, .provisional, .ephemeral: avisos = "liberado"
            case .denied: avisos = "negado"
            default: avisos = "naoPedido"
            }
            let aoVivo = ActivityAuthorizationInfo().areActivitiesEnabled
            guard HKHealthStore.isHealthDataAvailable() else {
                call.resolve(["avisos": avisos, "atividadeAoVivo": aoVivo, "saude": "indisponivel"])
                return
            }
            // Sem a permissao do Saude na assinatura do app, o proprio HealthKit responde com erro.
            self.saude.getRequestStatusForAuthorization(toShare: [], read: Self.tiposLidos) { _, erro in
                call.resolve([
                    "avisos": avisos,
                    "atividadeAoVivo": aoVivo,
                    "saude": erro == nil ? "disponivel" : "semPermissao",
                    "saudeErro": erro?.localizedDescription ?? NSNull(),
                ])
            }
        }
    }

    @objc func pedirPermissoes(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { avisos, _ in
            guard HKHealthStore.isHealthDataAvailable() else {
                call.resolve(["avisos": avisos, "saude": false])
                return
            }
            self.saude.requestAuthorization(toShare: [], read: Self.tiposLidos) { _, erro in
                call.resolve(["avisos": avisos, "saude": erro == nil, "saudeErro": erro?.localizedDescription ?? NSNull()])
            }
        }
    }
}
