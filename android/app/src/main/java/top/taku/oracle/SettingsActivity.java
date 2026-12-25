package top.taku.oracle;

import android.app.Activity;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** 设置主界面：米白色背景，简洁卡片列表。 */
public class SettingsActivity extends Activity {
    private static final int CREAM_BG = 0xFFF7F2E8;
    private static final int CREAM_CARD = 0xFFFFFFFF;
    private static final int CREAM_STROKE = 0xFFE7DDCD;
    private static final int INK_TITLE = 0xFF2B241C;
    private static final int INK_SUB = 0xFF8B7F6D;
    private static final int ICON_BG = 0xFFF5EAD6;
    private static final int ICON_STROKE = 0xFFEBDCC0;
    private static final int ICON_TINT = 0xFFA8762B;

    private TextView aiSummary;
    private TextView tarotSummary;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applyCreamSystemBars();

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(CREAM_BG);
        root.addView(Ui.topBar(this, "设置", this::finish, INK_TITLE, INK_TITLE));

        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        sv.setVerticalScrollBarEnabled(false);
        sv.setOverScrollMode(View.OVER_SCROLL_NEVER);
        sv.setBackgroundColor(CREAM_BG);
        root.addView(sv, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(Ui.dp(this, 20), Ui.dp(this, 8), Ui.dp(this, 20), Ui.dp(this, 28));
        sv.addView(body, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // 顺序：塔罗配置 → AI 接口配置 → 联系我 → 官方网站
        LinearLayout tarotRow = buildSettingRow(
                R.drawable.ic_tarot, "塔罗配置",
                TarotConfigStore.summary(this),
                () -> startActivity(new Intent(this, TarotConfigActivity.class)));
        tarotSummary = (TextView) tarotRow.getTag(R.id.tag_subtitle);
        body.addView(tarotRow);

        LinearLayout aiRow = buildSettingRow(
                R.drawable.ic_sparkle, "AI 接口配置",
                AiStore.summary(this),
                () -> startActivity(new Intent(this, AiConfigActivity.class)));
        aiSummary = (TextView) aiRow.getTag(R.id.tag_subtitle);
        body.addView(aiRow);

        LinearLayout contactRow = buildSettingRow(
                R.drawable.ic_contact, "联系我",
                "快捷复制 · 二维码 · QQ 跳转",
                () -> startActivity(new Intent(this, ContactActivity.class)));
        body.addView(contactRow);

        LinearLayout webRow = buildSettingRow(
                R.drawable.ic_globe, "官方网站",
                "开元六爻 · 塔罗秘境 · 个人主页",
                () -> startActivity(new Intent(this, WebsitesActivity.class)));
        body.addView(webRow);

        // 底部仅保留版本信息
        TextView ver = Ui.tvMed(this, "taku的术数  ·  v1.7", 13, 0xFF9B8F7C);
        ver.setLetterSpacing(0.08f);
        ver.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams flp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        flp.topMargin = Ui.dp(this, 36);
        body.addView(ver, flp);

        setContentView(root);
    }

    private void applyCreamSystemBars() {
        getWindow().setStatusBarColor(CREAM_BG);
        getWindow().setNavigationBarColor(CREAM_BG);
        int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        }
        getWindow().getDecorView().setSystemUiVisibility(flags);
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyCreamSystemBars();
        if (aiSummary != null) aiSummary.setText(AiStore.summary(this));
        if (tarotSummary != null) tarotSummary.setText(TarotConfigStore.summary(this));
    }

    private LinearLayout buildSettingRow(int iconRes, String title, String subtitle, final Ui.Click onClick) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(Ui.dp(this, 16), Ui.dp(this, 16), Ui.dp(this, 14), Ui.dp(this, 16));

        GradientDrawable content = Ui.shape(CREAM_CARD, CREAM_STROKE, Ui.dp(this, 1), Ui.dp(this, 18));
        row.setBackground(new RippleDrawable(
                ColorStateList.valueOf(0x1FD4A843), content, null));
        row.setClickable(true);
        row.setFocusable(true);
        row.setOnClickListener(v -> onClick.run());

        LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rowLp.bottomMargin = Ui.dp(this, 12);
        row.setLayoutParams(rowLp);

        FrameLayout iconWrap = new FrameLayout(this);
        iconWrap.setBackground(Ui.shape(ICON_BG, ICON_STROKE, Ui.dp(this, 1), Ui.dp(this, 22)));
        ImageView icon = Ui.icon(this, iconRes, ICON_TINT, 22);
        FrameLayout.LayoutParams ilp = new FrameLayout.LayoutParams(Ui.dp(this, 22), Ui.dp(this, 22));
        ilp.gravity = Gravity.CENTER;
        iconWrap.addView(icon, ilp);
        row.addView(iconWrap, new LinearLayout.LayoutParams(Ui.dp(this, 44), Ui.dp(this, 44)));

        LinearLayout texts = new LinearLayout(this);
        texts.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tlp.leftMargin = Ui.dp(this, 14);
        tlp.rightMargin = Ui.dp(this, 8);
        row.addView(texts, tlp);

        TextView titleTv = Ui.tvMed(this, title, 16.5f, INK_TITLE);
        texts.addView(titleTv);

        TextView subTv = Ui.tv(this, subtitle, 12.5f, INK_SUB);
        subTv.setMaxLines(2);
        subTv.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        slp.topMargin = Ui.dp(this, 5);
        texts.addView(subTv, slp);
        row.setTag(R.id.tag_subtitle, subTv);

        ImageView chevron = Ui.icon(this, R.drawable.ic_chevron_right, 0xFFB3A892, 22);
        row.addView(chevron, new LinearLayout.LayoutParams(Ui.dp(this, 22), Ui.dp(this, 22)));
        return row;
    }
}
