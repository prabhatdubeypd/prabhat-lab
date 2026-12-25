/** Can this browser let a video float above other apps? */
export const canFloat = () => { const v = document.createElement("video"); return !!(document.pictureInPictureEnabled || v.webkitSupportsPresentationMode?.("picture-in-picture")); };
