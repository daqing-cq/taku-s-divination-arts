package top.taku.oracle;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.app.Activity;
import android.app.Dialog;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.AssetManager;
import android.net.Uri;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowDialog;
import org.robolectric.shadows.ShadowLooper;
import org.robolectric.shadows.ShadowWebView;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 30)
public class AppSmokeTest {

    @Before
    public void clearPrefs() {
        RuntimeEnvironment.getApplication()
                .getSharedPreferences("daku_oracle_prefs", Context.MODE_PRIVATE).edit().clear().commit();
        // 调试开关测试可能会修改状态，每个用例前也显式复位
        TarotConfigStore.setForcePentagram(RuntimeEnvironment.getApplication(), false);
        TarotConfigStore.setForceSeason(RuntimeEnvironment.getApplication(), false);
    }

    // ---------- helpers ----------
    private static void collect(View v, List<View> out) {
        out.add(v);
        if (v instanceof ViewGroup) {
            ViewGroup g = (ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) collect(g.getChildAt(i), out);
        }
    }

    private static List<View> allViews(Activity a) {
        List<View> out = new ArrayList<>();
        collect(a.getWindow().getDecorView(), out);
        return out;
    }

    private static List<View> allViews(Dialog d) {
        List<View> out = new ArrayList<>();
        collect(d.getWindow().getDecorView(), out);
        return out;
    }

    private static TextView findText(List<View> views, String text) {
        for (View v : views) {
            if (v instanceof TextView && text.contentEquals(((TextView) v).getText())) return (TextView) v;
        }
        return null;
    }

    private static TextView findTextContains(List<View> views, String part) {
        for (View v : views) {
            if (v instanceof TextView && ((TextView) v).getText().toString().contains(part)) return (TextView) v;
        }
        return null;
    }

    private static TextView clickableText(List<View> views, String text) {
        for (View v : views) {
            if (v instanceof TextView && text.contentEquals(((TextView) v).getText()) && v.isClickable()) {
                return (TextView) v;
            }
        }
        return null;
    }

    private static String bodyText(List<View> views) {
        StringBuilder sb = new StringBuilder();
        for (View v : views) {
            if (v instanceof TextView) sb.append(((TextView) v).getText()).append('\n');
        }
        return sb.toString();
    }

    private static void clickRowContaining(Activity a, String text) {
        for (View v : allViews(a)) {
            if (v.isClickable() && v instanceof ViewGroup) {
                List<View> child = new ArrayList<>();
                collect(v, child);
                if (findTextContains(child, text) != null && v != a.getWindow().getDecorView()) {
                    v.performClick();
                    return;
                }
            }
        }
        throw new AssertionError("clickable row with text not found: " + text);
    }

    // ---------- tests ----------
    @Test
    public void mainActivityShowsSplitHomeAndOpensSettings() {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        List<View> views = allViews(a);
        SplitHomeView home = null;
        ImageButton settings = null;
        for (View v : views) {
            if (v instanceof SplitHomeView) home = (SplitHomeView) v;
            if (v instanceof ImageButton && "设置".contentEquals(v.getContentDescription())) settings = (ImageButton) v;
        }
        assertNotNull("SplitHomeView should exist", home);
        assertNotNull("Settings button should exist", settings);
        android.widget.FrameLayout.LayoutParams slp =
                (android.widget.FrameLayout.LayoutParams) settings.getLayoutParams();
        assertTrue("settings button should sit at bottom center",
                (slp.gravity & android.view.Gravity.BOTTOM) == android.view.Gravity.BOTTOM
                        && (slp.gravity & android.view.Gravity.CENTER_HORIZONTAL) == android.view.Gravity.CENTER_HORIZONTAL);
        settings.performClick();
        Intent next = org.robolectric.Shadows.shadowOf(a).getNextStartedActivity();
        assertNotNull(next);
        assertEquals(SettingsActivity.class.getName(), next.getComponent().getClassName());
    }

    private static void tap(View view, float x, float y) {
        long now = android.os.SystemClock.uptimeMillis();
        android.view.MotionEvent down = android.view.MotionEvent.obtain(now, now,
                android.view.MotionEvent.ACTION_DOWN, x, y, 0);
        android.view.MotionEvent up = android.view.MotionEvent.obtain(now, now + 50,
                android.view.MotionEvent.ACTION_UP, x, y, 0);
        view.onTouchEvent(down);
        view.onTouchEvent(up);
        down.recycle();
        up.recycle();
    }

    private static SplitHomeView prepareHome(MainActivity a) {
        SplitHomeView home = null;
        for (View v : allViews(a)) if (v instanceof SplitHomeView) home = (SplitHomeView) v;
        assertNotNull(home);
        home.measure(View.MeasureSpec.makeMeasureSpec(780, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(1600, View.MeasureSpec.EXACTLY));
        home.layout(0, 0, 780, 1600);
        return home;
    }

    @Test
    public void clickingLeftStartsLiuyaoActivity() {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        SplitHomeView home = prepareHome(a);
        tap(home, 180f, 800f);
        ShadowLooper.idleMainLooper(2, java.util.concurrent.TimeUnit.SECONDS);
        Intent leftIntent = org.robolectric.Shadows.shadowOf(a).getNextStartedActivity();
        assertNotNull("left pane should launch LiuyaoActivity", leftIntent);
        assertEquals(LiuyaoActivity.class.getName(), leftIntent.getComponent().getClassName());
    }

    @Test
    public void clickingRightStartsTarotActivity() {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        SplitHomeView home = prepareHome(a);
        tap(home, 600f, 700f);
        ShadowLooper.idleMainLooper(2, java.util.concurrent.TimeUnit.SECONDS);
        Intent rightIntent = org.robolectric.Shadows.shadowOf(a).getNextStartedActivity();
        assertNotNull("right pane should launch TarotActivity", rightIntent);
        assertEquals(TarotActivity.class.getName(), rightIntent.getComponent().getClassName());
    }

    @Test
    public void aiConfigSavesAndSummaryUpdates() {
        AiStore.Config cfg = new AiStore.Config();
        cfg.provider = "DeepSeek";
        cfg.baseUrl = "https://api.deepseek.com/v1";
        cfg.format = AiStore.FORMAT_CHAT;
        cfg.apiKey = "sk-secret";
        cfg.model = "deepseek-chat";
        AiStore.save(RuntimeEnvironment.getApplication(), cfg);

        AiStore.Config loaded = AiStore.load(RuntimeEnvironment.getApplication());
        assertEquals("DeepSeek", loaded.provider);
        assertEquals("https://api.deepseek.com/v1", loaded.baseUrl);
        assertEquals(AiStore.FORMAT_CHAT, loaded.format);
        assertEquals("sk-secret", loaded.apiKey);
        assertEquals("deepseek-chat", loaded.model);
        assertTrue(loaded.isComplete());
        assertEquals("DeepSeek · chat completions · deepseek-chat",
                AiStore.summary(RuntimeEnvironment.getApplication()));
        assertEquals("anthropic", AiStore.formatLabel(AiStore.FORMAT_ANTHROPIC));
        assertEquals("responses", AiStore.formatLabel(AiStore.FORMAT_RESPONSES));
        assertEquals("chat completions", AiStore.formatLabel(AiStore.FORMAT_CHAT));
    }

    @Test
    public void aiConfigPageValidatesAndSaves() {
        ActivityController<AiConfigActivity> ctrl = Robolectric.buildActivity(AiConfigActivity.class).setup();
        AiConfigActivity a = ctrl.get();
        List<EditText> fields = new ArrayList<>();
        for (View v : allViews(a)) if (v instanceof EditText) fields.add((EditText) v);
        assertEquals("should have 4 input fields", 4, fields.size());
        assertEquals("供应商名字", fields.get(0).getHint().toString());
        assertEquals("https://api.example.com/v1", fields.get(1).getHint().toString());
        assertEquals("输入 API Key", fields.get(2).getHint().toString());
        assertEquals("模型 ID", fields.get(3).getHint().toString());

        // empty save shows validation, stays open
        TextView save = findText(allViews(a), "保存配置");
        TextView testBtn = findText(allViews(a), "测试连接");
        assertNotNull(save);
        assertNotNull(testBtn);
        save.performClick();
        assertFalse(a.isFinishing());
        testBtn.performClick();
        assertFalse(a.isFinishing());
        assertEquals("测试连接", testBtn.getText().toString());

        fields.get(0).setText("OpenAI");
        fields.get(1).setText("not-a-url");
        fields.get(2).setText("sk-abc");
        fields.get(3).setText("gpt-4o-mini");
        save.performClick();
        assertFalse("invalid URL should not save", a.isFinishing());

        fields.get(1).setText("https://api.openai.com/v1?x=1");
        save.performClick();
        assertFalse("URL with query string should be rejected", a.isFinishing());

        fields.get(1).setText("https://user:pass@api.openai.com/v1");
        save.performClick();
        assertFalse("URL with embedded credentials should be rejected", a.isFinishing());

        fields.get(1).setText("https://api.openai.com/v1");
        // choose format: open selector by clicking the format box
        TextView formatTv = findText(allViews(a), "chat completions");
        assertNotNull(formatTv);
        ((View) formatTv.getParent()).performClick();
        Dialog formatDialog = ShadowDialog.getLatestDialog();
        assertNotNull(formatDialog);
        assertTrue(formatDialog.isShowing());
        TextView responsesOpt = findText(allViews(formatDialog), "responses");
        assertNotNull(responsesOpt);
        responsesOpt.performClick();
        ShadowLooper.idleMainLooper();
        assertFalse(formatDialog.isShowing());
        assertEquals("responses", findText(allViews(a), "responses").getText().toString());

        save.performClick();
        ShadowLooper.idleMainLooper();
        assertTrue("valid save should finish", a.isFinishing());
        AiStore.Config loaded = AiStore.load(RuntimeEnvironment.getApplication());
        assertEquals("OpenAI", loaded.provider);
        assertEquals("https://api.openai.com/v1", loaded.baseUrl);
        assertEquals("responses", loaded.format);
        assertEquals("sk-abc", loaded.apiKey);
        assertEquals("gpt-4o-mini", loaded.model);
    }

    private static TextView waitForText(Activity a, String part, long timeoutMs) throws Exception {
        long deadline = System.currentTimeMillis() + timeoutMs;
        while (System.currentTimeMillis() < deadline) {
            ShadowLooper.idleMainLooper();
            List<View> views = allViews(a);
            TextView t = findTextContains(views, part);
            if (t != null) return t;
            Thread.sleep(50);
        }
        return null;
    }

    @Test
    public void aiConfigTestConnectionSuccessAndFailure() throws Exception {
        final byte[] okBody = "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":\"连接成功\"}}]}"
                .getBytes(StandardCharsets.UTF_8);
        final byte[] errBody = "{\"error\":{\"message\":\"bad key\"}}".getBytes(StandardCharsets.UTF_8);
        final java.net.ServerSocket server = new java.net.ServerSocket(0, 10, java.net.InetAddress.getByName("127.0.0.1"));
        Thread serverThread = new Thread(() -> {
            while (!server.isClosed()) {
                try (java.net.Socket s = server.accept()) {
                    java.io.InputStream in = s.getInputStream();
                    StringBuilder head = new StringBuilder();
                    int ch;
                    while ((ch = in.read()) != -1) {
                        head.append((char) ch);
                        if (head.length() >= 4 && head.substring(head.length() - 4).equals("\r\n\r\n")) break;
                    }
                    int contentLength = 0;
                    for (String line : head.toString().split("\r\n")) {
                        if (line.toLowerCase().startsWith("content-length:")) {
                            contentLength = Integer.parseInt(line.substring(15).trim());
                        }
                    }
                    int read = 0;
                    byte[] buf = new byte[Math.max(0, contentLength)];
                    while (read < contentLength) {
                        int n = in.read(buf, read, contentLength - read);
                        if (n < 0) break;
                        read += n;
                    }
                    boolean fail = head.indexOf("/err/") >= 0;
                    byte[] body = fail ? errBody : okBody;
                    String status = fail ? "401 Unauthorized" : "200 OK";
                    String headers = "HTTP/1.1 " + status + "\r\n"
                            + "Content-Type: application/json; charset=utf-8\r\n"
                            + "Content-Length: " + body.length + "\r\n"
                            + "Connection: close\r\n\r\n";
                    java.io.OutputStream os = s.getOutputStream();
                    os.write(headers.getBytes(StandardCharsets.UTF_8));
                    os.write(body);
                    os.flush();
                } catch (Exception e) {
                    if (!server.isClosed()) e.printStackTrace();
                }
            }
        }, "mock-ai-server");
        serverThread.setDaemon(true);
        serverThread.start();
        int port = server.getLocalPort();

        try {
            AiConfigActivity a = Robolectric.buildActivity(AiConfigActivity.class).setup().get();
            List<EditText> fields = new ArrayList<>();
            for (View v : allViews(a)) if (v instanceof EditText) fields.add((EditText) v);
            fields.get(0).setText("本地测试");
            fields.get(1).setText("http://127.0.0.1:" + port + "/v1");
            fields.get(2).setText("test-key");
            fields.get(3).setText("test-model");

            TextView testBtn = findText(allViews(a), "测试连接");
            testBtn.performClick();
            TextView status = waitForText(a, "连接成功", 5000);
            assertNotNull("should show connection success, status not found", status);
            assertTrue(status.getText().toString().startsWith("连接成功"));
            assertEquals("测试连接", findText(allViews(a), "测试连接").getText().toString());

            // 失败场景：401 错误信息应展示在测试状态里
            fields.get(1).setText("http://127.0.0.1:" + port + "/err/v1");
            findText(allViews(a), "测试连接").performClick();
            TextView failStatus = waitForText(a, "连接失败", 5000);
            assertNotNull("should show connection failure", failStatus);
            assertTrue(failStatus.getText().toString().contains("HTTP 401"));
            assertTrue(failStatus.getText().toString().contains("bad key"));
            assertFalse("testing must not save config automatically", a.isFinishing());
            assertEquals("", AiStore.load(RuntimeEnvironment.getApplication()).provider);
        } finally {
            server.close();
        }
    }

    @Test
    public void tarotConfigPageTogglesAndPersists() {
        ActivityController<TarotConfigActivity> ctrl =
                Robolectric.buildActivity(TarotConfigActivity.class).setup();
        TarotConfigActivity a = ctrl.get();
        List<View> views = allViews(a);
        assertNotNull(findText(views, "本界面仅适用于调试，相关牌阵占卜请在相关时间进行；"));
        assertNotNull(findText(views, "全天开放“正五芒星牌阵”"));
        assertNotNull(findText(views, "开启“四季牌阵”"));
        List<android.widget.Switch> switches = new ArrayList<>();
        for (View v : views) if (v instanceof android.widget.Switch) switches.add((android.widget.Switch) v);
        assertEquals("should have 2 switches", 2, switches.size());
        assertFalse(switches.get(0).isChecked());
        assertFalse(switches.get(1).isChecked());

        clickRowContaining(a, "全天开放“正五芒星牌阵”");
        ShadowLooper.idleMainLooper();
        assertTrue(switches.get(0).isChecked());
        assertTrue(TarotConfigStore.isForcePentagram(RuntimeEnvironment.getApplication()));
        assertFalse(TarotConfigStore.isForceSeason(RuntimeEnvironment.getApplication()));
        assertEquals("已开启：全天正五芒星牌阵",
                TarotConfigStore.summary(RuntimeEnvironment.getApplication()));

        clickRowContaining(a, "开启“四季牌阵”");
        ShadowLooper.idleMainLooper();
        assertTrue(switches.get(1).isChecked());
        assertTrue(TarotConfigStore.isForceSeason(RuntimeEnvironment.getApplication()));
        assertEquals("已开启：全天正五芒星、四季牌阵",
                TarotConfigStore.summary(RuntimeEnvironment.getApplication()));

        // 重新打开页面应保留勾选状态
        TarotConfigActivity b = Robolectric.buildActivity(TarotConfigActivity.class).setup().get();
        List<android.widget.Switch> switches2 = new ArrayList<>();
        for (View v : allViews(b)) if (v instanceof android.widget.Switch) switches2.add((android.widget.Switch) v);
        assertTrue(switches2.get(0).isChecked());
        assertTrue(switches2.get(1).isChecked());

        clickRowContaining(b, "全天开放“正五芒星牌阵”");
        ShadowLooper.idleMainLooper();
        assertFalse(switches2.get(0).isChecked());
        assertFalse(TarotConfigStore.isForcePentagram(RuntimeEnvironment.getApplication()));
        assertTrue(TarotConfigStore.isForceSeason(RuntimeEnvironment.getApplication()));
    }

    @Test
    public void webBridgeProvidesTarotDebugConfig() throws Exception {
        LiuyaoActivity a = Robolectric.buildActivity(LiuyaoActivity.class).setup().get();
        WebView wv = null;
        for (View v : allViews(a)) if (v instanceof WebView) wv = (WebView) v;
        assertNotNull(wv);
        WebBridge bridge = new WebBridge(a, wv);

        TarotConfigStore.setForcePentagram(RuntimeEnvironment.getApplication(), true);
        TarotConfigStore.setForceSeason(RuntimeEnvironment.getApplication(), false);
        org.json.JSONObject o1 = new org.json.JSONObject(bridge.getTarotDebugConfig());
        assertTrue(o1.getBoolean("forcePentagram"));
        assertFalse(o1.getBoolean("forceSeason"));

        TarotConfigStore.setForceSeason(RuntimeEnvironment.getApplication(), true);
        org.json.JSONObject o2 = new org.json.JSONObject(bridge.getTarotDebugConfig());
        assertTrue(o2.getBoolean("forcePentagram"));
        assertTrue(o2.getBoolean("forceSeason"));
        bridge.destroy();
    }

    @Test
    public void settingsPageRowsAndSummary() {
        AiStore.Config cfg = new AiStore.Config();
        cfg.provider = "Claude";
        cfg.baseUrl = "https://api.anthropic.com";
        cfg.format = AiStore.FORMAT_ANTHROPIC;
        cfg.apiKey = "sk-ant";
        cfg.model = "claude-sonnet-4-20250514";
        AiStore.save(RuntimeEnvironment.getApplication(), cfg);

        TarotConfigStore.setForceSeason(RuntimeEnvironment.getApplication(), true);

        SettingsActivity a = Robolectric.buildActivity(SettingsActivity.class).setup().get();
        List<View> views = allViews(a);
        String text = bodyText(views);
        assertNotNull(findText(views, "AI 接口配置"));
        assertNotNull(findText(views, "塔罗配置"));
        assertNotNull(findText(views, "官方网站"));
        assertNotNull(findText(views, "联系我"));
        assertNotNull(findText(views, "Claude · anthropic · claude-sonnet-4-20250514"));
        assertNotNull(findText(views, "已开启：四季牌阵"));
        assertNotNull(findText(views, "taku的术数  ·  v1.7"));
        assertFalse("偏好设置 label should be removed", text.contains("偏好设置"));
        assertFalse("offline note should be removed", text.contains("本地离线运行"));
        assertFalse("old app name should be gone from settings footer", text.contains("六爻塔罗"));
        // 设置项顺序：塔罗配置 → AI 接口配置 → 联系我 → 官方网站
        assertTrue("settings row order mismatch",
                text.indexOf("塔罗配置") < text.indexOf("AI 接口配置")
                        && text.indexOf("AI 接口配置") < text.indexOf("联系我")
                        && text.indexOf("联系我") < text.indexOf("官方网站"));

        clickRowContaining(a, "AI 接口配置");
        Intent i1 = org.robolectric.Shadows.shadowOf(a).getNextStartedActivity();
        assertEquals(AiConfigActivity.class.getName(), i1.getComponent().getClassName());

        clickRowContaining(a, "塔罗配置");
        Intent iTarot = org.robolectric.Shadows.shadowOf(a).getNextStartedActivity();
        assertEquals(TarotConfigActivity.class.getName(), iTarot.getComponent().getClassName());

        clickRowContaining(a, "官方网站");
        Intent i2 = org.robolectric.Shadows.shadowOf(a).getNextStartedActivity();
        assertEquals(WebsitesActivity.class.getName(), i2.getComponent().getClassName());

        clickRowContaining(a, "联系我");
        Intent i3 = org.robolectric.Shadows.shadowOf(a).getNextStartedActivity();
        assertEquals(ContactActivity.class.getName(), i3.getComponent().getClassName());
    }

    @Test
    public void contactPageWechatDialogCopyAndQr() {
        ContactActivity a = Robolectric.buildActivity(ContactActivity.class).setup().get();
        List<View> views = allViews(a);
        String text = bodyText(views);
        assertTrue(text.contains("联系方式"));
        assertFalse("old contact hint line should be removed", text.contains("点击可快捷复制或跳转"));
        assertTrue("hint should move below title", text.contains("点击号码可复制、查看二维码或跳转"));
        assertEquals("hint should appear once", 1, findText(views, "点击号码可复制、查看二维码或跳转") == null ? 0 : 1);
        assertTrue("hint should be placed before contact rows",
                text.indexOf("联系方式") < text.indexOf("点击号码可复制、查看二维码或跳转")
                        && text.indexOf("点击号码可复制、查看二维码或跳转") < text.indexOf("taku19980"));
        TextView wechat = clickableText(views, "taku19980");
        TextView qq = clickableText(views, "1849280528");
        assertNotNull(wechat);
        assertNotNull(qq);
        assertEquals("wechat id underline should be removed",
                0, wechat.getPaintFlags() & android.graphics.Paint.UNDERLINE_TEXT_FLAG);
        assertEquals("qq id underline should be removed",
                0, qq.getPaintFlags() & android.graphics.Paint.UNDERLINE_TEXT_FLAG);
        assertNotNull(wechat);
        assertNotNull(qq);
        assertNotNull(findText(views, "（微信）"));
        assertNotNull(findText(views, "（QQ）"));

        // 微信菜单：2 个选项
        wechat.performClick();
        Dialog menu = ShadowDialog.getLatestDialog();
        assertNotNull(menu);
        assertTrue(menu.isShowing());
        List<View> menuViews = allViews(menu);
        assertNotNull(findText(menuViews, "复制联系方式"));
        assertNotNull(findText(menuViews, "二维码添加"));
        assertEquals(null, findText(menuViews, "点此跳转至QQ"));

        // 复制
        findText(menuViews, "复制联系方式").performClick();
        ShadowLooper.idleMainLooper();
        assertFalse(menu.isShowing());
        ClipboardManager cm = (ClipboardManager) a.getSystemService(Context.CLIPBOARD_SERVICE);
        assertNotNull(cm.getPrimaryClip());
        assertEquals("taku19980", cm.getPrimaryClip().getItemAt(0).getText().toString());

        // 二维码：旧框消失，弹出新框
        wechat.performClick();
        Dialog menu2 = ShadowDialog.getLatestDialog();
        List<View> menu2Views = allViews(menu2);
        findText(menu2Views, "二维码添加").performClick();
        ShadowLooper.idleMainLooper();
        assertFalse(menu2.isShowing());
        Dialog qrDialog = ShadowDialog.getLatestDialog();
        assertNotNull(qrDialog);
        assertTrue(qrDialog.isShowing());
        List<View> qrViews = allViews(qrDialog);
        assertNotNull(findText(qrViews, "微信扫码添加"));
        ImageView qrImage = null;
        for (View v : qrViews) if (v instanceof ImageView && v.getWidth() > 0) qrImage = (ImageView) v;
        // 即使宽高尚未布局，也至少应有一个 ImageView 承载二维码
        if (qrImage == null) {
            for (View v : qrViews) if (v instanceof ImageView) qrImage = (ImageView) v;
        }
        assertNotNull("QR ImageView should exist", qrImage);
        assertNotNull(qrImage.getDrawable());
        findText(qrViews, "关闭").performClick();
        ShadowLooper.idleMainLooper();
        assertFalse(qrDialog.isShowing());
    }

    @Test
    public void contactPageQqDialogCopyQrAndJump() {
        ContactActivity a = Robolectric.buildActivity(ContactActivity.class).setup().get();
        List<View> views = allViews(a);
        TextView qq = clickableText(views, "1849280528");

        qq.performClick();
        Dialog menu = ShadowDialog.getLatestDialog();
        assertNotNull(menu);
        List<View> menuViews = allViews(menu);
        assertNotNull(findText(menuViews, "复制联系方式"));
        assertNotNull(findText(menuViews, "二维码添加"));
        assertNotNull(findText(menuViews, "点此跳转至QQ"));

        // 复制
        findText(menuViews, "复制联系方式").performClick();
        ShadowLooper.idleMainLooper();
        ClipboardManager cm = (ClipboardManager) a.getSystemService(Context.CLIPBOARD_SERVICE);
        assertEquals("1849280528", cm.getPrimaryClip().getItemAt(0).getText().toString());

        // 二维码
        qq.performClick();
        Dialog menu2 = ShadowDialog.getLatestDialog();
        findText(allViews(menu2), "二维码添加").performClick();
        ShadowLooper.idleMainLooper();
        assertFalse(menu2.isShowing());
        Dialog qrDialog = ShadowDialog.getLatestDialog();
        assertTrue(qrDialog.isShowing());
        assertNotNull(findText(allViews(qrDialog), "QQ 扫码添加"));
        ImageView qr = null;
        for (View v : allViews(qrDialog)) if (v instanceof ImageView) qr = (ImageView) v;
        assertNotNull(qr);
        assertNotNull(qr.getDrawable());
        findText(allViews(qrDialog), "关闭").performClick();
        ShadowLooper.idleMainLooper();

        // 跳转 QQ
        qq.performClick();
        Dialog menu3 = ShadowDialog.getLatestDialog();
        findText(allViews(menu3), "点此跳转至QQ").performClick();
        ShadowLooper.idleMainLooper();
        Intent jump = org.robolectric.Shadows.shadowOf(a).getNextStartedActivity();
        assertNotNull(jump);
        assertEquals(Intent.ACTION_VIEW, jump.getAction());
        assertEquals(Uri.parse("https://qm.qq.com/q/jLzrZ8H0D8"), jump.getData());
    }

    @Test
    public void websitesPageOpensBrowserAndHidesUrls() {
        WebsitesActivity a = Robolectric.buildActivity(WebsitesActivity.class).setup().get();
        View contentView = a.findViewById(android.R.id.content);
        contentView.measure(View.MeasureSpec.makeMeasureSpec(780, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(1640, View.MeasureSpec.EXACTLY));
        contentView.layout(0, 0, 780, 1640);
        List<View> views = allViews(a);
        String text = bodyText(views);
        assertNotNull(findText(views, "点击跳转"));
        assertFalse(text.contains("点击任意一项"));
        assertTrue("开元六爻 label", text.contains("开元六爻"));
        assertTrue("塔罗秘境 label", text.contains("塔罗秘境"));
        assertTrue("taku的个人主页 label", text.contains("taku的个人主页"));
        assertFalse("old personal label should be gone", text.contains("taku's web"));
        assertTrue("liuyao domain text", text.contains("liuyao.ta-ku.top"));
        assertTrue("tarot domain text", text.contains("tarot.ta-ku.top"));
        assertTrue("blog domain text", text.contains("www.ta-ku.top"));
        assertFalse(text.contains("个人博客主页"));
        assertFalse(text.contains("塔罗网站"));
        assertFalse(text.contains("六爻网站"));
        assertTrue("order should be 开元六爻 -> 塔罗秘境 -> taku的个人主页",
                text.indexOf("开元六爻") < text.indexOf("塔罗秘境")
                        && text.indexOf("塔罗秘境") < text.indexOf("taku的个人主页"));
        assertFalse("displayed domains should not include http scheme: " + text, text.contains("http"));

        // 三行样式完全一致：字号、颜色、框高度相同
        TextView liuyaoText = findTextContains(views, "开元六爻");
        TextView tarotText = findTextContains(views, "塔罗秘境");
        TextView homeText = findTextContains(views, "taku的个人主页");
        assertNotNull(liuyaoText);
        assertNotNull(tarotText);
        assertNotNull(homeText);
        assertEquals("all rows must use the same font size", liuyaoText.getTextSize(), homeText.getTextSize(), 0.01f);
        assertEquals("all rows must use the same font size", tarotText.getTextSize(), homeText.getTextSize(), 0.01f);
        assertEquals("all rows must use the same text color", liuyaoText.getCurrentTextColor(), homeText.getCurrentTextColor());
        assertEquals("all rows must use the same text color", tarotText.getCurrentTextColor(), homeText.getCurrentTextColor());
        View liuyaoRow = (View) liuyaoText.getParent();
        View tarotRow = (View) tarotText.getParent();
        View homeRow = (View) homeText.getParent();
        assertTrue("rows should be laid out", liuyaoRow.getHeight() > 0);
        assertEquals("all rows must have the same height", liuyaoRow.getHeight(), homeRow.getHeight());
        assertEquals("all rows must have the same height", tarotRow.getHeight(), homeRow.getHeight());
        assertEquals("home row should stay single line at 390dp", 1, homeText.getLineCount());

        // 域名仅为普通文本：无下划线、无超链接 span
        for (TextView tv : new TextView[]{liuyaoText, tarotText, homeText}) {
            assertEquals("domain text must not be underlined",
                    0, tv.getPaintFlags() & android.graphics.Paint.UNDERLINE_TEXT_FLAG);
            if (tv.getText() instanceof android.text.Spanned) {
                android.text.Spanned sp = (android.text.Spanned) tv.getText();
                android.text.style.URLSpan[] urls = sp.getSpans(0, sp.length(), android.text.style.URLSpan.class);
                android.text.style.UnderlineSpan[] underlines =
                        sp.getSpans(0, sp.length(), android.text.style.UnderlineSpan.class);
                assertEquals("domain text must not contain URLSpan", 0, urls.length);
                assertEquals("domain text must not contain UnderlineSpan", 0, underlines.length);
            }
        }

        clickRowContaining(a, "开元六爻");
        Intent i1 = org.robolectric.Shadows.shadowOf(a).getNextStartedActivity();
        assertNotNull(i1);
        assertEquals(Uri.parse("https://liuyao.ta-ku.top"), i1.getData());

        clickRowContaining(a, "塔罗秘境");
        Intent i2 = org.robolectric.Shadows.shadowOf(a).getNextStartedActivity();
        assertNotNull(i2);
        assertEquals(Uri.parse("https://tarot.ta-ku.top"), i2.getData());

        clickRowContaining(a, "taku的个人主页");
        Intent i3 = org.robolectric.Shadows.shadowOf(a).getNextStartedActivity();
        assertNotNull(i3);
        assertEquals(Uri.parse("https://www.ta-ku.top"), i3.getData());
    }

    @Test
    @Config(sdk = 30, qualifiers = "w320dp-h640dp-xhdpi")
    public void websitesRowsStayUniformAndSingleLineOnNarrowScreen() {
        WebsitesActivity a = Robolectric.buildActivity(WebsitesActivity.class).setup().get();
        View content = a.findViewById(android.R.id.content);
        content.measure(View.MeasureSpec.makeMeasureSpec(640, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(1280, View.MeasureSpec.EXACTLY));
        content.layout(0, 0, 640, 1280);

        List<View> views = allViews(a);
        TextView liuyaoText = findTextContains(views, "开元六爻");
        TextView tarotText = findTextContains(views, "塔罗秘境");
        TextView homeText = findTextContains(views, "taku的个人主页");
        assertNotNull(liuyaoText);
        assertNotNull(tarotText);
        assertNotNull(homeText);
        assertEquals("liuyao row single line at 320dp", 1, liuyaoText.getLineCount());
        assertEquals("tarot row single line at 320dp", 1, tarotText.getLineCount());
        assertEquals("home row single line at 320dp", 1, homeText.getLineCount());
        assertEquals(liuyaoText.getTextSize(), homeText.getTextSize(), 0.01f);
        assertEquals(tarotText.getTextSize(), homeText.getTextSize(), 0.01f);
        View liuyaoRow = (View) liuyaoText.getParent();
        View tarotRow = (View) tarotText.getParent();
        View homeRow = (View) homeText.getParent();
        assertTrue(liuyaoRow.getHeight() > 0);
        assertEquals(liuyaoRow.getHeight(), homeRow.getHeight());
        assertEquals(tarotRow.getHeight(), homeRow.getHeight());
    }

    @Test
    public void liuyaoBackAlwaysReturnsToHomeInsteadOfPreviousResult() {
        String home = "https://appassets.androidplatform.net/assets/web/liuyao/";
        LiuyaoActivity a = Robolectric.buildActivity(LiuyaoActivity.class).setup().get();
        WebView wv = null;
        for (View v : allViews(a)) if (v instanceof WebView) wv = (WebView) v;
        assertNotNull(wv);
        ShadowWebView shadow = org.robolectric.Shadows.shadowOf(wv);

        // 连续多次排盘：手动排卦 → 结果1 → 再排 → 结果2；返回应直接回主页，而不是结果1
        wv.loadUrl(home + "manual/");
        wv.loadUrl(home + "result/?id=result-1");
        wv.loadUrl(home + "manual/");
        wv.loadUrl(home + "result/?id=result-2");
        a.onBackPressed();
        assertFalse("should stay in liuyao web view while returning home", a.isFinishing());
        assertEquals("back from result should load liuyao home", home, shadow.getLastLoadedUrl());

        // 历史卦象 / 手动排卦页面返回同样回主页
        wv.loadUrl(home + "history/");
        a.onBackPressed();
        assertEquals(home, shadow.getLastLoadedUrl());
        assertFalse(a.isFinishing());

        wv.loadUrl(home + "manual/");
        a.onBackPressed();
        assertEquals(home, shadow.getLastLoadedUrl());
        assertFalse(a.isFinishing());

        // 在主页再按返回：退出六爻界面回到 App 开屏首页
        wv.loadUrl(home);
        a.onBackPressed();
        assertTrue("back at liuyao home should finish the web activity", a.isFinishing());

        // 首次打开即为六爻主页时，直接按返回也退出到 App 开屏首页
        LiuyaoActivity fresh = Robolectric.buildActivity(LiuyaoActivity.class).setup().get();
        fresh.onBackPressed();
        assertTrue(fresh.isFinishing());
    }

    @Test
    public void webActivitiesLoadBundledAssets() throws Exception {
        LiuyaoActivity ly = Robolectric.buildActivity(LiuyaoActivity.class).setup().get();
        WebView lyWeb = null;
        for (View v : allViews(ly)) if (v instanceof WebView) lyWeb = (WebView) v;
        assertNotNull(lyWeb);
        assertEquals("https://appassets.androidplatform.net/assets/web/liuyao/",
                org.robolectric.Shadows.shadowOf(lyWeb).getLastLoadedUrl());

        TarotActivity tr = Robolectric.buildActivity(TarotActivity.class).setup().get();
        WebView trWeb = null;
        for (View v : allViews(tr)) if (v instanceof WebView) trWeb = (WebView) v;
        assertNotNull(trWeb);
        assertEquals("https://appassets.androidplatform.net/assets/web/tarot/index.html",
                org.robolectric.Shadows.shadowOf(trWeb).getLastLoadedUrl());
    }

    @Test
    public void webBridgeSaveTextFileWritesExport() throws Exception {
        LiuyaoActivity a = Robolectric.buildActivity(LiuyaoActivity.class).setup().get();
        WebView wv = null;
        for (View v : allViews(a)) if (v instanceof WebView) wv = (WebView) v;
        assertNotNull(wv);
        WebBridge bridge = new WebBridge(a, wv);
        String content = "{\"app\":\"kaiyuan-liuyao\",\"version\":1,\"records\":[]}";
        String path = bridge.saveTextFile("test-export.json", content);
        assertNotNull(path);
        assertFalse("export path should not be empty", path.isEmpty());
        assertTrue("export path should end with file name: " + path, path.endsWith("test-export.json"));
        if (path.startsWith("/") || path.matches("^[A-Za-z]:.*")) {
            java.io.File f = new java.io.File(path);
            assertTrue("exported file should exist: " + path, f.exists());
            byte[] data = java.nio.file.Files.readAllBytes(f.toPath());
            assertEquals(content, new String(data, StandardCharsets.UTF_8));
        }
        bridge.destroy();
    }

    @Test
    public void assetServerServesLocalAssetsAndBlocksExternal() throws Exception {
        AssetManager am = RuntimeEnvironment.getApplication().getAssets();
        WebAssetServer server = new WebAssetServer(am);

        WebResourceResponse ly = server.intercept("https://appassets.androidplatform.net/assets/web/liuyao/");
        assertEquals(200, ly.getStatusCode());
        assertEquals("text/html", ly.getMimeType());
        String html = readStream(ly.getData());
        assertTrue(html.contains("开元六爻"));
        assertNotNull(ly.getResponseHeaders());
        assertTrue(ly.getResponseHeaders().get("Content-Security-Policy").contains("default-src 'self'"));

        WebResourceResponse manual = server.intercept("https://appassets.androidplatform.net/assets/web/liuyao/manual/");
        assertEquals(200, manual.getStatusCode());
        assertTrue(readStream(manual.getData()).contains("生成排盘"));

        // 无尾斜杠的目录路径也应回退到 index.html，且候选流不会泄漏
        WebResourceResponse manualNoSlash = server.intercept("https://appassets.androidplatform.net/assets/web/liuyao/manual");
        assertEquals(200, manualNoSlash.getStatusCode());
        assertEquals("text/html", manualNoSlash.getMimeType());
        assertTrue(readStream(manualNoSlash.getData()).contains("生成排盘"));

        WebResourceResponse tarot = server.intercept("https://appassets.androidplatform.net/assets/web/tarot/index.html");
        assertEquals(200, tarot.getStatusCode());
        assertTrue(readStream(tarot.getData()).contains("开始抽牌"));

        WebResourceResponse js = server.intercept("https://appassets.androidplatform.net/assets/web/tarot/local-api.js");
        assertEquals(200, js.getStatusCode());
        assertEquals("application/javascript", js.getMimeType());

        WebResourceResponse img = server.intercept("https://appassets.androidplatform.net/assets/web/tarot/cards/card-00.webp");
        assertEquals(200, img.getStatusCode());
        assertEquals("image/webp", img.getMimeType());

        // Next.js 的 _next 静态资源必须可以被本地资源服务器正确返回（文件名哈希随前端构建变化，动态读取）
        String cssName = null;
        String[] cssFiles = am.list("web/liuyao/_next/static/css");
        if (cssFiles != null) {
            for (String name : cssFiles) {
                if (name.endsWith(".css")) {
                    cssName = name;
                    break;
                }
            }
        }
        assertNotNull("_next css asset missing", cssName);
        WebResourceResponse css = server.intercept(
                "https://appassets.androidplatform.net/assets/web/liuyao/_next/static/css/" + cssName);
        assertEquals(200, css.getStatusCode());
        assertEquals("text/css", css.getMimeType());
        String cssText = readStream(css.getData());
        assertTrue(cssText.contains("--bg") || cssText.contains("body"));

        String mainChunkName = null;
        String[] chunkFiles = am.list("web/liuyao/_next/static/chunks");
        if (chunkFiles != null) {
            for (String name : chunkFiles) {
                if (name.startsWith("main-") && name.endsWith(".js")) {
                    mainChunkName = name;
                    break;
                }
            }
        }
        assertNotNull("_next main chunk missing", mainChunkName);
        WebResourceResponse chunk = server.intercept(
                "https://appassets.androidplatform.net/assets/web/liuyao/_next/static/chunks/" + mainChunkName);
        assertEquals(200, chunk.getStatusCode());
        assertEquals("application/javascript", chunk.getMimeType());
        assertTrue(readStream(chunk.getData()).length() > 1000);

        WebResourceResponse ext = server.intercept("https://example.com/anything");
        assertEquals(404, ext.getStatusCode());
        WebResourceResponse traversal = server.intercept("https://appassets.androidplatform.net/assets/web/../secret");
        assertEquals(404, traversal.getStatusCode());
    }

    private static String readStream(InputStream in) throws Exception {
        byte[] buf = new byte[8192];
        java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
        int n;
        while ((n = in.read(buf)) != -1) bos.write(buf, 0, n);
        in.close();
        return new String(bos.toByteArray(), StandardCharsets.UTF_8);
    }
}
