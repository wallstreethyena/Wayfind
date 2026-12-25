import CoreLocation
import Foundation

// The feed of GET /api/widget/plans (lib/widgetPlans.js).
struct Plan: Codable, Hashable {
    let slug: String
    let name: String
    let day: String
    let startsAt: Double?
    let endsAt: Double?
    let venue: String?
    let city: String?
    let lat: Double
    let lng: Double
    let free: Bool

    /// Opens the event inside the app: SceneDelegate hands wayfind:// links to
    /// lib/native.js nativeDeepLinkPath.
    var link: URL? { URL(string: "wayfind://florida-events/\(slug)?utm_source=ios_widget&utm_medium=widget") }
}

struct Plans: Codable {
    let area: String
    let located: Bool
    let plans: [Plan]
    static let empty = Plans(area: "Florida", located: false, plans: [])
}

/// Florida's own calendar and clock, wherever the phone is.
enum Florida {
    static let zone = TimeZone(identifier: "America/New_York")!
    static let calendar: Calendar = { var c = Calendar(identifier: .gregorian); c.timeZone = zone; return c }()

    static func day(_ date: Date) -> String {
        let p = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", p.year!, p.month!, p.day!)
    }
    static func date(_ day: String) -> Date? {
        let p = day.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return nil }
        return calendar.date(from: DateComponents(year: p[0], month: p[1], day: p[2], hour: 12))
    }
    static func text(_ date: Date, _ template: String) -> String {
        let f = DateFormatter()
        f.timeZone = zone
        f.locale = Locale.current
        f.setLocalizedDateFormatFromTemplate(template)
        return f.string(from: date)
    }
    static func midnight(after date: Date) -> Date {
        calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: date))!
    }
}

extension Plans {
    /// What is still ahead at a moment. A widget picture is drawn hours early,
    /// so each one drops the plans that are over by then.
    func ahead(at now: Date) -> [Plan] {
        let today = Florida.day(now)
        return plans.filter { p in
            if p.day != today { return p.day > today }
            guard let end = p.endsAt else { return true }
            return end / 1000 > now.timeIntervalSince1970
        }
    }
}

enum PlansStore {
    private static let key = "plans.v1"
    static func save(_ data: Data) { UserDefaults.standard.set(data, forKey: key) }
    static func last() -> Plans? {
        UserDefaults.standard.data(forKey: key).flatMap { try? JSONDecoder().decode(Plans.self, from: $0) }
    }
}

enum PlansFeed {
    static func load(near place: CLLocation?) async -> (plans: Plans, fresh: Bool) {
        var parts = URLComponents(string: "https://www.gowayfind.com/api/widget/plans")!
        if let c = place?.coordinate {
            // One decimal, about 7 miles: enough to pick the area, too rough to
            // say where this person is. Exact miles are worked out on the phone.
            parts.queryItems = [URLQueryItem(name: "lat", value: String(format: "%.1f", c.latitude)),
                                URLQueryItem(name: "lng", value: String(format: "%.1f", c.longitude))]
        }
        var request = URLRequest(url: parts.url!, timeoutInterval: 12)
        request.setValue("WayfindWidget/1.0", forHTTPHeaderField: "User-Agent")
        if let (data, response) = try? await URLSession.shared.data(for: request),
           (response as? HTTPURLResponse)?.statusCode == 200,
           let plans = try? JSONDecoder().decode(Plans.self, from: data) {
            PlansStore.save(data)
            return (plans, true)
        }
        return (PlansStore.last() ?? .empty, false)
    }
}

/// One location reading, or nil: no permission, or no answer in 6 seconds.
@MainActor
final class WidgetLocation: NSObject, CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private var waiting: CheckedContinuation<CLLocation?, Never>?

    func current() async -> CLLocation? {
        guard manager.isAuthorizedForWidgetUpdates else { return nil }
        if let last = manager.location, last.timestamp.timeIntervalSinceNow > -1800 { return last }
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyKilometer
        return await withCheckedContinuation { c in
            waiting = c
            manager.requestLocation()
            Task { try? await Task.sleep(nanoseconds: 6_000_000_000); self.finish(self.manager.location) }
        }
    }
    private func finish(_ place: CLLocation?) { waiting?.resume(returning: place); waiting = nil }

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        let place = locations.last
        Task { @MainActor in self.finish(place) }
    }
    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        Task { @MainActor in self.finish(nil) }
    }
}
