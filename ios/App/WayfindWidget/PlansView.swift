import SwiftUI
import WidgetKit

// The look (owner, 2026-12-24: "more premium and match apple style"): the
// system's own white or black ground, SF Pro, hairlines instead of boxes, and
// one colored thing, the ticket. Everything else is ink and gray.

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
    private let stubWidth: CGFloat = 78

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
            let photo = shown(p)
            VStack(alignment: .leading, spacing: 0) {
                Text(entry.dayWord(p)).font(.system(size: 13, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.7)
                    .frame(height: 38)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .overlay(alignment: .bottom) { perforation(vertical: false).padding(.horizontal, -2) }
                if photo != nil { Spacer(minLength: 0) }
                Text(p.name).font(.system(size: 18, weight: .semibold)).tracking(-0.3).lineLimit(photo == nil ? 3 : 2).minimumScaleFactor(0.75)
                    .foregroundStyle(photo == nil ? Color.ink : .white)
                    .padding(.top, 10)
                if photo == nil { Spacer(minLength: 4) }
                Text(PlansEntry.joined(entry.time(p), entry.miles(p) ?? p.city)).font(.system(size: 13, weight: .medium)).lineLimit(1).minimumScaleFactor(0.7).opacity(photo == nil ? 0.72 : 0.9)
                    .foregroundStyle(photo == nil ? Color.ink : .white)
                if photo != nil { credit(p).padding(.top, 2) }
            }
            .foregroundStyle(Color.ink)
            .padding(.horizontal, 14).padding(.bottom, photo == nil ? 13 : 8)
            .background {
                ticket(TicketShape(cut: 38, standing: true, notch: 6))
                if let photo { picture(photo).padding(.top, 38).clipShape(TicketShape(cut: 38, standing: true, notch: 6)) }
            }
            .padding(edge)
            .widgetURL(p.link)
        } else { nothing }
    }

    @ViewBuilder private var medium: some View {
        if let p = entry.plans.first {
            VStack(spacing: 0) {
                bigTicket(p).frame(maxHeight: .infinity)
                if entry.plans.count > 1 { row(entry.plans[1]).frame(height: 50).padding(.horizontal, 4).padding(.top, 3) }
            }
            .padding(edge)
            .widgetURL(p.link)
        } else { nothing }
    }

    @ViewBuilder private var large: some View {
        if let p = entry.plans.first {
            let rest = Array(entry.plans.dropFirst().prefix(4))
            VStack(alignment: .leading, spacing: 0) {
                bigTicket(p).frame(height: shown(p) == nil ? 108 : 124)
                Text(entry.area == "Near you" ? "Near you" : "Near \(entry.area)").font(.system(size: 13, weight: .semibold)).foregroundStyle(.secondary).lineLimit(1)
                    .padding(.leading, 14).padding(.top, 13).padding(.bottom, 1)
                VStack(spacing: 0) {
                    ForEach(rest, id: \.self) { plan in
                        row(plan).frame(maxHeight: .infinity)
                            .overlay(alignment: .bottom) {
                                if plan != rest.last { Rectangle().fill(.primary.opacity(0.12)).frame(height: 0.5).padding(.leading, stubWidth - 8) }
                            }
                    }
                }
                .padding(.horizontal, 4)
            }
            .padding(edge)
            .widgetURL(p.link)
        } else { nothing }
    }

    // MARK: Parts

    private func ticket(_ shape: TicketShape) -> some View {
        shape.fill(LinearGradient(colors: [.ticketTop, .ticketBottom], startPoint: .top, endPoint: .bottom)).widgetAccentable()
    }

    /// The event's photo, or nil on a tinted Home Screen, where iOS paints
    /// everything in one color and a picture under words cannot be read.
    private func shown(_ p: Plan) -> UIImage? { mode == .fullColor ? entry.photo(p) : nil }

    /// Fills its place, and is darker at the bottom so white words read on any photo.
    private func picture(_ image: UIImage) -> some View {
        Color.black
            .overlay { Image(uiImage: image).resizable().scaledToFill() }
            .clipped()
            .overlay { LinearGradient(stops: [.init(color: .black.opacity(0.1), location: 0), .init(color: .black.opacity(0.45), location: 0.45), .init(color: .black.opacity(0.78), location: 1)], startPoint: .top, endPoint: .bottom) }
            .accessibilityHidden(true)
    }

    private func credit(_ p: Plan) -> some View {
        Text(p.photo?.credit ?? "").font(.system(size: 8)).lineLimit(1).minimumScaleFactor(0.8).foregroundStyle(.white.opacity(0.8))
    }

    private func perforation(vertical: Bool) -> some View {
        Line(vertical: vertical).stroke(Color.ink.opacity(0.32), style: StrokeStyle(lineWidth: 1.5, lineCap: .round, dash: [0.1, 5]))
            .frame(width: vertical ? 1.5 : nil, height: vertical ? nil : 1.5)
    }

    private func bigTicket(_ p: Plan) -> some View {
        let day = Florida.date(p.day), photo = shown(p)
        return Link(destination: p.link ?? URL(string: "wayfind://florida-events")!) {
            HStack(spacing: 0) {
                VStack(spacing: -1) {
                    Text(day.map { Florida.text($0, "EEE") } ?? "").font(.system(size: 13, weight: .semibold)).textCase(.uppercase).tracking(0.4).opacity(0.72)
                    Text(day.map { Florida.text($0, "d") } ?? "").font(.system(size: 38, weight: .semibold)).tracking(-1)
                }
                .frame(width: stubWidth)
                .frame(maxHeight: .infinity)
                .overlay(alignment: .trailing) { perforation(vertical: true).padding(.vertical, 12) }
                VStack(alignment: .leading, spacing: 3) {
                    if photo != nil { Spacer(minLength: 0) }
                    Text(p.name).font(.system(size: 19, weight: .semibold)).tracking(-0.3).lineLimit(2).minimumScaleFactor(0.75)
                    Text(PlansEntry.joined(entry.dayWord(p), entry.time(p), entry.miles(p))).font(.system(size: 14, weight: .medium)).lineLimit(1).minimumScaleFactor(0.7).opacity(photo == nil ? 0.72 : 0.92)
                    if family == .systemLarge, let v = p.venue ?? p.city, v != p.name {
                        Text(v).font(.system(size: 14)).lineLimit(1).minimumScaleFactor(0.8).opacity(photo == nil ? 0.72 : 0.92)
                    }
                    if photo != nil { credit(p) }
                }
                .foregroundStyle(photo == nil ? Color.ink : .white)
                .padding(.horizontal, 16).padding(.bottom, photo == nil ? 0 : 8)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .foregroundStyle(Color.ink)
            .background {
                ticket(TicketShape(cut: stubWidth))
                if let photo { picture(photo).padding(.leading, stubWidth).clipShape(TicketShape(cut: stubWidth)) }
            }
        }
        .accessibilityElement(children: .combine)
    }

    private func row(_ p: Plan) -> some View {
        let day = Florida.date(p.day)
        return Link(destination: p.link ?? URL(string: "wayfind://florida-events")!) {
            HStack(spacing: 0) {
                VStack(spacing: -1) {
                    Text(day.map { Florida.text($0, "EEE") } ?? "").font(.system(size: 11, weight: .semibold)).textCase(.uppercase).tracking(0.3).foregroundStyle(.secondary)
                    Text(day.map { Florida.text($0, "d") } ?? "").font(.system(size: 20)).tracking(-0.3)
                }
                .frame(width: stubWidth - 8 - 6).padding(.trailing, 6)
                VStack(alignment: .leading, spacing: 1) {
                    Text(p.name).font(.system(size: 15, weight: .medium)).lineLimit(1).minimumScaleFactor(0.85).allowsTightening(true)
                    Text(rowMeta(p)).font(.system(size: 13)).lineLimit(1).foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.trailing, 6)
                if p.photo?.small == true, let photo = shown(p) {
                    Image(uiImage: photo).resizable().scaledToFill().frame(width: 40, height: 40).clipShape(RoundedRectangle(cornerRadius: 9, style: .continuous))
                        .padding(.trailing, 6).accessibilityHidden(true)
                }
            }
            .foregroundStyle(.primary)
            .contentShape(Rectangle())
        }
        .accessibilityElement(children: .combine)
    }

    /// The date already stands at the left, so only Today and Tomorrow are said
    /// again. A later day says where it is when its hour is not known.
    private func rowMeta(_ p: Plan) -> String {
        let soon = p.day <= Florida.day(Florida.midnight(after: entry.date).addingTimeInterval(3600))
        let when = soon ? PlansEntry.joined(entry.dayWord(p), entry.time(p)) : entry.time(p) ?? p.city ?? entry.dayWord(p)
        return PlansEntry.joined(when, entry.miles(p) ?? (when == p.city ? nil : p.city), p.free ? "Free" : nil)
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
