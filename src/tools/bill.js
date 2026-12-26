// Words and money of an invoice, apart from its screen: currencies, languages, taxes, reminders and yearly sums.
import { india } from "../region.js";
import { dayOf, plus, uid } from "./data.js";
import { clamp, coin, num } from "./use.js";

export const CURS = ["$", "€", "£", "₹", "AED", "C$", "A$", "S$", "CHF"];
/** 1,234.50 in the way of its country. */
export const cash = (cur, n, d = 2) => `${n < 0 ? "-" : ""}${cur}${/[A-Z]{3}/.test(cur) ? " " : ""}${(Number.isFinite(n) ? Math.abs(n) : 0).toLocaleString(cur === "₹" ? "en-IN" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
export const TAXES = india ? ["GST", "VAT", "Sales tax"] : ["Sales tax", "VAT", "GST"];

const W = {
  en: { name: "English", loc: "en-US", Invoice: "Invoice", Quotation: "Quote", Proposal: "Proposal", Agreement: "Agreement", Receipt: "Receipt", Thanks: "Thank you", to: "Bill to", forx: "Prepared for", by: "Pay by", until: "Valid until", item: "Item", qty: "Qty", price: "Price", amount: "Amount", sub: "Subtotal", off: "Discount", round: "Rounding", total: "Total", got: "Paid", left: "Balance due", pay: "Pay to", scan: "Scan to pay", link: "Pay online", dep: "Deposit to start", paid: "PAID", sign: "For" },
  es: { name: "Spanish", loc: "es", Invoice: "Factura", Quotation: "Presupuesto", Proposal: "Propuesta", Agreement: "Acuerdo", Receipt: "Recibo", Thanks: "Gracias", to: "Facturar a", forx: "Preparado para", by: "Pagar antes del", until: "Válido hasta", item: "Concepto", qty: "Cant.", price: "Precio", amount: "Importe", sub: "Subtotal", off: "Descuento", round: "Redondeo", total: "Total", got: "Pagado", left: "Pendiente", pay: "Pagar a", scan: "Escanear para pagar", link: "Pagar en línea", dep: "Anticipo", paid: "PAGADO", sign: "Por" },
  fr: { name: "French", loc: "fr", Invoice: "Facture", Quotation: "Devis", Proposal: "Proposition", Agreement: "Accord", Receipt: "Reçu", Thanks: "Merci", to: "Facturer à", forx: "Préparé pour", by: "À payer avant le", until: "Valable jusqu’au", item: "Désignation", qty: "Qté", price: "Prix", amount: "Montant", sub: "Sous-total", off: "Remise", round: "Arrondi", total: "Total", got: "Payé", left: "Reste à payer", pay: "Payer à", scan: "Scanner pour payer", link: "Payer en ligne", dep: "Acompte", paid: "PAYÉ", sign: "Pour" },
  de: { name: "German", loc: "de", Invoice: "Rechnung", Quotation: "Angebot", Proposal: "Vorschlag", Agreement: "Vereinbarung", Receipt: "Quittung", Thanks: "Danke", to: "Rechnung an", forx: "Erstellt für", by: "Zahlbar bis", until: "Gültig bis", item: "Leistung", qty: "Menge", price: "Preis", amount: "Betrag", sub: "Zwischensumme", off: "Rabatt", round: "Rundung", total: "Gesamt", got: "Bezahlt", left: "Offen", pay: "Zahlung an", scan: "Zum Zahlen scannen", link: "Online zahlen", dep: "Anzahlung", paid: "BEZAHLT", sign: "Für" },
  pt: { name: "Portuguese", loc: "pt", Invoice: "Fatura", Quotation: "Orçamento", Proposal: "Proposta", Agreement: "Acordo", Receipt: "Recibo", Thanks: "Obrigado", to: "Faturar para", forx: "Preparado para", by: "Pagar até", until: "Válido até", item: "Item", qty: "Qtd.", price: "Preço", amount: "Valor", sub: "Subtotal", off: "Desconto", round: "Arredondamento", total: "Total", got: "Pago", left: "Saldo", pay: "Pagar a", scan: "Escaneie para pagar", link: "Pagar online", dep: "Sinal", paid: "PAGO", sign: "Por" },
  hi: { name: "Hindi", loc: "hi", Invoice: "बिल", Quotation: "कोटेशन", Proposal: "प्रस्ताव", Agreement: "समझौता", Receipt: "रसीद", Thanks: "धन्यवाद", to: "ग्राहक", forx: "ग्राहक", by: "भुगतान की तारीख़", until: "मान्य", item: "विवरण", qty: "मात्रा", price: "दर", amount: "राशि", sub: "जोड़", off: "छूट", round: "पूर्णांक", total: "कुल", got: "मिला", left: "बाक़ी", pay: "भुगतान", scan: "स्कैन करके भुगतान करें", link: "ऑनलाइन भुगतान", dep: "अग्रिम", paid: "भुगतान हुआ", sign: "वास्ते" },
};
export const TONGUES = Object.entries(W).map(([k, v]) => [k, v.name]);
export const wordsOf = (k) => W[k] || W.en;
export const dayIn = (k, day) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString(k === "en" ? (india ? "en-IN" : "en-US") : W[k].loc, { day: "numeric", month: "short", year: "numeric" }); };

/** The papers of one job, in one look. [name, first number, starts with] */
export const KINDS = { Invoice: ["Invoice", "INV"], Quotation: ["Quote", "QTN"], Proposal: ["Proposal", "PRO", "What you need\n[Say in the client’s own words what they want to reach.]\n\nWhat I will do\n- [First part]\n- [Second part]\n- [Third part]\n\nWhat you get\n- [Files, pages or hours]\n\nWhen\nStart: [date]\nReady: [date]\n\nThe price is below. It holds until the date at the top. If this suits you, reply “yes” and I will send the agreement."], Agreement: ["Agreement", "AGR", "1. The work\n[Your name] will do this for [client]: [describe the work].\n\n2. Time\nThe work starts on [date] and is ready on [date].\n\n3. Payment\nThe price is below. [50]% is paid before the work starts and the rest when it is ready.\n\n4. Changes\n[Two] rounds of changes are included. More changes cost [amount] an hour.\n\n5. Who owns it\nThe client owns the finished work after the full payment. [Your name] may show it in a portfolio.\n\n6. Ending early\nEither side can end this in writing. Work done until that day is paid.\n\nSigned\n\n____________________          ____________________\n[Your name], date                    [Client], date"], Receipt: ["Receipt", "REC"], Thanks: ["Thank-you note", "THX", "Dear [client],\n\nThank you for working with me on [project]. It was a pleasure.\n\nHere is what you have now:\n- [Files and where they are]\n- [Passwords or notes, sent separately]\n\nIf something is not right in the first [30] days, write to me and I will fix it.\n\nIf you were happy with the work, a short review would help me a lot: [link]\n\nI would be glad to work with you again."] };
export const linkOk = (t) => /^https:\/\/[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test((t || "").trim());

/** A polite letter for a late invoice. The later it is, the clearer it gets. */
export function reminder(b, left, me, days) {
  const amount = cash(b.cur, left), open = `Hi ${b.to || "there"},\n\n`, end = `\n\n${linkOk(me.link) ? `You can pay here: ${me.link.trim()}\n\n` : ""}Thank you,\n${me.name || "[your name]"}`;
  return { subject: days > 30 ? `Invoice ${b.no}: payment needed` : `Invoice ${b.no} is overdue`, text: days <= 7 ? `${open}a small reminder: invoice ${b.no} for ${amount} was due ${days === 1 ? "yesterday" : `${days} days ago`}. If you have paid already, please ignore this.${end}` : days <= 30 ? `${open}invoice ${b.no} for ${amount} is now ${days} days late. Could you tell me on which day I can expect the payment?${end}` : `${open}invoice ${b.no} for ${amount} is ${days} days late, and I have not heard from you. Please pay it within 7 days, or tell me today what is in the way. I would like to solve this between us.${end}` };
}
/** What came in, by month and by currency. list: [{ day, cur, total, got }] */
export function income(list, year) {
  const months = Array.from({ length: 12 }, () => ({})), all = {}; for (const b of list) { if (!b.day.startsWith(year)) continue; const m = months[Number(b.day.slice(5, 7)) - 1]; m[b.cur] = (m[b.cur] || 0) + b.got; all[b.cur] = (all[b.cur] || 0) + b.got; } return { months, all };
}
export const parts = (b, total) => { const got = b.paid ? total : Math.min(total, (b.pays || []).reduce((a, p) => a + num(p.n), 0)); return { got, left: Math.max(0, Math.round((total - got) * 100) / 100) }; };

export const EMPTY = [];
export const STATES = ["Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar", "Chandigarh", "Dadra, Nagar Haveli, Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"];
/** A new, empty paper. */
export const blankBill = (n = 1) => ({ id: uid(), kind: "Invoice", no: `INV-${String(n).padStart(3, "0")}`, day: dayOf(), due: plus(dayOf(), 15), to: "", toAddress: "", toGst: "", place: "", items: [{ id: uid(), what: "", hsn: "", qty: "1", rate: "", gst: india ? "18" : "0" }], off: "", note: "", cur: coin(), tax: india, taxName: TAXES[0], round: false });
export const lastNo = (l) => Math.max(0, ...l.map((y) => Number(y.no.match(/(\d+)$/)?.[1]) || 0));
export function sums(x, me) {
  const rows = x.items.map((i) => ({ ...i, net: num(i.qty) * num(i.rate) })), gross = rows.reduce((a, i) => a + i.net, 0), off = clamp(num(x.off), 0, gross), k = gross ? (gross - off) / gross : 1, by = {}, name = x.taxName || "GST";
  if (x.tax) for (const i of rows) { const g = num(i.gst); if (g) by[g] = (by[g] || 0) + (i.net * k * g) / 100; }
  const local = !x.place || !me.state || x.place === me.state, split = name === "GST" && india, taxes = Object.entries(by).sort((a, b) => a[0] - b[0]).flatMap(([g, t]) => (!split ? [[`${name} ${g}%`, t]] : local ? [[`CGST ${g / 2}%`, t / 2], [`SGST ${g / 2}%`, t / 2]] : [[`IGST ${g}%`, t]])).map(([n, t]) => [n, Math.round(t * 100) / 100]);
  const exact = gross - off + taxes.reduce((a, t) => a + t[1], 0), total = x.round ? Math.round(exact) : Math.round(exact * 100) / 100; return { rows, gross, off, taxes, total, diff: total - exact };
}
