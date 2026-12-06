import CoreLocation
import Foundation

// Pozycja telefonu, którą dopisujemy do każdego wykrycia
struct LocationFix {
    var lat: Double
    var lon: Double
    var accuracyM: Double

    // accuracyM = -1, gdy GPS jeszcze nic nie dał
    static let none = LocationFix(lat: 0, lon: 0, accuracyM: -1)
}

final class LocationManager: NSObject, ObservableObject, CLLocationManagerDelegate {
    @Published private(set) var lastLocation: CLLocation?
    @Published private(set) var authorization: CLAuthorizationStatus

    var onLog: ((String) -> Void)?

    private let manager = CLLocationManager()

    override init() {
        authorization = manager.authorizationStatus
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyBest
        manager.distanceFilter = 5
    }

    func start() {
        switch manager.authorizationStatus {
        case .notDetermined:
            manager.requestWhenInUseAuthorization()
        case .denied, .restricted:
            onLog?("Brak zgody na lokalizację, wpisy będą bez pozycji")
        default:
            manager.startUpdatingLocation()
        }
    }

    func stop() {
        manager.stopUpdatingLocation()
    }

    // Po tylu sekundach pozycja przestaje być świeża i jej okrąg niepewności rośnie
    static let freshSeconds: TimeInterval = 15
    // tyle mógł przejść pieszy od ostatniego pomiaru (1,4 m/s), z limitem
    static let walkSpeed = 1.4
    static let maxAccuracyM = 5_000.0

    var currentFix: LocationFix {
        guard let loc = lastLocation, loc.horizontalAccuracy >= 0 else { return .none }
        let age = max(0, Date().timeIntervalSince(loc.timestamp) - Self.freshSeconds)
        let accuracy = min(Self.maxAccuracyM, loc.horizontalAccuracy + age * Self.walkSpeed)
        return LocationFix(
            lat: loc.coordinate.latitude,
            lon: loc.coordinate.longitude,
            accuracyM: accuracy.rounded()
        )
    }

    // Wiek ostatniej pozycji w sekundach, nil gdy jeszcze jej nie ma
    var fixAge: TimeInterval? {
        lastLocation.map { Date().timeIntervalSince($0.timestamp) }
    }

    // Po powrocie z tła: GPS mógł zostać wstrzymany przez system, więc prosimy o pozycję od nowa
    func resume() {
        switch manager.authorizationStatus {
        case .authorizedWhenInUse, .authorizedAlways:
            manager.stopUpdatingLocation()
            manager.startUpdatingLocation()
        case .notDetermined:
            manager.requestWhenInUseAuthorization()
        default:
            break
        }
    }

    var hasFix: Bool { currentFix.accuracyM >= 0 }

    // MARK: - CLLocationManagerDelegate

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        authorization = manager.authorizationStatus
        switch authorization {
        case .authorizedWhenInUse, .authorizedAlways:
            manager.startUpdatingLocation()
        case .denied, .restricted:
            onLog?("Brak zgody na lokalizację, wpisy będą bez pozycji")
        default:
            break
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let newest = locations.last, newest.horizontalAccuracy >= 0 else { return }
        let first = lastLocation == nil
        lastLocation = newest
        if first {
            onLog?("GPS: pierwsza pozycja, dokładność \(Int(newest.horizontalAccuracy)) m")
        }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        // kCLErrorLocationUnknown jest chwilowy, GPS sam spróbuje dalej
        if (error as? CLError)?.code == .locationUnknown { return }
        onLog?("Błąd GPS: \(error.localizedDescription)")
    }
}
