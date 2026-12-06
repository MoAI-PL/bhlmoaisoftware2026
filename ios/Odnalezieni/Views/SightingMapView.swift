import MapKit
import SwiftUI

// Pinezka na mapie: bliska osoba albo anonimowy ślad z bazy
struct MapPin: Identifiable, Equatable {
    let id: String
    let coordinate: CLLocationCoordinate2D
    let radius: CLLocationDistance
    let title: String
    let subtitle: String
    let isFollowed: Bool

    static func == (a: MapPin, b: MapPin) -> Bool {
        a.id == b.id && a.title == b.title && a.subtitle == b.subtitle
            && a.coordinate.latitude == b.coordinate.latitude
            && a.coordinate.longitude == b.coordinate.longitude
    }
}

struct SightingMapView: View {
    @EnvironmentObject private var coordinator: MeshCoordinator
    // nil = domyślnie: w trybie demo ukryte, żeby czerwona pinezka była od razu widoczna
    @State private var showAnonymousChoice: Bool?
    @State private var recenterTick = 0

    static let anonymousLimit = 50
    // pinezki bliskich bliżej niż tyle metrów łączymy w jedną, żeby napisy na siebie nie wchodziły
    static let mergeDistance: CLLocationDistance = 30

    private var showAnonymous: Binding<Bool> {
        Binding(
            get: { showAnonymousChoice ?? !coordinator.demoMode },
            set: { showAnonymousChoice = $0 }
        )
    }

    var body: some View {
        // co 5 s odświeżamy „X min temu”
        TimelineView(.periodic(from: .now, by: 5)) { _ in
            let now = Clock.now
            let people = peopleRows(now: now)
            ZStack(alignment: .bottom) {
                TraceMap(pins: pins(now: now), recenterTick: recenterTick)
                    .ignoresSafeArea(edges: .top)

                VStack(alignment: .leading, spacing: 10) {
                    Button {
                        recenterTick += 1
                    } label: {
                        Label("Pokaż mnie i bliskich", systemImage: "location.fill")
                            .font(.subheadline.bold())
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.orange)

                    Toggle("Pokaż anonimowe ślady", isOn: showAnonymous)
                        .font(.subheadline.bold())
                        .tint(.gray)

                    if people.isEmpty {
                        Text("Dodaj bliskich w zakładce Bliscy, żeby zobaczyć ich na mapie.")
                            .font(.callout)
                            .foregroundStyle(.secondary)
                    }
                    ForEach(people, id: \.id) { row in
                        HStack(alignment: .top, spacing: 10) {
                            Image(systemName: row.onMap ? "mappin.circle.fill" : "mappin.slash")
                                .font(.title2)
                                .foregroundStyle(row.onMap ? .red : .secondary)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(row.name).font(.headline)
                                Text(row.status)
                                    .font(.callout)
                                    .foregroundStyle(.secondary)
                            }
                        }
                    }
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 20))
                .padding(.horizontal, 12)
                .padding(.bottom, 12)
            }
        }
    }

    // MARK: - Dane

    private struct PersonRow {
        let id: String
        let name: String
        let status: String
        let onMap: Bool
    }

    private func peopleRows(now: Int) -> [PersonRow] {
        coordinator.followed.map { person in
            let s = coordinator.latestSighting(for: person)
            var status = Labels.status(s, now: now)
            if let s = s, !s.hasLocation { status += ", bez pozycji GPS" }
            return PersonRow(id: person.id, name: person.name, status: status, onMap: s?.hasLocation == true)
        }
    }

    private func pins(now: Int) -> [MapPin] {
        var followedIds = Set<String>()
        var found: [(personId: String, name: String, sighting: Sighting)] = []

        for person in coordinator.followed {
            guard let s = coordinator.latestSighting(for: person), s.hasLocation else { continue }
            followedIds.insert(s.id)
            found.append((person.id, person.name, s))
        }

        // osoby widziane w tym samym miejscu (np. przez ten sam telefon) dostają jedną pinezkę
        var groups: [[(personId: String, name: String, sighting: Sighting)]] = []
        for item in found {
            let here = CLLocation(latitude: item.sighting.lat, longitude: item.sighting.lon)
            if let i = groups.firstIndex(where: { group in
                let first = group[0].sighting
                return CLLocation(latitude: first.lat, longitude: first.lon).distance(from: here) < Self.mergeDistance
            }) {
                groups[i].append(item)
            } else {
                groups.append([item])
            }
        }

        var pins: [MapPin] = groups.map { group in
            let freshest = group.max { $0.sighting.seenAt < $1.sighting.seenAt }!.sighting
            return MapPin(
                id: "p-" + group.map(\.personId).sorted().joined(separator: "-"),
                coordinate: CLLocationCoordinate2D(latitude: freshest.lat, longitude: freshest.lon),
                radius: group.map { radius(for: $0.sighting) }.max() ?? 5,
                title: group.map(\.name).joined(separator: ", "),
                subtitle: "\(Labels.ago(seconds: max(0, now - freshest.seenAt))), \(Labels.hops(freshest.hops))",
                isFollowed: true
            )
        }

        if showAnonymous.wrappedValue {
            let anonymous = coordinator.store.all
                .filter { $0.hasLocation && !followedIds.contains($0.id) }
                .prefix(Self.anonymousLimit)
            for s in anonymous {
                pins.append(MapPin(
                    id: "a-" + s.id,
                    coordinate: CLLocationCoordinate2D(latitude: s.lat, longitude: s.lon),
                    radius: radius(for: s),
                    title: "#\(s.beaconIdHex.prefix(4))",
                    subtitle: "\(Labels.ago(seconds: max(0, now - s.seenAt))), \(Labels.hops(s.hops))",
                    isFollowed: false
                ))
            }
        }
        return pins
    }

    // Niepewność = dokładność GPS odbiorcy + przybliżona odległość z RSSI
    private func radius(for s: Sighting) -> CLLocationDistance {
        max(5, s.accuracyM + min(s.distanceMeters, 50))
    }
}

// MKMapView, bo SwiftUI Map na iOS 16 nie rysuje okręgów
private struct TraceMap: UIViewRepresentable {
    let pins: [MapPin]
    let recenterTick: Int

    // Praga-Północ, gdy nie ma czego pokazać
    static let fallbackRegion = MKCoordinateRegion(
        center: CLLocationCoordinate2D(latitude: 52.2555, longitude: 21.0345),
        latitudinalMeters: 1500,
        longitudinalMeters: 1500
    )

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> MKMapView {
        let map = MKMapView()
        map.delegate = context.coordinator
        map.showsUserLocation = true
        map.pointOfInterestFilter = .excludingAll
        map.overrideUserInterfaceStyle = .dark
        map.register(MKMarkerAnnotationView.self, forAnnotationViewWithReuseIdentifier: Coordinator.reuseId)
        map.setRegion(Self.fallbackRegion, animated: false)
        return map
    }

    func updateUIView(_ map: MKMapView, context: Context) {
        let c = context.coordinator
        if recenterTick != c.recenterTick {
            c.recenterTick = recenterTick
            showMeAndFollowed(map)
        }
        guard pins != c.shownPins else { return }
        c.shownPins = pins

        map.removeAnnotations(map.annotations.filter { $0 is TraceAnnotation })
        map.removeOverlays(map.overlays)

        for pin in pins {
            map.addAnnotation(TraceAnnotation(pin: pin))
            let circle = MKCircle(center: pin.coordinate, radius: pin.radius)
            circle.title = pin.isFollowed ? "followed" : "anonymous"
            map.addOverlay(circle)
        }

        // dopasowujemy widok tylko, gdy zmieniły się osoby na mapie, żeby nie skakał przy każdym odświeżeniu
        let followedKey = pins.filter(\.isFollowed).map(\.id).sorted().joined(separator: ",")
        let fitPins = pins.filter(\.isFollowed).isEmpty ? pins : pins.filter(\.isFollowed)
        if followedKey != c.fittedKey || (c.fittedKey.isEmpty && !c.didFitAnonymous && !fitPins.isEmpty) {
            c.fittedKey = followedKey
            c.didFitAnonymous = followedKey.isEmpty && !fitPins.isEmpty
            fit(map, to: fitPins)
        }
    }

    // przycisk „Pokaż mnie i bliskich”: moja pozycja + pinezki bliskich, a bez nich anonimowe ślady
    private func showMeAndFollowed(_ map: MKMapView) {
        let followed = pins.filter(\.isFollowed)
        var targets = followed.isEmpty ? pins : followed
        if let me = map.userLocation.location {
            targets.append(MapPin(id: "me", coordinate: me.coordinate, radius: 50, title: "", subtitle: "", isFollowed: false))
        }
        if targets.isEmpty {
            map.setRegion(Self.fallbackRegion, animated: true)
        } else {
            fit(map, to: targets)
        }
    }

    private func fit(_ map: MKMapView, to pins: [MapPin]) {
        guard !pins.isEmpty else { return }
        var rect = MKMapRect.null
        for pin in pins {
            let point = MKMapPoint(pin.coordinate)
            let size = MKMapPointsPerMeterAtLatitude(pin.coordinate.latitude) * max(pin.radius, 100) * 2
            rect = rect.union(MKMapRect(x: point.x - size / 2, y: point.y - size / 2, width: size, height: size))
        }
        let insets = UIEdgeInsets(top: 60, left: 40, bottom: 280, right: 40)
        map.setVisibleMapRect(rect, edgePadding: insets, animated: true)
    }

    final class Coordinator: NSObject, MKMapViewDelegate {
        static let reuseId = "trace"
        var shownPins: [MapPin] = []
        var recenterTick = 0
        var fittedKey = ""
        var didFitAnonymous = false

        func mapView(_ mapView: MKMapView, viewFor annotation: MKAnnotation) -> MKAnnotationView? {
            guard let trace = annotation as? TraceAnnotation else { return nil }
            let view = mapView.dequeueReusableAnnotationView(withIdentifier: Self.reuseId, for: trace)
            guard let marker = view as? MKMarkerAnnotationView else { return view }
            marker.canShowCallout = true
            marker.titleVisibility = trace.isFollowed ? .visible : .hidden
            marker.subtitleVisibility = trace.isFollowed ? .visible : .hidden
            marker.markerTintColor = trace.isFollowed ? .systemRed : .systemGray
            marker.glyphImage = UIImage(systemName: trace.isFollowed ? "person.fill" : "dot.radiowaves.left.and.right")
            marker.displayPriority = trace.isFollowed ? .required : .defaultLow
            marker.zPriority = trace.isFollowed ? .max : .min
            return marker
        }

        func mapView(_ mapView: MKMapView, rendererFor overlay: MKOverlay) -> MKOverlayRenderer {
            guard let circle = overlay as? MKCircle else { return MKOverlayRenderer(overlay: overlay) }
            let renderer = MKCircleRenderer(circle: circle)
            let color: UIColor = circle.title == "followed" ? .systemRed : .systemGray
            renderer.fillColor = color.withAlphaComponent(0.15)
            renderer.strokeColor = color.withAlphaComponent(0.7)
            renderer.lineWidth = 1.5
            return renderer
        }
    }
}

private final class TraceAnnotation: NSObject, MKAnnotation {
    let coordinate: CLLocationCoordinate2D
    let title: String?
    let subtitle: String?
    let isFollowed: Bool

    init(pin: MapPin) {
        coordinate = pin.coordinate
        title = pin.title
        subtitle = pin.subtitle
        isFollowed = pin.isFollowed
    }
}
