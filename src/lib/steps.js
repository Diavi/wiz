// The 5 steps of an order, in English and Amharic: [short name, longer line].
export const STEPS = [
  {en: ["Ordered", "Order and payment confirmed"], am: ["ታዟል", "ትዕዛዙ እና ክፍያው ተረጋግጧል"]},
  {en: ["In Bangkok", "Your item reached WIZ in Bangkok"], am: ["ባንኮክ ደርሷል", "እቃዎ ባንኮክ ውስጥ WIZ ጋር ደርሷል"]},
  {en: ["Packed", "Packed and ready to ship to Addis"], am: ["ታሽጓል", "ወደ አዲስ አበባ ለመላክ ታሽጓል"]},
  {en: ["In Addis", "Arrived in Addis Ababa"], am: ["አዲስ አበባ ደርሷል", "አዲስ አበባ ገብቷል"]},
  {en: ["Ready", "Ready for pickup or delivery"], am: ["ዝግጁ", "ለመረከብ ወይም ለማድረስ ዝግጁ"]}
];

// The same 5 steps for an order from shops in Ethiopia: nothing is shipped from abroad,
// so the middle steps say where the item is instead.
export const STEPS_LOCAL = [
  STEPS[0],
  {en: ["With the shop", "The shop is getting your item ready"], am: ["ሱቁ ጋር", "ሱቁ እቃዎን እያዘጋጀ ነው"]},
  {en: ["Packed", "The shop packed it for WIZ to collect"], am: ["ታሽጓል", "ሱቁ አሽጎታል፣ WIZ ይወስደዋል"]},
  {en: ["With WIZ", "WIZ has your item"], am: ["WIZ ጋር", "እቃዎ WIZ ጋር ደርሷል"]},
  STEPS[4]
];

export const stepsFor = market => (market === "et" ? STEPS_LOCAL : STEPS);
