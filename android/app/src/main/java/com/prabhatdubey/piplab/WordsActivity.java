package com.prabhatdubey.piplab;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * The teleprompter page sends its script here (piplab://words). Any page could do that, so nothing is put over other apps
 * until this person has seen the words here and pressed a button of this app.
 */
public class WordsActivity extends Activity {
    private static final int MOST = 60000, NONE = 0, CAMERA = 1, ONLY = 2;
    private String text;
    private int wpm, want;
    private View help;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Intent i = getIntent();
        text = i.getStringExtra(FloatService.TEXT);
        wpm = i.getIntExtra(FloatService.WPM, 130);
        if (text == null || text.trim().isEmpty()) {
            finish();
            return;
        }
        if (text.length() > MOST) text = text.substring(0, MOST);
        if (state != null) want = state.getInt("want");
        stopService(new Intent(this, FloatService.class));

        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setPadding(px(22), px(28), px(22), px(22));
        l.addView(say("Words over your camera", 26, true));
        l.addView(say("Your script floats over your own camera app. Only the words are on the screen. Tap them for the buttons. They are not in your video.", 16, false));
        TextView look = say(text.trim().substring(0, Math.min(220, text.trim().length())) + (text.trim().length() > 220 ? "…" : ""), 17, true);
        look.setBackground(round(R.color.card));
        look.setPadding(px(18), px(16), px(18), px(16));
        l.addView(look);
        l.addView(button("Open my camera with the words", true, v -> press(CAMERA)));
        l.addView(button("Only the words, I open the app", false, v -> press(ONLY)));
        if (!Settings.canDrawOverlays(this)) l.addView(say("The first time, Android asks if Pip Lab may show over other apps. Turn it on for Pip Lab, then come back here.", 15, false));
        LinearLayout h = new LinearLayout(this);
        h.setOrientation(LinearLayout.VERTICAL);
        h.addView(say("It is still off. If Android does not let you turn it on: open the app settings below, press the three dots at the top, choose “Allow restricted settings”, then try again. Android does this for apps that are not from the Play Store.", 15, false));
        h.addView(button("Open the app settings", false, v -> open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())))));
        h.setVisibility(View.GONE);
        help = h;
        l.addView(h);
        ScrollView s = new ScrollView(this);
        s.setFitsSystemWindows(true);
        s.setBackgroundColor(getColorNow(R.color.page));
        LinearLayout mid = new LinearLayout(this);
        mid.setGravity(Gravity.CENTER_HORIZONTAL);
        mid.addView(l, new LinearLayout.LayoutParams(Math.min(getResources().getDisplayMetrics().widthPixels, px(560)), -2));
        s.addView(mid);
        setContentView(s);
    }

    @Override
    protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        b.putInt("want", want);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (want == NONE) return;
        if (Settings.canDrawOverlays(this)) start();
        else help.setVisibility(View.VISIBLE);
    }

    private void press(int what) {
        want = what;
        if (Settings.canDrawOverlays(this)) start();
        else if (!open(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())))) help.setVisibility(View.VISIBLE);
    }

    private void start() {
        Intent s = new Intent(this, FloatService.class).putExtra(FloatService.TEXT, text).putExtra(FloatService.WPM, wpm);
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(s);
        else startService(s);
        boolean ok = want == CAMERA && (open(new Intent(MediaStore.INTENT_ACTION_VIDEO_CAMERA).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) || open(new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)));
        if (!ok) open(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        want = NONE;
        finish();
    }

    private boolean open(Intent i) {
        try {
            startActivity(i);
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
    }

    private int px(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private int getColorNow(int id) {
        return getResources().getColor(id, getTheme());
    }

    private GradientDrawable round(int color) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(getColorNow(color));
        d.setCornerRadius(px(22));
        return d;
    }

    private TextView say(String t, int sp, boolean strong) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(sp);
        v.setTextColor(getColorNow(R.color.ink));
        if (strong) v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setLineSpacing(0, 1.12f);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.bottomMargin = px(16);
        v.setLayoutParams(p);
        return v;
    }

    private Button button(String t, boolean main, View.OnClickListener go) {
        Button b = new Button(this);
        b.setText(t);
        b.setAllCaps(false);
        b.setTextSize(16);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setStateListAnimator(null);
        b.setTextColor(main ? 0xFF1B2408 : getColorNow(R.color.ink));
        b.setBackground(round(main ? R.color.icon_back : R.color.card));
        b.setFilterTouchesWhenObscured(true);
        b.setOnClickListener(go);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, px(56));
        p.bottomMargin = px(14);
        b.setLayoutParams(p);
        return b;
    }
}
