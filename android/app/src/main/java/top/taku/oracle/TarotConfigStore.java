package top.taku.oracle;

import android.content.Context;
import android.content.SharedPreferences;

/** 「设置 → 塔罗配置」中的调试开关（仅本机保存）：全天开放正五芒星、开启四季牌阵。 */
public final class TarotConfigStore {
    private static final String PREFS = "daku_oracle_prefs";
    private static final String K_FORCE_PENTAGRAM = "tarot_force_pentagram";
    private static final String K_FORCE_SEASON = "tarot_force_season";

    private TarotConfigStore() {}

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static boolean isForcePentagram(Context c) {
        return prefs(c).getBoolean(K_FORCE_PENTAGRAM, false);
    }

    public static void setForcePentagram(Context c, boolean enabled) {
        prefs(c).edit().putBoolean(K_FORCE_PENTAGRAM, enabled).apply();
    }

    public static boolean isForceSeason(Context c) {
        return prefs(c).getBoolean(K_FORCE_SEASON, false);
    }

    public static void setForceSeason(Context c, boolean enabled) {
        prefs(c).edit().putBoolean(K_FORCE_SEASON, enabled).apply();
    }

    public static String summary(Context c) {
        boolean p = isForcePentagram(c);
        boolean s = isForceSeason(c);
        if (p && s) return "已开启：全天正五芒星、四季牌阵";
        if (p) return "已开启：全天正五芒星牌阵";
        if (s) return "已开启：四季牌阵";
        return "调试开关 · 全天正五芒星 / 四季牌阵";
    }
}
