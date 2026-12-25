package top.taku.oracle;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.CompoundButton;
import android.widget.LinearLayout;
import android.widget.Switch;
import android.widget.TextView;

/** 塔罗配置（调试）：全天开放正五芒星牌阵 / 开启四季牌阵。米白色界面。 */
public class TarotConfigActivity extends Activity {
    private Switch swPentagram;
    private Switch swSeason;
    private boolean binding = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Ui.applyCreamSystemBars(this);

        LinearLayout body = Ui.creamBody(this);

        // 顶部说明
        TextView note = Ui.tvMed(this,
                "本界面仅适用于调试，相关牌阵占卜请在相关时间进行；",
                13f, 0xFF7A4A0C);
        note.setLineSpacing(Ui.dp(this, 4), 1.0f);
        note.setPadding(Ui.dp(this, 10), Ui.dp(this, 13), Ui.dp(this, 10), Ui.dp(this, 13));
        note.setBackground(Ui.shape(0xFFFFF3DC, 0xFFE7C88E, Ui.dp(this, 1), Ui.dp(this, 14)));
        body.addView(note, Ui.matchWrap());

        LinearLayout card = Ui.creamCard(this);
        LinearLayout.LayoutParams cardLp = Ui.matchWrap(this, 16);
        body.addView(card, cardLp);

        swPentagram = buildSwitch();
        swSeason = buildSwitch();

        card.addView(buildRow("全天开放“正五芒星牌阵”", swPentagram,
                () -> TarotConfigStore.setForcePentagram(this, swPentagram.isChecked())));
        View divider = new View(this);
        divider.setBackgroundColor(0xFFE8DDCA);
        LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Math.max(1, Ui.dp(this, 0.8f)));
        dlp.leftMargin = Ui.dp(this, 18);
        dlp.rightMargin = Ui.dp(this, 18);
        card.addView(divider, dlp);
        card.addView(buildRow("开启“四季牌阵”", swSeason,
                () -> TarotConfigStore.setForceSeason(this, swSeason.isChecked())));

        TextView foot = Ui.tv(this, "开启后立即生效；关闭后恢复原有时间规则。", 12, Ui.CREAM_DIM);
        foot.setGravity(Gravity.CENTER);
        body.addView(foot, Ui.matchWrap(this, 16));

        LinearLayout root = Ui.creamRootWithTopBar(this, "塔罗配置", this::finish, body);
        setContentView(root);
    }

    private Switch buildSwitch() {
        Switch sw = new Switch(this);
        sw.setShowText(false);
        ColorStateList thumb = new ColorStateList(
                new int[][]{new int[]{android.R.attr.state_checked}, new int[]{}},
                new int[]{0xFFB57A1E, 0xFFA79E90});
        ColorStateList track = new ColorStateList(
                new int[][]{new int[]{android.R.attr.state_checked}, new int[]{}},
                new int[]{0xFFF0D49A, 0xFFD8D0C3});
        sw.setThumbTintList(thumb);
        sw.setTrackTintList(track);
        sw.setPadding(Ui.dp(this, 4), Ui.dp(this, 4), Ui.dp(this, 4), Ui.dp(this, 4));
        return sw;
    }

    private LinearLayout buildRow(String title, final Switch sw, final Runnable persist) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(Ui.dp(this, 18), Ui.dp(this, 16), Ui.dp(this, 14), Ui.dp(this, 16));
        row.setBackground(Ui.rippleOnly(this, 0x26B07A2A, 16));
        row.setClickable(true);
        row.setFocusable(true);

        final boolean initial = title.contains("五芒星")
                ? TarotConfigStore.isForcePentagram(this)
                : TarotConfigStore.isForceSeason(this);
        binding = true;
        sw.setChecked(initial);
        binding = false;

        sw.setOnCheckedChangeListener((CompoundButton buttonView, boolean isChecked) -> {
            if (binding) return;
            persist.run();
        });

        TextView tv = Ui.tv(this, title, 15.5f, Ui.CREAM_TITLE, Ui.serif(Typeface.BOLD));
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tlp.rightMargin = Ui.dp(this, 12);
        row.addView(tv, tlp);

        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        row.addView(sw, slp);

        row.setOnClickListener(v -> sw.toggle());
        row.setTag(sw);
        return row;
    }
}
