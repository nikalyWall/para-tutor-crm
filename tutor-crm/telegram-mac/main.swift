import AppKit
import Security
import Foundation

private let username = "ParaNAparu_bot"
private let service = "app.para.tutor.telegram"
private let label = "Пара · @\(username)"
private let saved = "Токен @\(username) сохранён в Связке ключей. Можно закрыть окно."
private let retry = "Не удалось связаться с Telegram. Проверьте соединение и повторите попытку."

struct Identity: Decodable {
    struct Bot: Decodable { let is_bot: Bool; let username: String? }
    let ok: Bool
    let result: Bot?
}
func validFormat(_ token: String) -> Bool {
    token.utf8.count <= 200 && token.range(of: #"^[0-9]+:[a-zA-Z0-9_-]{25,}$"#, options: .regularExpression) != nil
}
func matches(_ data: Data) -> Bool {
    guard let response = try? JSONDecoder().decode(Identity.self, from: data),
          response.ok, let bot = response.result else { return false }
    return bot.is_bot && bot.username?.lowercased() == username.lowercased()
}
func store(_ token: String) -> OSStatus {
    let identity: [String:Any] = [kSecClass as String:kSecClassGenericPassword,
        kSecAttrService as String:service, kSecAttrAccount as String:username]
    let value = Data(token.utf8)
    var entry = identity
    entry[kSecValueData as String] = value
    entry[kSecAttrLabel as String] = label
    let status = SecItemAdd(entry as CFDictionary, nil)
    if status != errSecDuplicateItem { return status }
    return SecItemUpdate(identity as CFDictionary, [kSecValueData as String:value] as CFDictionary)
}
final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}
final class Panel: NSObject, NSApplicationDelegate {
    let window = NSWindow(contentRect: NSRect(x:0,y:0,width:500,height:308),styleMask:[.titled,.closable],backing:.buffered,defer:false)
    let field = NSSecureTextField(frame:NSRect(x:26,y:146,width:448,height:32))
    let feedback = NSTextField(wrappingLabelWithString:"")
    let submit = NSButton()
    func applicationDidFinishLaunching(_ notification: Notification) {
        let bar = NSMenu()
        let main = NSMenu()
        main.addItem(withTitle:"Закрыть",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        bar.addItem(NSMenuItem()); bar.items[0].submenu = main
        let edit = NSMenu(title:"Правка")
        edit.addItem(withTitle:"Вставить",action:#selector(NSText.paste(_:)),keyEquivalent:"v")
        edit.addItem(withTitle:"Выделить всё",action:#selector(NSText.selectAll(_:)),keyEquivalent:"a")
        bar.addItem(NSMenuItem()); bar.items[1].submenu = edit
        NSApp.mainMenu = bar
        window.title = "Пара · Настройка Telegram"
        window.isReleasedWhenClosed = false
        window.isRestorable = false
        let view = window.contentView!
        let heading = NSTextField(labelWithString:"Подключение @\(username)")
        heading.font = .systemFont(ofSize:23,weight:.semibold)
        heading.frame = NSRect(x:24,y:251,width:450,height:34)
        view.addSubview(heading)
        let info = NSTextField(wrappingLabelWithString:"Скопируйте токен из сообщения @BotFather и вставьте его сюда. Для проверки приложение отправит токен только в Telegram. Рассылка останется выключенной.")
        info.font = .systemFont(ofSize:14)
        info.frame = NSRect(x:24,y:186,width:450,height:60)
        view.addSubview(info)
        field.placeholderString = "Токен бота"
        field.setAccessibilityLabel("Токен бота")
        field.controlSize = .large
        field.font = .systemFont(ofSize:16)
        view.addSubview(field)
        feedback.stringValue = "После проверки токен сохранится в Связке ключей на этом Mac."
        feedback.textColor = .secondaryLabelColor
        feedback.frame = NSRect(x:24,y:78,width:450,height:54)
        view.addSubview(feedback)
        submit.title = "Проверить и сохранить"
        submit.target = self; submit.action = #selector(validateToken)
        submit.bezelStyle = .rounded
        submit.controlSize = .large
        submit.keyEquivalent = "\r"
        submit.frame = NSRect(x:247,y:21,width:233,height:42)
        view.addSubview(submit)
        let cancel = NSButton(title:"Закрыть",target: NSApp,action:#selector(NSApplication.terminate(_:)))
        cancel.bezelStyle = .rounded
        cancel.frame = NSRect(x:15,y:25,width:110,height:34)
        view.addSubview(cancel)
        window.center(); window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(field); NSApp.activate(ignoringOtherApps:true)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    @objc func validateToken(){
        let token = field.stringValue.trimmingCharacters(in:.whitespacesAndNewlines)
        field.stringValue = ""
        guard validFormat(token), let url = URL(string:"https://api.telegram.org/bot"+token+"/getMe") else {
            feedback.stringValue = "Вставьте только токен целиком, без текста сообщения и пробелов."
            window.makeFirstResponder(field)
            return
        }
        submit.isEnabled = false; field.isEnabled = false
        feedback.stringValue = "Проверяю имя бота через Telegram…"
        var request = URLRequest(url:url)
        request.httpMethod = "POST";request.timeoutInterval = 15
        let config = URLSessionConfiguration.ephemeral
        config.urlCache = nil;config.httpCookieStorage = nil;config.urlCredentialStorage = nil
        let session = URLSession(configuration:config,delegate:NoRedirect(),delegateQueue:nil)
        session.dataTask(with:request){[weak self] data, response, error in
            defer {session.finishTasksAndInvalidate()}
            let result: String
            if error != nil || data == nil {result = retry}
            else if (response as? HTTPURLResponse)?.statusCode != 200 {
                result = "Telegram не подтвердил токен. Проверьте его в @BotFather и вставьте ещё раз."
            } else if !matches(data!) {
                result = "Это не @\(username). Токен не сохранён."
            } else {
                result = store(token) == errSecSuccess ? saved : "Не удалось сохранить токен в Связке ключей. Проверьте доступ и повторите."
            }
            DispatchQueue.main.async { [weak self] in
                guard let self else {return}
                self.feedback.stringValue = result
                self.submit.isEnabled = result != saved;self.field.isEnabled = result != saved
                if result == saved { self.feedback.textColor = .systemGreen }
                else { self.window.makeFirstResponder(self.field) }
            }
        }.resume()
    }
}
if CommandLine.arguments.contains("--self-test") {
    precondition(!validFormat("https://example.org") && !validFormat("123:wrong"))
    precondition(validFormat("123:"+String(repeating:"x",count:35)))
    precondition(matches(Data(#"{"ok":true,"result":{"is_bot":true,"username":"ParaNAparu_bot"}}"#.utf8)))
    precondition(matches(Data(#"{"ok":true,"result":{"is_bot":true,"username":"paranaparu_bot"}}"#.utf8)))
    precondition(!matches(Data(#"{"ok":true,"result":{"is_bot":true,"username":"ParaNAparuBot"}}"#.utf8)))
    precondition(!matches(Data(#"{"ok":true,"result":{"is_bot":true,"username":"OtherBot"}}"#.utf8)))
    precondition(!matches(Data(#"{"ok":false}"#.utf8)))
    print("Offline format and identity checks OK")
} else {
    let application = NSApplication.shared
    application.setActivationPolicy(.regular)
    let panel = Panel()
    application.delegate = panel
    application.run()
}
