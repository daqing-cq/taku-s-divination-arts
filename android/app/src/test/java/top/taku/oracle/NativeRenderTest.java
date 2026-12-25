package top.taku.oracle;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.view.View;
import android.view.ViewGroup;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.io.File;
import java.io.FileOutputStream;

/** 使用 Robolectric 原生图形渲染把关键界面输出为 PNG，便于人工检查布局。 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 30, qualifiers = "w390dp-h844dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class NativeRenderTest {
    private static final String OUT_DIR = new File(System.getProperty("java.io.tmpdir"), "taku-divination-native-shots").getAbsolutePath();

    private static void save(Activity a, String name) throws Exception {
        View content = a.findViewById(android.R.id.content);
        int w = 780, h = 1640;
        content.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
        content.layout(0, 0, w, h);
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        c.drawColor(Color.WHITE);
        content.draw(c);
        write(bmp, name);
    }

    private static void saveView(View v, int w, int h, String name) throws Exception {
        v.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
        v.layout(0, 0, w, h);
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        c.drawColor(Color.WHITE);
        v.draw(c);
        write(bmp, name);
    }

    private static void write(Bitmap bmp, String name) throws Exception {
        File dir = new File(OUT_DIR);
        dir.mkdirs();
        File f = new File(dir, name);
        try (FileOutputStream fos = new FileOutputStream(f)) {
            bmp.compress(Bitmap.CompressFormat.PNG, 100, fos);
        }
        System.out.println("RENDERED " + f.getAbsolutePath() + " " + bmp.getWidth() + "x" + bmp.getHeight());
    }

    @Test
    public void renderHomeAndRevealOverlays() throws Exception {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        save(a, "home.png");

        RevealOverlayView left = new RevealOverlayView(a, RevealOverlayView.MODE_LEFT);
        saveView(left, 780, 1640, "reveal-left-full.png");

        RevealOverlayView right = new RevealOverlayView(a, RevealOverlayView.MODE_RIGHT);
        saveView(right, 780, 1640, "reveal-right-full.png");
    }

    private static void renderDialogCard(android.app.Dialog dialog, int widthPx, String name) throws Exception {
        View content = dialog.findViewById(android.R.id.content);
        View card = ((ViewGroup) content).getChildAt(0);
        int wSpec = View.MeasureSpec.makeMeasureSpec(widthPx, View.MeasureSpec.EXACTLY);
        int hSpec = View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED);
        card.measure(wSpec, hSpec);
        int cw = card.getMeasuredWidth();
        int ch = card.getMeasuredHeight();
        card.layout(0, 0, cw, ch);
        Bitmap bmp = Bitmap.createBitmap(cw + 80, ch + 80, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        c.drawColor(0xFF08050F);
        c.drawColor(0x99000000);
        c.translate(40, 40);
        card.draw(c);
        write(bmp, name);
    }

    private static android.widget.TextView findByText(View root, String text) {
        if (root instanceof android.widget.TextView && text.contentEquals(((android.widget.TextView) root).getText())) {
            return (android.widget.TextView) root;
        }
        if (root instanceof ViewGroup) {
            ViewGroup g = (ViewGroup) root;
            for (int i = 0; i < g.getChildCount(); i++) {
                android.widget.TextView found = findByText(g.getChildAt(i), text);
                if (found != null) return found;
            }
        }
        return null;
    }

    @Test
    public void renderDialogs() throws Exception {
        ContactActivity a = Robolectric.buildActivity(ContactActivity.class).setup().get();
        android.widget.TextView wechat = null;
        for (View v : new java.util.ArrayList<View>()) {}
        // find clickable id text
        wechat = findClickable(a.getWindow().getDecorView(), "taku19980");

        wechat.performClick();
        android.app.Dialog menu = org.robolectric.shadows.ShadowDialog.getLatestDialog();
        renderDialogCard(menu, 530, "dialog-wechat-menu.png");
        findByText(menu.findViewById(android.R.id.content), "二维码添加").performClick();
        org.robolectric.shadows.ShadowLooper.idleMainLooper();
        android.app.Dialog qr = org.robolectric.shadows.ShadowDialog.getLatestDialog();
        renderDialogCard(qr, 530, "dialog-wechat-qr.png");

        android.widget.TextView qq = findClickable(a.getWindow().getDecorView(), "1849280528");
        qq.performClick();
        android.app.Dialog menu2 = org.robolectric.shadows.ShadowDialog.getLatestDialog();
        renderDialogCard(menu2, 530, "dialog-qq-menu.png");
        findByText(menu2.findViewById(android.R.id.content), "二维码添加").performClick();
        org.robolectric.shadows.ShadowLooper.idleMainLooper();
        android.app.Dialog qr2 = org.robolectric.shadows.ShadowDialog.getLatestDialog();
        renderDialogCard(qr2, 530, "dialog-qq-qr.png");
    }

    private static android.widget.TextView findClickable(View root, String text) {
        if (root instanceof android.widget.TextView && text.contentEquals(((android.widget.TextView) root).getText())
                && root.isClickable()) {
            return (android.widget.TextView) root;
        }
        if (root instanceof ViewGroup) {
            ViewGroup g = (ViewGroup) root;
            for (int i = 0; i < g.getChildCount(); i++) {
                android.widget.TextView found = findClickable(g.getChildAt(i), text);
                if (found != null) return found;
            }
        }
        return null;
    }

    @Test
    public void renderSettingsPages() throws Exception {
        AiStore.Config cfg = new AiStore.Config();
        cfg.provider = "DeepSeek";
        cfg.baseUrl = "https://api.deepseek.com/v1";
        cfg.format = AiStore.FORMAT_CHAT;
        cfg.apiKey = "sk-demo-key";
        cfg.model = "deepseek-chat";
        AiStore.save(org.robolectric.RuntimeEnvironment.getApplication(), cfg);
        TarotConfigStore.setForceSeason(org.robolectric.RuntimeEnvironment.getApplication(), true);

        save(Robolectric.buildActivity(SettingsActivity.class).setup().get(), "settings.png");
        save(Robolectric.buildActivity(AiConfigActivity.class).setup().get(), "ai-config.png");
        save(Robolectric.buildActivity(WebsitesActivity.class).setup().get(), "websites.png");
        save(Robolectric.buildActivity(ContactActivity.class).setup().get(), "contact.png");

        TarotConfigStore.setForcePentagram(org.robolectric.RuntimeEnvironment.getApplication(), true);
        save(Robolectric.buildActivity(TarotConfigActivity.class).setup().get(), "tarot-config.png");
    }
}
