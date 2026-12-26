package com.prabhatdubey.piplab;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AppOpsManager;
import android.app.PendingIntent;
import android.app.PictureInPictureParams;
import android.app.RemoteAction;
import android.content.BroadcastReceiver;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.os.Process;
import android.provider.Settings;
import android.util.Rational;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

/**
 * The teleprompter page sends its script here (piplab://words). Any page could do that, so nothing is put over other apps
 * until this person has seen the words here and pressed a button of this app.
 *
 * There are two ways. See-through words need the permission to show over other apps, and Android holds that back for apps
 * that are not from a store until the person allows it in the app settings. The small window (picture in picture) needs no permission.
 */
public class WordsActivity extends Activity implements WordsView.Owner {
    private static final int MOST = 60000;
    /** Where the words go: "" is the phone's own camera, HOME is the home screen, anything else is an app. */
    private static final String HOME = "home", PRESS = "com.prabhatdubey.piplab.PRESS", WHAT = "what";
    private static final String[][] APPS = {{"com.snapchat.android", "Snapchat"}, {"com.instagram.android", "Instagram"}, {"com.whatsapp", "WhatsApp"}, {"com.google.android.youtube", "YouTube"}, {"com.facebook.katana", "Facebook"}, {"com.zhiliaoapp.musically", "TikTok"}, {"com.instagram.basel", "Edits"}, {"com.google.android.GoogleCamera", "Google Camera"}, {"net.sourceforge.opencamera", "Open Camera"}, {"com.blackmagicdesign.android.blackmagiccam", "Blackmagic Camera"}, {"org.telegram.messenger", "Telegram"}, {"us.zoom.videomeetings", "Zoom"}};
    private String text, want;
    private int wpm;
    private boolean small, leaving, away;
    private View menu;
    private LinearLayout help;
    private WordsView words;
    private BroadcastReceiver presses;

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
        if (state != null) want = state.getString("want");
        stopService(new Intent(this, FloatService.class));
        menu = menu();
        setContentView(menu);
    }

    private View menu() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setPadding(px(22), px(28), px(22), px(22));
        l.addView(say("Words over your camera", 26, true));
        String t = text.trim();
        TextView look = say(t.length() > 120 ? t.substring(0, 120) + "…" : t, 16, true);
        look.setBackground(round(R.color.card));
        look.setPadding(px(18), px(14), px(18), px(14));
        l.addView(look);
        boolean free = Settings.canDrawOverlays(this);
        l.addView(say(free ? "Choose where you film. Only the words float over it, see-through. Tap them for the buttons." : canSmall() ? "Choose where you film. Your words float over it in a small window. It works at once, with nothing to allow." : "Choose where you film. Only the words float over it.", 16, false));
        l.addView(button("My phone’s camera", true, v -> press("")));
        LinearLayout row = null;
        for (String[] a : here()) {
            if (row == null || row.getChildCount() == 2) l.addView(row = pair());
            row.addView(half(button(a[1], false, v -> press(a[0]))));
        }
        if (row == null || row.getChildCount() == 2) l.addView(row = pair());
        row.addView(half(button("Another app", false, v -> press(HOME))));
        if (row.getChildCount() == 1) row.addView(half(new View(this)));
        l.addView(say("The words are not in your video. Only a recording of the whole screen would show them.", 14, false));
        if (!free) {
            Button more = button("I want see-through words", false, null);
            LinearLayout h = new LinearLayout(this);
            h.setOrientation(LinearLayout.VERTICAL);
            h.addView(say("One time only. Android holds this back for every app that is not from the Play Store, so you have to allow it yourself.", 15, false));
            h.addView(say("1.  Press “Turn it on” and try the switch. If it works, you are done.", 15, true));
            h.addView(button("Turn it on", false, v -> ask()));
            h.addView(say("2.  If it says “App was denied access”, press Close, come back here and press “App settings”.", 15, true));
            h.addView(button("App settings", false, v -> open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())))));
            h.addView(say("3.  There, press the three dots at the top right, then “Allow restricted settings”. Your phone may ask for your PIN. The three dots only come after step 1.", 15, true));
            h.addView(say("4.  Come back and press “Turn it on” again. Now the switch works.", 15, true));
            h.setVisibility(View.GONE);
            help = h;
            more.setOnClickListener(v -> help.setVisibility(help.getVisibility() == View.GONE ? View.VISIBLE : View.GONE));
            l.addView(more);
            l.addView(h);
        }
        ScrollView s = new ScrollView(this);
        s.setFitsSystemWindows(true);
        s.setBackgroundColor(getColorNow(R.color.page));
        // as wide as the screen, but not wider than is good to read
        LinearLayout mid = new LinearLayout(this) {
            @Override
            protected void onMeasure(int w, int h) {
                int side = Math.max(0, (MeasureSpec.getSize(w) - px(560)) / 2);
                setPadding(side, 0, side, 0);
                super.onMeasure(w, h);
            }
        };
        mid.addView(l, new LinearLayout.LayoutParams(-1, -2));
        s.addView(mid, new ScrollView.LayoutParams(-1, -2));
        return s;
    }

    /** The camera apps from the list that are on this phone. */
    private List<String[]> here() {
        List<String[]> l = new ArrayList<>();
        for (String[] a : APPS) if (getPackageManager().getLaunchIntentForPackage(a[0]) != null) l.add(a);
        return l;
    }

    /** Can this phone put the words in a small window, and has the person not turned that off for this app? */
    @SuppressWarnings("deprecation")
    private boolean canSmall() {
        if (Build.VERSION.SDK_INT < 26 || !getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)) return false;
        AppOpsManager ops = (AppOpsManager) getSystemService(Context.APP_OPS_SERVICE);
        return ops.checkOpNoThrow(AppOpsManager.OPSTR_PICTURE_IN_PICTURE, Process.myUid(), getPackageName()) == AppOpsManager.MODE_ALLOWED;
    }

    @Override
    protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        b.putString("want", want);
    }

    /** Back from the settings: when the switch is on now, the screen says so. */
    @Override
    protected void onResume() {
        super.onResume();
        if (small || leaving || menu == null) return;
        boolean open = help != null && help.getVisibility() == View.VISIBLE, free = Settings.canDrawOverlays(this);
        if (free && want != null) {
            press(want);
            return;
        }
        if (free && help != null) {
            help = null;
            setContentView(menu = menu());
        } else if (open) help.setVisibility(View.VISIBLE);
    }

    private void ask() {
        if (!open(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())))) open(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION));
    }

    private void press(String where) {
        want = null;
        if (Settings.canDrawOverlays(this)) {
            Intent s = new Intent(this, FloatService.class).putExtra(FloatService.TEXT, text).putExtra(FloatService.WPM, wpm);
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(s);
            else startService(s);
            go(where);
            finish();
        } else if (canSmall()) shrink(where);
        else {
            want = where;
            if (help != null) help.setVisibility(View.VISIBLE);
            ask();
        }
    }

    private void go(String where) {
        if (where.isEmpty()) {
            if (open(new Intent(MediaStore.INTENT_ACTION_VIDEO_CAMERA).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) || open(new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))) return;
        } else if (!where.equals(HOME)) {
            Intent i = getPackageManager().getLaunchIntentForPackage(where);
            if (i != null && open(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))) return;
        }
        open(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    // ---- the small window ----

    /** This screen becomes only the words. Opening the other app then makes it the small window (onUserLeaveHint). */
    private void shrink(String where) {
        words = new WordsView(this, this);
        words.setBackgroundColor(Color.BLACK);
        setContentView(words);
        words.script(text);
        leaving = true;
        words.post(() -> go(where));
    }

    @SuppressLint("NewApi")
    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (!leaving || small) return;
        try {
            small = enterPictureInPictureMode(looks());
        } catch (IllegalStateException | IllegalArgumentException e) {
            small = false;
        }
        if (!small) finish();
    }

    @SuppressLint("NewApi")
    private PictureInPictureParams looks() {
        List<RemoteAction> l = new ArrayList<>();
        boolean rolls = words.running();
        l.add(act(1, R.drawable.w_top, "Back to the start"));
        l.add(act(2, rolls ? R.drawable.w_pause : R.drawable.w_play, rolls ? "Stop the words" : "Roll the words"));
        l.add(act(3, R.drawable.w_fast, "Faster"));
        PictureInPictureParams.Builder b = new PictureInPictureParams.Builder().setAspectRatio(new Rational(16, 10)).setActions(l);
        if (Build.VERSION.SDK_INT >= 31) b.setSeamlessResizeEnabled(false);
        return b.build();
    }

    @SuppressLint("NewApi")
    private RemoteAction act(int what, int icon, String name) {
        PendingIntent p = PendingIntent.getBroadcast(this, what, new Intent(PRESS).setPackage(getPackageName()).putExtra(WHAT, what), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new RemoteAction(Icon.createWithResource(this, icon), name, name, p);
    }

    /** The letters fit the window: about 24 of them on a line, also after it was made bigger with two fingers. */
    private void size() {
        float dp = getResources().getDisplayMetrics().density;
        words.look(wpm, Math.max(11, Math.min(40, Math.round(words.getWidth() / dp / 13f))), Color.WHITE, 0);
    }

    @SuppressLint({"NewApi", "UnspecifiedRegisterReceiverFlag"})
    @Override
    public void onPictureInPictureModeChanged(boolean on, Configuration c) {
        super.onPictureInPictureModeChanged(on, c);
        if (on) {
            small = true;
            words.addOnLayoutChangeListener((v, a, b, d, e, f, g, h, i) -> v.post(this::size));
            words.post(this::size);
            presses = new BroadcastReceiver() {
                @Override
                public void onReceive(Context x, Intent i) {
                    int what = i.getIntExtra(WHAT, 0);
                    if (what == 1) words.top();
                    else if (what == 2) words.roll(!words.running());
                    else if (what == 3) {
                        wpm = wpm >= 200 ? 90 : wpm + 10;
                        size();
                    }
                    setPictureInPictureParams(looks());
                }
            };
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(presses, new IntentFilter(PRESS), Context.RECEIVER_NOT_EXPORTED);
            else registerReceiver(presses, new IntentFilter(PRESS), getPackageName() + ".PRESS", null);
        } else {
            forget();
            small = leaving = false;
            if (words != null) words.roll(false);
            words = null;
            // closed with its cross, and not made big again
            if (away) {
                finish();
                return;
            }
            setContentView(menu = menu());
        }
    }

    /** A new script from the page while an older one is still here. */
    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        want = null;
        recreate();
    }

    @Override
    protected void onStart() {
        super.onStart();
        away = false;
    }

    @Override
    protected void onStop() {
        super.onStop();
        away = true;
        if (leaving && !small) finish();
    }

    private void forget() {
        if (presses != null) unregisterReceiver(presses);
        presses = null;
    }

    @Override
    protected void onDestroy() {
        forget();
        super.onDestroy();
    }

    @Override
    public void tapped() {
    }

    @SuppressLint("NewApi")
    @Override
    public void ended() {
        if (small) setPictureInPictureParams(looks());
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

    private LinearLayout pair() {
        LinearLayout r = new LinearLayout(this);
        r.setLayoutParams(new LinearLayout.LayoutParams(-1, -2));
        return r;
    }

    private View half(View v) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, px(56), 1);
        p.setMargins(px(5), 0, px(5), px(12));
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
