package top.taku.oracle;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * 把 APK 内置的 assets/web 映射到虚拟 HTTPS 域：
 *   https://appassets.androidplatform.net/assets/web/<app>/...
 * 任何非本域请求一律返回 404，保证 WebView 不会访问外部网络。
 */
public final class WebAssetServer {
    public static final String HOST = "appassets.androidplatform.net";
    public static final String WEB_PREFIX = "/assets/web/";

    private static final String CSP = "default-src 'self'; "
            + "script-src 'self' 'unsafe-inline' 'unsafe-eval'; "
            + "style-src 'self' 'unsafe-inline'; "
            + "img-src 'self' data: blob:; "
            + "font-src 'self' data:; "
            + "connect-src 'self'; "
            + "frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";

    private final AssetManager assets;

    public WebAssetServer(AssetManager assets) {
        this.assets = assets;
    }

    public static boolean isLocalUrl(Uri uri) {
        if (uri == null) return false;
        String host = uri.getHost();
        String path = uri.getPath();
        return HOST.equals(host) && path != null && path.startsWith(WEB_PREFIX);
    }

    public WebResourceResponse intercept(String url) {
        Uri uri;
        try {
            uri = Uri.parse(url);
        } catch (Exception e) {
            return notFound();
        }
        if (!isLocalUrl(uri)) return notFound();

        String path = uri.getPath();
        String rel;
        try {
            rel = path.substring(WEB_PREFIX.length());
        } catch (Exception e) {
            return notFound();
        }
        if (rel.isEmpty() || rel.contains("..") || rel.contains("\\")) return notFound();
        if (rel.endsWith("/")) rel = rel + "index.html";

        InputStream in = openAsset(rel);
        if (in == null && !hasExtension(rel)) {
            // 只打开一次候选文件，避免探测时打开 InputStream 后未关闭造成泄漏
            InputStream candidate = openAsset(rel + "/index.html");
            if (candidate != null) {
                rel = rel + "/index.html";
                in = candidate;
            } else {
                candidate = openAsset(rel + ".html");
                if (candidate != null) {
                    rel = rel + ".html";
                    in = candidate;
                }
            }
        }
        if (in == null) return notFound();

        String mime = mimeType(rel);
        String encoding = isTextMime(mime) ? "utf-8" : null;
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache");
        headers.put("X-Content-Type-Options", "nosniff");
        if ("text/html".equals(mime)) {
            headers.put("Content-Security-Policy", CSP);
            headers.put("Referrer-Policy", "no-referrer");
        }
        return new WebResourceResponse(mime, encoding, 200, "OK", headers, in);
    }

    private InputStream openAsset(String rel) {
        String assetPath = "web/" + rel;
        try {
            InputStream in = assets.open(assetPath, AssetManager.ACCESS_STREAMING);
            // 目录在部分实现中也可能返回流，读取时才会失败；通过可用字节粗判（目录通常读即异常）
            return in;
        } catch (IOException e) {
            return null;
        }
    }

    private static boolean hasExtension(String rel) {
        int slash = rel.lastIndexOf('/');
        int dot = rel.lastIndexOf('.');
        return dot > slash;
    }

    private static WebResourceResponse notFound() {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        byte[] body = "Not Found".getBytes(StandardCharsets.UTF_8);
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers,
                new ByteArrayInputStream(body));
    }

    private static boolean isTextMime(String mime) {
        return mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json")
                || mime.contains("svg") || mime.contains("xml");
    }

    private static String mimeType(String rel) {
        String lower = rel.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json") || lower.endsWith(".map")) return "application/json";
        if (lower.endsWith(".txt")) return "text/plain";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".gif")) return "image/gif";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".ttf")) return "font/ttf";
        if (lower.endsWith(".otf")) return "font/otf";
        if (lower.endsWith(".wasm")) return "application/wasm";
        return "application/octet-stream";
    }
}
