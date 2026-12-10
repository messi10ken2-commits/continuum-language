import XCTest

final class NativeUITests: XCTestCase {
    func testSharedAccountPersistsInKeychainAndLogoutClearsIt() throws {
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier: "com.continuum.language.dev")
        app.launch()
        func tap(_ title: String, last: Bool = false) {
            let buttons = app.webViews.buttons.matching(NSPredicate(format: "label == %@", title))
            let button = last ? buttons.element(boundBy: max(0, buttons.count - 1)) : buttons.firstMatch
            XCTAssertTrue(button.waitForExistence(timeout: 90), title)
            let keyboard = app.keyboards.firstMatch
            func unobstructed() -> Bool {
                button.isHittable && (!keyboard.exists || !button.frame.intersects(keyboard.frame))
            }
            for _ in 0..<12 {
                if unobstructed() { break }
                app.swipeUp(velocity: .fast)
            }
            XCTAssertTrue(unobstructed(), "\(title) must be visible above the keyboard")
            button.tap()
        }
        tap("Already a member? Sign in")
        let email = app.webViews.textFields["Email"]
        XCTAssertTrue(email.waitForExistence(timeout: 20))
        email.tap(); email.typeText("native-e2e@example.test")
        let password = app.webViews.secureTextFields.firstMatch
        password.tap(); password.typeText("native-e2e-password-123")
        tap("Sign in", last: true)
        let signedIn = XCTAttachment(screenshot: app.screenshot()); signedIn.name = "After sign-in attempt"; signedIn.lifetime = .keepAlways; add(signedIn)
        print("NATIVE_SIGNIN_ACCESSIBILITY", app.debugDescription)
        tap("Account")
        XCTAssertTrue(app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "Native QA learner")).firstMatch.waitForExistence(timeout: 90))
        app.terminate(); app.launch()
        tap("Account")
        XCTAssertTrue(app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "Native QA learner")).firstMatch.waitForExistence(timeout: 90))
        let screenshot = XCTAttachment(screenshot: app.screenshot()); screenshot.name = "Native account restored from Keychain"; screenshot.lifetime = .keepAlways; add(screenshot)
        XCUIDevice.shared.orientation = .landscapeLeft
        let landscape = XCTAttachment(screenshot: app.screenshot()); landscape.name = "Native account in landscape"; landscape.lifetime = .keepAlways; add(landscape)
        XCUIDevice.shared.orientation = .portrait
        tap("Sign out")
        XCTAssertTrue(app.webViews.buttons["Already a member? Sign in"].waitForExistence(timeout: 90))
        app.terminate(); app.launch()
        // Native resume may route a signed-out user to Account instead of Welcome.
        // Verify authentication is required, rather than depending on the landing tab.
        let welcomeSignIn = app.webViews.buttons["Already a member? Sign in"]
        let signedOutEmail = app.webViews.textFields["Email"]
        let signedOutScreen = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            welcomeSignIn.exists || signedOutEmail.exists
        }, object: app)
        XCTAssertEqual(XCTWaiter.wait(for: [signedOutScreen], timeout: 90), .completed)
        if welcomeSignIn.exists { tap("Already a member? Sign in") }
        XCTAssertTrue(signedOutEmail.waitForExistence(timeout: 20))
        XCTAssertTrue(app.webViews.secureTextFields.firstMatch.exists)
        XCTAssertTrue(app.webViews.buttons.matching(NSPredicate(format: "label == %@", "Sign in")).firstMatch.exists)
        XCTAssertFalse(app.webViews.buttons["Sign out"].exists)
        XCTAssertFalse(app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "Native QA learner")).firstMatch.exists)
    }
    func testStoreScreenshotsUseSyntheticAccount() throws {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication(bundleIdentifier: "com.continuum.language.dev")
        app.launch()
        func tapVisible(_ title: String) {
            let matches = app.webViews.buttons.matching(NSPredicate(format: "label == %@", title))
            XCTAssertTrue(matches.firstMatch.waitForExistence(timeout: 90), title)
            for _ in 0..<12 {
                if let button = matches.allElementsBoundByIndex.reversed().first(where: { $0.isHittable && (!app.keyboards.firstMatch.exists || !$0.frame.intersects(app.keyboards.firstMatch.frame)) }) { button.tap(); return }
                app.swipeUp(velocity: .fast)
            }
            XCTFail("No accessible button: \(title)")
        }
        tapVisible("Already a member? Sign in")
        let email = app.webViews.textFields["Email"]
        XCTAssertTrue(email.waitForExistence(timeout: 20))
        email.tap(); email.typeText("store-demo@example.test")
        let password = app.webViews.secureTextFields.firstMatch
        password.tap(); password.typeText("store-demo-fixture-123")
        tapVisible("Sign in")
        // Navigation is present before authentication finishes. Wait for the
        // signed-in Account render so its redirect cannot undo the first tab tap.
        XCTAssertTrue(app.webViews.buttons["Sign out"].waitForExistence(timeout: 90))
        let keyboardHidden = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: app.keyboards.firstMatch)
        XCTAssertEqual(XCTWaiter.wait(for: [keyboardHidden], timeout: 15), .completed)
        for (index, screen, heading) in [(1, "Overview", "Your course progress"), (2, "Learn", "Chapters"), (3, "Practice", "Practice Studio"), (4, "Classes", "Your classes and practice")] {
            tapVisible(screen)
            XCTAssertTrue(app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", heading)).firstMatch.waitForExistence(timeout: 90), heading)
            // Allow the native keyboard/viewport transition and local media decode to settle.
            Thread.sleep(forTimeInterval: 3)
            let image = XCTAttachment(screenshot: app.screenshot())
            image.name = "Store-EN-0\(index)-\(screen)"
            image.lifetime = .keepAlways
            add(image)
        }
        tapVisible("Account")
        tapVisible("Sign out")
    }

}
