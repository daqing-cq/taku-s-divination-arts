package top.taku.oracle;

import android.graphics.Color;

public class LiuyaoActivity extends WebActivity {
    @Override
    protected String startUrl() {
        return "https://appassets.androidplatform.net/assets/web/liuyao/";
    }

    /**
     * 六爻返回逻辑：无论当前是主页、手动排卦、生成排盘（可能连续多次）还是历史卦象，
     * 按系统返回键都直接回到六爻主页；在六爻主页再按返回才退出到 App 开屏首页。
     */
    @Override
    protected String backHomeUrl() {
        return startUrl();
    }

    @Override
    protected int pageBackgroundColor() {
        return Color.WHITE;
    }

    @Override
    protected int statusBarColor() {
        return Color.WHITE;
    }

    @Override
    protected boolean useLightSystemBars() {
        return true;
    }

    @Override
    protected boolean allowFileChooser() {
        return true;
    }
}
