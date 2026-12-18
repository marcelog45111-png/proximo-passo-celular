import ActivityKit
import Foundation

/// O descanso entre series como Atividade ao Vivo (tela bloqueada e Dynamic Island).
/// Este arquivo entra nos dois alvos: no app (que comeca e muda a atividade) e na extensao
/// de widgets (que desenha). O relogio anda sozinho no iPhone, sem o app acordado:
/// basta saber quando o descanso acaba.
struct DescansoAtributos: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        /// Quando o descanso acaba (se estiver correndo).
        var fim: Date
        /// O descanso inteiro, em segundos (para a barra).
        var total: Double
        /// Pausado: quantos segundos faltavam quando parou. nil = correndo.
        var pausadoResta: Double?
        /// "Descanso", "Troca de carga", "Respire"...
        var rotulo: String
        /// O que vem depois, se o app mandou ("Supino reto · série 2").
        var texto: String
    }

    var nome: String
}
