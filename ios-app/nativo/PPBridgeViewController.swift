import UIKit
import Capacitor

/// A tela do Capacitor com o plugin do app registrado antes da pagina carregar.
/// Sem isto, window.Capacitor.Plugins.PPNativo nao existiria no JavaScript.
class PPBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(PPNativo())
    }
}
