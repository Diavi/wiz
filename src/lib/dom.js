// Small helpers for working with the page.

// Find one element on the page, like $("#items").
export const $ = selector => document.querySelector(selector);

// Make text safe to put inside HTML, so a name like <b> shows as text instead of changing the page.
// Use it on every value that comes from a person or the database.
export const esc = s =>
  String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
