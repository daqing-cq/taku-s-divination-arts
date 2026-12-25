// App 原生 AI 桥接（离线版）：
// window.aiChat({ messages, maxTokens, temperature, stream, onDelta }) -> Promise<string>
(function () {
  'use strict';
  var pending = {};

  window.__nativeAI = {
    _delta: function (id, text) {
      var p = pending[id];
      if (p && typeof p.onDelta === 'function') {
        try { p.onDelta(text); } catch (e) {}
      }
    },
    _done: function (id, fullText) {
      var p = pending[id];
      if (!p) return;
      delete pending[id];
      p.resolve(typeof fullText === 'string' ? fullText : '');
    },
    _error: function (id, message) {
      var p = pending[id];
      if (!p) return;
      delete pending[id];
      p.reject(new Error(String(message || 'AI 请求失败')));
    }
  };

  window.aiChat = function (opts) {
    opts = opts || {};
    if (!window.AndroidApp || typeof window.AndroidApp.aiChat !== 'function') {
      return Promise.reject(new Error('当前环境不支持 AI 调用，请在 App 内使用'));
    }
    return new Promise(function (resolve, reject) {
      var id = 'ai_' + Date.now() + '_' + Math.random().toString(36).slice(2);
      pending[id] = { resolve: resolve, reject: reject, onDelta: opts.onDelta };
      try {
        window.AndroidApp.aiChat(id, JSON.stringify({
          messages: opts.messages || [],
          maxTokens: opts.maxTokens || 2500,
          temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.7,
          stream: !!opts.stream
        }));
      } catch (e) {
        delete pending[id];
        reject(e);
      }
    });
  };
})();
