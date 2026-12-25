package top.taku.oracle;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.app.Activity;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewAnimationUtils;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageButton;

public class MainActivity extends Activity implements SplitHomeView.OnSideClickListener {
    private FrameLayout root;
    private SplitHomeView home;
    private View revealOverlay;
    private Animator activeAnimator;
    private boolean animating = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applySystemBars(false);

        root = new FrameLayout(this);
        root.setBackgroundColor(Ui.BG);

        home = new SplitHomeView(this);
        home.setListener(this);
        root.addView(home, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        ImageButton settings = new ImageButton(this);
        settings.setImageResource(R.drawable.ic_gear);
        // 齿轮改为米白色，底色为深黑蓝色；圆形裁剪 + 椭圆 ripple 遮罩，保证配色不超出圆形边界
        settings.setImageTintList(ColorStateList.valueOf(0xFFF7F2E8));
        settings.setScaleType(android.widget.ImageView.ScaleType.FIT_CENTER);
        int pad = Ui.dp(this, 11);
        settings.setPadding(pad, pad, pad, pad);
        settings.setBackgroundResource(R.drawable.bg_settings_button);
        settings.setClipToOutline(true);
        settings.setContentDescription("设置");
        settings.setElevation(Ui.dp(this, 10));
        settings.setOnClickListener(v -> startActivity(new Intent(MainActivity.this, SettingsActivity.class)));

        // 设置按钮：屏幕下方中间（正好骑在左右分界线上，左右各占一半），深黑蓝色按钮
        FrameLayout.LayoutParams slp = new FrameLayout.LayoutParams(Ui.dp(this, 50), Ui.dp(this, 50));
        slp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        slp.bottomMargin = Ui.dp(this, 22);
        root.addView(settings, slp);

        setContentView(root);
    }

    private void applySystemBars(boolean lightBackgrounds) {
        getWindow().setStatusBarColor(lightBackgrounds ? Color.WHITE : 0xFF0A0612);
        getWindow().setNavigationBarColor(lightBackgrounds ? Color.WHITE : 0xFF0A0612);
        int flags = 0;
        if (lightBackgrounds) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
        }
        getWindow().getDecorView().setSystemUiVisibility(flags);
    }

    @Override
    protected void onResume() {
        super.onResume();
        // 从排盘界面返回时，清理展开遮罩并恢复首页初始状态
        cleanupOverlay();
        home.clearPressed();
        home.invalidate();
    }

    @Override
    public void onSideClick(int side, float x, float y) {
        if (animating) return;
        animating = true;
        if (side == SplitHomeView.SIDE_LEFT) {
            // 六爻：与塔罗一致的“从点击位置圆形展开至全屏”，展开后进入六爻排盘
            startCircularReveal(LiuyaoActivity.class, RevealOverlayView.MODE_LEFT, x, y, true);
        } else {
            startCircularReveal(TarotActivity.class, RevealOverlayView.MODE_RIGHT, x, y, false);
        }
    }

    /** 从点击位置做圆形展开动效，动画结束后进入目标网页界面。 */
    private void startCircularReveal(final Class<?> targetActivity, int overlayMode,
                                     float x, float y, boolean lightBackgrounds) {
        applySystemBars(lightBackgrounds);
        final RevealOverlayView overlay = new RevealOverlayView(this, overlayMode);
        overlay.setAlpha(0f);
        revealOverlay = overlay;
        root.addView(overlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        overlay.post(() -> {
            if (!animating || isFinishing() || overlay != revealOverlay) return;
            int w = overlay.getWidth();
            int h = overlay.getHeight();
            if (w <= 0 || h <= 0) {
                launchWeb(targetActivity);
                return;
            }
            float cx = Math.max(0f, Math.min(w, x));
            float cy = Math.max(0f, Math.min(h, y));
            float maxRadius = (float) Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
            if (maxRadius < 1f) maxRadius = Math.max(w, h);
            overlay.setAlpha(1f);
            Animator anim;
            try {
                anim = ViewAnimationUtils.createCircularReveal(overlay,
                        Math.round(cx), Math.round(cy), 0f, maxRadius);
            } catch (Exception e) {
                launchWeb(targetActivity);
                return;
            }
            anim.setDuration(560L);
            anim.setInterpolator(new android.view.animation.PathInterpolator(0.22f, 0.84f, 0.3f, 1f));
            anim.addListener(new AnimatorListenerAdapter() {
                private boolean cancelled = false;

                @Override
                public void onAnimationCancel(Animator animation) {
                    cancelled = true;
                }

                @Override
                public void onAnimationEnd(Animator animation) {
                    if (!cancelled && animating && !isFinishing() && overlay == revealOverlay) {
                        launchWeb(targetActivity);
                    }
                }
            });
            activeAnimator = anim;
            anim.start();
        });
    }

    private void launchWeb(Class<?> activityClass) {
        Intent intent = new Intent(this, activityClass);
        startActivity(intent);
        overridePendingTransition(0, 0);
    }

    private void cleanupOverlay() {
        if (activeAnimator != null) {
            try {
                activeAnimator.cancel();
            } catch (Exception ignored) {
            }
            activeAnimator = null;
        }
        if (revealOverlay != null) {
            if (revealOverlay.getParent() != null) root.removeView(revealOverlay);
            revealOverlay = null;
        }
        animating = false;
        applySystemBars(false);
    }

    @Override
    public void onBackPressed() {
        if (animating) {
            cleanupOverlay();
            return;
        }
        super.onBackPressed();
    }
}
