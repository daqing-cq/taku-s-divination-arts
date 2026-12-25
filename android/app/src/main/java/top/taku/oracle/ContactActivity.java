package top.taku.oracle;

import android.app.Activity;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** 联系我：米白色界面；提示语位于“联系方式”下方，号码无下划线。 */
public class ContactActivity extends Activity {
    private static final String WECHAT_ID = "taku19980";
    private static final String QQ_ID = "1849280528";
    private static final String QQ_URL = "https://qm.qq.com/q/jLzrZ8H0D8";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Ui.applyCreamSystemBars(this);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Ui.CREAM_BG);
        root.addView(Ui.topBar(this, "联系我", this::finish, Ui.CREAM_TITLE, Ui.CREAM_TITLE));

        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setGravity(Gravity.CENTER_HORIZONTAL | Gravity.CENTER_VERTICAL);
        content.setPadding(Ui.dp(this, 24), 0, Ui.dp(this, 24), Ui.dp(this, 48));
        root.addView(content, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        FrameLayout badge = new FrameLayout(this);
        badge.setBackground(Ui.shape(Ui.CREAM_ICON_BG, Ui.CREAM_ICON_STROKE,
                Ui.dp(this, 1), Ui.dp(this, 33)));
        FrameLayout.LayoutParams badgeIconLp = new FrameLayout.LayoutParams(Ui.dp(this, 28), Ui.dp(this, 28));
        badgeIconLp.gravity = Gravity.CENTER;
        badge.addView(Ui.icon(this, R.drawable.ic_contact, 0xFFA8762B, 28), badgeIconLp);
        content.addView(badge, new LinearLayout.LayoutParams(Ui.dp(this, 66), Ui.dp(this, 66)));

        TextView title = Ui.tv(this, "联系方式", 27, Ui.CREAM_TITLE, Ui.serif(Typeface.BOLD));
        title.setLetterSpacing(0.14f);
        title.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tlp.topMargin = Ui.dp(this, 22);
        content.addView(title, tlp);

        // 提示语移动到“联系方式”正下方
        TextView hint = Ui.tv(this, "点击号码可复制、查看二维码或跳转", 13, Ui.CREAM_SUB);
        hint.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams hlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        hlp.topMargin = Ui.dp(this, 10);
        content.addView(hint, hlp);

        LinearLayout wechatRow = contactRow(WECHAT_ID, "（微信）", () -> openWechatMenu());
        LinearLayout.LayoutParams wlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        wlp.topMargin = Ui.dp(this, 36);
        content.addView(wechatRow, wlp);

        LinearLayout qqRow = contactRow(QQ_ID, "（QQ）", () -> openQqMenu());
        LinearLayout.LayoutParams qlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        qlp.topMargin = Ui.dp(this, 10);
        content.addView(qqRow, qlp);

        setContentView(root);
    }

    private LinearLayout contactRow(final String id, String suffix, final Ui.Click onClick) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);

        TextView idTv = Ui.tvMed(this, id, 25, 0xFFA26414);
        idTv.setPadding(Ui.dp(this, 12), Ui.dp(this, 6), Ui.dp(this, 12), Ui.dp(this, 6));
        idTv.setBackground(Ui.rippleOnly(this, 0x33B07A2A, 14));
        idTv.setClickable(true);
        idTv.setFocusable(true);
        idTv.setContentDescription(id + "，点击选择操作");
        idTv.setOnClickListener(v -> onClick.run());
        row.addView(idTv);

        TextView suffixTv = Ui.tv(this, suffix, 15, Ui.CREAM_TEXT);
        suffixTv.setPadding(0, Ui.dp(this, 6), 0, Ui.dp(this, 6));
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        slp.leftMargin = Ui.dp(this, 2);
        row.addView(suffixTv, slp);
        return row;
    }

    private void openWechatMenu() {
        Ui.showLightMenuDialog(this, WECHAT_ID,
                new String[]{"复制联系方式", "二维码添加"},
                new Ui.Click[]{
                        () -> Ui.copyToClipboard(this, WECHAT_ID),
                        () -> Ui.showLightQrDialog(this, R.drawable.qr_wechat, "微信扫码添加", "taku19980")
                });
    }

    private void openQqMenu() {
        Ui.showLightMenuDialog(this, QQ_ID,
                new String[]{"复制联系方式", "二维码添加", "点此跳转至QQ"},
                new Ui.Click[]{
                        () -> Ui.copyToClipboard(this, QQ_ID),
                        () -> Ui.showLightQrDialog(this, R.drawable.qr_qq, "QQ 扫码添加", "1849280528"),
                        () -> Ui.openInBrowser(this, QQ_URL)
                });
    }
}
