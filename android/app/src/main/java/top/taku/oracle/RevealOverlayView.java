package top.taku.oracle;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;

import java.util.Random;

/** 首页点击后的全屏展开遮罩：左侧横向展开，右侧配合系统 CircularReveal。 */
public class RevealOverlayView extends View {
    public static final int MODE_LEFT = 1;
    public static final int MODE_RIGHT = 2;

    private static final int C_LIU_BG = 0xFFFFFFFF;
    private static final int C_LIU_FG = 0xFF1A1A1A;
    private static final int C_LIU_MUTED = 0xFF6B6B6B;
    private static final int C_LIU_ACCENT = 0xFF8C6A4A;
    private static final int C_LIU_YANG = 0xFF2F889A;
    private static final int C_LIU_YIN = 0xFFDB8E2D;
    private static final int C_TAROT_BG1 = 0xFF0A0612;
    private static final int C_TAROT_BG2 = 0xFF120824;
    private static final int C_TAROT_GOLD = 0xFFD4A843;
    private static final int C_TAROT_GOLD_LIGHT = 0xFFF0C96B;
    private static final int C_TAROT_TEXT = 0xFFE8DFC8;
    private static final int C_TAROT_MUTED = 0xFF9C8A6E;

    private final int mode;
    private final Context ctx;
    private final float density;
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();
    private final Path path = new Path();
    private final Star[] stars;
    private final long startMs;

    private static final class Star {
        float nx, ny, radiusDp, baseAlpha, phase, speed;
        boolean gold;
    }

    public RevealOverlayView(Context context, int mode) {
        super(context);
        this.ctx = context;
        this.mode = mode;
        this.density = context.getResources().getDisplayMetrics().density;
        this.startMs = SystemClock.uptimeMillis();
        setClickable(true);
        setFocusable(true);
        if (mode == MODE_RIGHT) {
            stars = new Star[66];
            Random rnd = new Random(20261224L);
            for (int i = 0; i < stars.length; i++) {
                Star s = new Star();
                s.nx = 0.02f + rnd.nextFloat() * 0.96f;
                s.ny = 0.015f + rnd.nextFloat() * 0.97f;
                s.radiusDp = 0.6f + rnd.nextFloat() * 1.35f;
                s.baseAlpha = 0.22f + rnd.nextFloat() * 0.62f;
                s.phase = rnd.nextFloat() * 6.283f;
                s.speed = 0.55f + rnd.nextFloat() * 1.15f;
                s.gold = i % 6 == 0;
                stars[i] = s;
            }
        } else {
            stars = null;
        }
    }

    private float dp(float v) {
        return v * density;
    }

    private float sp(float v) {
        return android.util.TypedValue.applyDimension(android.util.TypedValue.COMPLEX_UNIT_SP, v,
                getResources().getDisplayMetrics());
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        return true;
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int w = getWidth();
        int h = getHeight();
        if (w <= 0 || h <= 0) return;
        if (mode == MODE_LEFT) {
            // 全屏内容由 MainActivity 使用 CircularReveal 从点击位置裁切展开
            drawLiuyaoFull(canvas, w, h);
        } else {
            drawTarotFull(canvas, w, h);
            if (isAttachedToWindow()) postInvalidateOnAnimation();
        }
    }

    private void drawLiuyaoFull(Canvas canvas, int w, int h) {
        canvas.drawColor(C_LIU_BG);
        float cx = w / 2f;

        float lineW = Math.min(w * 0.46f, dp(186f));
        float lineH = Math.max(dp(7f), Math.min(dp(12.5f), lineW * 0.062f));
        float gap = lineH * 1.18f;
        float totalH = 6 * lineH + 5 * gap;
        float cy = h * 0.35f;
        float top = cy - totalH / 2f;

        fill.setColor(0x0E8C6A4A);
        canvas.drawCircle(cx, cy, Math.max(lineW * 0.82f, totalH * 0.68f), fill);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(Math.max(dp(1.2f), 1.4f));
        stroke.setColor(0x2E8C6A4A);
        canvas.drawCircle(cx, cy, Math.max(lineW * 0.82f, totalH * 0.68f), stroke);

        boolean[] yangBottomUp = {true, false, true, false, true, false};
        float corner = lineH / 2f;
        for (int i = 0; i < 6; i++) {
            float y = top + (5 - i) * (lineH + gap);
            fill.setColor((yangBottomUp[i] ? C_LIU_YANG : C_LIU_YIN) & 0x00FFFFFF | 0xF0000000);
            if (yangBottomUp[i]) {
                rect.set(cx - lineW / 2f, y, cx + lineW / 2f, y + lineH);
                canvas.drawRoundRect(rect, corner, corner, fill);
            } else {
                float segW = lineW * 0.42f;
                rect.set(cx - lineW / 2f, y, cx - lineW / 2f + segW, y + lineH);
                canvas.drawRoundRect(rect, corner, corner, fill);
                rect.set(cx + lineW / 2f - segW, y, cx + lineW / 2f, y + lineH);
                canvas.drawRoundRect(rect, corner, corner, fill);
            }
        }
        float markX = cx + lineW / 2f + dp(14f);
        float markY = top + lineH / 2f;
        stroke.setColor(0xCC2F889A);
        stroke.setStrokeWidth(Math.max(dp(1.6f), 2f));
        canvas.drawCircle(markX, markY, Math.max(dp(4f), lineH * 0.42f), stroke);

        text.setTypeface(Ui.medium());
        text.setLetterSpacing(0.28f);
        text.setTextSize(Math.min(sp(11.5f), w * 0.034f));
        text.setColor(C_LIU_ACCENT);
        drawCentered(canvas, "KAI YUAN LIU YAO", cx, h * 0.568f);

        text.setTypeface(Ui.serif(Typeface.BOLD));
        text.setLetterSpacing(0.12f);
        float titleSize = Math.min(sp(56f), Math.min(w * 0.17f, h * 0.10f));
        text.setTextSize(titleSize);
        text.setColor(C_LIU_FG);
        drawCentered(canvas, "六爻", cx, h * 0.675f);

        text.setTypeface(Ui.sans(Typeface.NORMAL));
        text.setLetterSpacing(0.12f);
        text.setTextSize(Math.min(sp(15f), w * 0.044f));
        text.setColor(C_LIU_ACCENT);
        drawCentered(canvas, "开元六爻 · 手动排卦 · 自动装卦", cx, h * 0.675f + dp(42f));

        text.setLetterSpacing(0.20f);
        text.setTextSize(Math.min(sp(12f), w * 0.035f));
        text.setColor(0xFFA39B90);
        drawCentered(canvas, "正在进入排盘…", cx, h - dp(58f));
    }

    private void drawTarotFull(Canvas canvas, int w, int h) {
        float cx = w / 2f;

        fill.setShader(new LinearGradient(cx, 0, cx, h,
                new int[]{C_TAROT_BG1, C_TAROT_BG2}, null, Shader.TileMode.CLAMP));
        canvas.drawRect(0, 0, w, h, fill);
        fill.setShader(null);

        fill.setShader(new RadialGradient(cx, h * 0.20f, Math.max(w * 0.9f, h * 0.42f),
                new int[]{0x667B3FA0, 0x267B3FA0, 0x000A0612},
                new float[]{0f, 0.48f, 1f}, Shader.TileMode.CLAMP));
        canvas.drawRect(0, 0, w, h, fill);
        fill.setShader(null);

        float t = (SystemClock.uptimeMillis() - startMs) / 1000f;
        if (stars != null) {
            for (Star s : stars) {
                float x = s.nx * w;
                float y = s.ny * h;
                float wave = 0.55f + 0.45f * (float) Math.sin(t * s.speed + s.phase);
                int alpha = (int) (255 * Math.max(0f, Math.min(1f, s.baseAlpha * wave)));
                int color = (s.gold ? C_TAROT_GOLD_LIGHT : 0xFFFFFFFF) | (alpha << 24);
                fill.setColor(color);
                canvas.drawCircle(x, y, dp(s.radiusDp), fill);
            }
        }

        float cardW = Math.min(w * 0.34f, dp(146f));
        float cardH = cardW * 1.58f;
        float cy = h * 0.35f;

        fill.setShader(new RadialGradient(cx, cy, cardH * 1.08f,
                new int[]{0x55A855F7, 0x247B3FA0, 0x000A0612},
                new float[]{0f, 0.55f, 1f}, Shader.TileMode.CLAMP));
        canvas.drawCircle(cx, cy, cardH * 1.08f, fill);
        fill.setShader(null);

        canvas.save();
        canvas.rotate(-7f, cx, cy);
        float left = cx - cardW / 2f;
        float top = cy - cardH / 2f;
        float right = cx + cardW / 2f;
        float bottom = cy + cardH / 2f;
        float radius = cardW * 0.11f;

        fill.setShader(new LinearGradient(left, top, right, bottom,
                new int[]{0xFF2B164E, 0xFF170D2E, 0xFF0F0820}, null, Shader.TileMode.CLAMP));
        rect.set(left, top, right, bottom);
        canvas.drawRoundRect(rect, radius, radius, fill);
        fill.setShader(null);

        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(Math.max(dp(1.4f), cardW * 0.018f));
        stroke.setColor(0xE6D4A843);
        canvas.drawRoundRect(rect, radius, radius, stroke);

        float inset = cardW * 0.085f;
        rect.set(left + inset, top + inset, right - inset, bottom - inset);
        stroke.setStrokeWidth(Math.max(dp(0.9f), 1.2f));
        stroke.setColor(0x60D4A843);
        canvas.drawRoundRect(rect, radius * 0.7f, radius * 0.7f, stroke);

        float moonCx = cx;
        float moonCy = cy - cardH * 0.05f;
        float moonR = cardW * 0.225f;
        fill.setColor(0xFFE9C262);
        canvas.drawCircle(moonCx, moonCy, moonR, fill);
        fill.setColor(0xFF1D1137);
        canvas.drawCircle(moonCx + moonR * 0.44f, moonCy - moonR * 0.26f, moonR * 0.92f, fill);

        float sx = cx + cardW * 0.19f;
        float sy = cy - cardH * 0.21f;
        float ss = cardW * 0.105f;
        path.reset();
        path.moveTo(sx, sy - ss);
        path.quadTo(sx + ss * 0.16f, sy - ss * 0.16f, sx + ss, sy);
        path.quadTo(sx + ss * 0.16f, sy + ss * 0.16f, sx, sy + ss);
        path.quadTo(sx - ss * 0.16f, sy + ss * 0.16f, sx - ss, sy);
        path.quadTo(sx - ss * 0.16f, sy - ss * 0.16f, sx, sy - ss);
        path.close();
        fill.setColor(C_TAROT_GOLD_LIGHT);
        canvas.drawPath(path, fill);

        float dotsY = cy + cardH * 0.30f;
        float dotR = Math.max(dp(1.5f), cardW * 0.024f);
        fill.setColor(0xB3D4A843);
        canvas.drawCircle(cx - cardW * 0.16f, dotsY, dotR, fill);
        canvas.drawCircle(cx, dotsY, dotR * 1.15f, fill);
        canvas.drawCircle(cx + cardW * 0.16f, dotsY, dotR, fill);
        canvas.restore();

        text.setTypeface(Ui.medium());
        text.setLetterSpacing(0.28f);
        text.setTextSize(Math.min(sp(11.5f), w * 0.034f));
        text.setColor(0xEBD4A843);
        drawCentered(canvas, "MYSTIC TAROT", cx, h * 0.568f);

        text.setTypeface(Ui.serif(Typeface.BOLD));
        text.setLetterSpacing(0.12f);
        float titleSize = Math.min(sp(56f), Math.min(w * 0.17f, h * 0.10f));
        text.setTextSize(titleSize);
        text.setColor(C_TAROT_GOLD_LIGHT);
        drawCentered(canvas, "塔罗", cx, h * 0.675f);

        text.setTypeface(Ui.sans(Typeface.NORMAL));
        text.setLetterSpacing(0.12f);
        text.setTextSize(Math.min(sp(15f), w * 0.044f));
        text.setColor(0xD1C8B8A0);
        drawCentered(canvas, "神秘塔罗 · 占卜 · 启示 · 指引", cx, h * 0.675f + dp(42f));

        text.setLetterSpacing(0.20f);
        text.setTextSize(Math.min(sp(12f), w * 0.035f));
        text.setColor(C_TAROT_MUTED);
        drawCentered(canvas, "正在进入牌阵…", cx, h - dp(58f));
    }

    private void drawCentered(Canvas canvas, String s, float cx, float baseline) {
        float tw = text.measureText(s);
        canvas.drawText(s, cx - tw / 2f, baseline, text);
    }
}
