package com.prabhatdubey.piplab;

import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.text.TextUtils;

import com.google.androidbrowserhelper.trusted.LauncherActivity;

import java.util.ArrayList;

/**
 * Opens Pip Lab. A file that was tapped in another app ("Open with") is handed over the same way as a shared one,
 * so the page keeps it on the phone and opens the right tool. Nothing is copied or sent here.
 *
 * The page can only take a file after it has been opened once. So the very first time the page is opened without the file,
 * and it calls ReadyActivity when it can take it.
 */
public class OpenActivity extends LauncherActivity {
    private static final int READ = Intent.FLAG_GRANT_READ_URI_PERMISSION;
    private static final int TASK = Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NEW_DOCUMENT;
    private static final int MOST = 200000;
    private static final Uri FIRST = Uri.parse("https://lab.prabhatdubey.com/?app=first#/open");

    @Override
    protected void onCreate(Bundle state) {
        Intent i = getIntent();
        if (i != null) {
            Uri data = i.getData();
            boolean open = Intent.ACTION_VIEW.equals(i.getAction()) || Intent.ACTION_EDIT.equals(i.getAction());
            if (open && data != null && "content".equals(data.getScheme())) {
                ArrayList<Uri> one = new ArrayList<>();
                one.add(data);
                give(one, i.getType() != null ? i.getType() : getContentResolver().getType(data), i.getFlags());
            } else if (!prefs().getBoolean("ready", false) && i.getComponent() != null) {
                ArrayList<Uri> l = shared(i);
                if (!l.isEmpty()) give(l, i.getType(), i.getFlags());
                else if (Intent.ACTION_SEND.equals(i.getAction())) keepWords(i);
            }
        }
        super.onCreate(state);
    }

    private SharedPreferences prefs() {
        return getSharedPreferences("pip", MODE_PRIVATE);
    }

    /** The files another app shared. */
    @SuppressWarnings("deprecation")
    private static ArrayList<Uri> shared(Intent i) {
        ArrayList<Uri> l = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(i.getAction())) {
            Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) l.add(u);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) {
            ArrayList<Uri> many = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (many != null) for (Uri u : many) if (u != null) l.add(u);
        }
        return l;
    }

    /** Hands the files to the page now, or keeps their addresses until the page is ready. Only files of other apps, never this app's own. */
    private void give(ArrayList<Uri> l, String type, int flags) {
        ArrayList<Uri> good = new ArrayList<>();
        for (Uri u : l) if ("content".equals(u.getScheme()) && (u.getAuthority() == null || !u.getAuthority().startsWith(getPackageName()))) good.add(u);
        if (good.isEmpty()) return;
        if (prefs().getBoolean("ready", false)) {
            setIntent(share(this, good, type, flags));
            return;
        }
        ArrayList<String> kept = new ArrayList<>();
        for (Uri u : good) {
            try {
                grantUriPermission(getPackageName(), u, READ);
            } catch (SecurityException e) {
                continue;
            }
            kept.add(u.toString());
        }
        prefs().edit().remove("text").putString("files", TextUtils.join("\n", kept)).putString("type", type).putLong("at", System.currentTimeMillis()).apply();
        setIntent(new Intent(Intent.ACTION_VIEW, FIRST).setClass(this, OpenActivity.class).setFlags(flags & TASK));
    }

    /** Words from another app, for example a message. Before the page was ever here, the website itself would refuse them, so they wait like a file does. */
    private void keepWords(Intent i) {
        CharSequence text = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (TextUtils.isEmpty(text) || text.length() > MOST) return;
        prefs().edit().remove("files").putString("text", text.toString()).putString("type", "text/plain").putLong("at", System.currentTimeMillis()).apply();
        setIntent(new Intent(Intent.ACTION_VIEW, FIRST).setClass(this, OpenActivity.class).setFlags(i.getFlags() & TASK));
    }

    static Intent words(Context c, String text) {
        return new Intent(Intent.ACTION_SEND).setClass(c, OpenActivity.class).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
    }

    static Intent share(Context c, ArrayList<Uri> l, String type, int flags) {
        Intent s = new Intent(l.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND).setClass(c, OpenActivity.class).setType(type);
        if (l.size() > 1) s.putParcelableArrayListExtra(Intent.EXTRA_STREAM, l);
        else s.putExtra(Intent.EXTRA_STREAM, l.get(0));
        ClipData clip = ClipData.newRawUri("", l.get(0));
        for (int n = 1; n < l.size(); n++) clip.addItem(new ClipData.Item(l.get(n)));
        s.setClipData(clip);
        return s.setFlags(flags & TASK | READ);
    }
}
