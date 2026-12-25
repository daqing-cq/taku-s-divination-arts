package top.taku.oracle;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * 暴露给离线网页的 JS 桥接：
 * - AndroidApp.aiChat(requestId, requestJson)：调用原生 AI 模块
 * - AndroidApp.saveTextFile(fileName, content)：导出历史 JSON 到本机下载目录
 */
public final class WebBridge {
    private final Activity activity;
    private final WebView webView;
    private volatile boolean destroyed = false;

    public WebBridge(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
    }

    public void destroy() {
        destroyed = true;
    }

    @JavascriptInterface
    public void aiChat(final String requestId, final String requestJson) {
        if (destroyed) return;
        final String id = requestId == null ? "" : requestId;
        Context appCtx = activity.getApplicationContext();
        AiClient.chat(appCtx, id, requestJson, new AiClient.Callback() {
            @Override
            public void onDelta(String text) {
                eval("(function(){try{if(window.__nativeAI&&window.__nativeAI._delta){window.__nativeAI._delta("
                        + jsQuote(id) + "," + jsQuote(text) + ");}}catch(e){}})()");
            }

            @Override
            public void onDone(String fullText) {
                eval("(function(){try{if(window.__nativeAI&&window.__nativeAI._done){window.__nativeAI._done("
                        + jsQuote(id) + "," + jsQuote(fullText) + ");}}catch(e){}})()");
            }

            @Override
            public void onError(String message) {
                eval("(function(){try{if(window.__nativeAI&&window.__nativeAI._error){window.__nativeAI._error("
                        + jsQuote(id) + "," + jsQuote(message) + ");}}catch(e){}})()");
            }
        });
    }

    /** 「设置 → 塔罗配置」调试开关，供离线塔罗页面在本地判断牌阵开放时间。 */
    @JavascriptInterface
    public String getTarotDebugConfig() {
        try {
            JSONObject o = new JSONObject();
            o.put("forcePentagram", TarotConfigStore.isForcePentagram(activity));
            o.put("forceSeason", TarotConfigStore.isForceSeason(activity));
            return o.toString();
        } catch (Exception e) {
            return "{\"forcePentagram\":false,\"forceSeason\":false}";
        }
    }

    @JavascriptInterface
    public String saveTextFile(String fileName, String content) {
        if (destroyed) return "";
        String name = sanitizeFileName(fileName);
        String text = content == null ? "" : content;
        String saved;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                saved = saveToDownloads(name, text);
            } else {
                saved = saveToAppDownloads(name, text);
            }
        } catch (Exception e) {
            try {
                saved = saveToAppDownloads(name, text);
            } catch (Exception e2) {
                saved = "";
            }
        }
        final String result = saved == null ? "" : saved;
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (activity.isFinishing()) return;
                if (!result.isEmpty()) {
                    Toast.makeText(activity, "已导出：" + result, Toast.LENGTH_LONG).show();
                } else {
                    Toast.makeText(activity, "导出失败，请重试", Toast.LENGTH_SHORT).show();
                }
            }
        });
        return result;
    }

    private String saveToDownloads(String name, String text) throws Exception {
        Context appCtx = activity.getApplicationContext();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/六爻塔罗");
        Uri uri = appCtx.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IllegalStateException("insert failed");
        try (OutputStream os = appCtx.getContentResolver().openOutputStream(uri)) {
            if (os == null) throw new IllegalStateException("open stream failed");
            os.write(text.getBytes(StandardCharsets.UTF_8));
            os.flush();
        }
        return "下载/六爻塔罗/" + name;
    }

    private String saveToAppDownloads(String name, String text) throws Exception {
        Context appCtx = activity.getApplicationContext();
        File dir = appCtx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) dir = appCtx.getFilesDir();
        if (!dir.exists()) dir.mkdirs();
        File f = new File(dir, name);
        try (FileOutputStream fos = new FileOutputStream(f)) {
            fos.write(text.getBytes(StandardCharsets.UTF_8));
            fos.flush();
        }
        return f.getAbsolutePath();
    }

    private static String sanitizeFileName(String raw) {
        String name = raw == null ? "" : raw.trim();
        name = name.replaceAll("[\\\\/:*?\"<>|\\r\\n]", "_");
        if (name.isEmpty() || name.equals(".") || name.equals("..")) {
            name = "kaiyuan-liuyao-history.json";
        }
        if (name.length() > 120) name = name.substring(0, 120);
        return name;
    }

    private void eval(final String js) {
        if (destroyed) return;
        webView.post(new Runnable() {
            @Override
            public void run() {
                if (destroyed) return;
                try {
                    webView.evaluateJavascript(js, null);
                } catch (Exception ignored) {
                }
            }
        });
    }

    private static String jsQuote(String s) {
        String safe = s == null ? "" : s;
        String quoted = JSONObject.quote(safe);
        return quoted.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
    }
}
