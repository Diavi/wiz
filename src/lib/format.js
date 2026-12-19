// Number helpers.

// A whole number with thousands separators: 12500 -> "12,500".
export const fmt = n => Math.round(n || 0).toLocaleString("en-US");

// Round up to the next 50 birr: 12,510 -> 12,550.
export const up50 = n => Math.ceil(n / 50) * 50;
