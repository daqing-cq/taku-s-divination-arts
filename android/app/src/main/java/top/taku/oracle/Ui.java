package top.taku.oracle;

import android.app.Activity;
import android.app.Dialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.res.ColorStateList;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.net.Uri;
import android.os.Build;
import android.text.InputType;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** 通用 UI 工具：深色页与米白色设置体系共用。 */
public final class Ui {
    public static final int BG = 0xFF0D0918;
    public static final int BG_TOP = 0xFF17102B;
    public static final int SURFACE = 0xFF171126;
    public static final int SURFACE_2 = 0xFF1E1632;
    public static final int STROKE = 0xFF34264E;
    public static final int GOLD = 0xFFD4A843;
    public static final int GOLD_LIGHT = 0xFFF0C96B;
    public static final int TEXT_MAIN = 0xFFF1E9D8;
    public static final int TEXT_SUB = 0xFFA99B86;
    public static final int TEXT_DIM = 0xFF756A86;
    public static final int DANGER = 0xFFFF8A8A;

    // ===== 米白色设置体系配色 =====
    public static final int CREAM_BG = 0xFFF7F2E8;
    public static final int CREAM_CARD = 0xFFFFFFFF;
    public static final int CREAM_CARD_SOFT = 0xFFFFFDF9;
    public static final int CREAM_STROKE = 0xFFE6DCCB;
    public static final int CREAM_STROKE_SOFT = 0xFFD9CDB9;
    public static final int CREAM_TITLE = 0xFF2B241C;
    public static final int CREAM_TEXT = 0xFF3B3328;
    public static final int CREAM_SUB = 0xFF7E7260;
    public static final int CREAM_DIM = 0xFF9B8F7C;
    public static final int CREAM_ACCENT = 0xFF9A6224;
    public static final int CREAM_ACCENT_DARK = 0xFF8A5510;
    public static final int CREAM_ERROR = 0xFFB3392E;
    public static final int CREAM_SUCCESS = 0xFF2E7D4F;
    public static final int CREAM_ICON_BG = 0xFFF5EAD6;
    public static final int CREAM_ICON_STROKE = 0xFFEBDCC0;

    public interface Click {
        void run();
    }

    private Ui() {}

    public static int dp(Context c, float v) {
        return Math.round(v * c.getResources().getDisplayMetrics().density);
    }

    public static float sp(Context c, float v) {
        return TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, v, c.getResources().getDisplayMetrics());
    }

    public static GradientDrawable shape(int fill, int strokeColor, float strokeWidthPx, float radiusPx) {
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.RECTANGLE);
        g.setColor(fill);
        g.setCornerRadius(radiusPx);
        if (strokeWidthPx > 0) g.setStroke(Math.max(1, Math.round(strokeWidthPx)), strokeColor);
        return g;
    }

    public static GradientDrawable gradient(int top, int bottom, float radiusPx) {
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{top, bottom});
        g.setShape(GradientDrawable.RECTANGLE);
        g.setCornerRadius(radiusPx);
        return g;
    }

    public static RippleDrawable rippleCard(Context c, int fill, int strokeColor, float radiusDp, int rippleColor) {
        GradientDrawable content = shape(fill, strokeColor, strokeColor == 0 ? 0 : dp(c, 1), dp(c, radiusDp));
        return new RippleDrawable(ColorStateList.valueOf(rippleColor), content, null);
    }

    public static RippleDrawable rippleOnly(Context c, int rippleColor, float radiusDp) {
        GradientDrawable mask = new GradientDrawable();
        mask.setColor(Color.WHITE);
        mask.setCornerRadius(dp(c, radiusDp));
        return new RippleDrawable(ColorStateList.valueOf(rippleColor), null, mask);
    }

    public static Typeface sans(int style) {
        return Typeface.create("sans-serif", style);
    }

    public static Typeface medium() {
        return Typeface.create("sans-serif-medium", Typeface.NORMAL);
    }

    public static Typeface serif(int style) {
        return Typeface.create("serif", style);
    }

    public static TextView tv(Context c, CharSequence text, float sizeSp, int color) {
        return tv(c, text, sizeSp, color, sans(Typeface.NORMAL));
    }

    public static TextView tv(Context c, CharSequence text, float sizeSp, int color, Typeface tf) {
        TextView t = new TextView(c);
        t.setText(text);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sizeSp);
        t.setTextColor(color);
        t.setTypeface(tf);
        t.setIncludeFontPadding(false);
        t.setLineSpacing(sp(c, 3f), 1.0f);
        return t;
    }

    public static TextView tvMed(Context c, CharSequence text, float sizeSp, int color) {
        return tv(c, text, sizeSp, color, medium());
    }

    public static ImageView icon(Context c, int resId, int tint, float sizeDp) {
        ImageView iv = new ImageView(c);
        iv.setImageResource(resId);
        iv.setImageTintList(ColorStateList.valueOf(tint));
        iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
        return iv;
    }

    public static ImageButton iconButton(Context c, int resId, int tint, float sizeDp, Click onClick) {
        ImageButton b = new ImageButton(c);
        b.setImageResource(resId);
        b.setImageTintList(ColorStateList.valueOf(tint));
        b.setScaleType(ImageView.ScaleType.FIT_CENTER);
        int pad = dp(c, 10);
        b.setPadding(pad, pad, pad, pad);
        b.setBackgroundResource(selectableBorderlessRes(c));
        int s = dp(c, sizeDp);
        b.setLayoutParams(new LinearLayout.LayoutParams(s, s));
        b.setOnClickListener(v -> onClick.run());
        return b;
    }

    public static int selectableItemRes(Context c) {
        TypedValue out = new TypedValue();
        c.getTheme().resolveAttribute(android.R.attr.selectableItemBackground, out, true);
        return out.resourceId;
    }

    public static int selectableBorderlessRes(Context c) {
        TypedValue out = new TypedValue();
        c.getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless, out, true);
        return out.resourceId;
    }

    public static LinearLayout topBar(final Activity a, String title, final Click onBack) {
        return topBar(a, title, onBack, TEXT_MAIN, TEXT_MAIN);
    }

    public static LinearLayout topBar(final Activity a, String title, final Click onBack,
                                      int titleColor, int backIconColor) {
        LinearLayout bar = new LinearLayout(a);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(a, 8), 0, dp(a, 16), 0);
        bar.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(a, 56)));

        ImageButton back = new ImageButton(a);
        back.setImageResource(R.drawable.ic_arrow_back);
        back.setImageTintList(ColorStateList.valueOf(backIconColor));
        back.setScaleType(ImageView.ScaleType.FIT_CENTER);
        int p = dp(a, 10);
        back.setPadding(p, p, p, p);
        back.setBackgroundResource(selectableBorderlessRes(a));
        back.setContentDescription("返回");
        back.setOnClickListener(v -> onBack.run());
        bar.addView(back, new LinearLayout.LayoutParams(dp(a, 44), dp(a, 44)));

        TextView t = tvMed(a, title, 20, titleColor);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tlp.leftMargin = dp(a, 4);
        bar.addView(t, tlp);
        return bar;
    }

    public static LinearLayout pageBody(Context c) {
        LinearLayout body = new LinearLayout(c);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(c, 20), dp(c, 4), dp(c, 20), dp(c, 28));
        body.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return body;
    }

    public static ScrollView wrapScroll(Context c, View content) {
        ScrollView sv = new ScrollView(c);
        sv.setFillViewport(true);
        sv.setVerticalScrollBarEnabled(false);
        sv.setOverScrollMode(View.OVER_SCROLL_NEVER);
        sv.setBackground(gradient(BG_TOP, BG, 0));
        sv.addView(content, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return sv;
    }

    public static LinearLayout rootWithTopBar(Activity a, String title, Click onBack, LinearLayout body) {
        LinearLayout root = new LinearLayout(a);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackground(gradient(BG_TOP, BG, 0));
        root.addView(topBar(a, title, onBack));
        ScrollView sv = new ScrollView(a);
        sv.setFillViewport(true);
        sv.setVerticalScrollBarEnabled(false);
        sv.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(sv, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        sv.addView(body, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return root;
    }

    public static LinearLayout card(Context c) {
        LinearLayout card = new LinearLayout(c);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(shape(SURFACE, 0x33F0C96B, dp(c, 1), dp(c, 18)));
        return card;
    }

    /** 米白色页面统一系统栏：米白底 + 深色状态栏/导航栏图标。 */
    public static void applyCreamSystemBars(Activity a) {
        a.getWindow().setStatusBarColor(CREAM_BG);
        a.getWindow().setNavigationBarColor(CREAM_BG);
        int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        }
        a.getWindow().getDecorView().setSystemUiVisibility(flags);
    }

    /** 米白色二级页面：顶部栏（深色返回键与标题）+ 可滚动内容。 */
    public static LinearLayout creamRootWithTopBar(Activity a, String title, Click onBack, LinearLayout body) {
        LinearLayout root = new LinearLayout(a);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(CREAM_BG);
        root.addView(topBar(a, title, onBack, CREAM_TITLE, CREAM_TITLE));
        ScrollView sv = new ScrollView(a);
        sv.setFillViewport(true);
        sv.setVerticalScrollBarEnabled(false);
        sv.setOverScrollMode(View.OVER_SCROLL_NEVER);
        sv.setBackgroundColor(CREAM_BG);
        root.addView(sv, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        sv.addView(body, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return root;
    }

    public static LinearLayout creamBody(Context c) {
        LinearLayout body = new LinearLayout(c);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(c, 20), dp(c, 10), dp(c, 20), dp(c, 28));
        body.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return body;
    }

    public static LinearLayout creamCard(Context c) {
        LinearLayout card = new LinearLayout(c);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(shape(CREAM_CARD, CREAM_STROKE, dp(c, 1), dp(c, 18)));
        return card;
    }

    /** 米白页面输入框样式：浅色底 + 深色文字，聚焦时边框变为深金色。 */
    public static void styleCreamField(EditText et, Context c, int inputType) {
        et.setTextColor(CREAM_TITLE);
        et.setHintTextColor(0xFFA89B86);
        et.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        et.setTypeface(sans(Typeface.NORMAL));
        et.setInputType(inputType);
        et.setSingleLine(true);
        et.setIncludeFontPadding(false);
        et.setHighlightColor(0x33B07A2A);
        et.setPadding(dp(c, 14), dp(c, 12), dp(c, 14), dp(c, 12));
        final GradientDrawable bg = shape(CREAM_CARD_SOFT, CREAM_STROKE_SOFT, dp(c, 1), dp(c, 12));
        et.setBackground(bg);
        et.setOnFocusChangeListener((v, hasFocus) -> {
            bg.setStroke(dp(c, hasFocus ? 1.5f : 1f), hasFocus ? 0xFFB07A2A : CREAM_STROKE_SOFT);
            bg.setColor(hasFocus ? 0xFFFFFFFF : CREAM_CARD_SOFT);
        });
        et.setImeOptions(EditorInfo.IME_ACTION_NEXT);
    }

    public static TextView sectionLabel(Context c, String text) {
        TextView t = tv(c, text, 12, 0xFFB99A5B, medium());
        t.setLetterSpacing(0.14f);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.leftMargin = dp(c, 4);
        lp.topMargin = dp(c, 20);
        lp.bottomMargin = dp(c, 8);
        t.setLayoutParams(lp);
        return t;
    }

    public static void styleField(EditText et, Context c, int inputType) {
        et.setTextColor(TEXT_MAIN);
        et.setHintTextColor(TEXT_DIM);
        et.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        et.setTypeface(sans(Typeface.NORMAL));
        et.setInputType(inputType);
        et.setSingleLine(true);
        et.setIncludeFontPadding(false);
        et.setPadding(dp(c, 14), dp(c, 12), dp(c, 14), dp(c, 12));
        final GradientDrawable bg = shape(0xFF0F0A1B, 0xFF3A2B55, dp(c, 1), dp(c, 12));
        et.setBackground(bg);
        et.setOnFocusChangeListener((v, hasFocus) -> {
            bg.setStroke(dp(c, hasFocus ? 1.5f : 1f), hasFocus ? GOLD : 0xFF3A2B55);
            bg.setColor(hasFocus ? 0xFF120C20 : 0xFF0F0A1B);
        });
        et.setImeOptions(EditorInfo.IME_ACTION_NEXT);
    }

    public static LinearLayout.LayoutParams fieldLabelLp(Context c) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(c, 16);
        lp.bottomMargin = dp(c, 8);
        return lp;
    }

    public static LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    public static LinearLayout.LayoutParams matchWrap(Context c, float topMarginDp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(c, topMarginDp);
        return lp;
    }

    public static TextView saveButton(Activity a, String label, Click onClick) {
        TextView btn = tvMed(a, label, 16, 0xFF1A1020);
        btn.setGravity(Gravity.CENTER);
        btn.setBackgroundResource(R.drawable.bg_gold_button);
        btn.setClickable(true);
        btn.setFocusable(true);
        btn.setOnClickListener(v -> onClick.run());
        return btn;
    }

    public static TextView outlineButton(Activity a, String label, Click onClick) {
        TextView btn = tvMed(a, label, 15.5f, 0xFF8F5A16);
        btn.setGravity(Gravity.CENTER);
        btn.setBackgroundResource(R.drawable.bg_outline_button);
        btn.setClickable(true);
        btn.setFocusable(true);
        btn.setOnClickListener(v -> onClick.run());
        return btn;
    }

    /** 通用小窗口（深色）：标题 + 若干可点击选项，选项点击后先关闭本窗口再执行动作。 */
    public static Dialog showMenuDialog(Activity a, String title, String[] options, final Click[] actions) {
        return buildMenuDialog(a, title, options, actions, false);
    }

    /** 通用小窗口（米白色）：用于米白设置二级界面。 */
    public static Dialog showLightMenuDialog(Activity a, String title, String[] options, final Click[] actions) {
        return buildMenuDialog(a, title, options, actions, true);
    }

    private static Dialog buildMenuDialog(Activity a, String title, String[] options,
                                          final Click[] actions, boolean light) {
        final int titleColor = light ? CREAM_ACCENT_DARK : GOLD;
        final int itemColor = light ? CREAM_TITLE : TEXT_MAIN;
        final int dividerColor = light ? 0x33A8762B : 0x22F0C96B;
        final int itemDivider = light ? 0x26A8762B : 0x1FF0C96B;
        final int rippleColor = light ? 0x33B07A2A : 0x33D4A843;

        LinearLayout card = new LinearLayout(a);
        card.setOrientation(LinearLayout.VERTICAL);
        if (light) {
            card.setBackground(shape(0xFFFFFDF8, 0xFFD9C8A8, dp(a, 1), dp(a, 22)));
        } else {
            card.setBackgroundResource(R.drawable.bg_dialog);
        }
        card.setPadding(0, dp(a, 6), 0, dp(a, 8));
        card.setClipToOutline(true);

        if (title != null && !title.isEmpty()) {
            TextView t = tvMed(a, title, 14, titleColor);
            t.setGravity(Gravity.CENTER);
            t.setPadding(dp(a, 20), dp(a, 14), dp(a, 20), dp(a, 12));
            card.addView(t, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            View line = new View(a);
            line.setBackgroundColor(dividerColor);
            LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, Math.max(1, dp(a, 0.7f)));
            llp.leftMargin = dp(a, 18);
            llp.rightMargin = dp(a, 18);
            card.addView(line, llp);
        }

        final Dialog dialog = new Dialog(a);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
        for (int i = 0; i < options.length; i++) {
            final int idx = i;
            TextView item = tv(a, options[i], 16, itemColor);
            item.setGravity(Gravity.CENTER);
            item.setPadding(dp(a, 20), dp(a, 16), dp(a, 20), dp(a, 16));
            item.setBackground(rippleOnly(a, rippleColor, 14));
            item.setClickable(true);
            item.setOnClickListener(v -> {
                dialog.dismiss();
                if (actions != null && idx < actions.length && actions[idx] != null) {
                    actions[idx].run();
                }
            });
            card.addView(item, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            if (i < options.length - 1) {
                View line = new View(a);
                line.setBackgroundColor(itemDivider);
                LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, Math.max(1, dp(a, 0.6f)));
                llp.leftMargin = dp(a, 22);
                llp.rightMargin = dp(a, 22);
                card.addView(line, llp);
            }
        }

        dialog.setContentView(card);
        dialog.setCanceledOnTouchOutside(true);
        dialog.setCancelable(true);
        Window w = dialog.getWindow();
        DisplayMetrics dm = a.getResources().getDisplayMetrics();
        int width = Math.min(dm.widthPixels - dp(a, 56), dp(a, 318));
        if (w != null) {
            w.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            w.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
            w.setDimAmount(0.68f);
            w.setGravity(Gravity.CENTER);
        }
        dialog.show();
        if (w != null) {
            // 部分系统在 show() 时会重置窗口参数，show 后再设定一次宽度以保证居中卡片宽度正确
            w.setLayout(width, ViewGroup.LayoutParams.WRAP_CONTENT);
        }
        return dialog;
    }

    /** 二维码小窗口（深色）：展示指定 QR 图片，点击空白/关闭按钮均可收起。 */
    public static Dialog showQrDialog(final Activity a, int imageRes, String title, String subtitle) {
        return buildQrDialog(a, imageRes, title, subtitle, false);
    }

    /** 二维码小窗口（米白色）。 */
    public static Dialog showLightQrDialog(final Activity a, int imageRes, String title, String subtitle) {
        return buildQrDialog(a, imageRes, title, subtitle, true);
    }

    private static Dialog buildQrDialog(final Activity a, int imageRes, String title, String subtitle,
                                        boolean light) {
        DisplayMetrics dm = a.getResources().getDisplayMetrics();
        int dialogW = Math.min(dm.widthPixels - dp(a, 48), dp(a, 318));
        int padding = dp(a, 14);
        int contentW = dialogW - padding * 2;

        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inJustDecodeBounds = true;
        BitmapFactory.decodeResource(a.getResources(), imageRes, opts);
        float ratio = (opts.outWidth > 0 && opts.outHeight > 0)
                ? (float) opts.outHeight / (float) opts.outWidth : 1.4f;
        int imgW = contentW;
        int imgH = Math.round(imgW * ratio);
        int maxH = Math.round(dm.heightPixels * 0.55f);
        if (imgH > maxH) {
            imgH = maxH;
            imgW = Math.round(imgH / ratio);
        }

        final int titleColor = light ? CREAM_ACCENT_DARK : GOLD_LIGHT;
        final int subColor = light ? CREAM_SUB : TEXT_SUB;
        final int rippleColor = light ? 0x33B07A2A : 0x33D4A843;

        LinearLayout card = new LinearLayout(a);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        if (light) {
            card.setBackground(shape(0xFFFFFDF8, 0xFFD9C8A8, dp(a, 1), dp(a, 22)));
        } else {
            card.setBackgroundResource(R.drawable.bg_dialog);
        }
        card.setPadding(padding, dp(a, 16), padding, dp(a, 12));
        card.setClipToOutline(true);

        if (title != null && !title.isEmpty()) {
            TextView t = tvMed(a, title, 17, titleColor);
            t.setGravity(Gravity.CENTER);
            card.addView(t, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        }

        ImageView iv = new ImageView(a);
        iv.setImageResource(imageRes);
        iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
        GradientDrawable imgBg = shape(Color.WHITE, 0, 0, dp(a, 12));
        iv.setBackground(imgBg);
        iv.setClipToOutline(true);
        iv.setContentDescription(title == null ? "二维码" : title);
        LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(imgW, imgH);
        ilp.topMargin = dp(a, 12);
        ilp.gravity = Gravity.CENTER_HORIZONTAL;
        card.addView(iv, ilp);

        if (subtitle != null && !subtitle.isEmpty()) {
            TextView st = tv(a, subtitle, 13, subColor);
            st.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            slp.topMargin = dp(a, 10);
            card.addView(st, slp);
        }

        TextView close = tvMed(a, "关闭", 14, titleColor);
        close.setGravity(Gravity.CENTER);
        close.setPadding(0, dp(a, 10), 0, dp(a, 6));
        close.setBackground(rippleOnly(a, rippleColor, 14));
        close.setClickable(true);
        final Dialog dialog = new Dialog(a);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
        close.setOnClickListener(v -> dialog.dismiss());
        LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(a, 40));
        clp.topMargin = dp(a, 4);
        card.addView(close, clp);

        dialog.setContentView(card);
        dialog.setCanceledOnTouchOutside(true);
        dialog.setCancelable(true);
        Window w = dialog.getWindow();
        if (w != null) {
            w.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            w.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
            w.setDimAmount(0.75f);
            w.setGravity(Gravity.CENTER);
        }
        dialog.show();
        if (w != null) {
            w.setLayout(dialogW, ViewGroup.LayoutParams.WRAP_CONTENT);
        }
        return dialog;
    }

    public static void copyToClipboard(Activity a, String text) {
        try {
            ClipboardManager cm = (ClipboardManager) a.getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm == null) throw new IllegalStateException("no clipboard");
            cm.setPrimaryClip(ClipData.newPlainText("联系方式", text));
            Toast.makeText(a, "已复制到剪贴板：" + text, Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            Toast.makeText(a, "复制失败，请手动复制：" + text, Toast.LENGTH_LONG).show();
        }
    }

    /** 使用系统默认浏览器打开网址；不会在 App 内置 WebView 中打开。 */
    public static void openInBrowser(Activity a, String url) {
        try {
            Intent probe = new Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com/"));
            probe.addCategory(Intent.CATEGORY_BROWSABLE);
            ResolveInfo ri = a.getPackageManager().resolveActivity(probe, PackageManager.MATCH_DEFAULT_ONLY);
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            if (ri != null && ri.activityInfo != null) {
                String pkg = ri.activityInfo.packageName;
                if (pkg != null && !"android".equals(pkg)) {
                    Intent targeted = new Intent(intent);
                    targeted.setPackage(pkg);
                    try {
                        a.startActivity(targeted);
                        return;
                    } catch (Exception ignored) {
                    }
                }
            }
            a.startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(a, "未找到可用的浏览器", Toast.LENGTH_SHORT).show();
        }
    }
}
