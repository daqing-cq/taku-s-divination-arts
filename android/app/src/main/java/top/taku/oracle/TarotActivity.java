package top.taku.oracle;

public class TarotActivity extends WebActivity {
    @Override
    protected String startUrl() {
        return "https://appassets.androidplatform.net/assets/web/tarot/index.html";
    }

    @Override
    protected int pageBackgroundColor() {
        return 0xFF0A0612;
    }

    @Override
    protected int statusBarColor() {
        return 0xFF0A0612;
    }

    @Override
    protected boolean useLightSystemBars() {
        return false;
    }
}
