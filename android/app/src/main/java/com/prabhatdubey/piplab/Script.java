package com.prabhatdubey.piplab;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The script as short lines, each with the time it takes to say. The same rules as parts() in src/tools/prompter.jsx. */
final class Script {
    private static final Pattern CUE = Pattern.compile("^\\[(.+)]$"), WAIT = Pattern.compile("^pause\\s*(\\d+(?:\\.\\d+)?)?", Pattern.CASE_INSENSITIVE), SAID = Pattern.compile("[^.!?।]+[.!?।]*[\"”’)]*\\s*");

    static final class Line {
        final String text;
        final boolean cue;
        /** Seconds for a note, words for a spoken line. */
        final float long_;

        Line(String text, boolean cue, float long_) {
            this.text = text;
            this.cue = cue;
            this.long_ = long_;
        }

        float secs(int wpm) {
            return cue ? long_ : Math.max(0.5f, long_ / wpm * 60);
        }
    }

    static List<Line> read(String text) {
        List<Line> l = new ArrayList<>();
        for (String row : text.replace("\r", "").replaceAll("\\s*(\\[[^\\]\\n]{1,60}])\\s*", "\n$1\n").split("\n")) {
            String t = row.trim();
            if (t.isEmpty()) continue;
            Matcher c = CUE.matcher(t);
            if (c.matches()) {
                Matcher w = WAIT.matcher(c.group(1));
                float s = 0.6f;
                if (w.find()) s = w.group(1) == null ? 1.5f : Math.min(30, Float.parseFloat(w.group(1)));
                l.add(new Line(c.group(1), true, s));
                continue;
            }
            Matcher m = SAID.matcher(t);
            int before = l.size();
            while (m.find()) if (!m.group().trim().isEmpty()) l.add(spoken(m.group().trim()));
            if (l.size() == before) l.add(spoken(t));
        }
        return l;
    }

    private static Line spoken(String t) {
        return new Line(t, false, t.split("\\s+").length);
    }
}
