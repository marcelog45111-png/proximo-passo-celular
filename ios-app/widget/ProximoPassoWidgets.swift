import ActivityKit
import SwiftUI
import WidgetKit

// A extensao de widgets do app. Por enquanto so a Atividade ao Vivo do descanso
// (tela bloqueada e Dynamic Island); widgets da Tela de Inicio entram aqui depois.

@main
struct ProximoPassoWidgets: WidgetBundle {
    var body: some Widget {
        DescansoAoVivo()
    }
}

private let verde = Color(red: 0.19, green: 0.82, blue: 0.35)
private let laranja = Color(red: 1.0, green: 0.62, blue: 0.04)

private func relogio(_ segundos: Double) -> String {
    let s = max(0, Int(segundos.rounded(.up)))
    return String(format: "%d:%02d", s / 60, s % 60)
}

/// O tempo que falta: anda sozinho enquanto corre, parado quando pausado, "0:00" no fim.
private struct Tempo: View {
    let estado: DescansoAtributos.ContentState
    let acabou: Bool

    var body: some View {
        if acabou {
            Text("0:00")
        } else if let resta = estado.pausadoResta {
            Text(relogio(resta))
        } else {
            Text(timerInterval: estado.fim.addingTimeInterval(-estado.total)...estado.fim, countsDown: true)
        }
    }
}

/// A barra que esvazia junto com o relogio.
private struct Barra: View {
    let estado: DescansoAtributos.ContentState
    let acabou: Bool

    var body: some View {
        if acabou {
            ProgressView(value: 0, total: 1).tint(laranja)
        } else if let resta = estado.pausadoResta {
            ProgressView(value: min(resta, estado.total), total: estado.total).tint(laranja)
        } else {
            ProgressView(timerInterval: estado.fim.addingTimeInterval(-estado.total)...estado.fim, countsDown: true) {
                EmptyView()
            } currentValueLabel: {
                EmptyView()
            }
            .tint(verde)
        }
    }
}

private func titulo(_ estado: DescansoAtributos.ContentState, acabou: Bool) -> String {
    if acabou { return "Descanso acabou" }
    if estado.pausadoResta != nil { return "Pausado" }
    return estado.rotulo
}

struct DescansoAoVivo: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: DescansoAtributos.self) { contexto in
            // Tela bloqueada (e o banner nos iPhones sem Dynamic Island).
            let acabou = contexto.isStale || (contexto.state.pausadoResta == nil && contexto.state.fim <= Date())
            VStack(alignment: .leading, spacing: 10) {
                HStack(alignment: .firstTextBaseline) {
                    Label(titulo(contexto.state, acabou: acabou), systemImage: acabou ? "bell.fill" : "timer")
                        .font(.headline)
                        .foregroundStyle(acabou ? laranja : verde)
                    Spacer()
                    Tempo(estado: contexto.state, acabou: acabou)
                        .font(.system(size: 34, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .multilineTextAlignment(.trailing)
                        .foregroundStyle(.white)
                }
                Barra(estado: contexto.state, acabou: acabou)
                Text(acabou ? "Hora da próxima série." : (contexto.state.texto.isEmpty ? "Respire. A próxima série começa no fim." : contexto.state.texto))
                    .font(.subheadline)
                    .foregroundStyle(.white.opacity(0.7))
                    .lineLimit(1)
            }
            .padding(16)
            .activityBackgroundTint(Color.black.opacity(0.82))
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { contexto in
            let acabou = contexto.isStale || (contexto.state.pausadoResta == nil && contexto.state.fim <= Date())
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(titulo(contexto.state, acabou: acabou), systemImage: acabou ? "bell.fill" : "timer")
                        .font(.headline)
                        .foregroundStyle(acabou ? laranja : verde)
                        .lineLimit(1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Tempo(estado: contexto.state, acabou: acabou)
                        .font(.system(size: 28, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .multilineTextAlignment(.trailing)
                        .frame(maxWidth: 110)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 6) {
                        Barra(estado: contexto.state, acabou: acabou)
                        if !contexto.state.texto.isEmpty {
                            Text(contexto.state.texto).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                        }
                    }
                }
            } compactLeading: {
                Image(systemName: acabou ? "bell.fill" : "timer")
                    .foregroundStyle(acabou ? laranja : verde)
            } compactTrailing: {
                Tempo(estado: contexto.state, acabou: acabou)
                    .monospacedDigit()
                    .multilineTextAlignment(.trailing)
                    .frame(width: 44)
                    .foregroundStyle(acabou ? laranja : verde)
            } minimal: {
                Image(systemName: acabou ? "bell.fill" : "timer")
                    .foregroundStyle(acabou ? laranja : verde)
            }
            .keylineTint(verde)
        }
    }
}
