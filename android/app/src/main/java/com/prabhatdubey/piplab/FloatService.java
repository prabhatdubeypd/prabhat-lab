package com.prabhatdubey.piplab;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;

/**
 * The teleprompter words above any camera app. Only the words are there; a tap on them brings the buttons, and they go away by themselves.
 * The camera app records the camera and not the screen, so the words are never in the video.
 */
public class FloatService extends Service implements WordsView.Owner {
    static final String TEXT = "text", WPM = "wpm", STOP = "stop";
    private static final int[] INKS = {Color.WHITE, 0xFFDFFF4F, 0xFFFFD84A, 0xFF7FE3FF, Color.BLACK};
    private static final int[] SHADES = {0, 35, 65};
    private final Handler later = new Handler(Looper.getMainLooper());
    private final Runnable hide = () -> buttons(false);
    private WindowManager screen;
    private WindowManager.LayoutParams spot;
    private LinearLayout box, keys;
    private WordsView words;
    private ImageButton play;
    private SharedPreferences kept;
    private float dp;
    private int wpm, size, ink, shade, tall;

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        if (i == null || STOP.equals(i.getAction()) || !Settings.canDrawOverlays(this)) {
            // Android wants to see the notice even when the service ends at once
            if (box == null) notice();
            stopSelf();
            return START_NOT_STICKY;
        }
        notice();
        String text = i.getStringExtra(TEXT);
        wpm = between(i.getIntExtra(WPM, 130), 50, 260);
        if (box == null) build();
        words.roll(false);
        words.look(wpm, size, INKS[ink], SHADES[shade]);
        words.script(text == null ? "" : text);
        face();
        buttons(true);
        return START_NOT_STICKY;
    }

    @SuppressLint("InlinedApi")
    private void notice() {
        String channel = "words";
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(channel, "Words over the camera", NotificationManager.IMPORTANCE_LOW));
            b = new Notification.Builder(this, channel);
        } else b = new Notification.Builder(this);
        PendingIntent end = PendingIntent.getService(this, 1, new Intent(this, FloatService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = b.setSmallIcon(R.drawable.w_words).setContentTitle("Your words are on the screen").setContentText("Tap here to close them.").setContentIntent(end).setOngoing(true).build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(1, n);
    }

    private void build() {
        dp = getResources().getDisplayMetrics().density;
        screen = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        kept = getSharedPreferences("words", MODE_PRIVATE);
        size = between(kept.getInt("size", 26), 14, 72);
        ink = between(kept.getInt("ink", 0), 0, INKS.length - 1);
        shade = between(kept.getInt("shade", 0), 0, SHADES.length - 1);
        box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        words = new WordsView(this, this);
        box.addView(words, new LinearLayout.LayoutParams(-1, 0));
        keys = new LinearLayout(this);
        keys.setOrientation(LinearLayout.VERTICAL);
        keys.setPadding(px(6), px(4), px(6), px(6));
        GradientDrawable back = new GradientDrawable();
        back.setColor(0xE6171A12);
        back.setCornerRadius(px(24));
        keys.setBackground(back);
        LinearLayout one = row(), two = row();
        one.addView(key(R.drawable.w_top, "Back to the start", v -> words.top()));
        one.addView(key(R.drawable.w_slow, "Slower", v -> speed(-10)));
        play = key(R.drawable.w_play, "Roll the words", v -> {
            words.roll(!words.running());
            face();
        });
        one.addView(play);
        one.addView(key(R.drawable.w_fast, "Faster", v -> speed(10)));
        one.addView(key(R.drawable.w_close, "Close the words", v -> stopSelf()));
        two.addView(key(R.drawable.w_small, "Smaller letters", v -> letters(-2)));
        two.addView(key(R.drawable.w_big, "Bigger letters", v -> letters(2)));
        two.addView(key(R.drawable.w_ink, "Colour of the words", v -> {
            ink = (ink + 1) % INKS.length;
            show();
        }));
        two.addView(key(R.drawable.w_shade, "Shade behind the words", v -> {
            shade = (shade + 1) % SHADES.length;
            show();
        }));
        two.addView(grip(R.drawable.w_tall, "Drag for more or fewer lines", true));
        two.addView(grip(R.drawable.w_move, "Drag to move the words", false));
        keys.addView(one);
        keys.addView(two);
        box.addView(keys, new LinearLayout.LayoutParams(-1, -2));
        int kind = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        spot = new WindowManager.LayoutParams(0, -2, kind, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT);
        spot.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        spot.setTitle("Pip Lab words");
        fit();
        screen.addView(box, spot);
    }

    /** Sizes that suit this screen, also after it was turned. */
    private void fit() {
        DisplayMetrics m = getResources().getDisplayMetrics();
        boolean flat = m.widthPixels > m.heightPixels;
        spot.width = Math.min(m.widthPixels, px(620));
        tall = between(kept.getInt(flat ? "tall-flat" : "tall", (int) (m.heightPixels * (flat ? 0.45f : 0.27f))), px(90), (int) (m.heightPixels * 0.75f));
        spot.y = Math.max(0, Math.min(kept.getInt(flat ? "y-flat" : "y", 0), m.heightPixels - tall));
        words.getLayoutParams().height = tall;
        words.requestLayout();
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        if (box == null) return;
        fit();
        screen.updateViewLayout(box, spot);
    }

    private int px(float v) {
        return Math.round(v * dp);
    }

    private static int between(int v, int low, int high) {
        return Math.max(low, Math.min(high, v));
    }

    private LinearLayout row() {
        LinearLayout l = new LinearLayout(this);
        l.setGravity(Gravity.CENTER);
        return l;
    }

    private ImageButton key(int icon, String name, View.OnClickListener go) {
        ImageButton b = new ImageButton(this);
        b.setImageResource(icon);
        b.setContentDescription(name);
        b.setScaleType(ImageView.ScaleType.CENTER);
        GradientDrawable round = new GradientDrawable();
        round.setCornerRadius(px(20));
        round.setColor(Color.WHITE);
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x40FFFFFF), null, round));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, px(48), 1);
        b.setLayoutParams(p);
        b.setOnClickListener(v -> {
            go.onClick(v);
            wait_();
        });
        return b;
    }

    /** A button that is dragged: moves the words, or makes room for more lines. */
    @SuppressLint("ClickableViewAccessibility")
    private View grip(int icon, String name, boolean grow) {
        ImageButton b = key(icon, name, v -> {
        });
        float[] from = new float[2];
        b.setOnTouchListener((v, e) -> {
            DisplayMetrics m = getResources().getDisplayMetrics();
            String flat = m.widthPixels > m.heightPixels ? "-flat" : "";
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
                from[0] = e.getRawY();
                from[1] = grow ? tall : spot.y;
                later.removeCallbacks(hide);
            } else if (e.getActionMasked() == MotionEvent.ACTION_MOVE) {
                int to = Math.round(from[1] + e.getRawY() - from[0]);
                if (grow) {
                    tall = between(to, px(90), (int) (m.heightPixels * 0.75f));
                    words.getLayoutParams().height = tall;
                    words.requestLayout();
                } else {
                    spot.y = between(to, 0, Math.max(0, m.heightPixels - box.getHeight()));
                    screen.updateViewLayout(box, spot);
                }
            } else if (e.getActionMasked() == MotionEvent.ACTION_UP || e.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                kept.edit().putInt((grow ? "tall" : "y") + flat, grow ? tall : spot.y).apply();
                wait_();
            }
            return true;
        });
        return b;
    }

    private void speed(int by) {
        wpm = between(wpm + by, 50, 260);
        show();
    }

    private void letters(int by) {
        size = between(size + by, 14, 72);
        show();
    }

    private void show() {
        words.look(wpm, size, INKS[ink], SHADES[shade]);
        kept.edit().putInt("size", size).putInt("ink", ink).putInt("shade", shade).apply();
    }

    private void face() {
        play.setImageResource(words.running() ? R.drawable.w_pause : R.drawable.w_play);
        play.setContentDescription(words.running() ? "Stop the words" : "Roll the words");
    }

    private void buttons(boolean on) {
        keys.setVisibility(on ? View.VISIBLE : View.GONE);
        wait_();
    }

    /** The buttons go away by themselves: soon while the words roll, later when they stand. */
    private void wait_() {
        later.removeCallbacks(hide);
        if (keys.getVisibility() == View.VISIBLE) later.postDelayed(hide, words.running() ? 2500 : 8000);
    }

    @Override
    public void tapped() {
        buttons(keys.getVisibility() != View.VISIBLE);
    }

    @Override
    public void ended() {
        face();
        buttons(true);
    }

    @Override
    public void onDestroy() {
        later.removeCallbacksAndMessages(null);
        if (box != null) screen.removeView(box);
        box = null;
        super.onDestroy();
    }
}
