package com.prabhatdubey.piplab;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;

import java.util.ArrayList;

/**
 * The page calls this once (piplab://ready), when it can take files for the first time. The file or the words that are waiting are handed over now.
 * Any page could call it, so it does nothing unless this person tapped a file a moment ago.
 */
public class ReadyActivity extends Activity {
    private static final long KEEP = 10 * 60 * 1000;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        SharedPreferences p = getSharedPreferences("pip", MODE_PRIVATE);
        String files = p.getString("files", ""), text = p.getString("text", "");
        if (!(files.isEmpty() && text.isEmpty()) && System.currentTimeMillis() - p.getLong("at", 0) < KEEP) {
            ArrayList<Uri> l = new ArrayList<>();
            if (!files.isEmpty()) for (String s : files.split("\n")) l.add(Uri.parse(s));
            Intent go = l.isEmpty() ? OpenActivity.words(this, text) : OpenActivity.share(this, l, p.getString("type", "*/*"), 0);
            p.edit().putBoolean("ready", true).remove("files").remove("text").remove("type").remove("at").apply();
            // the empty first window is not needed any more
            for (ActivityManager.AppTask t : getSystemService(ActivityManager.class).getAppTasks()) {
                ActivityManager.RecentTaskInfo info = t.getTaskInfo();
                if (info != null && info.id != getTaskId()) t.finishAndRemoveTask();
            }
            startActivity(go.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_MULTIPLE_TASK));
        }
        finish();
    }
}
