import AVFoundation
import CoreImage.CIFilterBuiltins
import SwiftUI
import UIKit

// MARK: - Generowanie

enum QRCode {
    private static let context = CIContext()

    // Korekcja L, żeby zmieścić token ratownika z trybu demo (61 hashy)
    static func image(for text: String) -> UIImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(text.utf8)
        filter.correctionLevel = "L"
        guard let output = filter.outputImage else { return nil }
        let scaled = output.transformed(by: CGAffineTransform(scaleX: 12, y: 12))
        guard let cgImage = context.createCGImage(scaled, from: scaled.extent) else { return nil }
        return UIImage(cgImage: cgImage)
    }
}

struct QRCodeImage: View {
    let text: String

    var body: some View {
        Group {
            if let image = QRCode.image(for: text) {
                Image(uiImage: image)
                    .interpolation(.none)
                    .resizable()
                    .scaledToFit()
            } else {
                Text("Nie udało się wygenerować kodu")
                    .foregroundStyle(.red)
            }
        }
        .padding(16)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 20))
        .accessibilityLabel("Kod QR")
    }
}

// MARK: - Mój kod

struct MyQRSheet: View {
    @EnvironmentObject private var coordinator: MeshCoordinator
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    QRCodeImage(text: coordinator.myQrPayload.encodedString())
                        .frame(maxWidth: 340)

                    VStack(alignment: .leading, spacing: 8) {
                        Text("Jak mają Cię widzieć bliscy")
                            .font(.headline)
                        TextField("Imię", text: $name)
                            .font(.title3)
                            .textFieldStyle(.roundedBorder)
                            .submitLabel(.done)
                            .onSubmit { coordinator.setDisplayName(name) }
                    }

                    Label {
                        Text("Pokaż ten kod tylko bliskim. Kto go zeskanuje, rozpozna Twój anonimowy sygnał w siatce. Obcy widzą wyłącznie losowe bajty.")
                    } icon: {
                        Image(systemName: "lock.shield.fill")
                    }
                    .font(.callout)
                    .foregroundStyle(.secondary)
                }
                .padding(20)
            }
            .navigationTitle("Mój kod QR")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Gotowe") {
                        coordinator.setDisplayName(name)
                        dismiss()
                    }
                }
            }
            .onAppear { name = coordinator.profile.displayName }
        }
    }
}

// MARK: - Token dla ratowników

struct RescueShareSheet: View {
    @EnvironmentObject private var coordinator: MeshCoordinator
    @Environment(\.dismiss) private var dismiss
    let person: FollowedPerson

    private var payload: QrPayload? {
        guard let base64 = person.secretBase64, let secret = CryptoEngine.secret(fromBase64URL: base64) else { return nil }
        let now = Clock.now
        let demo = coordinator.demoMode
        let tokens = CryptoEngine.rescueTokens(secret: secret, end: now, demo: demo)
        // ratownicy przestają używać tokenu po dobie, w demo po godzinie
        let expiresAt = now + (demo ? 3600 : 24 * 3600)
        return .rescue(label: "\(person.name) (szukana)", expiresAt: expiresAt, tokens: tokens)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    if let payload {
                        QRCodeImage(text: payload.encodedString())
                            .frame(maxWidth: 360)
                        Label {
                            Text(coordinator.demoMode
                                 ? "Token obejmuje ostatnie 30 minut. Ratownik rozpozna ślady z tego czasu, ale nie dostaje stałego sekretu i nie policzy niczego poza nim."
                                 : "Token obejmuje ostatnie 6 godzin. Ratownik rozpozna ślady z tego czasu, ale nie dostaje stałego sekretu i nie policzy niczego poza nim.")
                        } icon: {
                            Image(systemName: "cross.case.fill")
                        }
                        .font(.callout)
                        .foregroundStyle(.secondary)
                    } else {
                        Text("Tę osobę dodano z tokenu ratownika, więc nie można wygenerować nowego.")
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(20)
            }
            .navigationTitle("Ślad dla ratowników")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Gotowe") { dismiss() }
                }
            }
        }
    }
}

// MARK: - Skanowanie

struct ScanSheet: View {
    @Environment(\.dismiss) private var dismiss
    let title: String
    let hint: String
    // zwraca komunikat błędu albo nil, gdy kod przyjęty
    let onPayload: (QrPayload) -> String?

    private enum Camera {
        case checking, ready, denied, restricted, failed
    }

    @State private var error: String?
    @State private var camera = Camera.checking

    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                switch camera {
                case .checking:
                    ProgressView()
                        .frame(maxWidth: .infinity, minHeight: 200)
                case .ready:
                    QRScannerView(onCode: { text in handle(text) }, onFailure: { camera = .failed })
                        .clipShape(RoundedRectangle(cornerRadius: 20))
                        .overlay(RoundedRectangle(cornerRadius: 20).stroke(Color.orange, lineWidth: 3))
                        .aspectRatio(1, contentMode: .fit)
                case .denied:
                    PermissionBanner(
                        systemImage: "camera.fill",
                        title: "Brak zgody na aparat",
                        text: "Aparat jest potrzebny tylko do skanowania kodów QR. Włącz go w Ustawienia → Odnalezieni → Aparat.",
                        showsSettingsButton: true
                    )
                case .restricted:
                    PermissionBanner(
                        systemImage: "camera.fill",
                        title: "Aparat jest zablokowany",
                        text: "Na tym telefonie aparat blokują ograniczenia (Czas przed ekranem albo profil firmowy). Zeskanuj kod innym telefonem.",
                        showsSettingsButton: false
                    )
                case .failed:
                    PermissionBanner(
                        systemImage: "camera.metering.unknown",
                        title: "Nie udało się uruchomić aparatu",
                        text: "Zamknij inne aplikacje, które używają aparatu, i spróbuj ponownie.",
                        showsSettingsButton: false
                    )
                }

                Text(error ?? hint)
                    .font(.title3)
                    .foregroundStyle(error == nil ? Color.secondary : Color.red)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity)
                Spacer(minLength: 0)
            }
            .padding(20)
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Anuluj") { dismiss() }
                }
            }
            .task { await checkCamera() }
        }
    }

    private func handle(_ text: String) {
        guard let payload = QrPayload.decode(text) else {
            error = "To nie jest kod Odnalezionych"
            return
        }
        if let message = onPayload(payload) {
            error = message
        } else {
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            dismiss()
        }
    }

    private func checkCamera() async {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            camera = .ready
        case .notDetermined:
            camera = await AVCaptureDevice.requestAccess(for: .video) ? .ready : .denied
        case .restricted:
            camera = .restricted
        default:
            camera = .denied
        }
    }
}

// Podgląd z aparatu, który zgłasza odczytane kody QR
struct QRScannerView: UIViewControllerRepresentable {
    let onCode: (String) -> Void
    var onFailure: () -> Void = {}

    func makeUIViewController(context: Context) -> ScannerController {
        let controller = ScannerController()
        controller.onCode = onCode
        controller.onFailure = onFailure
        return controller
    }

    func updateUIViewController(_ controller: ScannerController, context: Context) {
        controller.onCode = onCode
        controller.onFailure = onFailure
    }

    final class ScannerController: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
        var onCode: ((String) -> Void)?
        var onFailure: (() -> Void)?

        private let session = AVCaptureSession()
        private var preview: AVCaptureVideoPreviewLayer?
        private var lastCode: String?
        private var lastCodeAt = Date.distantPast

        override func viewDidLoad() {
            super.viewDidLoad()
            view.backgroundColor = .black

            guard let device = AVCaptureDevice.default(for: .video),
                  let input = try? AVCaptureDeviceInput(device: device),
                  session.canAddInput(input) else { return fail() }
            session.addInput(input)

            let output = AVCaptureMetadataOutput()
            guard session.canAddOutput(output) else { return fail() }
            session.addOutput(output)
            output.setMetadataObjectsDelegate(self, queue: .main)
            output.metadataObjectTypes = [.qr]

            let layer = AVCaptureVideoPreviewLayer(session: session)
            layer.videoGravity = .resizeAspectFill
            view.layer.addSublayer(layer)
            preview = layer
        }

        // zgłaszamy po załadowaniu widoku, żeby SwiftUI nie zmieniał stanu w trakcie budowania
        private func fail() {
            DispatchQueue.main.async { [weak self] in self?.onFailure?() }
        }

        override func viewDidLayoutSubviews() {
            super.viewDidLayoutSubviews()
            preview?.frame = view.bounds
        }

        override func viewWillAppear(_ animated: Bool) {
            super.viewWillAppear(animated)
            let session = self.session
            guard !session.inputs.isEmpty else { return }
            DispatchQueue.global(qos: .userInitiated).async { session.startRunning() }
        }

        override func viewWillDisappear(_ animated: Bool) {
            super.viewWillDisappear(animated)
            let session = self.session
            DispatchQueue.global(qos: .userInitiated).async { session.stopRunning() }
        }

        func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput metadataObjects: [AVMetadataObject], from connection: AVCaptureConnection) {
            guard let code = metadataObjects.compactMap({ ($0 as? AVMetadataMachineReadableCodeObject)?.stringValue }).first else { return }
            // ten sam kod przychodzi wiele razy na sekundę
            if code == lastCode && Date().timeIntervalSince(lastCodeAt) < 2 { return }
            lastCode = code
            lastCodeAt = Date()
            onCode?(code)
        }
    }
}
