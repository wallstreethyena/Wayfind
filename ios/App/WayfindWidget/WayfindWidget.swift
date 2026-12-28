import CoreLocation
import SwiftUI
import WidgetKit

// The Wayfind Home Screen and Lock Screen widget (owner, 2026-12-24): the next
// thing to do near you on one big ticket, without opening the app.

struct PlansEntry: TimelineEntry {
    let date: Date
    let area: String
    let plans: [Plan]
    let place: CLLocation?
    let loaded: Bool
    var photos: [String: UIImage] = [:]

    func photo(_ p: Plan) -> UIImage? { p.photo.flatMap { photos[$0.src] } }

    func miles(_ p: Plan) -> String? {
        guard let place else { return nil }
        let m = Measurement(value: place.distance(from: CLLocation(latitude: p.lat, longitude: p.lng)), unit: UnitLength.meters)
        let metric = Locale.current.measurementSystem == .metric
        let n = max(1, Int(m.converted(to: metric ? .kilometers : .miles).value.rounded()))
        return "\(n) \(metric ? "km" : "mi")"
    }
    func dayWord(_ p: Plan) -> String {
        if p.day == Florida.day(date) { return p.startsAt.map { Florida.calendar.component(.hour, from: Date(timeIntervalSince1970: $0 / 1000)) >= 17 } == true ? "Tonight" : "Today" }
        if p.day == Florida.day(Florida.midnight(after: date).addingTimeInterval(3600)) { return "Tomorrow" }
        return Florida.date(p.day).map { Florida.text($0, "EEEMMMd") } ?? ""
    }
    func time(_ p: Plan) -> String? {
        p.startsAt.map { s in
            let d = Date(timeIntervalSince1970: s / 1000)
            return Florida.text(d, Florida.calendar.component(.minute, from: d) == 0 ? "j" : "jmm")
        }
    }
    static func joined(_ parts: String?...) -> String { parts.compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ") }
}

struct PlansProvider: TimelineProvider {
    func placeholder(in context: Context) -> PlansEntry { Self.sample(Date()) }

    func getSnapshot(in context: Context, completion: @escaping (PlansEntry) -> Void) {
        if context.isPreview, PlansStore.last() == nil { completion(Self.sample(Date())); return }
        Task { completion(await entries().first!) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PlansEntry>) -> Void) {
        Task {
            let list = await entries()
            // Good data: every 2 hours. No answer: try again in 20 minutes.
            let wait: TimeInterval = list[0].loaded ? 7200 : 1200
            completion(Timeline(entries: list, policy: .after(Date().addingTimeInterval(wait))))
        }
    }

    /// Now, each moment today when a plan ends, and midnight.
    private func entries() async -> [PlansEntry] {
        let place = await WidgetLocation().current()
        let (feed, fresh) = await PlansFeed.load(near: place)
        let photos = await PlanPhotos.load(for: feed.ahead(at: Date()))
        let now = Date(), midnight = Florida.midnight(after: now)
        let ends = Set(feed.plans.compactMap { $0.endsAt.map { Date(timeIntervalSince1970: $0 / 1000 + 1) } }).filter { $0 > now && $0 < midnight }
        // Without a place in Florida the miles would be to somewhere else.
        let from = feed.located ? place : nil
        return ([now] + ends.sorted().prefix(6) + [midnight.addingTimeInterval(1)]).map {
            PlansEntry(date: $0, area: feed.area, plans: feed.ahead(at: $0), place: from, loaded: fresh, photos: photos)
        }
    }

    /// Shown only in the widget gallery before the first load. Made up on
    /// purpose, and says so in its own words: never a real event's name.
    static func sample(_ now: Date) -> PlansEntry {
        let names = ["Live music by the bay", "Sunset market", "Lights in the garden", "Beach movie night", "Farmers market"]
        let plans = names.enumerated().map { i, n in
            Plan(slug: "", name: n, day: Florida.day(now.addingTimeInterval(Double(i / 2) * 86400)), startsAt: nil, endsAt: nil, venue: "Near you", city: nil, lat: 0, lng: 0, free: false)
        }
        return PlansEntry(date: now, area: "Near you", plans: plans, place: nil, loaded: true)
    }
}

@main
struct WayfindWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "WayfindPlans", provider: PlansProvider()) { PlansView(entry: $0) }
            .configurationDisplayName("Near you")
            .description("Today's and tomorrow's best things to do around you.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline, .accessoryCircular])
            .contentMarginsDisabled()
    }
}
