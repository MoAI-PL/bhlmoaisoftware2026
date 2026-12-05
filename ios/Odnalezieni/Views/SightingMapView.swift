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
    @State private var showAnonymous = true

    static let anonymousLimit = 50

    var body: some View {
        // co 5 s odświeżamy „X min temu”
        TimelineView(.periodic(from: .now, by: 5)) { _ in
            let now = Clock.now
            let people = peopleRows(now: now)
            ZStack(alignment: .bottom) {
                TraceMap(pins: pins(now: now))
                    .ignoresSafeArea(edges: .top)

                VStack(alignment: .leading, spacing: 10) {
                    Toggle("Pokaż anonimowe ślady", isOn: $showAnonymous)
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
        var pins: [MapPin] = []
        var followedIds = Set<String>()

        for person in coordinator.followed {
            guard let s = coordinator.latestSighting(for: person), s.hasLocation else { continue }
            followedIds.insert(s.id)
            pins.append(MapPin(
                id: "p-" + person.id,
                coordinate: CLLocationCoordinate2D(latitude: s.lat, longitude: s.lon),
                radius: radius(for: s),
                title: person.name,
                subtitle: "\(Labels.ago(seconds: max(0, now - s.seenAt))), \(Labels.hops(s.hops))",
                isFollowed: true
            ))
        }

        if showAnonymous {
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

    private func fit(_ map: MKMapView, to pins: [MapPin]) {
        guard !pins.isEmpty else { return }
        var rect = MKMapRect.null
        for pin in pins {
            let point = MKMapPoint(pin.coordinate)
            let size = MKMapPointsPerMeterAtLatitude(pin.coordinate.latitude) * max(pin.radius, 100) * 2
            rect = rect.union(MKMapRect(x: point.x - size / 2, y: point.y - size / 2, width: size, height: size))
        }
        let insets = UIEdgeInsets(top: 60, left: 40, bottom: 220, right: 40)
        map.setVisibleMapRect(rect, edgePadding: insets, animated: true)
    }

    final class Coordinator: NSObject, MKMapViewDelegate {
        static let reuseId = "trace"
        var shownPins: [MapPin] = []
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
