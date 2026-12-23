// The browser's lock on the database: the second one, behind the build rules in tools/db-target.js.
// A live build refuses to run anywhere except the live website's own address, so a copy of it opened
// on a computer (npm run preview, a downloaded folder) can't reach real orders.

/**
 * @param {{target: string, url: string, key: string, liveHosts: string[]}|null} db what the build chose
 * @param {string} hostname where the page is open, like "diavi.github.io" or "localhost"
 */
export function useDatabase(db, hostname) {
  if (!db || !db.url || !db.key) throw new Error("WIZ: no database was chosen. Run the site with npm run dev.");
  if (db.target === "live" && !db.liveHosts.includes(hostname))
    throw new Error(`WIZ: this copy is the live website and only runs at ${db.liveHosts.join(", ")}.`);
  if (db.target !== "live" && db.target !== "test") throw new Error("WIZ: unknown database target.");
  return db;
}
