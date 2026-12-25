package top.taku.oracle;

import android.app.Activity;
import android.graphics.Typeface;
import android.os.Bundle;
import android.text.Spannable;
import android.text.SpannableStringBuilder;
import android.text.style.ForegroundColorSpan;
import android.text.style.RelativeSizeSpan;
import android.text.style.StyleSpan;
import android.text.style.TypefaceSpan;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** 官方网站：米白色界面；三行统一样式，名称 + 小号域名纯文本（无下划线、非超链接）。 */
public class WebsitesActivity extends Activity {
    private static final String URL_LIUYAO = "https://liuyao.ta-ku.top";
    private static final String URL_TAROT = "https://tarot.ta-ku.top";
    private static final String URL_BLOG = "https://www.ta-ku.top";

    /** 三行统一：标题字号、颜色、图标、内边距、圆角、箭头均保持一致。 */
    private static final float ROW_TITLE_SP = 15.0f;
    private static final float ROW_URL_SCALE = 0.64f;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Ui.applyCreamSystemBars(this);

        LinearLayout body = Ui.creamBody(this);
        body.setPadding(Ui.dp(this, 20), Ui.dp(this, 10), Ui.dp(this, 20), Ui.dp(this, 28));

        TextView intro = Ui.tv(this, "点击跳转", 13, Ui.CREAM_SUB);
        intro.setGravity(Gravity.CENTER);
        body.addView(intro, Ui.matchWrap());

        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams listLp = Ui.matchWrap(this, 20);
        body.addView(list, listLp);

        list.addView(siteRow("开元六爻", "liuyao.ta-ku.top", URL_LIUYAO));
        list.addView(siteRow("塔罗秘境", "tarot.ta-ku.top", URL_TAROT));
        list.addView(siteRow("taku的个人主页", "www.ta-ku.top", URL_BLOG));

        LinearLayout root = Ui.creamRootWithTopBar(this, "官方网站", this::finish, body);
        setContentView(root);
    }

    private LinearLayout siteRow(final String title, final String displayUrl, final String url) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(Ui.dp(this, 16), Ui.dp(this, 10), Ui.dp(this, 14), Ui.dp(this, 10));
        row.setBackground(Ui.rippleCard(this, Ui.CREAM_CARD, Ui.CREAM_STROKE, 18, 0x22B07A2A));
        row.setClipToOutline(true);
        row.setClickable(true);
        row.setFocusable(true);
        row.setOnClickListener(v -> Ui.openInBrowser(this, url));

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = Ui.dp(this, 10);
        row.setLayoutParams(lp);

        // 统一的圆形图标（36dp）
        FrameLayout iconWrap = new FrameLayout(this);
        int iconWrapSize = Ui.dp(this, 36);
        iconWrap.setBackground(Ui.shape(Ui.CREAM_ICON_BG, Ui.CREAM_ICON_STROKE,
                Ui.dp(this, 1), 18f * getResources().getDisplayMetrics().density));
        FrameLayout.LayoutParams ilp = new FrameLayout.LayoutParams(Ui.dp(this, 18), Ui.dp(this, 18));
        ilp.gravity = Gravity.CENTER;
        iconWrap.addView(Ui.icon(this, R.drawable.ic_globe, 0xFFA8762B, 18), ilp);
        row.addView(iconWrap, new LinearLayout.LayoutParams(iconWrapSize, iconWrapSize));

        // 标题 + 小号域名（同一行；域名仅为普通文本，无下划线、无超链接）
        SpannableStringBuilder sb = new SpannableStringBuilder();
        sb.append(title);
        sb.append("  ");
        int urlStart = sb.length();
        sb.append(displayUrl);
        int urlEnd = sb.length();
        sb.setSpan(new RelativeSizeSpan(ROW_URL_SCALE), urlStart, urlEnd, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
        sb.setSpan(new ForegroundColorSpan(0xFF7A6D5B), urlStart, urlEnd, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
        sb.setSpan(new TypefaceSpan("sans-serif"), urlStart, urlEnd, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
        sb.setSpan(new StyleSpan(Typeface.NORMAL), urlStart, urlEnd, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);

        TextView titleView = Ui.tv(this, sb, ROW_TITLE_SP, Ui.CREAM_TITLE, Ui.serif(Typeface.BOLD));
        titleView.setLineSpacing(Ui.dp(this, 3), 1.0f);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tlp.leftMargin = Ui.dp(this, 12);
        tlp.rightMargin = Ui.dp(this, 4);
        row.addView(titleView, tlp);

        ImageView arrow = Ui.icon(this, R.drawable.ic_chevron_right, 0xFFA8762B, 20);
        row.addView(arrow, new LinearLayout.LayoutParams(Ui.dp(this, 20), Ui.dp(this, 20)));
        return row;
    }
}
