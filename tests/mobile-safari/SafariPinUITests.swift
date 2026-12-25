import XCTest

@MainActor
final class SafariPinUITests: XCTestCase {
    func testWatersideTabRoundTripKeepsBothFilters() {
        continueAfterFailure = false
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.activate()

        dismissLocationPrompt(in: safari)
        let reload = safari.buttons["ReloadButton"].firstMatch
        XCTAssertTrue(reload.waitForExistence(timeout: 15), "Safari loaded the shared guide")
        reload.tap()
        dismissLocationPrompt(in: safari)
        assertFilters(in: safari, phase: "After refresh")

        let map = safari.buttons["Map"].firstMatch
        XCTAssertTrue(map.waitForExistence(timeout: 12), "Map is available in the filtered guide")
        map.tap()
        let pin = safari.buttons["Waterside Place, New Year's Eve at Waterside Place"].firstMatch
        XCTAssertTrue(pin.waitForExistence(timeout: 20), "The Waterside map pin is ready")
        pin.tap()

        let details = safari.links["Open details"].firstMatch
        XCTAssertTrue(details.waitForExistence(timeout: 12), "The Waterside pin opens its details card")
        details.tap()
        let organizerTitle = safari.staticTexts["New Year's Eve at Waterside Place"].firstMatch
        XCTAssertTrue(organizerTitle.waitForExistence(timeout: 25), "The organizer's event page loaded")
        let address = safari.textFields["TabBarItemTitle"].firstMatch
        XCTAssertTrue(address.waitForExistence(timeout: 10), "Safari shows the organizer's address")
        XCTAssertTrue(String(describing: address.value).contains("lakewoodranch.com"), "Open details leads to Lakewood Ranch")

        let allTabs = safari.buttons["TabOverviewButton"].firstMatch
        if !allTabs.exists {
            let more = safari.buttons["MoreMenuButton"].firstMatch
            XCTAssertTrue(more.exists, "Safari exposes its tab controls")
            more.tap()
        }
        XCTAssertTrue(allTabs.waitForExistence(timeout: 8), "Safari tab overview is available")
        allTabs.tap()
        let guide = safari.descendants(matching: .any).matching(NSPredicate(
            format: "identifier BEGINSWITH %@ AND label CONTAINS[c] %@ AND label CONTAINS[c] %@",
            "TabOverviewItemView", "New Year's Eve", "Wayfind"
        )).firstMatch
        XCTAssertTrue(guide.waitForExistence(timeout: 10), "The original Wayfind guide is still open in its own tab")
        guide.tap()
        dismissLocationPrompt(in: safari)
        assertFilters(in: safari, phase: "After switching back from Waterside")
    }

    private func dismissLocationPrompt(in safari: XCUIApplication) {
        let deny = safari.buttons.matching(NSPredicate(format: "label IN %@", ["Don’t Allow", "Don't Allow"])).firstMatch
        if deny.waitForExistence(timeout: 3) {
            deny.tap()
        }
    }

    private func assertFilters(in safari: XCUIApplication, phase: String) {
        let midnight = safari.switches.matching(NSPredicate(format: "label BEGINSWITH %@", "Midnight countdown")).firstMatch
        XCTAssertTrue(midnight.waitForExistence(timeout: 15), "\(phase): Midnight countdown is available")
        XCTAssertEqual(midnight.value as? String, "1", "\(phase): Midnight countdown must stay selected")

        let toolbar = safari.otherElements["Filter New Year's Eve plans"].firstMatch
        let filters = toolbar.descendants(matching: .any).matching(NSPredicate(
            format: "label == %@ OR label BEGINSWITH %@",
            "Filters", "Filters "
        )).firstMatch
        XCTAssertTrue(filters.waitForExistence(timeout: 8), "\(phase): Filters opens the plan choices")
        filters.tap()
        let family = safari.switches["Family"].firstMatch
        XCTAssertTrue(family.waitForExistence(timeout: 8), "\(phase): Family is available")
        XCTAssertEqual(family.value as? String, "1", "\(phase): Family must stay selected")

        let done = safari.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Show New Year")).firstMatch
        XCTAssertTrue(done.exists, "\(phase): The filter sheet can be closed")
        done.tap()
        print("\(phase): Family and Midnight countdown are selected")
    }
}
