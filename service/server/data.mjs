export const DAY = 86400000;
export function schedule(zone, reset, now) {
  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const local = Object.fromEntries(
    format.formatToParts(now).map((x) => [x.type, x.value]),
  );
  const utc = Date.parse(
    local.year +
      "-" +
      local.month +
      "-" +
      local.day +
      "T" +
      local.hour +
      ":" +
      local.minute +
      ":" +
      local.second +
      "Z",
  );
  const offset = utc - Math.floor(now / 1000) * 1000;
  const start =
    Date.parse(
      local.year + "-" + local.month + "-" + local.day + "T" + reset + ":00Z",
    ) - offset;
  return start > now ? start - DAY : start;
}
export function period(cfg, now) {
  const n = Math.floor((now - cfg.anchor) / DAY);
  const start = cfg.anchor + n * DAY;
  const label = new Intl.DateTimeFormat("sv-SE", { timeZone: cfg.zone }).format(
    start,
  );
  return { day: cfg.base + n, label, start, end: start + DAY, now };
}
export function access(DB) {
  const query = (sql, ...args) =>
    args.length ? DB.prepare(sql).bind(...args) : DB.prepare(sql);
  const first = (...a) => query(...a).first();
  const all = async (...a) => (await query(...a).all()).results;
  const run = (...a) => query(...a).run();
  const batch = (...items) => DB.batch(items.map((a) => query(...a)));
  return { first, all, run, batch };
}
export async function settings(db) {
  const sql =
    "SELECT config.*, EXISTS(SELECT 1 FROM mail_config WHERE slot='active') mail_active FROM config WHERE id=1";
  const cfg = await db.first(sql);
  if (cfg) return cfg;
  const seed = [
    [
      "darood",
      "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ",
      "Allāhumma ṣalli wa sallim ʿalā nabiyyinā Muḥammad",
      "O Allah, send blessings and peace upon our Prophet Muhammad.",
      "হে আল্লাহ, আমাদের নবী মুহাম্মদের ওপর রহমত ও শান্তি বর্ষণ করুন।",
    ],
    [
      "zikr",
      "سُبْحَانَ اللَّهِ",
      "Subḥān Allāh",
      "Glory be to Allah.",
      "আল্লাহ পবিত্র ও মহিমান্বিত।",
    ],
  ];
  await db.batch(
    [
      "INSERT OR IGNORE INTO config VALUES (1,'Asia/Dhaka','00:00',30,?,0,1)",
      -21600000,
    ],
    ...seed.flatMap(([cat, ...content]) => [
      [
        "INSERT OR IGNORE INTO content(id,category,arabic,latin,english,bangla,active) VALUES (?,?,?,?,?,?,1)",
        cat,
        cat,
        ...content,
      ],
      ...[50, 100].map((target) => [
        "INSERT OR IGNORE INTO communities VALUES (?,?,?,?,?,1,?)",
        cat + "-" + target + "k",
        cat,
        cat === "darood" ? "Darood Sharif" : "Zikr",
        target * 1000,
        cat === "darood"
          ? "Send blessings and peace upon the Prophet ﷺ."
          : "Remember Allah with your community.",
        cat,
      ]),
    ]),
  );
  return db.first(sql);
}
export const readingSQL =
  "(SELECT id FROM content r WHERE r.category=c.category AND r.active=1 AND r.deleted=0 ORDER BY r.rowid LIMIT 1)";
export const chosen =
  "coalesce((SELECT id FROM content r WHERE r.id=c.preferred AND r.active=1 AND r.deleted=0)," +
  readingSQL +
  ")";
export async function groups(db, uid, day, admin) {
  return db.all(
    `SELECT c.*, r.arabic,r.latin,r.english,r.bangla,r.id reading,r.version,
 COALESCE(m.active,0) joined,
 COALESCE((SELECT count FROM totals WHERE cid=c.id AND uid=? AND day=?),0) mine,
 COALESCE((SELECT SUM(count) FROM totals WHERE cid=c.id AND day=?),0) total,
 (SELECT count(*) FROM memberships b JOIN users u ON u.id=b.uid WHERE b.cid=c.id AND b.active=1 AND u.suspended=0) members,
 (SELECT count(*) FROM totals WHERE cid=c.id AND day=? AND count>0) participants,
 EXISTS(SELECT 1 FROM photos WHERE category=c.category) photo
 FROM communities c LEFT JOIN memberships m ON m.cid=c.id AND m.uid=?
 LEFT JOIN content r ON r.id=${chosen} WHERE c.active=1 OR ?=1 ORDER BY c.rowid`,
    uid,
    day,
    day,
    day,
    uid,
    +admin,
  );
}
export async function standings(db, cid, day, page, uid, window) {
  const where = cid ? "AND t.cid=?" : "";
  const params = cid ? [cid] : [];
  const records = await db.all(
    `WITH ranks AS (
 SELECT t.uid, sum(t.count) score, CASE WHEN u.anon=1 THEN u.id ELSE u.display END name,
 row_number() OVER(ORDER BY sum(t.count) DESC,t.uid) rank, count(*) OVER() size
 FROM totals t JOIN users u ON u.id=t.uid WHERE t.day=? AND t.count>0 AND u.suspended=0 ${where} GROUP BY t.uid
 ) SELECT *, (SELECT MIN(since) FROM memberships t WHERE t.uid=ranks.uid ${where}) since,
 (SELECT count(distinct t.day) FROM totals t WHERE t.uid=ranks.uid AND t.day BETWEEN ? AND ? AND t.count>0 ${where}) days
 FROM ranks WHERE rank BETWEEN ? AND ? OR uid=? ORDER BY rank`,
    day,
    ...params,
    ...params,
    day - window + 1,
    day,
    ...params,
    page * 15 + 1,
    page * 15 + 15,
    uid,
  );
  return records.map(({ uid: id, days, since, ...row }) => ({
    ...row,
    me: id === uid,
    rating: rating(day, since, days, window),
  }));
}
export function rating(day, since, days, window) {
  return Math.min(
    5,
    Math.round((50 * days) / Math.max(1, Math.min(window, day - since + 1))) /
      10,
  );
}
export async function profile(db, id, day, window) {
  const history = await db.all(
    `SELECT day,label,sum(CASE WHEN c.category='darood' THEN count ELSE 0 END) darood,
 sum(CASE WHEN c.category='zikr' THEN count ELSE 0 END) zikr,sum(count) total
 FROM totals t JOIN communities c ON t.cid=c.id WHERE uid=? GROUP BY day ORDER BY day DESC`,
    id,
  );
  const ratings = await db.all(
    `SELECT m.cid,m.active,m.since,c.name,c.target,count(t.day) days FROM memberships m JOIN communities c ON c.id=m.cid
 LEFT JOIN totals t ON m.uid=t.uid AND m.cid=t.cid AND t.day BETWEEN ? AND ? AND t.count>0 WHERE m.uid=? GROUP BY m.cid`,
    day - window + 1,
    day,
    id,
  );
  const active = history.filter((r) => r.total > 0);
  let streak = 0;
  let expected = active[0]?.day === day ? day : day - 1;
  for (const r of active) {
    if (r.day !== expected--) break;
    streak++;
  }
  const since = ratings.length ? Math.min(...ratings.map((r) => r.since)) : day;
  return {
    history,
    streak,
    rating: rating(
      day,
      since,
      active.filter((r) => r.day > day - window).length,
      window,
    ),
    ratings: ratings.map((r) => ({
      ...r,
      rating: rating(day, r.since, r.days, window),
    })),
  };
}
