import { Repeat2, SlidersHorizontal, BookOpenText, FilePlus2, Scissors, FileDown, PenLine, FileImage, ScanLine, LayoutPanelTop, Images, Stamp, Shrink, RefreshCcw, Gauge, IdCard, Signature, EyeOff, MapPinOff, Copyright, Grid2x2, Eraser, GraduationCap, CalendarCheck, Timer, Layers, CalendarDays, Quote, ScanText, FileUser, Keyboard, Pencil, BookOpenCheck, Crop, GalleryHorizontal, MessageSquareText, Hash, CalendarRange, RectangleHorizontal, Activity, Contact, ScrollText, Grid3x3, Sparkle, MessageCircle, Palette, Contrast, SquareDashed, Smartphone, AppWindow, FilmIcon, RectangleVertical, Minimize2, Clapperboard, Music, MonitorUp, Mic, Captions, Braces, Regex, KeyRound, Binary, GitCompare, Pipette, Clock, Users, Code, ReceiptText, Percent, Calculator, Hourglass, Landmark, QrCode, Lock, Ruler, NotebookPen, ListChecks, ClipboardList, FileQuestion, Sigma, Languages, Award, BadgeCheck, IndianRupee, UtensilsCrossed, Tags, NotebookText, HousePlus, Banknote, MailOpen, PartyPopper, HeartHandshake, Plane, Pill, AudioLines, SplitSquareHorizontal, Link2, Laugh, Type, Mail, LoaderPinwheel, FileType2, Workflow } from "lucide-react";

export const GROUPS = [["docs", "Documents"], ["photos", "Photos and forms"], ["study", "Students"], ["social", "Creators and social"], ["design", "Designers"], ["media", "Video and audio"], ["dev", "Developers"], ["work", "Money and work"], ["daily", "Everyday"]];

const FROM = Object.fromEntries(Object.entries({ papers: () => import("./papers.jsx"), slips: () => import("./slips.jsx"), house: () => import("./house.jsx"), learn: () => import("./learn.jsx"), clips: () => import("./clips.jsx"), formkit: () => import("./formkit.jsx"), links: () => import("./links.jsx"), chain: () => import("./chain.jsx"), wordy: () => import("./wordy.jsx"), scanner: () => import("./scanner.jsx"), cutout: () => import("./cutout.jsx"), compress: () => import("./compress.jsx"), sign: () => import("./sign.jsx"), prompter: () => import("./prompter.jsx"), docs: () => import("./docs.jsx"), reader: () => import("./reader.jsx"), photos: () => import("./photos.jsx"), editor: () => import("./editor.jsx"), study: () => import("./study.jsx"), study2: () => import("./study2.jsx"), resume: () => import("./resume.jsx"), money: () => import("./money.jsx"), social: () => import("./social.jsx"), makers: () => import("./makers.jsx"), design: () => import("./design.jsx"), media: () => import("./media.jsx"), movie: () => import("./movie.jsx"), dev: () => import("./dev.jsx"), work: () => import("./work.jsx"), daily: () => import("./daily.jsx"), qr: () => import("./qr.jsx"), notes: () => import("./notes.jsx") }).map(([k, get]) => {
  // remembers what has arrived, so a tool that is already here opens at once
  let going; const load = () => (going ??= get().then((m) => (load.here = m), (e) => { going = null; throw e; })); return [k, load];
}));

const t = (group, id, C, name, what, Icon, words = "", from = group) => ({ group, id, C, name, what, Icon, words, load: FROM[from] });
export const TOOLS = [
  t("docs", "read-pdf", "ReadPdf", "PDF reader", "Read, search, highlight and add notes. Works offline.", BookOpenText, "open view viewer read", "reader"),
  t("docs", "merge-pdf", "MergePdf", "Merge PDF", "Join several PDFs into one, in your order.", FilePlus2, "join combine"),
  t("docs", "split-pdf", "SplitPdf", "Split PDF", "Take out pages, or cut at blank pages and chapters.", Scissors, "extract separate"),
  t("docs", "compress-pdf", "CompressPdf", "Compress PDF", "Get under 200 KB, 1 MB or any size you type.", FileDown, "reduce smaller size kb mb email whatsapp form", "compress"),
  t("docs", "sign-pdf", "SignPdf", "Sign PDF", "Sign, date, tick and fill forms, on every page.", PenLine, "signature initials stamp fill form date", "sign"),
  t("docs", "images-to-pdf", "ImagesToPdf", "Images to PDF", "Turn photos into one PDF.", FileImage, "jpg png photo"),
  t("docs", "scanner", "Scanner", "Document scanner", "Scan many pages, ID cards and books into one PDF.", ScanLine, "scan camera id card aadhaar book searchable ocr", "scanner"),
  t("docs", "pdf-to-word", "PdfToWord", "PDF to Word", "Get a Word file you can edit. It reads scans and photos too.", FileType2, "docx doc convert ocr scanned editable text hindi", "wordy"),
  t("docs", "organise-pdf", "OrganisePdf", "Organise PDF pages", "Move, turn, delete, or add pages from another PDF.", LayoutPanelTop, "rotate reorder delete organize"),
  t("docs", "pdf-to-images", "PdfToImages", "PDF to images", "Every page as a picture, or one long picture.", Images, "jpg png convert"),
  t("docs", "number-pdf", "NumberPdf", "PDF numbers and watermark", "Add page numbers or your name on every page.", Stamp, "page number watermark"),
  t("photos", "edit-photo", "PhotoEditor", "Photo editor", "Designs, filters, blur background, smooth skin, erase.", SlidersHorizontal, "edit crop rotate filter text draw sticker erase object remove brightness canva photoshop frame template design blur background portrait smooth skin beauty preset", "editor"),
  t("photos", "compress-image", "CompressImage", "Compress images", "Make photos lighter, many at once.", Shrink, "reduce smaller jpg"),
  t("photos", "convert-image", "ConvertImage", "Convert images", "Change to JPG, PNG or WebP.", RefreshCcw, "format jpg png webp"),
  t("photos", "exact-size", "ExactSize", "Photo to exact size", "Under 20 KB, 50 KB, bank exam and passport sizes.", Gauge, "kb exam form resize"),
  t("photos", "passport", "Passport", "Passport photo", "Places the head for you, with a sheet to print.", IdCard, "visa id photo print"),
  t("photos", "signature", "SignatureClean", "Signature cleaner", "A photo of your signature, without the paper.", Signature, "transparent sign"),
  t("photos", "hide", "HideDetails", "Hide details", "Finds and covers faces, and hides numbers.", EyeOff, "blur censor pixelate"),
  t("photos", "photo-steps", "PhotoSteps", "Many steps at once", "Cut, resize, brighten and rename a pile of photos in one go.", Workflow, "batch bulk chain recipe many photos rename automatic", "chain"),
  t("photos", "photo-info", "PhotoInfo", "Remove hidden photo info", "Delete location and camera details.", MapPinOff, "exif gps metadata privacy"),
  t("photos", "watermark", "Watermark", "Watermark photos", "Your name or logo on many photos.", Copyright, "logo bulk brand"),
  t("photos", "collage", "Collage", "Collage maker", "Several photos in one picture, heart or number.", Grid2x2, "combine grid"),
  t("photos", "background", "Background", "Background remover", "Cut out people and products, up to 20 photos at once.", Eraser, "transparent cutout remove bg sticker whatsapp white product outline", "cutout"),
  t("photos", "form-kit", "FormKit", "Form photo kit", "Photo, signature, thumb and declaration in the right sizes.", ClipboardList, "exam form ibps bank ssc kb signature thumb impression declaration upload", "formkit"),
  t("study", "cgpa", "Cgpa", "CGPA and percentage", "Work out SGPA, CGPA and percentage.", GraduationCap, "gpa sgpa marks grade"),
  t("study", "attendance", "Attendance", "Attendance", "See how many classes you can miss.", CalendarCheck, "bunk 75 percent class"),
  t("study", "study-timer", "StudyTimer", "Study timer", "Focus in rounds with breaks.", Timer, "pomodoro focus"),
  t("study", "flashcards", "Flashcards", "Flashcards", "Learn and repeat what you forget.", Layers, "revise memory cards"),
  t("study", "timetable", "Timetable", "Timetable", "Your week of classes, ready to print.", CalendarDays, "schedule class"),
  t("study", "citations", "Citations", "Citations", "APA, MLA, Chicago and Harvard.", Quote, "reference bibliography", "study2"),
  t("study", "photo-to-text", "PhotoToText", "Text from a photo", "Read English or Hindi text and tables in photos.", ScanText, "ocr extract copy", "study2"),
  t("study", "resume", "Resume", "Resume maker", "Fill it in, choose a look, save as PDF.", FileUser, "cv job biodata", "resume"),
  t("study", "typing", "Typing", "Typing test", "Your speed and accuracy.", Keyboard, "wpm speed", "study2"),
  t("study", "handwriting", "Handwriting", "Text to handwriting", "Typed notes on lined paper.", Pencil, "notebook assignment", "study2"),
  t("study", "exams", "Exams", "Exam planner", "Countdown and a daily study plan.", BookOpenCheck, "countdown revision", "study"),
  t("study", "mock-test", "MockTest", "Mock test", "Paste questions, then a timed test with minus marks.", FileQuestion, "mcq quiz exam practice negative marking test series", "learn"),
  t("study", "formulas", "FormulaSheet", "Formula sheet", "Maths, physics and chemistry, on one page to print.", Sigma, "formula maths physics chemistry class 9 10 11 12 revision", "learn"),
  t("study", "certificate", "Certificate", "Certificate maker", "For your class or event, one or hundreds.", Award, "award participation winner bulk names event", "papers"),
  t("social", "resize", "Resizer", "Resize for social media", "One photo, every platform.", Crop, "instagram youtube linkedin facebook size"),
  t("social", "carousel", "Carousel", "Carousel splitter", "Cut a wide picture into slides, with numbers and arrows.", GalleryHorizontal, "instagram swipe panorama"),
  t("social", "caption", "Caption", "Caption counter", "Length limits, and what shows before “more”.", MessageSquareText, "character count words"),
  t("social", "hashtags", "Hashtags", "Hashtag sets", "Save sets, copy in one tap, avoid repeats.", Hash, "tags"),
  t("social", "calendar", "ContentCalendar", "Content calendar", "Plan posts by month or as a list.", CalendarRange, "schedule plan post"),
  t("social", "thumbnail", "Thumbnail", "Thumbnail maker", "Big words on a picture for YouTube.", RectangleHorizontal, "youtube cover", "makers"),
  t("social", "engagement", "Engagement", "Engagement rate", "Know what your numbers mean, month by month.", Activity, "likes comments followers"),
  t("social", "media-kit", "MediaKit", "Media kit", "One page to send to brands, in 3 designs.", Contact, "brand collaboration rate card", "makers"),
  t("social", "teleprompter", "Teleprompter", "Teleprompter", "Record yourself while your script scrolls near the lens.", ScrollText, "script camera read record video selfie autocue", "prompter"),
  t("social", "grid", "GridPlanner", "Instagram grid planner", "See how your next posts look together.", Grid3x3, "feed preview"),
  t("social", "quote", "QuotePost", "Quote post maker", "Turn words into pictures, up to 100 at once.", Sparkle, "text image shayari", "makers"),
  t("social", "whatsapp", "WhatsApp", "WhatsApp link", "A chat link, QR code and a poster for your shop.", MessageCircle, "wa.me business"),
  t("social", "link-page", "LinkPage", "Link in bio page", "All your links on one page that you own.", Link2, "linktree bio website instagram", "links"),
  t("social", "meme", "Meme", "Meme maker", "Your photo, your joke.", Laugh, "funny caption joke", "clips"),
  t("design", "palette", "PaletteTool", "Colours from a photo", "Pull a palette out of any picture and keep it.", Palette, "color scheme hex"),
  t("design", "contrast", "ContrastTool", "Contrast checker", "Can everyone read this? Get the closest colour that works.", Contrast, "wcag accessibility color"),
  t("design", "gradients", "Gradients", "Gradients and shadows", "Make them by eye, copy the CSS.", SquareDashed, "css box shadow mesh"),
  t("design", "mockup", "Mockup", "Device mockup", "Screenshots in a laptop or up to 4 phones.", Smartphone, "frame screenshot"),
  t("design", "favicon", "Favicon", "Favicon maker", "Every icon size a website needs.", AppWindow, "icon ico"),
  t("media", "video-editor", "VideoEditor", "Video editor", "Join clips, add words, music and subtitles.", Clapperboard, "edit reel capcut merge join music text speed subtitles auto captions status", "movie"),
  t("media", "trim-video", "TrimVideo", "Trim video", "Keep only the part you want.", FilmIcon, "cut mp4"),
  t("media", "vertical-video", "VerticalVideo", "Crop video to 9:16", "Fit Reels and Shorts. It can follow a face.", RectangleVertical, "reels shorts vertical square"),
  t("media", "compress-video", "CompressVideo", "Compress video", "Small enough to send. Several at once.", Minimize2, "whatsapp reduce size mp4"),
  t("media", "gif", "GifMaker", "Video to GIF", "A short loop, also back and forth.", Repeat2, "animation"),
  t("media", "extract-audio", "ExtractAudio", "Audio from video", "MP3, WAV or a ringtone, with soft ends.", Music, "mp3 extract song"),
  t("media", "screen-recorder", "ScreenRecorder", "Screen recorder", "Your screen, your voice and your face.", MonitorUp, "capture"),
  t("media", "voice-recorder", "VoiceRecorder", "Voice recorder", "Record, mark moments, cut out silence.", Mic, "audio mic"),
  t("media", "subtitles", "Subtitles", "Subtitle editor", "Written for you, word by word, or by hand.", Captions, "srt vtt captions"),
  t("media", "audiogram", "Audiogram", "Sound to video", "Your voice or song with moving bars, ready to post.", AudioLines, "audiogram podcast waveform audio to video song", "clips"),
  t("media", "before-after", "BeforeAfter", "Before and after video", "Two photos and a sliding line.", SplitSquareHorizontal, "compare transformation makeover slider", "clips"),
  t("media", "text-video", "TextVideo", "Moving words video", "Your lines come in one by one.", Type, "animated text kinetic typography quote reel motivation", "clips"),
  t("dev", "json", "JsonTool", "JSON formatter", "Tidy and check JSON, or see it as a table.", Braces, "pretty validate table csv excel"),
  t("dev", "regex", "RegexTool", "Regex tester", "See matches, and what the pattern means.", Regex, "regular expression"),
  t("dev", "jwt", "JwtTool", "JWT reader", "Look inside a token.", KeyRound, "token decode"),
  t("dev", "base64", "Base64Tool", "Base64 and URL", "Encode and decode text and files.", Binary, "encode decode uri"),
  t("dev", "compare", "CompareTool", "Compare text", "See what changed between two texts or files.", GitCompare, "diff word pdf file"),
  t("dev", "colours", "ColourTool", "Colour converter", "HEX, RGB, HSL, OKLCH and a full colour scale.", Pipette, "color hex rgb hsl scale tailwind shades"),
  t("dev", "time", "TimeTool", "Time converter", "Meeting times across places, and timestamps.", Clock, "unix epoch timezone meeting world clock"),
  t("dev", "fake-data", "FakeData", "Test data", "Made-up people, orders and Indian details.", Users, "mock dummy lorem csv pan gstin pin india"),
  t("dev", "code-image", "CodeImage", "Code to image", "Clean pictures of code to share.", Code, "carbon snippet screenshot", "makers"),
  t("work", "invoice", "Invoice", "Invoice and quotation", "With GST, your logo and a PDF.", ReceiptText, "bill estimate"),
  t("work", "gst", "Gst", "GST calculator", "Add or take out GST.", Percent, "tax"),
  t("work", "price", "Price", "Price calculator", "What to charge for your work.", Calculator, "rate freelance hourly"),
  t("work", "work-timer", "WorkTimer", "Work timer", "Track hours for each client.", Hourglass, "time tracking billing"),
  t("work", "money", "Money", "EMI, SIP and bill split", "Loans, savings goals, and trips shared with friends.", Landmark, "loan interest investment goal prepay trip group upi", "money"),
  t("work", "khata", "Khata", "Khata book", "Who owes you, and whom you owe.", NotebookText, "udhaar udhar ledger credit account shop len den", "house"),
  t("work", "rent-receipt", "RentReceipt", "Rent receipt", "For every month at once, ready to sign.", HousePlus, "house rent hra landlord tenant kiraya", "slips"),
  t("work", "salary-slip", "SalarySlip", "Salary slip", "For small employers who pay staff or helpers.", Banknote, "payslip pay wages staff tankhwah", "slips"),
  t("work", "upi-poster", "UpiPoster", "UPI payment poster", "A big QR for your shop or counter.", IndianRupee, "qr payment scan pay stand gpay phonepe paytm", "papers"),
  t("work", "price-tags", "PriceTags", "Price tags and barcodes", "Tags for the whole shop on A4 paper.", Tags, "barcode label sticker mrp code128 ean product", "papers"),
  t("work", "menu", "MenuCard", "Menu maker", "Type your dishes, print the card.", UtensilsCrossed, "restaurant cafe food card hotel dhaba", "papers"),
  t("work", "id-cards", "IdCards", "ID card maker", "For your club, class or team, ten on a page.", BadgeCheck, "identity member volunteer staff pvc student", "papers"),
  t("daily", "qr", "Qr", "QR code", "Links, Wi-Fi, UPI, contacts, events, or a whole list.", QrCode, "upi wifi link event calendar bulk many list scan frame", "qr"),
  t("daily", "password", "Password", "Password maker", "Strong ones, and a check for repeated ones.", Lock, "generate secure reuse repeat check"),
  t("daily", "units", "Units", "Unit converter", "Length, weight, bigha, tola, lakh and crore.", Ruler, "convert cm inch kg bigha katha guntha tola lakh crore million"),
  t("daily", "notes", "Notes", "Notes", "Folders, checklists, and a PIN for private ones.", NotebookPen, "write memo folder checklist pin lock private", "notes"),
  t("daily", "todo", "Todo", "To-do list", "Type “rent tomorrow 5 pm”. It repeats and reminds.", ListChecks, "task reminder alarm repeat calendar", "notes"),
  t("daily", "letters", "Letters", "Letters and applications", "Leave, bank, complaint and more, in English and Hindi.", Mail, "application format leave bank resignation complaint tc bonafide patra avedan chutti", "slips"),
  t("daily", "hindi-typing", "HindiTyping", "Hindi typing", "Write namaste, get नमस्ते.", Languages, "devanagari transliteration keyboard hinglish", "learn"),
  t("daily", "greeting", "Greeting", "Festival greetings", "Diwali, Eid, Holi, Christmas and more, with your name.", PartyPopper, "wishes card birthday new year rakhi onam pongal status shubhkamnaye", "papers"),
  t("daily", "invitation", "Invitation", "Invitation maker", "Weddings, birthdays, housewarmings.", MailOpen, "invite card shaadi wedding birthday griha pravesh", "papers"),
  t("daily", "biodata", "Biodata", "Marriage biodata", "Three looks, English or Hindi headings.", HeartHandshake, "shaadi rishta matrimony vivah", "slips"),
  t("daily", "trip", "Trip", "Trip planner", "Days, packing list and money.", Plane, "travel itinerary packing budget holiday tour", "house"),
  t("daily", "health", "Health", "Medicine and water", "Tick what you took, count your glasses.", Pill, "tablet dawai reminder drink dose", "house"),
  t("daily", "wheel", "SpinWheel", "Spin the wheel", "Names go in, one comes out. Fair for all.", LoaderPinwheel, "random picker winner lucky draw decide", "house"),
];
export const toolOf = (id) => TOOLS.find((x) => x.id === id);
// how people say it, and the word the tools use
const SAY = Object.fromEntries(Object.entries({ compress: "chhota chota chhoti choti kam ghatao big large heavy badi bada bhari reduce kb mb size", photo: "foto tasveer pic pics image images picture", pdf: "document kagaz", sign: "dastakhat hastakshar", remove: "hatao hatana mitao delete", background: "bg peeche", join: "jodo jodna milao", cut: "kaato kato katna", scan: "scanner", form: "application bharna", crop: "", convert: "badlo badalna change", text: "likha words", video: "vidio reel reels", bill: "kharcha", loan: "emi karz udhaar", password: "pasword", exam: "rejected reject upload" }).flatMap(([k, l]) => l.split(" ").filter(Boolean).map((w) => [w, k])));
const SKIP = new Set("karo kare karna karne kaise ko ka ki ke me mein se hai chahiye mera meri a an the to my is too of for in on how i want need make please from and it with do".split(" "));
/** Names of the tools in the chosen language, so that the search understands them too. */
export const also = new Map();
export function findTools(q, group = "") {
  const strict = match(q, group, false); return strict.length || !q.trim() ? strict : match(q, group, true);
}
function match(q, group, loose) {
  let words = q.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean); if (loose) words = [...new Set(words.filter((w) => !SKIP.has(w)).map((w) => SAY[w] || w))]; if (loose && !words.length) return [];
  const has = (all, w) => (loose ? all.split(/[^\p{L}\p{N}]+/u).some((t) => t === w || (w.length > 4 && t.startsWith(w))) : all.includes(w));
  return TOOLS.filter((x) => !group || x.group === group)
    .map((x) => { const n = x.name.toLowerCase(), all = `${n} ${x.what} ${x.words} ${also.get(x.id) || ""} ${GROUPS.find((g) => g[0] === x.group)[1]}`.toLowerCase(); return [x, (loose ? words.some((w) => has(all, w)) : words.every((w) => has(all, w))) ? words.reduce((s, w) => s + (!has(all, w) ? 0 : n.startsWith(w) ? 4 : n.includes(w) ? 3 : 1), 1) : 0]; })
    .filter(([, s]) => s).sort((a, b) => (words.length ? b[1] - a[1] : 0)).map(([x]) => x);
}
