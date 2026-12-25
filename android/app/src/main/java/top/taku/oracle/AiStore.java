package top.taku.oracle;

import android.content.Context;
import android.content.SharedPreferences;

/** 本机 AI 接口配置（只保存在 SharedPreferences 中，不联网、不上传）。 */
public final class AiStore {
    private static final String PREFS = "daku_oracle_prefs";
    private static final String K_PROVIDER = "ai_provider";
    private static final String K_BASE_URL = "ai_base_url";
    private static final String K_FORMAT = "ai_format";
    private static final String K_API_KEY = "ai_api_key";
    private static final String K_MODEL = "ai_model";

    public static final String FORMAT_ANTHROPIC = "anthropic";
    public static final String FORMAT_CHAT = "chat_completions";
    public static final String FORMAT_RESPONSES = "responses";

    private AiStore() {}

    public static final class Config {
        public String provider = "";
        public String baseUrl = "";
        public String format = FORMAT_CHAT;
        public String apiKey = "";
        public String model = "";

        public boolean isComplete() {
            return notEmpty(provider) && notEmpty(baseUrl) && notEmpty(format)
                    && notEmpty(apiKey) && notEmpty(model);
        }

        private static boolean notEmpty(String s) {
            return s != null && !s.trim().isEmpty();
        }
    }

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static Config load(Context c) {
        SharedPreferences sp = prefs(c);
        Config cfg = new Config();
        cfg.provider = sp.getString(K_PROVIDER, "");
        cfg.baseUrl = sp.getString(K_BASE_URL, "");
        cfg.format = sp.getString(K_FORMAT, FORMAT_CHAT);
        cfg.apiKey = sp.getString(K_API_KEY, "");
        cfg.model = sp.getString(K_MODEL, "");
        if (cfg.format == null || cfg.format.isEmpty()) cfg.format = FORMAT_CHAT;
        return cfg;
    }

    public static void save(Context c, Config cfg) {
        prefs(c).edit()
                .putString(K_PROVIDER, trim(cfg.provider))
                .putString(K_BASE_URL, trim(cfg.baseUrl))
                .putString(K_FORMAT, trim(cfg.format))
                .putString(K_API_KEY, trim(cfg.apiKey))
                .putString(K_MODEL, trim(cfg.model))
                .apply();
    }

    private static String trim(String s) {
        return s == null ? "" : s.trim();
    }

    public static String formatLabel(String format) {
        if (FORMAT_ANTHROPIC.equals(format)) return "anthropic";
        if (FORMAT_RESPONSES.equals(format)) return "responses";
        return "chat completions";
    }

    /** 供设置主页面展示的摘要（不暴露 API Key）。 */
    public static String summary(Context c) {
        Config cfg = load(c);
        if (!cfg.isComplete()) return "未配置 · 点击填写供应商、Base URL、密钥与模型";
        return cfg.provider.trim() + " · " + formatLabel(cfg.format) + " · " + cfg.model.trim();
    }
}
