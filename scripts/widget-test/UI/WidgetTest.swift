import XCTest

/// Sanal iPhone'da Olsun widget'larını gerçekten ana ekrana ekler ve ekran görüntüsü alır
final class WidgetTest: XCTestCase {
  let sb = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  func shot(_ n: String) {
    sleep(2)
    try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/w-\(n).png"))
  }
  func dump(_ n: String) { try? sb.debugDescription.write(toFile: "/tmp/w-\(n).txt", atomically: true, encoding: .utf8) }
  func tap(_ label: String, _ t: TimeInterval = 8) -> Bool {
    let e = sb.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] %@ AND (elementType == 9 OR elementType == 75 OR elementType == 56)", label)).firstMatch
    guard e.waitForExistence(timeout: t) else { return false }
    e.tap(); return true
  }
  func testAdd() {
    let app = XCUIApplication(bundleIdentifier: "com.gizra35.olsun")
    app.activate(); sleep(12)
    for page in 0..<3 {
      XCUIDevice.shared.press(.home); sleep(2); XCUIDevice.shared.press(.home); sleep(1)
      sb.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.72)).press(forDuration: 3); sleep(2)
      shot("\(page)-1titre")
      _ = tap("Edit"); sleep(2)
      if !tap("Add Widget") { dump("\(page)-ekle"); shot("\(page)-hata"); return }
      sleep(4); shot("\(page)-2galeri")
      let f = sb.searchFields.firstMatch
      if f.waitForExistence(timeout: 6) { f.tap(); sleep(1); f.typeText("Olsun"); sleep(4) }
      shot("\(page)-3ara"); dump("\(page)-ara")
      let c = sb.collectionViews.cells.matching(NSPredicate(format: "label CONTAINS 'Olsun'")).firstMatch
      if c.exists { c.tap() } else if !tap("Olsun") { sb.staticTexts["Olsun"].firstMatch.tap() }
      sleep(4)
      for _ in 0..<page { sb.swipeLeft(); sleep(2) }
      shot("\(page)-4onizleme"); dump("\(page)-onizleme")
      if !tap("Add Widget") { return }
      sleep(3); _ = tap("Done", 4); sleep(8)
      shot("\(page)-5sonuc")
    }
  }
}
