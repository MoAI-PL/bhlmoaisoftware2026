import SwiftUI

extension View {
    // Ekran powitalny pokazujemy raz, przy pierwszym uruchomieniu
    func onboarding() -> some View {
        modifier(OnboardingGate())
    }
}

private struct OnboardingGate: ViewModifier {
    @AppStorage("onboardingDone") private var done = false

    func body(content: Content) -> some View {
        content.fullScreenCover(isPresented: Binding(get: { !done }, set: { done = !$0 })) {
            OnboardingView { done = true }
                .interactiveDismissDisabled()
        }
    }
}

struct OnboardingView: View {
    @EnvironmentObject private var coordinator: MeshCoordinator
    let onFinish: () -> Void

    @State private var page = 0
    @State private var name = ""
    @FocusState private var nameFocused: Bool

    private var trimmedName: String {
        name.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    var body: some View {
        VStack(spacing: 0) {
            Group {
                if page == 0 {
                    namePage
                        .transition(.asymmetric(insertion: .opacity, removal: .move(edge: .leading).combined(with: .opacity)))
                } else {
                    stepsPage
                        .transition(.move(edge: .trailing).combined(with: .opacity))
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)

            pageDots
                .padding(.bottom, 12)
            bottomButton
                .padding(.horizontal, 20)
                .padding(.bottom, 20)
        }
        .animation(.easeInOut(duration: 0.3), value: page)
        .onAppear {
            // „Ja” to domyślne imię nadane przy pierwszym starcie, nie pokazujemy go w polu
            let current = coordinator.profile.displayName
            name = current == "Ja" ? "" : current
        }
    }

    // MARK: - Krok 1: imię

    private var namePage: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Image(systemName: "dot.radiowaves.left.and.right")
                    .font(.system(size: 64, weight: .bold))
                    .foregroundStyle(.orange)
                    .padding(.top, 40)

                Text("Odnalezieni")
                    .font(.largeTitle.bold())

                Text("Siatka telefonów, która odnajduje ludzi, gdy nie ma zasięgu ani internetu.")
                    .font(.title3)
                    .foregroundStyle(.secondary)

                VStack(alignment: .leading, spacing: 8) {
                    Text("Jak mają Cię widzieć bliscy?")
                        .font(.headline)
                    TextField("np. Ania", text: $name)
                        .font(.title2)
                        .textFieldStyle(.roundedBorder)
                        .textInputAutocapitalization(.words)
                        .submitLabel(.next)
                        .focused($nameFocused)
                        .onSubmit(next)
                    Text("Imię zobaczą tylko osoby, które zeskanują Twój kod QR. Obcy widzą wyłącznie losowe bajty.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
                .padding(.top, 12)
            }
            .padding(.horizontal, 24)
        }
        .scrollDismissesKeyboard(.interactively)
    }

    // MARK: - Krok 2: jak to działa

    private var stepsPage: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                Text("Jak to działa")
                    .font(.largeTitle.bold())
                    .padding(.top, 40)

                StepRow(
                    number: 1,
                    systemImage: "qrcode",
                    title: "Daj kod bliskim",
                    text: "Zanim coś się stanie, pokaż swój kod QR rodzinie. Tylko oni rozpoznają Twój sygnał."
                )
                StepRow(
                    number: 2,
                    systemImage: "antenna.radiowaves.left.and.right",
                    title: "Telefony podają ślad dalej",
                    text: "Twój telefon nadaje anonimowy, zmienny sygnał. Telefony obok zapisują „widziałem” z pozycją i przekazują to dalej, bez internetu."
                )
                StepRow(
                    number: 3,
                    systemImage: "person.2.fill",
                    title: "Bliscy Cię odnajdą",
                    text: "Gdy ślad dotrze do rodziny, zobaczą, gdzie i kiedy ktoś Cię minął. Ślady znikają po 48 godzinach."
                )

                Label("Za chwilę telefon zapyta o Bluetooth i lokalizację. Bez nich siatka nie zadziała.", systemImage: "info.circle")
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
            .padding(.horizontal, 24)
        }
    }

    // MARK: - Dół ekranu

    private var pageDots: some View {
        HStack(spacing: 8) {
            ForEach(0..<2) { index in
                Circle()
                    .fill(index == page ? Color.orange : Color.secondary.opacity(0.4))
                    .frame(width: 8, height: 8)
            }
        }
        .accessibilityHidden(true)
    }

    private var bottomButton: some View {
        Button(action: next) {
            Text(page == 0 ? "Dalej" : "Zaczynam")
                .font(.title2.weight(.semibold))
                .frame(maxWidth: .infinity, minHeight: 56)
        }
        .buttonStyle(.borderedProminent)
        .tint(.orange)
        .foregroundStyle(.black)
        .disabled(page == 0 && trimmedName.isEmpty)
    }

    private func next() {
        if page == 0 {
            guard !trimmedName.isEmpty else { return }
            coordinator.setDisplayName(trimmedName)
            nameFocused = false
            page = 1
        } else {
            onFinish()
        }
    }
}

private struct StepRow: View {
    let number: Int
    let systemImage: String
    let title: String
    let text: String

    var body: some View {
        HStack(alignment: .top, spacing: 16) {
            ZStack {
                Circle()
                    .fill(Color.orange.opacity(0.18))
                    .frame(width: 56, height: 56)
                Image(systemName: systemImage)
                    .font(.system(size: 24, weight: .semibold))
                    .foregroundStyle(.orange)
            }
            VStack(alignment: .leading, spacing: 6) {
                Text("\(number). \(title)")
                    .font(.title3.bold())
                Text(text)
                    .font(.body)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .accessibilityElement(children: .combine)
    }
}
