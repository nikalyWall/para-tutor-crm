// Local Telegram transport. Only this process uses the bot credential.
import Foundation
import Security

typealias Object = [String: Any]
private let username = "ParaNAparu_bot"
private let service = "app.para.tutor.telegram"
private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}
private enum Failure: String, Error {
    case keychain, network, invalid, webhook, conflict, unavailable, denied
}
private func credential() throws -> String {
    let q: Object = [kSecClass as String: kSecClassGenericPassword,
                     kSecAttrAccount as String: username, kSecAttrService as String: service,
                     kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
    var item: CFTypeRef?
    guard SecItemCopyMatching(q as CFDictionary, &item) == errSecSuccess,
          let data = item as? Data, let value = String(data: data, encoding: .utf8),
          value.range(of: #"^[0-9]+:[a-zA-Z0-9_-]{25,}$"#, options: .regularExpression) != nil
    else { throw Failure.keychain }
    return value
}
private func out(_ obj: Object) {
    guard var data = try? JSONSerialization.data(withJSONObject: obj) else { exit(1) }
    data.append(10)
    FileHandle.standardOutput.write(data)
}
private func safeUpdates(_ input: [Object]) -> [Object] {
    input.compactMap { update in
        guard let id = update["update_id"] as? NSNumber else { return nil }
        var result: Object = ["update_id": id]
        let cb = update["callback_query"] as? Object
        guard let message = (cb?["message"] ?? update["message"]) as? Object,
              let chat = message["chat"] as? Object, chat["type"] as? String == "private",
              let chatId = chat["id"] as? NSNumber,
              let sender = (cb?["from"] ?? message["from"]) as? Object,
              sender["id"] as? NSNumber == chatId, sender["is_bot"] as? Bool == false
        else { return result }
        let context: Object = ["chat": ["id": chatId, "type": "private"], "from": ["id": chatId]]
        if let cb, let key = cb["data"] as? String, let query = cb["id"] as? String {
            result["callback_query"] = ["message": context, "from": ["id": chatId], "data": key, "id": query] as Object
        } else if let text = message["text"] as? String, text.count < 90,
                  ["/start", "/windows", "/stop", "/help"].contains(text) || text.hasPrefix("/start ") {
            result["message"] = context.merging(["text": text]) { _, new in new }
        }
        return result
    }
}
@main struct Pilot {
    static func main() async {
        let config = URLSessionConfiguration.ephemeral
        config.urlCache = nil
        config.httpCookieStorage = nil
        config.urlCredentialStorage = nil
        let session = URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
        defer { session.invalidateAndCancel() }
        do {
            let token = try credential()
            func call(_ method: String, _ body: Object = [:]) async throws -> Any {
                let url = URL(string: "https://api.telegram.org/bot" + token + "/" + method)!
                var req = URLRequest(url: url, timeoutInterval: 25)
                req.httpMethod = "POST"
                req.setValue("application/json", forHTTPHeaderField: "Content-Type")
                req.httpBody = try JSONSerialization.data(withJSONObject: body)
                let (data, response) = try await session.data(for: req)
                let http = (response as? HTTPURLResponse)?.statusCode
                if http == 409 { throw Failure.conflict }
                if http == 401 { throw Failure.invalid }
                guard http == 200, let obj = try JSONSerialization.jsonObject(with: data) as? Object,
                      obj["ok"] as? Bool == true, let value = obj["result"] else { throw Failure.unavailable }
                return value
            }
            guard let me = try await call("getMe") as? Object, me["is_bot"] as? Bool == true,
                  (me["username"] as? String)?.lowercased() == username.lowercased() else { throw Failure.invalid }
            guard let hook = try await call("getWebhookInfo") as? Object, hook["url"] as? String == ""
                else { throw Failure.webhook }
            out(["ready": username])
            while let line = readLine() {
                do {
                    guard let obj = try JSONSerialization.jsonObject(with: Data(line.utf8)) as? Object,
                          let method = obj["method"] as? String, let body = obj["body"] as? Object
                        else { throw Failure.denied }
                    switch method {
                    case "getUpdates":
                        let updates = try await call(method, body)
                        out(["updates": safeUpdates(updates as? [Object] ?? [])])
                    case "answerCallbackQuery", "sendMessage":
                        _ = try await call(method, body)
                        out(["ok": true])
                    default: throw Failure.denied
                    }
                } catch { out(["error": (error as? Failure ?? .network).rawValue]) }
            }
        } catch { out(["error": (error as? Failure ?? .network).rawValue]) }
    }
}
