// Texts people ask for all the time. They are here at once, on every device; Pip can then change them.
const mail = (sub, body) => `Subject: ${sub}\n\nHi [name],\n\n${body}\n\nBest regards,\n[your name]`;
const D = [
  [/(invoice|payment|paid|pay).*(remind|late|overdue|not paid|due|unpaid|chase|follow)|(remind|chase|overdue|unpaid|not paid).*(invoice|payment|client|pay)/i, mail("Invoice [number] is overdue", "I hope you are well. A quick note that invoice [number] for [amount] was due on [date], and I have not seen the payment yet.\n\nCould you tell me when I can expect it? If it is already on its way, please ignore this message. The invoice is attached again for you.")],
  [/(leave|day off|time off|sick).*(mail|letter|application|request|message)|(mail|letter|application|request|message).*(leave|day off|time off|sick)/i, mail("Leave request, [dates]", "I would like to take leave from [start date] to [end date] because of [reason].\n\nMy work is up to date, and [colleague] can help with anything urgent. Please let me know if this is all right.")],
  [/resign|quit my job|notice period/i, mail("Resignation", "Please accept this as my resignation from my role as [job title]. My last working day will be [date].\n\nThank you for the chances I had here. I will finish my open work and help hand everything over.")],
  [/thank.*(client|customer|order|interview|buy)|(client|customer|interview).*thank/i, mail("Thank you", "Thank you for [the project / your order / your time today]. It was a pleasure.\n\nIf anything is unclear or you need a change, just reply to this message. I would be glad to work with you again.")],
  [/(follow.?up).*(client|mail|message|proposal|quote|interview)|(proposal|quote|interview).*follow.?up/i, mail("Following up on [topic]", "I wanted to check if you had time to look at [the proposal / my application] I sent on [date].\n\nI am happy to answer questions or change anything. Would a short call on [day] suit you?")],
  [/(cold|pitch|outreach|first).*(mail|message|dm)|(mail|dm|message).*(new client|brand|sponsor|collab)/i, mail("An idea for [company]", "I came across [company] and liked [something real you noticed].\n\nI help businesses like yours with [what you do]. For [past client or project], that meant [result].\n\nCould I send you one or two ideas? It costs nothing to look.")],
  [/(raise|increase|higher).*(price|rate|fee)|(price|rate|fee).*(raise|increase|higher|going up)/i, mail("New prices from [date]", "From [date], my price for [service] will be [new price]. It is [old price] until then.\n\nThis lets me keep giving your work the time it needs. Anything we agreed before that date stays at the old price.")],
  [/(sorry|apolog).*(client|customer|late|delay|mail|message)|(delay|late).*(mail|message|client|customer|order)/i, mail("Sorry for the delay", "I am sorry that [the order / the work] is late. [One honest sentence about why.]\n\nIt will be ready on [new date]. To make up for it, [what you offer].")],
  [/(ask|request).*(review|testimonial|feedback)|(review|testimonial).*(ask|request|message|mail)/i, "Hi [name], thank you for choosing us! If you were happy with [product or service], would you leave a short review? It takes a minute and helps us a lot: [link]\n\nIf something was not right, please tell me first, so I can fix it."],
  [/(away|out of office|vacation|auto.?reply|holiday).*(message|mail|reply)?/i, "Thank you for your message. I am away until [date] and will answer when I am back.\n\nFor anything urgent, please write to [name] at [email].", /away message|out of office|auto.?reply|away mail/i],
];
const TALK = [
  [/^(hi+|hello|hey+|yo|namaste|namaskar|नमस्ते|हेलो|हाय|hola|bonjour|hallo|olá|ola|good (morning|afternoon|evening))( pip| there)?[\s!.?]*$/i, "@hello"],
  [/^(thanks?|thank you|thx|ty|shukriya|dhanyavaad|धन्यवाद|शुक्रिया|gracias|merci|danke|obrigado|obrigada|great|nice|cool|perfect|awesome|ok(ay)?)( so much| a lot| pip| you)*[\s!.?]*$/i, "@welcome"],
  [/^how are you( doing)?( pip| today)?[\s!.?]*$/i, "All good here, ready to work. And what do you need?"],
  [/\bare you (an? )?(ai|robot|human|person|real|chatgpt|bot)\b/i, "I am Pip, a computer helper, not a person. I live in your browser and know every tool here."],
  [/^(tell me )?(a |another )?joke[\s!.?]*$/i, "Why did the PDF go to the gym? It wanted to be compressed."],
];
/** hello and thanks are said in the language they came in: "@hello", "@welcome" */
export const chatter = (q) => TALK.find(([re]) => re.test(q.trim()))?.[1] || null;
/** A ready text for this wish, or null. Only for a plain wish: with details in it Pip writes a new one. */
export const draft = (q) => (q.length < 110 && !q.includes(":") ? D.find(([re, , only]) => (only || re).test(q))?.[1] || null : null);
