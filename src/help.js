export const MAIL = "support@prabhatdubey.com";
/** A letter that is already started. It says where the person was, and nothing that they saved or opened. */
export const mail = (subject, body = "") => `mailto:${MAIL}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ""}`;
export const problem = (where, what = "") => mail(`Problem in the Lab: ${where}`, `What I was doing:\n\nWhat went wrong:\n${what}\n\n(${where}, ${navigator.userAgent})`);
