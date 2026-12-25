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
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;

import java.util.Random;

/**
 * 开屏左右分栏：
 * 左半部分 = 六爻（白底、青/橙卦爻、棕金强调色，与开元六爻网页配色一致）
 * 右半部分 = 塔罗（深紫黑底、金色文字、紫色光晕与星光，与塔罗网页配色一致）
 */
public class SplitHomeView extends View {
    public interface OnSideClickListener {
        void onSideClick(int side, float x, float y);
    }

    public static final int SIDE_LEFT = 1;
    public static final int SIDE_RIGHT = 2;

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

    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();
    private final Path path = new Path();
    private final Context ctx;
    private final float density;
    private final int touchSlop;

    private final Star[] stars = new Star[54];
    private long startMs;
    private int pressedSide = 0;
    private float downX, downY;
    private boolean moved;

    private OnSideClickListener listener;

    private static final class Star {
        float nx, ny, radiusDp, baseAlpha, phase, speed;
        boolean gold;
    }

    public SplitHomeView(Context context) {
        this(context, null);
    }

    public SplitHomeView(Context context, AttributeSet attrs) {
        super(context, attrs);
        this.ctx = context;
        this.density = context.getResources().getDisplayMetrics().density;
        this.touchSlop = ViewConfiguration.get(context).getScaledTouchSlop();
        setFocusable(true);
        setClickable(true);
        startMs = SystemClock.uptimeMillis();

        Random rnd = new Random(20261224L);
        for (int i = 0; i < stars.length; i++) {
            Star s = new Star();
            s.nx = 0.03f + rnd.nextFloat() * 0.94f;
            s.ny = 0.02f + rnd.nextFloat() * 0.96f;
            s.radiusDp = 0.6f + rnd.nextFloat() * 1.25f;
            s.baseAlpha = 0.22f + rnd.nextFloat() * 0.62f;
            s.phase = rnd.nextFloat() * 6.283f;
            s.speed = 0.55f + rnd.nextFloat() * 1.15f;
            s.gold = i % 6 == 0;
            stars[i] = s;
        }
    }

    public void setListener(OnSideClickListener l) {
        this.listener = l;
    }

    public void clearPressed() {
        if (pressedSide != 0) {
            pressedSide = 0;
            invalidate();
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
    protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        startMs = SystemClock.uptimeMillis();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int w = getWidth();
        int h = getHeight();
        if (w <= 0 || h <= 0) return;
        float split = w / 2f;

        // ===== 左侧：六爻 =====
        fill.setStyle(Paint.Style.FILL);
        fill.setShader(null);
        fill.setColor(C_LIU_BG);
        canvas.drawRect(0, 0, split, h, fill);
        drawLiuyaoPane(canvas, split, h);
        if (pressedSide == SIDE_LEFT) {
            fill.setColor(0x0C000000);
            canvas.drawRect(0, 0, split, h, fill);
        }

        // ===== 右侧：塔罗 =====
        fill.setShader(new LinearGradient(split, 0, split, h,
                new int[]{C_TAROT_BG1, C_TAROT_BG2}, null, Shader.TileMode.CLAMP));
        canvas.drawRect(split, 0, w, h, fill);
        fill.setShader(null);

        float rightW = w - split;
        float rcx = split + rightW / 2f;
        fill.setShader(new RadialGradient(rcx, h * 0.18f, Math.max(rightW * 0.95f, h * 0.30f),
                new int[]{0x557B3FA0, 0x227B3FA0, 0x000A0612},
                new float[]{0f, 0.48f, 1f}, Shader.TileMode.CLAMP));
        canvas.drawRect(split, 0, w, h, fill);
        fill.setShader(null);

        drawStars(canvas, split, w, h);
        drawTarotPane(canvas, split, w, h);

        if (pressedSide == SIDE_RIGHT) {
            fill.setColor(0x14FFFFFF);
            canvas.drawRect(split, 0, w, h, fill);
        }

        // ===== 中间分割线 =====
        float lineHalf = Math.max(dp(0.6f), 1f);
        fill.setShader(new LinearGradient(split, 0, split, h,
                new int[]{0x22D4A843, 0xC8D4A843, 0x22D4A843},
                new float[]{0f, 0.5f, 1f}, Shader.TileMode.CLAMP));
        canvas.drawRect(split - lineHalf, 0, split + lineHalf, h, fill);
        fill.setShader(null);

        float dy = h / 2f;
        float ds = dp(5.5f);
        path.reset();
        path.moveTo(split, dy - ds);
        path.lineTo(split + ds, dy);
        path.lineTo(split, dy + ds);
        path.lineTo(split - ds, dy);
        path.close();
        fill.setColor(0xFF120B20);
        canvas.drawPath(path, fill);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(Math.max(dp(1f), 1.2f));
        stroke.setColor(C_TAROT_GOLD);
        canvas.drawPath(path, stroke);
        fill.setColor(C_TAROT_GOLD_LIGHT);
        canvas.drawCircle(split, dy, Math.max(dp(1.4f), 2f), fill);

        if (isAttachedToWindow()) postInvalidateOnAnimation();
    }

    private void drawStars(Canvas canvas, float split, int w, int h) {
        canvas.save();
        canvas.clipRect(split, 0, w, h);
        float rightW = w - split;
        float t = (SystemClock.uptimeMillis() - startMs) / 1000f;
        for (Star s : stars) {
            float x = split + s.nx * rightW;
            float y = s.ny * h;
            float wave = 0.55f + 0.45f * (float) Math.sin(t * s.speed + s.phase);
            int alpha = (int) (255 * Math.max(0f, Math.min(1f, s.baseAlpha * wave)));
            int color = (s.gold ? C_TAROT_GOLD_LIGHT : 0xFFFFFFFF) | (alpha << 24);
            fill.setColor(color);
            canvas.drawCircle(x, y, dp(s.radiusDp), fill);
        }
        canvas.restore();
    }

    private void drawLiuyaoPane(Canvas canvas, float split, int h) {
        float cx = split / 2f;

        // 装饰卦象（水火既济：自下而上 阳阴阳阴阳阴），颜色取自六爻网页 --yang / --yin
        float lineW = Math.min(split * 0.50f, dp(108));
        float lineH = Math.max(dp(4.5f), Math.min(dp(7.5f), lineW * 0.075f));
        float gap = lineH * 1.12f;
        float totalH = 6 * lineH + 5 * gap;
        float cy = h * 0.272f;
        float top = cy - totalH / 2f;

        fill.setColor(0x0E8C6A4A);
        canvas.drawCircle(cx, cy, Math.max(lineW * 0.82f, totalH * 0.66f), fill);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(Math.max(dp(1f), 1.2f));
        stroke.setColor(0x308C6A4A);
        canvas.drawCircle(cx, cy, Math.max(lineW * 0.82f, totalH * 0.66f), stroke);

        // 自下而上：阳、阴、阳、阴、阳、阴
        boolean[] yangBottomUp = {true, false, true, false, true, false};
        float corner = lineH / 2f;
        for (int i = 0; i < 6; i++) {
            float y = top + (5 - i) * (lineH + gap);
            fill.setColor((yangBottomUp[i] ? C_LIU_YANG : C_LIU_YIN) & 0x00FFFFFF | 0xE6000000);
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
        // 动爻小圆标（对应网页上的 ○ / × 提示，这里用简洁圆环表示）
        float markX = cx + lineW / 2f + dp(9f);
        float markY = top + lineH / 2f;
        stroke.setColor(0xCC2F889A);
        stroke.setStrokeWidth(Math.max(dp(1.3f), 1.6f));
        canvas.drawCircle(markX, markY, Math.max(dp(2.6f), lineH * 0.42f), stroke);

        // 小标题
        float eyebrowBase = h * 0.446f;
        text.setTypeface(Ui.medium());
        text.setLetterSpacing(0.24f);
        text.setTextSize(Math.min(sp(10.5f), split * 0.075f));
        text.setColor(C_LIU_ACCENT);
        drawCentered(canvas, "LIU YAO", cx, eyebrowBase);

        // 主标题
        float titleBase = h * 0.535f;
        text.setTypeface(Ui.serif(Typeface.BOLD));
        text.setLetterSpacing(0.10f);
        float titleSize = Math.min(sp(44f), Math.min(split * 0.28f, h * 0.095f));
        text.setTextSize(titleSize);
        text.setColor(C_LIU_FG);
        drawCentered(canvas, "六爻", cx, titleBase);

        // 副标题
        text.setTypeface(Ui.sans(Typeface.NORMAL));
        text.setLetterSpacing(0.16f);
        text.setTextSize(Math.min(sp(13.5f), split * 0.084f));
        text.setColor(C_LIU_ACCENT);
        drawCentered(canvas, "观象 · 纳甲 · 断易", cx, titleBase + dp(34f));

        // 标签胶囊
        drawPill(canvas, cx, titleBase + dp(69f), "手动排卦 · 规则详析",
                Math.min(sp(11f), split * 0.068f), 0xFFFAF8F4, 0xFFE5E5E5, C_LIU_MUTED, 0.06f);

        // 底部提示
        text.setTypeface(Ui.sans(Typeface.NORMAL));
        text.setLetterSpacing(0.20f);
        text.setTextSize(Math.min(sp(11f), split * 0.068f));
        text.setColor(0xFFA39B90);
        drawCentered(canvas, "轻触进入", cx, h - dp(36f));
    }

    private void drawTarotPane(Canvas canvas, float split, int w, int h) {
        float rightW = w - split;
        float cx = split + rightW / 2f;

        // 塔罗牌图案
        float cardW = Math.min(rightW * 0.36f, dp(82f));
        float cardH = cardW * 1.58f;
        float cy = h * 0.272f;

        fill.setShader(new RadialGradient(cx, cy, cardH * 1.05f,
                new int[]{0x4DA855F7, 0x1F7B3FA0, 0x000A0612},
                new float[]{0f, 0.55f, 1f}, Shader.TileMode.CLAMP));
        canvas.drawCircle(cx, cy, cardH * 1.05f, fill);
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
        stroke.setStrokeWidth(Math.max(dp(1.2f), cardW * 0.018f));
        stroke.setColor(0xD9D4A843);
        canvas.drawRoundRect(rect, radius, radius, stroke);

        float inset = cardW * 0.085f;
        rect.set(left + inset, top + inset, right - inset, bottom - inset);
        stroke.setStrokeWidth(Math.max(dp(0.8f), 1f));
        stroke.setColor(0x55D4A843);
        canvas.drawRoundRect(rect, radius * 0.7f, radius * 0.7f, stroke);

        // 月牙
        float moonCx = cx;
        float moonCy = cy - cardH * 0.05f;
        float moonR = cardW * 0.225f;
        fill.setColor(0xFFE9C262);
        canvas.drawCircle(moonCx, moonCy, moonR, fill);
        fill.setColor(0xFF1D1137);
        canvas.drawCircle(moonCx + moonR * 0.44f, moonCy - moonR * 0.26f, moonR * 0.92f, fill);

        // 四角星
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

        // 三颗小星点
        float dotsY = cy + cardH * 0.30f;
        float dotR = Math.max(dp(1.2f), cardW * 0.024f);
        fill.setColor(0xB3D4A843);
        canvas.drawCircle(cx - cardW * 0.16f, dotsY, dotR, fill);
        canvas.drawCircle(cx, dotsY, dotR * 1.15f, fill);
        canvas.drawCircle(cx + cardW * 0.16f, dotsY, dotR, fill);

        canvas.restore();

        // 小标题
        float eyebrowBase = h * 0.446f;
        text.setTypeface(Ui.medium());
        text.setLetterSpacing(0.24f);
        text.setTextSize(Math.min(sp(10.5f), rightW * 0.075f));
        text.setColor(0xEBD4A843);
        drawCentered(canvas, "TAROT", cx, eyebrowBase);

        // 主标题
        float titleBase = h * 0.535f;
        text.setTypeface(Ui.serif(Typeface.BOLD));
        text.setLetterSpacing(0.10f);
        float titleSize = Math.min(sp(44f), Math.min(rightW * 0.28f, h * 0.095f));
        text.setTextSize(titleSize);
        text.setColor(C_TAROT_GOLD_LIGHT);
        drawCentered(canvas, "塔罗", cx, titleBase);

        // 副标题
        text.setTypeface(Ui.sans(Typeface.NORMAL));
        text.setLetterSpacing(0.16f);
        text.setTextSize(Math.min(sp(13.5f), rightW * 0.084f));
        text.setColor(0xD1E8DFC8);
        drawCentered(canvas, "星语 · 神谕 · 指引", cx, titleBase + dp(34f));

        // 标签胶囊
        drawPill(canvas, cx, titleBase + dp(69f), "78 张牌 · 多种牌阵",
                Math.min(sp(11f), rightW * 0.068f), 0x1FD4A843, 0x66D4A843, C_TAROT_GOLD_LIGHT, 0.06f);

        // 底部提示
        text.setTypeface(Ui.sans(Typeface.NORMAL));
        text.setLetterSpacing(0.20f);
        text.setTextSize(Math.min(sp(11f), rightW * 0.068f));
        text.setColor(C_TAROT_MUTED);
        drawCentered(canvas, "轻触进入", cx, h - dp(36f));
    }

    private void drawPill(Canvas canvas, float cx, float centerY, String label, float textSizePx,
                          int fillColor, int strokeColor, int textColor, float letterSpacing) {
        text.setTypeface(Ui.sans(Typeface.NORMAL));
        text.setLetterSpacing(letterSpacing);
        text.setTextSize(textSizePx);
        float tw = text.measureText(label);
        float pillW = tw + dp(30f);
        float pillH = dp(28f);
        rect.set(cx - pillW / 2f, centerY - pillH / 2f, cx + pillW / 2f, centerY + pillH / 2f);
        fill.setColor(fillColor);
        canvas.drawRoundRect(rect, pillH / 2f, pillH / 2f, fill);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(Math.max(dp(0.8f), 1f));
        stroke.setColor(strokeColor);
        canvas.drawRoundRect(rect, pillH / 2f, pillH / 2f, stroke);
        text.setColor(textColor);
        float baseline = centerY - (text.ascent() + text.descent()) / 2f;
        canvas.drawText(label, cx - tw / 2f, baseline, text);
    }

    private void drawCentered(Canvas canvas, String s, float cx, float baseline) {
        float tw = text.measureText(s);
        canvas.drawText(s, cx - tw / 2f, baseline, text);
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        int action = e.getActionMasked();
        switch (action) {
            case MotionEvent.ACTION_DOWN:
                downX = e.getX();
                downY = e.getY();
                moved = false;
                pressedSide = downX < getWidth() / 2f ? SIDE_LEFT : SIDE_RIGHT;
                invalidate();
                return true;
            case MotionEvent.ACTION_MOVE:
                if (!moved && Math.hypot(e.getX() - downX, e.getY() - downY) > touchSlop) {
                    moved = true;
                    if (pressedSide != 0) {
                        pressedSide = 0;
                        invalidate();
                    }
                }
                return true;
            case MotionEvent.ACTION_UP: {
                int side = pressedSide;
                float x = e.getX();
                float y = e.getY();
                pressedSide = 0;
                invalidate();
                if (!moved && side != 0 && x >= 0 && x <= getWidth() && y >= 0 && y <= getHeight()) {
                    performClick();
                    if (listener != null) listener.onSideClick(side, x, y);
                }
                return true;
            }
            case MotionEvent.ACTION_CANCEL:
                pressedSide = 0;
                invalidate();
                return true;
            default:
                return super.onTouchEvent(e);
        }
    }

    @Override
    public boolean performClick() {
        super.performClick();
        return true;
    }
}
