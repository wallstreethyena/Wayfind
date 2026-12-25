import SwiftUI
import WidgetKit

// The look (owner, 2026-12-24 and 25: "more premium and match apple style", "the
// image to be behind the month and date"): the system's own white or black
// ground, SF Pro, bright photos, and the date on frosted glass over its photo.

private extension Color {
    static let ticketTop = Color(red: 1, green: 164 / 255, blue: 84 / 255)
    static let ticketBottom = Color(red: 1, green: 124 / 255, blue: 44 / 255)
    static let ink = Color(red: 38 / 255, green: 14 / 255, blue: 0)
}

/// A ticket with 2 half circles cut out: at x = cut on its long sides, or at
/// y = cut when it stands. One shape, so it also reads on a tinted Home Screen.
struct TicketShape: Shape {
    var cut: CGFloat
    var standing = false
    var radius: CGFloat = 18
    var notch: CGFloat = 7

    func path(in r: CGRect) -> Path {
        let whole = Path(roundedRect: r, cornerRadius: radius, style: .continuous)
        var holes = Path()
        for end in [0, 1] as [CGFloat] {
            let c = standing ? CGPoint(x: r.minX + end * r.width, y: r.minY + cut) : CGPoint(x: r.minX + cut, y: r.minY + end * r.height)
            holes.addEllipse(in: CGRect(x: c.x - notch, y: c.y - notch, width: notch * 2, height: notch * 2))
        }
        return whole.subtracting(holes)
    }
}

struct PlansView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme
    @Environment(\.widgetRenderingMode) private var mode
    let entry: PlansEntry

    /// Room between the ticket and the widget's edge, so their corners run parallel.
    private let edge: CGFloat = 10
    private let stubWidth: CGFloat = 80

    var body: some View {
        Group {
            switch family {
            case .accessoryInline: Text(entry.plans.first.map { PlansEntry.joined(entry.dayWord($0), $0.name) } ?? "New plans soon")
            case .accessoryCircular: circular
            case .accessoryRectangular: rectangular
            case .systemSmall: small
            case .systemMedium: medium
            default: large
            }
        }
        .containerBackground(for: .widget) { scheme == .dark ? Color(white: 0.11) : Color.white }
    }

    // MARK: Lock Screen

    private var circular: some View {
        VStack(spacing: 0) {
            Image(systemName: "ticket.fill").font(.system(size: 16)).accessibilityHidden(true)
            Text(entry.plans.first.flatMap { Florida.date($0.day) }.map { Florida.text($0, "EEE") } ?? "Soon").font(.system(size: 14, weight: .semibold)).minimumScaleFactor(0.6)
        }
        .widgetURL(entry.plans.first?.link)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(entry.plans.first.map { "Next plan: \($0.name), \(entry.dayWord($0))" } ?? "New plans soon")
    }

    private var rectangular: some View {
        VStack(alignment: .leading, spacing: 1) {
            if let p = entry.plans.first {
                Text(PlansEntry.joined(entry.dayWord(p), entry.time(p))).font(.system(size: 14, weight: .semibold)).lineLimit(1).widgetAccentable()
                Text(p.name).font(.system(size: 14)).lineLimit(2).minimumScaleFactor(0.8)
            } else {
                Text("Wayfind").font(.system(size: 14, weight: .semibold))
                Text("New plans soon").font(.system(size: 14))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .widgetURL(entry.plans.first?.link)
    }

    // MARK: Home Screen

    @ViewBuilder private var small: some View {
        if let p = entry.plans.first {
            let photo = shown(p), ink = photo == nil ? Color.ink : .white
            VStack(alignment: .leading, spacing: 0) {
                Text(entry.dayWord(p)).font(.system(size: 14, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.7)
                    .frame(height: 36)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Spacer(minLength: 4)
                Text(p.name).font(.system(size: 19, weight: .bold)).tracking(-0.4).lineLimit(photo == nil ? 3 : 2).minimumScaleFactor(0.7)
                Text(PlansEntry.joined(entry.time(p), entry.miles(p) ?? p.city)).font(.system(size: 13, weight: .medium)).lineLimit(1).minimumScaleFactor(0.7).opacity(photo == nil ? 0.72 : 0.9)
                if photo != nil { credit(p).padding(.top, 2) }
            }
            .foregroundStyle(ink)
            .padding(.horizontal, 14).padding(.bottom, photo == nil ? 13 : 9)
            .background { ground(photo, TicketShape(cut: 36, standing: true, notch: 6), glass: 36) }
            .padding(edge)
            .widgetURL(p.link)
        } else { nothing }
    }

    @ViewBuilder private var medium: some View {
        if let p = entry.plans.first {
            VStack(spacing: 0) {
                bigTicket(p).frame(maxHeight: .infinity)
                if let next = after(p, 1).first {
                    row(next).frame(height: 44).padding(.top, 7)
                    credits([next]).padding(.top, 2)
                }
            }
            .padding(edge)
            .widgetURL(p.link)
        } else { nothing }
    }

    @ViewBuilder private var large: some View {
        if let p = entry.plans.first {
            let rest = after(p, 3)
            VStack(alignment: .leading, spacing: 0) {
                bigTicket(p).frame(height: 134)
                HStack {
                    Text(entry.area == "Near you" ? "Near you" : "Near \(entry.area)").font(.system(size: 17, weight: .bold)).tracking(-0.2).lineLimit(1)
                    Spacer()
                    if let mark = UIImage(named: "WayfindMark"), mode == .fullColor {
                        Image(uiImage: mark).resizable().frame(width: 20, height: 20).clipShape(RoundedRectangle(cornerRadius: 4.5, style: .continuous)).accessibilityLabel("Wayfind")
                    }
                }
                .padding(.horizontal, 4).padding(.top, 11).padding(.bottom, 3)
                VStack(spacing: 0) {
                    ForEach(rest, id: \.self) { plan in
                        row(plan).frame(maxHeight: 60)
                    }
                }
                credits(rest).padding(.top, 3)
            }
            .frame(maxHeight: .infinity, alignment: .top)
            .padding(edge)
            .widgetURL(p.link)
        } else { nothing }
    }

    /// What comes after the big ticket, in order. A picture already on the widget
    /// (two shows at one theater) waits until the others have had their place.
    private func after(_ first: Plan, _ count: Int) -> [Plan] {
        var seen = Set([first.photo?.src].compactMap { $0 }), fresh: [Plan] = [], again: [Plan] = []
        for p in entry.plans.dropFirst().prefix(9) {
            if let src = p.photo?.src, !seen.insert(src).inserted { again.append(p) } else { fresh.append(p) }
        }
        let picked = Set((fresh + again).prefix(count))
        return entry.plans.dropFirst().filter(picked.contains)
    }

    // MARK: Parts

    private func ticket(_ shape: TicketShape) -> some View {
        shape.fill(LinearGradient(colors: [.ticketTop, .ticketBottom], startPoint: .top, endPoint: .bottom)).widgetAccentable()
    }

    /// The photo or nil on a tinted Home Screen, where iOS paints everything in
    /// one color and a picture under words cannot be read.
    private func shown(_ p: Plan) -> UIImage? { mode == .fullColor ? entry.photo(p) : nil }

    /// The event's photo cut as a ticket, or the plain orange ticket. The photo
    /// stays bright: only the date's part is frosted glass, and only the ground of
    /// the words grows soft and dark.
    @ViewBuilder private func ground(_ photo: UIImage?, _ shape: TicketShape, glass: CGFloat) -> some View {
        if let photo {
            ZStack {
                picture(photo)
                LinearGradient(stops: [.init(color: .black.opacity(0.08), location: 0), .init(color: .black.opacity(0.3), location: 0.42), .init(color: .black.opacity(0.7), location: 1)], startPoint: .top, endPoint: .bottom)
                // The words stand at the left: bright photos need more shade there.
                if !shape.standing { LinearGradient(colors: [.black.opacity(0.38), .clear], startPoint: .leading, endPoint: .trailing) }
                picture(photo).blur(radius: 14, opaque: true)
                    .overlay(Color.black.opacity(0.34))
                    .overlay(LinearGradient(colors: [.white.opacity(0.2), .white.opacity(0.04)], startPoint: .topLeading, endPoint: .bottomTrailing))
                    .mask(alignment: .topLeading) { Rectangle().frame(width: shape.standing ? nil : glass, height: shape.standing ? glass : nil) }
                Rectangle().fill(.white.opacity(0.35))
                    .frame(width: shape.standing ? nil : 0.5, height: shape.standing ? 0.5 : nil)
                    .padding(shape.standing ? .top : .leading, glass)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
            .clipShape(shape)
            .accessibilityHidden(true)
        } else {
            ticket(shape).overlay(alignment: .topLeading) {
                Line(vertical: !shape.standing).stroke(Color.ink.opacity(0.4), style: StrokeStyle(lineWidth: 1.5, lineCap: .round, dash: [0.1, 5]))
                    .frame(width: shape.standing ? nil : 1.5, height: shape.standing ? 1.5 : nil)
                    .padding(shape.standing ? .horizontal : .vertical, 12)
                    .padding(shape.standing ? .top : .leading, glass)
            }
        }
    }

    private func picture(_ photo: UIImage) -> some View {
        Color.black.overlay { Image(uiImage: photo).resizable().scaledToFill().saturation(1.12).contrast(1.04) }.clipped()
    }

    private func credit(_ p: Plan) -> some View {
        Text(Self.whole(p.photo?.credit ?? "")).font(.system(size: 8)).lineLimit(2).minimumScaleFactor(0.8).foregroundStyle(.white.opacity(0.75))
    }

    /// One quiet line for the small pictures, in their order: each author with the licence.
    @ViewBuilder private func credits(_ plans: [Plan]) -> some View {
        let shownCredits = plans.filter { shown($0) != nil }.compactMap { $0.photo?.credit }
        if !shownCredits.isEmpty {
            Text(Self.together(shownCredits)).font(.system(size: 8)).lineLimit(2).minimumScaleFactor(0.8).foregroundStyle(.secondary)
                .frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 4)
        }
    }

    /// A licence is never split over two lines.
    private static func whole(_ credit: String) -> String {
        guard let cut = credit.range(of: " · ") else { return credit }
        return credit[..<cut.upperBound] + credit[cut.upperBound...].replacingOccurrences(of: " ", with: "\u{00A0}").replacingOccurrences(of: "-", with: "\u{2011}")
    }

    /// "Photos: Ann Lee, Bo Cruz · CC BY-SA 4.0": authors of one licence share it.
    private static func together(_ credits: [String]) -> String {
        var order: [String] = [], authors: [String: [String]] = [:]
        for credit in credits {
            let parts = credit.components(separatedBy: " · "), licence = parts.count > 1 ? parts.last! : ""
            if authors[licence] == nil { order.append(licence) }
            let name = licence.isEmpty ? credit : parts.dropLast().joined(separator: " · ")
            if authors[licence]?.contains(name) != true { authors[licence, default: []].append(name) }
        }
        return "Photos: " + order.map { licence in whole(authors[licence]!.joined(separator: ", ") + (licence.isEmpty ? "" : " · " + licence)) }.joined(separator: "; ")
    }

    /// Month over day, the way it stands on every ticket here.
    private func date(_ p: Plan, month: CGFloat, day size: CGFloat, photo: Bool) -> some View {
        let day = Florida.date(p.day)
        return VStack(spacing: -1) {
            Text(day.map { Florida.text($0, "MMM") } ?? "").font(.system(size: month, weight: .semibold)).textCase(.uppercase).tracking(0.8)
            Text(day.map { Florida.text($0, "d") } ?? "").font(.system(size: size, weight: .bold)).tracking(-0.8)
        }
        .foregroundStyle(photo ? Color.white : .ink)
        .lineLimit(1).minimumScaleFactor(0.7)
    }

    private func bigTicket(_ p: Plan) -> some View {
        let photo = shown(p), ink = photo == nil ? Color.ink : .white, soft = photo == nil ? 0.72 : 0.9
        return Link(destination: p.link ?? URL(string: "wayfind://florida-events")!) {
            HStack(spacing: 0) {
                date(p, month: 13, day: 40, photo: photo != nil)
                    .frame(width: stubWidth)
                    .frame(maxHeight: .infinity)
                VStack(alignment: .leading, spacing: 2) {
                    if photo != nil { Spacer(minLength: 0) }
                    Text(PlansEntry.joined(when(p), entry.time(p), family == .systemLarge ? nil : entry.miles(p) ?? p.city)).font(.system(size: 12, weight: .bold)).textCase(.uppercase).tracking(0.5).lineLimit(1).minimumScaleFactor(0.7)
                        .foregroundStyle(ink.opacity(soft))
                    Text(p.name).font(.system(size: family == .systemLarge ? 23 : 20, weight: .bold)).tracking(-0.5).lineLimit(2).minimumScaleFactor(0.7)
                    if family == .systemLarge {
                        Text(PlansEntry.joined(p.venue == p.name ? p.city : p.venue ?? p.city, entry.miles(p))).font(.system(size: 13, weight: .medium)).lineLimit(1).minimumScaleFactor(0.75).opacity(soft)
                    }
                    if photo != nil { credit(p).padding(.top, 1) }
                }
                .foregroundStyle(ink)
                .padding(.horizontal, 14).padding(.bottom, photo == nil ? 0 : 9)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .background { ground(photo, TicketShape(cut: stubWidth), glass: stubWidth) }
        }
        .accessibilityElement(children: .combine)
    }

    private var tile: CGSize { family == .systemLarge ? CGSize(width: 68, height: 45) : CGSize(width: 64, height: 44) }

    private func row(_ p: Plan) -> some View {
        let photo = shown(p), shape = TicketShape(cut: tile.height / 2, standing: true, radius: 12, notch: 4)
        return Link(destination: p.link ?? URL(string: "wayfind://florida-events")!) {
            HStack(spacing: 12) {
                date(p, month: 10, day: 21, photo: photo != nil)
                    .shadow(color: .black.opacity(photo == nil ? 0 : 0.55), radius: 3, y: 1)
                    .frame(width: tile.width, height: tile.height)
                    .background {
                        if let photo {
                            picture(photo)
                                .overlay { RadialGradient(colors: [.black.opacity(0.52), .black.opacity(0.24)], center: .center, startRadius: 6, endRadius: 44) }
                                .clipShape(shape).accessibilityHidden(true)
                        } else { ticket(shape) }
                    }
                VStack(alignment: .leading, spacing: 2) {
                    Text(p.name).font(.system(size: 15, weight: .semibold)).tracking(-0.1).lineLimit(1).minimumScaleFactor(0.85).allowsTightening(true)
                    Text(PlansEntry.joined(when(p), entry.time(p), entry.miles(p) ?? p.city, p.free ? "Free" : nil)).font(.system(size: 13)).lineLimit(1).foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.trailing, 4)
            }
            .foregroundStyle(.primary)
            .contentShape(Rectangle())
        }
        .accessibilityElement(children: .combine)
    }

    /// The month and day already stand on the ticket: say Today, Tonight,
    /// Tomorrow or the weekday.
    private func when(_ p: Plan) -> String? {
        let soon = p.day <= Florida.day(Florida.midnight(after: entry.date).addingTimeInterval(3600))
        return soon ? entry.dayWord(p) : Florida.date(p.day).map { Florida.text($0, "EEEE") }
    }

    private var nothing: some View {
        VStack(alignment: .leading, spacing: 2) {
            Image(systemName: "ticket.fill").font(.system(size: 28)).foregroundStyle(Color.ticketBottom).widgetAccentable().accessibilityHidden(true)
            Spacer(minLength: 0)
            Text("New plans soon").font(.system(size: 17, weight: .semibold)).minimumScaleFactor(0.7)
            Text("Wayfind").font(.system(size: 13)).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(18)
        .widgetURL(URL(string: "wayfind://florida-events?utm_source=ios_widget&utm_medium=widget"))
    }
}

private struct Line: Shape {
    var vertical = true
    func path(in r: CGRect) -> Path {
        Path {
            $0.move(to: vertical ? CGPoint(x: r.midX, y: r.minY) : CGPoint(x: r.minX, y: r.midY))
            $0.addLine(to: vertical ? CGPoint(x: r.midX, y: r.maxY) : CGPoint(x: r.maxX, y: r.midY))
        }
    }
}
