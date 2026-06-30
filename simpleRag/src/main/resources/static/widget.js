(function () {
    var script = document.currentScript;
    var apiUrl = script.getAttribute("data-api-url") || "http://localhost:8080";
    var apiKey = script.getAttribute("data-api-key") || "portfolio-rag-key-2026";
    var title = script.getAttribute("data-title") || "Ask about me!";
    var placeholder = script.getAttribute("data-placeholder") || "Ask me anything...";

    var styles = document.createElement("style");
    styles.textContent = [
        "#prg-widget * { box-sizing: border-box; margin: 0; padding: 0; }",
        "#prg-widget { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }",
        "#prg-bubble {",
        "  position: fixed; bottom: 24px; right: 24px; z-index: 999999;",
        "  width: 60px; height: 60px; border-radius: 50%;",
        "  background: #2563eb; color: #fff; border: none; cursor: pointer;",
        "  box-shadow: 0 4px 16px rgba(0,0,0,0.2);",
        "  display: flex; align-items: center; justify-content: center;",
        "  font-size: 28px; transition: transform 0.2s;",
        "}",
        "#prg-bubble:hover { transform: scale(1.1); }",
        "#prg-bubble svg { width: 28px; height: 28px; fill: currentColor; }",
        "#prg-panel {",
        "  position: fixed; bottom: 96px; right: 24px; z-index: 999999;",
        "  width: 360px; max-height: 520px; border-radius: 16px;",
        "  background: #fff; box-shadow: 0 8px 32px rgba(0,0,0,0.18);",
        "  display: none; flex-direction: column; overflow: hidden;",
        "  border: 1px solid #e5e7eb;",
        "}",
        "@media (max-width: 480px) {",
        "  #prg-panel { width: calc(100vw - 32px); right: 16px; bottom: 88px; }",
        "  #prg-bubble { right: 16px; bottom: 16px; }",
        "}",
        "#prg-header {",
        "  background: #2563eb; color: #fff; padding: 16px 20px;",
        "  font-weight: 600; font-size: 15px;",
        "  display: flex; justify-content: space-between; align-items: center;",
        "}",
        "#prg-close { background: none; border: none; color: #fff; cursor: pointer; font-size: 20px; opacity: 0.8; }",
        "#prg-close:hover { opacity: 1; }",
        "#prg-messages {",
        "  flex: 1; overflow-y: auto; padding: 16px;",
        "  display: flex; flex-direction: column; gap: 10px;",
        "  min-height: 200px; max-height: 360px;",
        "}",
        "#prg-welcome {",
        "  color: #6b7280; font-size: 14px; text-align: center;",
        "  padding: 24px 16px; line-height: 1.6;",
        "}",
        ".prg-msg {",
        "  max-width: 85%; padding: 10px 14px; border-radius: 12px;",
        "  font-size: 14px; line-height: 1.5; white-space: pre-wrap;",
        "}",
        ".prg-user { align-self: flex-end; background: #2563eb; color: #fff; }",
        ".prg-bot { align-self: flex-start; background: #f3f4f6; color: #111827; }",
        ".prg-error { align-self: flex-start; background: #fef2f2; color: #dc2626; }",
        "#prg-input-wrap {",
        "  display: flex; border-top: 1px solid #e5e7eb; padding: 12px; gap: 8px;",
        "}",
        "#prg-input {",
        "  flex: 1; border: 1px solid #d1d5db; border-radius: 24px;",
        "  padding: 10px 16px; font-size: 14px; outline: none;",
        "}",
        "#prg-input:focus { border-color: #2563eb; }",
        "#prg-send {",
        "  background: #2563eb; color: #fff; border: none; border-radius: 50%;",
        "  width: 40px; height: 40px; cursor: pointer;",
        "  display: flex; align-items: center; justify-content: center;",
        "  font-size: 18px; flex-shrink: 0;",
        "}",
        "#prg-send:hover { background: #1d4ed8; }",
        "#prg-send:disabled { opacity: 0.5; cursor: not-allowed; }",
        ".prg-typing {",
        "  align-self: flex-start; background: #f3f4f6; color: #6b7280;",
        "  padding: 10px 18px; border-radius: 12px; font-size: 14px;",
        "  animation: prg-pulse 1.4s infinite;",
        "}",
        "@keyframes prg-pulse {",
        "  0%, 100% { opacity: 0.4; } 50% { opacity: 1; }",
        "}"
    ].join("\n");
    document.head.appendChild(styles);

    var bubble = document.createElement("button");
    bubble.id = "prg-bubble";
    bubble.setAttribute("aria-label", "Open chat");
    bubble.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12z"/></svg>';
    document.body.appendChild(bubble);

    var panel = document.createElement("div");
    panel.id = "prg-panel";
    panel.innerHTML = [
        '<div id="prg-header">',
        '  <span>' + title + '</span>',
        '  <button id="prg-close">&times;</button>',
        '</div>',
        '<div id="prg-messages">',
        '  <div id="prg-welcome">Hi! Ask me anything about the person behind this site. Skills, projects, experience — go ahead!</div>',
        '</div>',
        '<div id="prg-input-wrap">',
        '  <input id="prg-input" type="text" placeholder="' + placeholder + '" />',
        '  <button id="prg-send" aria-label="Send">&rarr;</button>',
        '</div>'
    ].join("");
    document.body.appendChild(panel);

    var open = false;
    var messages = document.getElementById("prg-messages");
    var input = document.getElementById("prg-input");
    var sendBtn = document.getElementById("prg-send");
    var welcome = document.getElementById("prg-welcome");

    function toggle() {
        open = !open;
        panel.style.display = open ? "flex" : "none";
        bubble.style.display = open ? "none" : "flex";
        if (open) input.focus();
    }

    bubble.addEventListener("click", toggle);
    document.getElementById("prg-close").addEventListener("click", toggle);

    function addMessage(text, className) {
        if (welcome) welcome.style.display = "none";
        var el = document.createElement("div");
        el.className = "prg-msg " + className;
        el.textContent = text;
        messages.appendChild(el);
        messages.scrollTop = messages.scrollHeight;
        return el;
    }

    function showTyping() {
        var el = document.createElement("div");
        el.className = "prg-typing";
        el.id = "prg-typing";
        el.textContent = "Thinking...";
        messages.appendChild(el);
        messages.scrollTop = messages.scrollHeight;
        return el;
    }

    function send() {
        var text = input.value.trim();
        if (!text) return;
        input.value = "";
        addMessage(text, "prg-user");
        var typing = showTyping();
        sendBtn.disabled = true;

        fetch(apiUrl + "/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-API-Key": apiKey
            },
            body: JSON.stringify({ query: text })
        })
        .then(function (r) {
            if (!r.ok) throw new Error("Server error: " + r.status);
            return r.json();
        })
        .then(function (data) {
            typing.remove();
            addMessage(data.answer, "prg-bot");
        })
        .catch(function (err) {
            typing.remove();
            addMessage("Sorry, something went wrong: " + err.message, "prg-error");
        })
        .finally(function () {
            sendBtn.disabled = false;
        });
    }

    sendBtn.addEventListener("click", send);
    input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") send();
    });
})();
