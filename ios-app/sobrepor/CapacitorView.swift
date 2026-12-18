import SwiftUI
import Capacitor

// Troca o CapacitorView do modelo do Capacitor 9: a mesma coisa, mas com a nossa tela,
// que registra o plugin PPNativo (scripts/montar.sh copia este arquivo por cima do original, por isso ele mora fora de nativo/).
public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        PPBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
