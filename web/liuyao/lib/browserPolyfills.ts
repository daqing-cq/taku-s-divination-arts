/**
 * 老旧安卓自带浏览器 / 微信、微博、飞书、抖音等内嵌 WebView（常见 Chromium 70–100）
 * 缺失部分 ES2022 运行时方法时的最小 polyfill。
 * 以内联脚本放在 <body> 开头执行，早于 Next.js 客户端 bundle，避免运行时 TypeError 导致无法 hydration。
 */
export const BROWSER_POLYFILLS = `(function () {
  var g = typeof globalThis !== "undefined" ? globalThis : window;
  if (typeof g.globalThis === "undefined") {
    try { g.globalThis = g; } catch (e) {}
  }
  if (!Array.prototype.at) {
    Object.defineProperty(Array.prototype, "at", {
      value: function (n) {
        n = Math.trunc(n) || 0;
        if (n < 0) n += this.length;
        if (n < 0 || n >= this.length) return undefined;
        return this[n];
      },
      writable: true,
      configurable: true
    });
  }
  if (!String.prototype.at) {
    Object.defineProperty(String.prototype, "at", {
      value: function (n) {
        n = Math.trunc(n) || 0;
        if (n < 0) n += this.length;
        if (n < 0 || n >= this.length) return undefined;
        return this[n];
      },
      writable: true,
      configurable: true
    });
  }
  if (!String.prototype.replaceAll) {
    Object.defineProperty(String.prototype, "replaceAll", {
      value: function (search, replacement) {
        if (search instanceof RegExp) {
          if (!search.global) throw new TypeError("replaceAll must be called with a global RegExp");
          return this.replace(search, replacement);
        }
        return this.split(String(search)).join(String(replacement));
      },
      writable: true,
      configurable: true
    });
  }
  if (!Object.hasOwn) {
    Object.hasOwn = function (obj, prop) {
      return Object.prototype.hasOwnProperty.call(obj, prop);
    };
  }
  if (!Array.prototype.findLast) {
    Object.defineProperty(Array.prototype, "findLast", {
      value: function (fn, thisArg) {
        for (var i = this.length - 1; i >= 0; i--) {
          if (fn.call(thisArg, this[i], i, this)) return this[i];
        }
        return undefined;
      },
      writable: true,
      configurable: true
    });
  }
  if (!Array.prototype.findLastIndex) {
    Object.defineProperty(Array.prototype, "findLastIndex", {
      value: function (fn, thisArg) {
        for (var i = this.length - 1; i >= 0; i--) {
          if (fn.call(thisArg, this[i], i, this)) return i;
        }
        return -1;
      },
      writable: true,
      configurable: true
    });
  }
  if (!Array.prototype.flatMap) {
    Object.defineProperty(Array.prototype, "flatMap", {
      value: function (fn, thisArg) {
        var result = [];
        for (var i = 0; i < this.length; i++) {
          var mapped = fn.call(thisArg, this[i], i, this);
          if (Array.isArray(mapped)) {
            for (var j = 0; j < mapped.length; j++) result.push(mapped[j]);
          } else {
            result.push(mapped);
          }
        }
        return result;
      },
      writable: true,
      configurable: true
    });
  }
  if (!Array.prototype.flat) {
    Object.defineProperty(Array.prototype, "flat", {
      value: function (depth) {
        depth = depth === undefined ? 1 : Number(depth);
        var result = [];
        (function flatten(arr, d) {
          for (var i = 0; i < arr.length; i++) {
            if (Array.isArray(arr[i]) && d > 0) flatten(arr[i], d - 1);
            else result.push(arr[i]);
          }
        })(this, depth);
        return result;
      },
      writable: true,
      configurable: true
    });
  }
  if (!Object.fromEntries) {
    Object.fromEntries = function (entries) {
      var obj = {};
      if (entries == null) throw new TypeError("Object.fromEntries requires an iterable");
      var list = typeof entries[Symbol.iterator] === "function" ? entries : Object.entries(entries);
      for (var i = 0; i < list.length; i++) {
        var pair = list[i];
        obj[pair[0]] = pair[1];
      }
      return obj;
    };
  }
  if (!g.queueMicrotask) {
    g.queueMicrotask = function (cb) {
      Promise.resolve().then(cb);
    };
  }
  if (!Promise.allSettled) {
    Promise.allSettled = function (iterable) {
      return Promise.all(Array.from(iterable).map(function (p) {
        return Promise.resolve(p).then(
          function (value) { return { status: "fulfilled", value: value }; },
          function (reason) { return { status: "rejected", reason: reason }; }
        );
      }));
    };
  }
})();`;
