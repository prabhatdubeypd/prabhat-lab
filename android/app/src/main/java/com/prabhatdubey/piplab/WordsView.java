package com.prabhatdubey.piplab;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.Shader;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.view.Choreographer;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;

import java.util.ArrayList;
import java.util.List;

/** The words and nothing else. They move by speaking time. A drag moves them by hand, a tap is told to the owner. */
@SuppressLint("ViewConstructor")
final class WordsView extends View implements Choreographer.FrameCallback {
    interface Owner {
        void tapped();

        void ended();
    }

    private static final float MARK = 0.3f;
    private final Owner owner;
    private final float dp;
    private final TextPaint pen = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final Paint fade = new Paint();
    private List<Script.Line> lines = new ArrayList<>();
    private StaticLayout[] laid = new StaticLayout[0];
    private int[] tops = new int[0];
    private int at, wpm = 130, size = 26, ink = Color.WHITE, shade, gap;
    private float part, fromY, lastY;
    private boolean run, moved, held;
    private long last;

    WordsView(Context c, Owner owner) {
        super(c);
        this.owner = owner;
        dp = getResources().getDisplayMetrics().density;
        fade.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.DST_IN));
        setContentDescription("The words. Tap for the buttons, drag to move the script.");
    }

    void script(String text) {
        lines = Script.read(text);
        at = 0;
        part = 0;
        lay();
    }

    void look(int wpm, int size, int ink, int shade) {
        boolean again = size != this.size || ink != this.ink;
        this.wpm = wpm;
        this.size = size;
        this.ink = ink;
        this.shade = shade;
        if (again) lay();
        invalidate();
    }

    boolean running() {
        return run;
    }

    void roll(boolean on) {
        if (on == run || on && lines.isEmpty()) return;
        if (on && at >= lines.size()) top();
        run = on;
        last = 0;
        Choreographer.getInstance().removeFrameCallback(this);
        if (on) Choreographer.getInstance().postFrameCallback(this);
    }

    void top() {
        at = 0;
        part = 0;
        invalidate();
    }

    @Override
    protected void onDetachedFromWindow() {
        roll(false);
        super.onDetachedFromWindow();
    }

    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) {
        if (w != ow) lay();
        fade.setShader(new LinearGradient(0, 0, 0, h, new int[]{0, Color.BLACK, Color.BLACK, 0}, new float[]{0, 0.12f, 0.8f, 1}, Shader.TileMode.CLAMP));
    }

    private void lay() {
        int w = getWidth() - Math.round(28 * dp);
        if (w <= 0) return;
        pen.setTextSize(size * dp);
        pen.setFakeBoldText(true);
        gap = Math.round(size * dp * 0.35f);
        laid = new StaticLayout[lines.size()];
        tops = new int[lines.size() + 1];
        for (int i = 0; i < laid.length; i++) {
            Script.Line l = lines.get(i);
            String t = l.cue ? "[" + l.text + "]" : l.text;
            laid[i] = StaticLayout.Builder.obtain(t, 0, t.length(), pen, w).setAlignment(Layout.Alignment.ALIGN_NORMAL).setLineSpacing(0, 1.05f).build();
            tops[i + 1] = tops[i] + laid[i].getHeight() + gap;
        }
        invalidate();
    }

    private float place() {
        return at >= laid.length ? tops[laid.length] : tops[at] + (tops[at + 1] - tops[at]) * part;
    }

    @Override
    public void doFrame(long now) {
        if (!run) return;
        float dt = last == 0 ? 0 : Math.min(0.25f, (now - last) / 1e9f);
        last = now;
        while (!held && dt > 0 && at < lines.size()) {
            float all = lines.get(at).secs(wpm), left = all * (1 - part);
            if (dt < left) {
                part += dt / all;
                dt = 0;
            } else {
                dt -= left;
                at++;
                part = 0;
            }
        }
        invalidate();
        if (at >= lines.size()) {
            run = false;
            owner.ended();
        } else Choreographer.getInstance().postFrameCallback(this);
    }

    @Override
    protected void onDraw(Canvas c) {
        int w = getWidth(), h = getHeight();
        if (shade > 0) c.drawColor(Color.argb(shade * 255 / 100, 0, 0, 0));
        int all = c.saveLayer(0, 0, w, h, null);
        float y = h * MARK - (laid.length == 0 ? 0 : place());
        for (int i = 0; i < laid.length; i++) {
            if (y + tops[i + 1] < 0 || y + tops[i] > h) continue;
            c.save();
            c.translate(14 * dp, y + tops[i]);
            boolean cue = lines.get(i).cue;
            // first a dark edge, then the letters
            pen.setStyle(Paint.Style.STROKE);
            pen.setStrokeJoin(Paint.Join.ROUND);
            pen.setStrokeWidth(Math.max(3 * dp, size * dp * 0.14f));
            pen.setColor(ink == Color.BLACK && !cue ? Color.WHITE : Color.BLACK);
            pen.setAlpha(i == at ? 215 : 160);
            laid[i].draw(c);
            pen.setStyle(Paint.Style.FILL);
            pen.setColor(cue ? 0xFFDFFF4F : ink);
            pen.setAlpha(i == at ? 255 : 200);
            laid[i].draw(c);
            c.restore();
        }
        c.drawRect(0, 0, w, h, fade);
        c.restoreToCount(all);
    }

    @SuppressLint("ClickableViewAccessibility")
    @Override
    public boolean onTouchEvent(MotionEvent e) {
        float y = e.getRawY();
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                fromY = lastY = y;
                moved = false;
                return true;
            case MotionEvent.ACTION_MOVE:
                if (!moved && Math.abs(y - fromY) < ViewConfiguration.get(getContext()).getScaledTouchSlop()) return true;
                moved = held = true;
                drag(lastY - y);
                lastY = y;
                return true;
            case MotionEvent.ACTION_UP:
                if (!moved) performClick();
                held = false;
                return true;
            case MotionEvent.ACTION_CANCEL:
                held = false;
                return true;
            default:
                return true;
        }
    }

    @Override
    public boolean performClick() {
        super.performClick();
        owner.tapped();
        return true;
    }

    private void drag(float by) {
        if (laid.length == 0) return;
        float to = Math.max(0, Math.min(tops[laid.length] - 1, place() + by));
        at = 0;
        while (at < laid.length - 1 && tops[at + 1] <= to) at++;
        part = (to - tops[at]) / (tops[at + 1] - tops[at]);
        invalidate();
    }
}
