import SwiftUI
import WidgetKit

private extension Color {
    static let ground = Color(red: 15 / 255, green: 65 / 255, blue: 82 / 255)
    static let groundDark = Color(red: 11 / 255, green: 47 / 255, blue: 59 / 255)
    static let stub = Color(red: 28 / 255, green: 90 / 255, blue: 110 / 255)
    static let ticket = Color(red: 1, green: 145 / 255, blue: 66 / 255)
    static let ink = Color(red: 42 / 255, green: 18 / 255, blue: 0)
}

/// A ticket with 2 half circles cut out: at x = cut on its long sides, or at
/// y = cut when it stands. One shape, so it also reads on a tinted Home Screen.
struct TicketShape: Shape {
    var cut: CGFloat
    var standing = false
    var radius: CGFloat = 16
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
    let entry: PlansEntry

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
        .containerBackground(scheme == .dark ? Color.groundDark : Color.ground, for: .widget)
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
            VStack(alignment: .leading, spacing: 6) {
                Text(entry.dayWord(p)).font(.system(size: 14, weight: .bold, design: .rounded)).lineLimit(1).minimumScaleFactor(0.7)
                    .frame(height: 22)
                Text(p.name).font(.system(size: 17, weight: .bold, design: .rounded)).lineLimit(4).minimumScaleFactor(0.7)
                Spacer(minLength: 0)
                Text(PlansEntry.joined(entry.time(p), entry.miles(p) ?? p.city)).font(.system(size: 13, weight: .semibold, design: .rounded)).lineLimit(1).minimumScaleFactor(0.7).opacity(0.85)
            }
            .foregroundStyle(Color.ink)
            .padding(.horizontal, 14).padding(.vertical, 10)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            .background(TicketShape(cut: 36, standing: true, radius: 18, notch: 6).fill(Color.ticket).widgetAccentable())
            .padding(-6)
            .widgetURL(p.link)
        } else { nothing }
    }

    private var medium: some View {
        Group {
            if let p = entry.plans.first {
                VStack(spacing: 8) {
                    bigTicket(p).frame(maxHeight: .infinity)
                    if entry.plans.count > 1 { row(entry.plans[1], compact: true) }
                }
                .padding(-4)
                .widgetURL(p.link)
            } else { nothing }
        }
    }

    private var large: some View {
        Group {
            if let p = entry.plans.first {
                VStack(alignment: .leading, spacing: 0) {
                    bigTicket(p).frame(height: 104)
                    HStack {
                        Text(entry.area == "Near you" ? "Near you" : "Wayfind · \(entry.area)").font(.system(size: 15, weight: .semibold, design: .rounded)).foregroundStyle(.white).lineLimit(1)
                        Spacer()
                    }
                    .padding(.horizontal, 4).padding(.top, 12).padding(.bottom, 4)
                    VStack(spacing: 0) {
                        ForEach(entry.plans.dropFirst().prefix(4), id: \.self) { row($0, compact: false).frame(maxHeight: .infinity) }
                    }
                }
                .padding(-4)
                .widgetURL(p.link)
            } else { nothing }
        }
    }

    private func bigTicket(_ p: Plan) -> some View {
        let day = Florida.date(p.day)
        return Link(destination: p.link ?? URL(string: "wayfind://florida-events")!) {
            HStack(spacing: 0) {
                VStack(spacing: -2) {
                    Text(day.map { Florida.text($0, "EEE") } ?? "").font(.system(size: 15, weight: .semibold, design: .rounded))
                    Text(day.map { Florida.text($0, "d") } ?? "").font(.system(size: 34, weight: .bold, design: .rounded))
                }
                .frame(width: 70)
                .overlay(alignment: .trailing) {
                    Line().stroke(Color.ink.opacity(0.4), style: StrokeStyle(lineWidth: 1.5, dash: [4, 4])).frame(width: 1.5).padding(.vertical, 6)
                }
                VStack(alignment: .leading, spacing: 4) {
                    Text(p.name).font(.system(size: 17, weight: .bold, design: .rounded)).lineLimit(2).minimumScaleFactor(0.75)
                    Text(PlansEntry.joined(entry.dayWord(p), entry.time(p), entry.miles(p))).font(.system(size: 14, weight: .semibold, design: .rounded)).lineLimit(1).minimumScaleFactor(0.7).opacity(0.85)
                    if family == .systemLarge, let v = p.venue ?? p.city, v != p.name {
                        Text(v).font(.system(size: 14, design: .rounded)).lineLimit(1).minimumScaleFactor(0.8).opacity(0.85)
                    }
                }
                .padding(.horizontal, 14)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .foregroundStyle(Color.ink)
            .frame(maxHeight: .infinity)
            .background(TicketShape(cut: 70).fill(Color.ticket).widgetAccentable())
        }
        .accessibilityElement(children: .combine)
    }

    private func row(_ p: Plan, compact: Bool) -> some View {
        let day = Florida.date(p.day)
        return Link(destination: p.link ?? URL(string: "wayfind://florida-events")!) {
            HStack(spacing: 12) {
                VStack(spacing: 0) {
                    Text(day.map { Florida.text($0, "EEE") } ?? "").font(.system(size: 12, design: .rounded))
                    Text(day.map { Florida.text($0, "d") } ?? "").font(.system(size: 15, weight: .bold, design: .rounded))
                }
                .frame(width: 48, height: 40)
                .background(TicketShape(cut: 20, standing: true, radius: 9, notch: 4).fill(Color.stub))
                VStack(alignment: .leading, spacing: 2) {
                    Text(p.name).font(.system(size: 14, weight: .semibold, design: .rounded)).lineLimit(1).minimumScaleFactor(0.8)
                    Text(PlansEntry.joined(entry.dayWord(p), entry.time(p), entry.miles(p) ?? p.city, p.free ? "Free" : nil)).font(.system(size: 13, design: .rounded)).lineLimit(1).minimumScaleFactor(0.8).opacity(0.78)
                }
                Spacer(minLength: 0)
            }
            .foregroundStyle(.white)
        }
        .frame(height: compact ? 40 : nil)
        .accessibilityElement(children: .combine)
    }

    private var nothing: some View {
        VStack(alignment: .leading, spacing: 4) {
            Image(systemName: "ticket.fill").font(.system(size: 30)).foregroundStyle(Color.ticket).widgetAccentable().accessibilityHidden(true)
            Spacer(minLength: 0)
            Text("Wayfind").font(.system(size: 14, design: .rounded)).opacity(0.78)
            Text("New plans soon").font(.system(size: 18, weight: .bold, design: .rounded)).minimumScaleFactor(0.7)
        }
        .foregroundStyle(.white)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .widgetURL(URL(string: "wayfind://florida-events?utm_source=ios_widget&utm_medium=widget"))
    }
}

private struct Line: Shape {
    func path(in r: CGRect) -> Path { Path { $0.move(to: CGPoint(x: r.midX, y: r.minY)); $0.addLine(to: CGPoint(x: r.midX, y: r.maxY)) } }
}
