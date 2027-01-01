import SwiftUI
import UIKit
import HealthKit
import Security

private enum StepsError: Error {
    case message(String)
    var text: String {
        if case let .message(value) = self { return value }
        return "Could not sync steps."
    }
}

private struct Session: Codable {
    let account: String
    let cookie: String
}

private enum SessionVault {
    private static let service = "app.laurdo.steps.session"
    static func read() -> Session? {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service, kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne]
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return nil }
        return try? JSONDecoder().decode(Session.self, from: data)
    }
    static func clear() {
        SecItemDelete([kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service] as CFDictionary)
    }
    static func save(_ session: Session) throws {
        let data = try JSONEncoder().encode(session)
        clear()
        let status = SecItemAdd([kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service, kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly] as CFDictionary, nil)
        guard status == errSecSuccess else { throw StepsError.message("Could not securely save the session.") }
    }
}

private struct LaurdoAPI {
    private let base = URL(string: "https://laurdo-staging.vercel.app/api")!
    private let client: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.httpCookieStorage = nil
        config.timeoutIntervalForRequest = 15
        return URLSession(configuration: config)
    }()
    private func request(_ path: String, cookies: String? = nil, csrf: String? = nil,
                         body: [String: Any]? = nil) async throws -> (Int, [String: Any], [HTTPCookie]) {
        let url = base.appendingPathComponent(path)
        var req = URLRequest(url: url)
        req.setValue(TimeZone.current.identifier, forHTTPHeaderField: "X-Time-Zone")
        if let cookies { req.setValue(cookies, forHTTPHeaderField: "Cookie") }
        if let csrf { req.setValue(csrf, forHTTPHeaderField: "X-CSRF-Token") }
        if let body {
            req.httpMethod = "POST"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let (data, response) = try await client.data(for: req)
        guard let http = response as? HTTPURLResponse else { throw StepsError.message("Invalid server response.") }
        let headers = Dictionary(uniqueKeysWithValues: http.allHeaderFields.compactMap { key, value -> (String, String)? in
            guard let key = key as? String, let value = value as? String else { return nil }
            return (key, value)
        })
        let cookies = HTTPCookie.cookies(withResponseHeaderFields: headers, for: url)
        let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
        return (http.statusCode, json, cookies)
    }
    private func csrf(_ session: String? = nil) async throws -> (String, String) {
        let (code, json, cookies) = try await request("auth/csrf", cookies: session)
        guard code == 200, let token = json["csrfToken"] as? String,
              let cookie = cookies.first(where: { $0.name == "__Host-laurdo_csrf" }) else {
            throw StepsError.message("Could not establish a secure session.")
        }
        return (token, "\(cookie.name)=\(cookie.value)")
    }
    func login(email: String, password: String) async throws -> Session {
        let (token, cookie) = try await csrf()
        let (code, json, cookies) = try await request("auth/login", cookies: cookie, csrf: token,
            body: ["email": email, "password": password])
        guard code == 200, let data = json["data"] as? [String: Any],
              let user = data["user"] as? [String: Any], let id = user["id"] as? String,
              let session = cookies.first(where: { $0.name == "__Host-laurdo_session" }) else {
            throw StepsError.message("Sign-in failed. Check your details and connection.")
        }
        return Session(account: id, cookie: "\(session.name)=\(session.value)")
    }
    func upload(_ days: [(String, Int)], session: Session) async throws {
        let (token, cookie) = try await csrf(session.cookie)
        for (date, steps) in days {
            let (code, _, _) = try await request("reports/steps/sync", cookies: session.cookie + "; " + cookie,
                csrf: token, body: ["accountId": session.account, "date": date, "steps": steps])
            if code == 401 || code == 403 { throw StepsError.message("Sign in again to resume syncing.") }
            guard code == 200 else { throw StepsError.message("Sync failed. Try again when online.") }
        }
    }
}

@MainActor
final class StepHealth: ObservableObject {
    static let shared = StepHealth()
    private let health = HKHealthStore()
    private let stepType = HKQuantityType.quantityType(forIdentifier: .stepCount)!
    private let api = LaurdoAPI()
    private var observer: HKObserverQuery?
    private var syncing = false
    @Published var signedIn = SessionVault.read() != nil
    @Published var enabled = UserDefaults.standard.bool(forKey: "stepsEnabled")
    @Published var status = "Sign in to sync daily steps."
    @Published var today = 0

    func signIn(_ email: String, _ password: String) async {
        do {
            let session = try await api.login(email: email, password: password)
            try SessionVault.save(session)
            signedIn = true
            status = "Signed in. Enable Apple Health step sync."
        } catch { status = (error as? StepsError)?.text ?? "Could not sign in." }
    }

    func signOut() async {
        await disable()
        SessionVault.clear()
        signedIn = false
        status = "Signed out."
    }

    func enable() async {
        guard signedIn, HKHealthStore.isHealthDataAvailable() else {
            status = "Sign in on a device with Apple Health available."
            return
        }
        do {
            try await health.requestAuthorization(toShare: [], read: [stepType])
            enabled = true
            UserDefaults.standard.set(true, forKey: "stepsEnabled")
            installObserver()
            try await health.enableBackgroundDelivery(for: stepType, frequency: .hourly)
            await sync()
        } catch {
            enabled = false
            UserDefaults.standard.set(false, forKey: "stepsEnabled")
            if let observer { health.stop(observer) }
            observer = nil
            status = "Could not enable Apple Health sync. Check Health permissions."
        }
    }

    func disable() async {
        enabled = false
        UserDefaults.standard.set(false, forKey: "stepsEnabled")
        if let observer { health.stop(observer) }
        observer = nil
        try? await health.disableBackgroundDelivery(for: stepType)
        status = "Automatic sync is off."
    }

    func installObserver() {
        guard enabled, signedIn, observer == nil, HKHealthStore.isHealthDataAvailable() else { return }
        let query = HKObserverQuery(sampleType: stepType, predicate: nil) { [weak self] _, completion, error in
            Task { @MainActor in
                if error == nil { await self?.sync() }
                completion()
            }
        }
        observer = query
        health.execute(query)
    }

    private func count(from: Date, to: Date) async throws -> Int {
        try await withCheckedThrowingContinuation { continuation in
            let predicate = HKQuery.predicateForSamples(withStart: from, end: to, options: [])
            let query = HKStatisticsQuery(quantityType: stepType, quantitySamplePredicate: predicate,
                options: .cumulativeSum) { _, stats, error in
                if let error { continuation.resume(throwing: error); return }
                let value = stats?.sumQuantity()?.doubleValue(for: .count()) ?? 0
                continuation.resume(returning: min(200000, max(0, Int(value.rounded()))))
            }
            health.execute(query)
        }
    }

    func sync() async {
        guard enabled, let session = SessionVault.read(), !syncing else { return }
        syncing = true
        defer { syncing = false }
        let calendar = Calendar.current
        let start = calendar.startOfDay(for: Date())
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = .current
        formatter.dateFormat = "yyyy-MM-dd"
        do {
            var days: [(String, Int)] = []
            // Re-read recent days to include delayed Watch/Health updates.
            for offset in 0..<7 {
                guard let day = calendar.date(byAdding: .day, value: -offset, to: start),
                      let end = calendar.date(byAdding: .day, value: 1, to: day) else { continue }
                let total = try await count(from: day, to: end)
                if offset == 0 { today = total }
                if total > 0 { days.append((formatter.string(from: day), total)) }
            }
            guard enabled, SessionVault.read()?.account == session.account else { return }
            guard !days.isEmpty else {
                status = "No step data found. Check Apple Health access and try again."
                return
            }
            try await api.upload(days, session: session)
            status = "Last synced at " + Date().formatted(date: .omitted, time: .short)
        } catch {
            status = (error as? StepsError)?.text ?? "Sync pending. Open Laurdo when online to retry."
        }
    }
}

@MainActor
final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        StepHealth.shared.installObserver()
        return true
    }
}

@main
@MainActor
struct LaurdoStepsApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @StateObject private var steps = StepHealth.shared
    @Environment(\.scenePhase) private var phase
    @State private var email = ""
    @State private var password = ""
    var body: some Scene {
        WindowGroup {
            NavigationStack {
                Form {
                    Section("Daily steps") {
                        Text(steps.today.formatted()).font(.largeTitle.bold()).foregroundStyle(.indigo)
                        Text(steps.status).font(.footnote)
                    }
                    if steps.signedIn {
                        Section {
                            if steps.enabled {
                                Button("Sync now") { Task { await steps.sync() } }
                                Button("Disable automatic steps") { Task { await steps.disable() } }
                            } else {
                                Button("Enable Apple Health steps") { Task { await steps.enable() } }
                            }
                            Button("Sign out", role: .destructive) { Task { await steps.signOut() } }
                        }
                    } else {
                        Section("Sign in to Laurdo Staging") {
                            TextField("Email", text: $email).textContentType(.emailAddress)
                                .textInputAutocapitalization(.never).keyboardType(.emailAddress)
                            SecureField("Password", text: $password).textContentType(.password)
                            Button("Sign in") {
                                let secret = password
                                password = ""
                                Task { await steps.signIn(email, secret) }
                            }.disabled(email.isEmpty || password.isEmpty)
                        }
                    }
                }
                .tint(.indigo)
                .navigationTitle("Laurdo")
                .task { steps.installObserver(); await steps.sync() }
                .onChange(of: phase) { value in
                    if value == .active { Task { await steps.sync() } }
                }
            }
        }
    }
}
