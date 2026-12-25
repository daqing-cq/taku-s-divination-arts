package top.taku.oracle;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** 离线网页容器：只加载 APK 内置资源，不导航到任何外部网址。 */
public abstract class WebActivity extends Activity {
    protected WebView webView;
    private WebBridge bridge;
    private WebAssetServer assetServer;

    private ValueCallback<Uri[]> filePathCallback;
    private static final int REQ_FILE_CHOOSER = 4101;
    private boolean goingHome = false;
    private String homeReturnFromUrl = null;

    protected abstract String startUrl();

    /**
     * 可选：指定「返回主页」地址。返回非 null 时，按系统返回键不再逐步回退 WebView 历史，
     * 而是直接回到该主页；已经位于主页时再按返回则退出当前界面。
     */
    protected String backHomeUrl() {
        return null;
    }

    /** 判断 url 是否为目标主页（兼容目录地址与 index.html）。 */
    protected boolean isBackHomeUrl(String url) {
        String home = backHomeUrl();
        if (home == null || url == null) return false;
        try {
            Uri u = Uri.parse(url);
            Uri h = Uri.parse(home);
            if (!WebAssetServer.HOST.equals(u.getHost()) || !WebAssetServer.HOST.equals(h.getHost())) return false;
            String up = u.getPath();
            String hp = h.getPath();
            if (up == null || hp == null) return false;
            if (hp.endsWith("/")) return up.equals(hp) || up.equals(hp + "index.html");
            return up.equals(hp);
        } catch (Exception e) {
            return false;
        }
    }

    protected abstract int pageBackgroundColor();

    protected abstract int statusBarColor();

    protected abstract boolean useLightSystemBars();

    protected boolean allowFileChooser() {
        return false;
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window window = getWindow();
        window.setStatusBarColor(statusBarColor());
        window.setNavigationBarColor(statusBarColor());
        applySystemBarIcons(useLightSystemBars());

        assetServer = new WebAssetServer(getAssets());

        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        webView.setBackgroundColor(pageBackgroundColor());
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(false);
        s.setAllowFileAccess(false);
        // 允许读取用户通过系统文件选择器选中的 content:// JSON（历史记录导入需要）；
        // 外部导航与外部资源请求仍被 shouldOverrideUrlLoading / shouldInterceptRequest / CSP 拦截。
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setGeolocationEnabled(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            s.setSafeBrowsingEnabled(false);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetServer.intercept(request.getUrl().toString());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                // 仅允许留在内置离线资源域内；外部链接一律拦截
                return !WebAssetServer.isLocalUrl(uri);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (webView == null || view != webView) return;
                if (isBackHomeUrl(url)) {
                    // 主页不保留历史栈：从主页按返回直接退出网页界面，而不是回到旧卦象
                    try {
                        view.clearHistory();
                    } catch (Exception ignored) {
                    }
                    goingHome = false;
                    homeReturnFromUrl = null;
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsAlert(WebView view, String url, String message, final android.webkit.JsResult result) {
                if (isFinishing() || isDestroyed()) {
                    result.cancel();
                    return true;
                }
                try {
                    new android.app.AlertDialog.Builder(WebActivity.this)
                            .setMessage(message)
                            .setPositiveButton(android.R.string.ok, (dialog, which) -> result.confirm())
                            .setOnCancelListener(dialog -> result.cancel())
                            .show();
                } catch (Exception e) {
                    result.cancel();
                }
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message, final android.webkit.JsResult result) {
                if (isFinishing() || isDestroyed()) {
                    result.cancel();
                    return true;
                }
                try {
                    new android.app.AlertDialog.Builder(WebActivity.this)
                            .setMessage(message)
                            .setPositiveButton(android.R.string.ok, (dialog, which) -> result.confirm())
                            .setNegativeButton(android.R.string.cancel, (dialog, which) -> result.cancel())
                            .setOnCancelListener(dialog -> result.cancel())
                            .show();
                } catch (Exception e) {
                    result.cancel();
                }
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (!allowFileChooser()) {
                    callback.onReceiveValue(null);
                    return false;
                }
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                    filePathCallback = null;
                }
                filePathCallback = callback;
                try {
                    Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    startActivityForResult(Intent.createChooser(intent, "选择 JSON 文件"), REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        bridge = new WebBridge(this, webView);
        webView.addJavascriptInterface(bridge, "AndroidApp");
        setContentView(webView);
        webView.loadUrl(startUrl());
    }

    private void applySystemBarIcons(boolean lightBackground) {
        int flags = 0;
        if (lightBackground) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
        }
        getWindow().getDecorView().setSystemUiVisibility(flags);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE_CHOOSER) {
            if (filePathCallback == null) return;
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        String home = backHomeUrl();
        if (home != null) {
            String current = webView.getUrl();
            boolean atHome = current == null || current.isEmpty() || isBackHomeUrl(current);
            // 已位于主页；或刚刚从该页面发起返回主页、主页尚未加载完成时再按返回：退出到 App 开屏首页
            boolean pendingHome = goingHome && current != null && current.equals(homeReturnFromUrl);
            if (atHome || pendingHome) {
                goingHome = false;
                homeReturnFromUrl = null;
                super.onBackPressed();
            } else {
                // 任意子页面（手动排卦 / 生成排盘 / 历史卦象 / 连续多个结果页）按返回一律回主页
                goingHome = true;
                homeReturnFromUrl = current;
                webView.loadUrl(home);
            }
            return;
        }
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (filePathCallback != null) {
            filePathCallback.onReceiveValue(null);
            filePathCallback = null;
        }
        if (bridge != null) bridge.destroy();
        if (webView != null) {
            try {
                webView.stopLoading();
                webView.removeJavascriptInterface("AndroidApp");
                webView.setWebChromeClient(null);
                webView.setWebViewClient(new WebViewClient());
                webView.destroy();
            } catch (Exception ignored) {
            }
            webView = null;
        }
        super.onDestroy();
    }
}
