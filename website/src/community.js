window.R24 = {
  init(React, request, go) {
    const {
      createElement: h,
      useEffect: effect,
      useRef: ref,
      useState: state,
      Fragment: F,
    } = React;
    const div = (className, ...children) =>
      h("div", { className }, ...children);
    const btn = (text, onClick, className = "outline", rest = {}) =>
      h("button", { type: "button", onClick, className, ...rest }, text);
    const link = (href, label, className = "") =>
      h("a", { href, className }, label);
    const get = (key, d = null) => {
      try {
        return JSON.parse(localStorage.getItem("rem24:" + key)) ?? d;
      } catch {
        return d;
      }
    };
    const put = (key, v) => {
      try {
        localStorage.setItem("rem24:" + key, JSON.stringify(v));
        return true;
      } catch {
        return false;
      }
    };
    const cities = {
      Dhaka: [23.8103, 90.4125],
      Chattogram: [22.3569, 91.7832],
    };
    function City({ value, onChange }) {
      return div(
        "r-seg",
        ...Object.keys(cities).map((c) =>
          btn(R24label(c), () => onChange(c), value === c ? "on" : "plain", {
            "aria-pressed": value === c,
          }),
        ),
      );
    }
    function Password({ name, ...rest }) {
      const [visible, set] = state(false);
      return h(
        "span",
        { className: "r-password" },
        h("input", { ...rest, name, type: visible ? "text" : "password" }),
        btn(
          visible ? "Hide password" : "Show password",
          () => set(!visible),
          "plain",
          { "aria-pressed": visible },
        ),
      );
    }
    function Access({ ctx, cid }) {
      const next = location.search;
      return div(
        "r-access",

        btn(
          "Continue as guest",
          () => {
            put("guest", true);
            go(
              cid
                ? "/community/" + cid + "?guest=1"
                : new URLSearchParams(next).has("next")
                  ? "/community/" +
                    encodeURIComponent(new URLSearchParams(next).get("next"))
                  : "/communities",
            );
          },
          "outline",
        ),
        h(
          "small",
          null,
          "Guest counts are private to this device and stay off the leaderboard.",
        ),
      );
    }
    let audio,
      playing,
      cache = {},
      generation = 0;
    // Keep short milestone clips and scheduled alarms on Web Audio.
    // A manual tap starts the HTML player synchronously, inside the user gesture.
    const azanUrl="/azan-v13.mp3";
    let player=null, phase="idle", watchdog;
    function setPhase(next) {
      phase=next;
      window.dispatchEvent(new Event("r24-media"));
    }
    function prepareAzan() {
      if(!player) {
        player=new Audio();
        player.preload="auto";
        player.src=azanUrl;
      }
      return player;
    }
    function manualAzan(notify) {
      if(phase!=="idle")return;
      stop();
      const id=generation, el=prepareAzan();
      const current=()=>id===generation&&el===player;
      function failed() {
        if(!current())return;
        stop();
        player=null;
        notify(window.R24bn?"আজান চালু হয়নি। ইন্টারনেট ও শব্দের সেটিংস দেখে আবার চেষ্টা করুন।":"Azan could not start. Check your connection and sound settings, then try again.",true);
      }
      function waiting() {
        if(!current())return;
        setPhase("loading");
        clearTimeout(watchdog);
        watchdog=setTimeout(failed,20000);
      }
      el.onwaiting=waiting;
      el.onplaying=()=>{
        if(!current())return;
        clearTimeout(watchdog);
        setPhase("playing");
      };
      el.onerror=failed;
      el.onended=()=>{if(current())stop()};
      el.onpause=()=>{if(current()&&el.paused)stop()};
      waiting();
      try {
        if(el.error)el.load();
        el.play().catch(failed);
      } catch {failed()}
    }
    function unlock() {
      try {
        audio ||= new (window.AudioContext || window.webkitAudioContext)();
        audio.resume().catch(() => {});
      } catch {}
    }
    function buffer(file) {
      if (!cache[file])
        cache[file] = fetch(file==="azan"?azanUrl:"/" + file + ".mp3")
          .then((r) => r.arrayBuffer())
          .then((b) => audio.decodeAudioData(b))
          .catch((err) => {
            delete cache[file];
            throw err;
          });
      return cache[file];
    }
    function stop() {
      generation++;
      clearTimeout(watchdog);
      if(player && phase!=="idle"){
        player.onplaying=player.onwaiting=player.onerror=player.onpause=player.onended=null;
        player.pause();
        try{player.currentTime=0}catch{}
      }
      if(phase!=="idle")setPhase("idle");

      if (playing) {
        for (const s of playing)
          try {
            s.stop();
          } catch {}
        playing = null;
      }
    }
    async function play(parts) {
      unlock();
      if (!audio) throw Error("Audio unavailable");
      if(phase!=="idle")return;
      const requestID = ++generation;
      const buffers = await Promise.all(parts.map(([id]) => buffer(id)));
      if (generation !== requestID) return;
      if (audio.state !== "running") throw Error("Tap to enable audio.");
      stop();
      playing = [];
      let at = audio.currentTime + 0.04;
      parts.forEach(([, from = 0, to], i) => {
        const s = audio.createBufferSource(),
          gain = audio.createGain();
        s.buffer = buffers[i];
        const len = (to || s.buffer.duration) - from;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(1, at + 0.014);
        gain.gain.setValueAtTime(1, at + len - 0.035);
        gain.gain.linearRampToValueAtTime(0, at + len);
        if (parts[0][0] === "azan") {
          setPhase("playing");
          s.onended = () => {
            if (playing?.includes(s)) stop();
          };
        }
        s.connect(gain).connect(audio.destination);
        s.start(at, from, len);
        playing.push(s);
        at += len + 0.14;
      });
    }
    const samples = {
      darood: [["001002", 0, 1.8]],
      zikr: [
        ["037035", 6.43, 10.86],
        ["048029", 0, 6.72],
      ],
    };
    function milestone(category, n, notify) {
      if (!get("voice", true)) return;
      unlock();
      const darood = category === "darood";
      if (!(darood ? [50, 100] : [33, 99]).includes(n)) return;
      notify(
        darood
          ? "Alhamdulillah"
          : "Lā ilāha illā Allāh, Muḥammadun rasūlu Allāh",
      );
      play(samples[darood ? "darood" : "zikr"]).catch(() =>
        notify("Allow audio in your browser to hear milestones.", true),
      );
    }
    function Voice({ g, ctx }) {
      const [on, set] = state(get("voice", true));
      return div(
        "r-voice",
        btn(
          on ? "♫  Voice on" : "Voice off",
          () => {
            put("voice", !on);
            set(!on);
            if (on) stop();
            else unlock();
          },
          "plain",
          { "aria-pressed": on },
        ),
        on &&
          btn(
            "Listen",
            () =>
              play(g.category === "darood" ? samples.darood : g.id==="zikr-50k" ? samples.zikr.slice(0,1) : samples.zikr).catch(
                () => ctx.notify("Audio unavailable.", true),
              ),
            "plain",
          ),
        h(
          "small",
          null,
          (g.category === "darood" ? "50 & 100" : "33 & 99") +
            " counts · Alafasy",
        ),
      );
    }
    function Guest({ g, ctx }) {
      const key = "private:" + g.id,
        day = ctx.s.clock.day,
        read = () => {
          const r = get(key, {});
          return r.day === day ? r.n : 0;
        };
      const [n, set] = state(read);
      function update(value) {
        set(value);
        if (!put(key, { day, n: value }))
          ctx.notify("Storage unavailable. Keep this page open.", true);
      }
      return div(
        "r-guest",
        h("h3", null, "My private count"),
        h("strong", { className: "count" }, n),
        btn(
          "+",
          () => {
            milestone(g.category, n + 1, ctx.notify);
            update(n + 1);
          },
          "plus",
          { "aria-label": "Record one recitation" },
        ),
        h(
          "p",
          null,
          "Saved here until the daily reset. Only you can see this count.",
        ),
        btn(
          "Reset",
          () => {
            if (confirm("Reset your private count for today?")) update(0);
          },
          "plain",
        ),
        h(Voice, { g, ctx }),
      );
    }
    function Rank({ rank }) {
      return h(
        "span",
        null,
        rank,
        rank <= 3 &&
          h(
            "span",
            {
              className: "r-star s" + rank,
              title: ["", "Gold", "Silver", "Bronze"][rank],
            },
            ["", "★", "✦", "✶"][rank],
          ),
      );
    }

    const names = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
    const rad = Math.PI / 180,
      s = (x) => Math.sin(x * rad),
      c = (x) => Math.cos(x * rad);
    function schedule(city, now) {
      const [lat, lon] = cities[city],
        midnight =
          Math.floor((now + 21600000) / 86400000) * 86400000 - 21600000;
      const d = (midnight + 43200000) / 86400000 - 10957.5;
      const g = 357.529 + 0.98560028 * d,
        q = 280.459 + 0.98564736 * d,
        L = q + 1.915 * s(g) + 0.02 * s(2 * g),
        eps = 23.439 - 0.00000036 * d;
      const delta = Math.asin(s(eps) * s(L)) / rad,
        ra = Math.atan2(c(eps) * s(L), c(L)) / rad;
      const noon =
        1080 - 4 * (lon + ((((q - ra + 180) % 360) + 360) % 360) - 180);
      const hour = (a) =>
        (4 * Math.acos((s(a) - s(lat) * s(delta)) / (c(lat) * c(delta)))) / rad;
      const asr =
        Math.atan(1 / (2 + Math.tan(Math.abs(lat - delta) * rad))) / rad;
      return [
        noon - hour(-18),
        noon + 1,
        noon + hour(asr),
        noon + hour(-0.833) + 1,
        noon + hour(-18),
      ].map((m, i) => ({
        name: names[i],
        time: midnight + 60000 * Math.round(m),
      }));
    }
    const time = (t) =>
      new Date(t).toLocaleTimeString("en-US", {
        timeZone: "Asia/Dhaka",
        hour: "numeric",
        minute: "2-digit",
      });
    const optKey = (u) => "salah:" + (u?.id || "visitor");
    const prefs = (u) => ({
      city: "Dhaka",
      before: false,
      azan: false,
      after: false,
      silent: [],
      ...get(optKey(u), {}),
    });
    function alarm(text, full, notify) {
      notify(text);
      try {
        if (window.Notification?.permission === "granted")
          new Notification("Remembrance24 · Salah", {
            body: text,
            tag: "salah",
          });
      } catch {}
      if (full) {
        play([["azan"]]).catch(() =>
          notify(text + " · Open Prayer times and tap Play Azan for sound."),
        );
        return;
      }
      if (audio?.state === "running")
        for (const [i, n] of [523.25, 659.26, 784].entries()) {
          const osc = audio.createOscillator(),
            gain = audio.createGain(),
            t = audio.currentTime + i * 0.24;
          osc.frequency.value = n;
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(0.15, t + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
          osc.connect(gain).connect(audio.destination);
          osc.start(t);
          osc.stop(t + 0.8);
        }
    }
    function useMedia() {
      const [status,set]=state(phase);
      effect(()=>{
        const sync=()=>set(phase);
        window.addEventListener("r24-media",sync);
        sync();
        return ()=>window.removeEventListener("r24-media",sync);
      },[]);
      return status;
    }
    function Clock({ ctx }) {
      const user=ctx.s?.user, active=useMedia()!=="idle";
      effect(() => {
        if (!user) return;
        const fired = {};
        const unlockOnce = () => unlock();
        function check() {
          const p = prefs(user),
            now = Date.now();
          if (!p.azan && !p.before && !p.after) return;
          for (const { name, time } of schedule(p.city, now)) {
            if (p.silent.includes(name)) continue;
            for (const [key, mins, phrase] of [
              ["before", -10, " begins in 10 minutes"],
              ["azan", 0, " starts now"],
              ["after", 10, " started 10 minutes ago"],
            ]) {
              const due = time + mins * 60000,
                id = "alarm:" + user.id + ":" + key;
              if (
                !p[key] ||
                now < due ||
                now - due >= 60000 ||
                fired[id] === due ||
                get(id) === due
              )
                continue;
              fired[id] = due;
              put(id, due);
              alarm(R24label(name) + phrase + " · " + R24label(p.city), key === "azan", ctx.notify);
            }
          }
        }
        check();
        const timer = setInterval(check, 12000);
        document.addEventListener("click", unlockOnce, { once: true });
        return () => {
          clearInterval(timer);
          document.removeEventListener("click", unlockOnce);
          stop();
        };
      }, [user?.id]);
      return active ? btn("■  Stop Azan", stop, "r-stop") : null;
    }
    function calendar(p, now) {
      const stamp = (ms) =>
        new Date(ms).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
      const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Remembrance24//Salah//EN",
        "CALSCALE:GREGORIAN",
      ];
      for (let i = 0; i < 30; i++)
        for (const { name, time } of schedule(p.city, now + 86400000 * i)) {
          if (time <= now || p.silent.includes(name)) continue;
          lines.push(
            "BEGIN:VEVENT",
            "UID:" +
              p.city +
              "-" +
              name +
              "-" +
              stamp(time) +
              "@remembrance24.hatchable.site",
            "DTSTAMP:" + stamp(now),
            "DTSTART:" + stamp(time),
            "DTEND:" + stamp(time + 900000),
            "SUMMARY:" + name + " - " + p.city,
            "TRANSP:TRANSPARENT",
          );
          for (const [key, duration] of [
            ["before", "-PT10M"],
            ["azan", "PT0M"],
            ["after", "PT10M"],
          ]) {
            if (p[key])
              lines.push(
                "BEGIN:VALARM",
                "ACTION:DISPLAY",
                "TRIGGER:" + duration,
                "DESCRIPTION:" + name + " - " + p.city,
                "END:VALARM",
              );
          }
          lines.push("END:VEVENT");
        }
      return [...lines, "END:VCALENDAR", ""].join("\r\n");
    }
    function download(p, now) {
      const a = document.createElement("a");
      a.target = "_blank";
      a.download = "Salah-" + p.city + ".ics";
      a.href = URL.createObjectURL(
        new Blob([calendar(p, now)], { type: "text/calendar;charset=utf-8" }),
      );
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 15000);
    }
    function Prayer({ ctx }) {
      const status=useMedia();
      effect(()=>{if(!navigator.connection?.saveData)prepareAzan()},[]);
      const user = ctx.s.user,
        [p, set] = state(() => prefs(user)),
        [now, tick] = state(Date.now());
      effect(() => {
        const timer = setInterval(() => tick(Date.now()), 15000);
        return () => clearInterval(timer);
      }, []);
      const change = (o) => {
        const v = { ...p, ...o };
        set(v);
        if (!put(optKey(user), v))
          ctx.notify("Unable to save on this device.", true);
      };
      const times = schedule(p.city, now),
        next =
          times.find((t) => t.time > now) ||
          schedule(p.city, now + 86400000)[0];
      const left = Math.ceil((next.time - now) / 60000);
      const toggle = (label, checked, fn) =>
        h(
          "label",
          { className: "r-toggle" },
          h("input", {
            type: "checkbox",
            checked,
            onChange: (e) => fn(e.target.checked),
          }),
          label,
        );
      return div(
        "container page r-page",
        div(
          "line wrap",
          h("h1", null, "Prayer times"),
          h(City, { value: p.city, onChange: (city) => change({ city }) }),
        ),
        div(
          "r-columns",
          div(
            "panel",
            div(
              "r-banner",
              h(
                "small",
                null,
                (next === times.find((t) => t.time > now)
                  ? "NEXT PRAYER"
                  : "TOMORROW") +
                  "  ·  " +
                  R24label(p.city).toUpperCase(),
              ),
              h("h2", null, R24label(next.name) + "  ·  " + time(next.time)),
              h(
                "span",
                null,
                "In " + Math.floor(left / 60) + "h " + (left % 60) + "m",
              ),
            ),
            h(
              "p",
              null,
              new Date(now).toLocaleDateString("en-GB", {
                timeZone: "Asia/Dhaka",
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              }),
            ),
            ...times.map((t) =>
              div(
                "r-row",
                h("strong", null, R24label(t.name)),
                h("span", null, time(t.time)),
                user &&
                  toggle("Alert", !p.silent.includes(t.name), (on) =>
                    change({
                      silent: on
                        ? p.silent.filter((k) => k !== t.name)
                        : [...p.silent, t.name],
                    }),
                  ),
              ),
            ),
            h(
              "p",
              { className: "small" },
              "Bangladesh time · Karachi 18° calculation, Hanafi Asr. Estimated start times can differ from a mosque’s timetable or jamaat.",
            ),
          ),
          div(
            "panel",
            h("h2", null, "Salah reminders"),
            user
              ? h(
                  F,
                  null,
                  h(
                    "p",
                    null,
                    "Choose what you hear on this device. Enable Alert beside each prayer you want.",
                  ),
                  ...[
                    ["before", "Chime 10 minutes before"],
                    ["azan", "Play Azan at prayer time"],
                    ["after", "Chime 10 minutes after"],
                  ].map(([k, label]) =>
                    div(
                      "r-row",
                      toggle(label, p[k], (on) => {
                        change({ [k]: on });
                        if (on) {
                          unlock();
                          if (k === "azan") buffer("azan").catch(() => {});
                          if (window.Notification?.permission === "default")
                            Notification.requestPermission().catch(() => {});
                        } else if (k === "azan") stop();
                      }),
                    ),
                  ),
                  h(
                    "p",
                    { className: "small" },
                    "Keep this site open and sound enabled. Sleeping devices, background tabs and browser restrictions can delay or block alerts. Tap Play Azan after reopening to check audio.",
                  ),
                )
              : h(
                  "p",
                  null,
                  link("/login", "Log in"),
                  " to set individual prayer alerts.",
                ),
            div(
              "actions wrap",
              btn(
                status==="idle"?"Play Azan":status==="loading"?
                  (window.R24bn?"আজান লোড হচ্ছে…":"Loading Azan…"):
                  (window.R24bn?"আজান চলছে":"Playing Azan"),
                () => manualAzan(ctx.notify),
                "r-play",
                {disabled:status!=="idle","aria-live":"polite","aria-busy":status==="loading"},
              ),
              btn("Stop audio", stop,"outline",{disabled:status==="idle"}),
            ),
            user &&
              h(
                "details",
                { className: "r-cal" },
                h("summary", null, "Reminders when the site is closed"),
                h(
                  "p",
                  { className: "small" },
                  "Import the next 30 days into your calendar. Your calendar controls notifications and may ignore some alerts. Azan audio plays only on this site. If you change settings, remove the previous import before adding a new one.",
                ),
                btn("Download calendar", () => download(p, now), "outline", {
                  disabled: p.silent.length === 5,
                }),
              ),
            h("p", null, link("/mosques", "Find a mosque nearby →")),
          ),
        ),
      );
    }

    function distance(a, b) {
      const d =
        Math.sin(((a[0] - b[0]) * rad) / 2) ** 2 +
        c(a[0]) * c(b[0]) * Math.sin(((a[1] - b[1]) * rad) / 2) ** 2;
      return 12742 * Math.asin(Math.min(1, Math.sqrt(d)));
    }
    function Mosques({ ctx }) {
      const [city, choose] = state(prefs(ctx.s.user).city),
        [places, save] = state([]),
        [point, locate] = state(null),
        [find, filter] = state(""),
        [picked, pick] = state(null),
        [msg, say] = state("Loading mosque locations…"),
        [n, more] = state(25),
        [retry, reload] = state(0);
      const node = ref(),
        map = ref(),
        layer = ref(),
        mark = ref();
      effect(() => {
        if (!window.L) return;
        const m = (map.current = L.map(node.current, {
          preferCanvas: true,
          scrollWheelZoom: false,
        }).setView(cities[city], 12));
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
        }).addTo(m);
        layer.current = L.layerGroup().addTo(m);
        return () => {
          m.remove();
          map.current = null;
        };
      }, []);
      effect(() => {
        let done = false;
        save([]);
        pick(null);
        filter("");
        more(25);
        say("Loading mosque locations…");
        const center = point || cities[city];
        map.current?.setView(center, point ? 15 : 12);
        async function load() {
          let list;
          if (city === "Nearby") {
            const [lat, lon] = point.map((x) => x.toFixed(2));
            const query =
              '[out:json][timeout:20];nwr["amenity"="place_of_worship"]["religion"="muslim"](around:6500,' +
              lat +
              "," +
              lon +
              ");out center;";
            const res = await fetch(
              "https://overpass.openstreetmap.fr/api/interpreter?data=" +
                encodeURIComponent(query),
            );
            list = (await res.json()).elements.map((e) => [
              e.tags["name:en"] || e.tags.name || e.tags["name:bn"] || "Mosque",
              (e.center || e).lat,
              (e.center || e).lon,
              e.type,
              e.id,
            ]);
          } else list = await (await fetch("/api/mosques?city=" + city)).json();
          if (done) return;
          list = list
            .map(([name, lat, lon, type, id]) => ({
              name,
              lat,
              lon,
              type,
              id,
              d: distance(center, [lat, lon]),
            }))
            .sort((a, b) => a.d - b.d);
          save(list);
          say(list.length ? "" : "No mapped mosques found here.");
          pick(list[0] || null);
        }
        load().catch(() => {
          if (!done)
            say(
              "Couldn’t load the directory. Please retry or select another city.",
            );
        });
        return () => {
          done = true;
        };
      }, [city, point, retry]);
      const shown = places.filter((o) =>
        o.name.toLowerCase().includes(find.toLowerCase().trim()),
      );
      function focus(o) {
        pick(o);
        map.current?.setView([o.lat, o.lon], 17);
      }
      effect(() => {
        if (!map.current) return;
        const layerGroup = layer.current;
        layerGroup.clearLayers();
        if (point)
          L.circleMarker(point, {
            radius: 9,
            color: "white",
            weight: 3,
            fillColor: "#2365cc",
            fillOpacity: 1,
          })
            .addTo(layerGroup)
            .bindTooltip("Your location");
        for (const o of shown) {
          const label = document.createElement("span");
          label.textContent = o.name;
          L.circleMarker([o.lat, o.lon], {
            radius: 6,
            color: "white",
            weight: 1.5,
            fillColor: "#006449",
            fillOpacity: 0.96,
          })
            .bindTooltip(label)
            .addTo(layerGroup)
            .on("click", () => focus(o));
        }
      }, [places, find, point]);
      effect(() => {
        if (!map.current) return;
        mark.current?.remove();
        if (picked)
          mark.current = L.circleMarker([picked.lat, picked.lon], {
            radius: 11,
            color: "#613915",
            fillColor: "#ffbd55",
            fillOpacity: 1,
            weight: 3,
            interactive: false,
          }).addTo(map.current);
      }, [picked]);
      function gps() {
        if (!navigator.geolocation)
          return say("Location isn’t supported. Select a city instead.");
        say("Finding your position…");
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            const v = [coords.latitude, coords.longitude];
            if (v[0] < 20.55 || v[0] > 26.7 || v[1] < 88 || v[1] > 92.8)
              return say(
                "Nearby search covers Bangladesh. Browse either city below.",
              );
            const local =
              v[0] >= 23.67 && v[0] <= 23.91 && v[1] >= 90.31 && v[1] <= 90.51
                ? "Dhaka"
                : v[0] >= 22.22 &&
                    v[0] <= 22.47 &&
                    v[1] >= 91.735 &&
                    v[1] <= 91.94
                  ? "Chattogram"
                  : "Nearby";
            if (
              local === "Nearby" &&
              !confirm(
                "Search outside the city maps? Your approximate area (rounded to 0.01°) will be sent to OpenStreetMap France.",
              )
            )
              return say("Choose a city to browse without location.");
            choose(local);
            locate(v);
          },
          () =>
            say(
              "Couldn’t access location. You can still select a city and browse.",
            ),
          { timeout: 12000, enableHighAccuracy: true },
        );
      }
      const card =
        picked &&
        div(
          "r-location",
          h("h3", null, picked.name),
          h(
            "small",
            null,
            picked.lat.toFixed(6) + ", " + picked.lon.toFixed(6),
          ),
          div(
            "actions wrap",
            h(
              "a",
              {
                target: "_blank",
                rel: "noopener noreferrer",
                href:
                  "https://www.openstreetmap.org/" +
                  picked.type +
                  "/" +
                  picked.id,
              },
              "Map details ↗",
            ),
            h(
              "a",
              {
                className: "btn",
                target: "_blank",
                rel: "noopener noreferrer",
                href:
                  "https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=" +
                  picked.lat +
                  "," +
                  picked.lon +
                  (point ? "&origin=" + point.join(",") : ""),
              },
              "Walking directions ↗",
            ),
          ),
        );
      return div(
        "container page r-page",
        div(
          "line wrap",
          h("h1", null, "Find a mosque"),
          h(City, {
            value: city,
            onChange: (c) => {
              locate(null);
              choose(c);
            },
          }),
        ),
        div(
          "r-tools",
          btn(point ? "Update location" : "Use my location", gps, ""),
          point &&
            btn("Clear location", () => {
              locate(null);
              if (city === "Nearby") choose("Dhaka");
            }),
          h(
            "small",
            null,
            "Location is optional. Directions open in Google Maps.",
          ),
        ),
        msg &&
          div(
            "r-note",
            msg,
            " ",
            btn("Retry", () => reload(retry + 1), "plain"),
          ),
        div(
          "r-mapgrid",
          div(
            "panel",
            h("div", {
              className: "r-map",
              ref: node,
              "aria-label": "Mosque map",
            }),
            card,
            h(
              "small",
              null,
              "Map data © OpenStreetMap contributors · ODbL. Pins may mark building centres. Confirm the entrance locally.",
            ),
          ),
          div(
            "panel",
            h("input", {
              type: "search",
              placeholder: "Search mosque names",
              value: find,
              "aria-label": "Search mosque names",
              onChange: (e) => {
                const v = e.target.value;
                filter(v);
                more(25);
                const item = places.find((o) =>
                  o.name.toLowerCase().includes(v.trim().toLowerCase()),
                );
                pick(item || null);
                if (item) map.current?.setView([item.lat, item.lon], 14);
              },
            }),
            h(
              "p",
              null,
              shown.length +
                " mosques · distance from " +
                (point ? "you" : R24label(city) + " centre"),
            ),
            div(
              "r-places",
              ...shown.slice(0, n).map((o) =>
                btn(
                  h(
                    F,
                    null,
                    h("b", null, o.name),
                    h(
                      "small",
                      null,
                      o.d < 1
                        ? Math.round(o.d * 1000) + " m"
                        : o.d.toFixed(1) + " km",
                    ),
                  ),
                  () => {
                    focus(o);
                    if (innerWidth < 780)
                      node.current.scrollIntoView({ block: "center" });
                  },
                  picked === o ? "selected" : "",
                  { key: o.type + o.id },
                ),
              ),
              n < shown.length && btn("Load more", () => more(n + 25), "plain"),
            ),
          ),
        ),
      );
    }

    const feed = (p) => request("feed", p);
    function Discussion({ item, ctx, refresh,blocked,block }) {
      const user = ctx.s.user,
        [open, toggle] = state(false),
        [list, fill] = state([]),
        [text, write] = state(""),
        [busy, lock] = state(false),
        [offset, setOffset] = state(0);
      async function read(n = 0) {
        const r = await feed({ op: "thread", id: item.id, offset: n });
        fill(r.comments);
        setOffset(n);
        toggle(true);
      }
      function act(fn) {
        if (!busy) {
          lock(true);
          ctx.run(fn).finally(() => lock(false));
        }
      }
      const own = (o) => user && (user.admin || user.id === o.author);
      return h(
        F,
        null,
        div(
          "r-react",
          ...["Heart", "Ameen", "Helpful"].map((kind, i) =>
            btn(
              ["♡ ", "☾ ", "✦ "][i] +
                R24label(kind) +
                " " +
                (item.reactions?.[kind] || 0),
              () =>
                user
                  ? act(async () => {
                      await feed({
                        op: "react",
                        id: item.id,
                        kind: item.mine === kind ? null : kind,
                      });
                      await refresh();
                    })
                  : go("/login"),
              item.mine === kind ? "on" : "plain",
              { disabled: busy },
            ),
          ),
          btn(
            "Comments " + item.replies,
            () => (open ? toggle(false) : act(() => read())),
            "plain",
          ),
        ),
        open &&
          div(
            "r-thread",
            ...list.slice(0,50).filter(c=>!blocked.includes(c.author)).map((c) =>
              div(
                "r-reply",
                div(
                  "line wrap",
                  h("b", null, c.label),
                  own(c) &&
                    btn(
                      "Remove",
                      () =>
                        confirm("Remove comment?") &&
                        act(async () => {
                          await feed({ op: "remove-comment", id: c.id });
                          await read(offset);
                          await refresh();
                        }),
                      "plain",
                    ),
                ),
                h("p", { dir: "auto" }, c.body),h(Safety,{ctx,entry:c,comment:true,block}),
              ),
            ),
            offset > 0 && btn("Previous", () => act(() => read(offset - 50))),
            list.length > 50 && btn("Next", () => act(() => read(offset + 50))),
            user
              ? h(
                  "form",
                  {
                    onSubmit: (e) => {
                      e.preventDefault();if(!rules(user))return;
                      act(async () => {
                        await feed({ op: "comment", id: item.id, text });
                        write("");
                        await read(Math.floor(item.replies / 50) * 50);
                        await refresh();
                      });
                    },
                  },
                  h("input", {
                    placeholder: "Join the discussion…",
                    "aria-label": "Your comment",
                    required: true,
                    maxLength: 1000,
                    value: text,
                    onChange: (e) => write(e.target.value),
                  }),
                  h("button", { disabled: busy || !text.trim() }, "Comment"),
                )
              : link("/login", "Log in to comment"),
          ),
      );
    }
    function Feed({ ctx }) {
      const user = ctx.s.user,
        [result, save] = state(null),
        [topic, select] = state("Reflection"),
        [body, write] = state(""),
        [busy, set] = state(false),
        [mode, change] = state({}),
        [history, pages] = state([0]),
        [error, fail] = state(""),
        seq = ref(0);
      async function load() {
        const k = ++seq.current;
        fail("");
        try {
          const r = await feed({
            op: "read",
            following: mode.following,
            author: mode.author,
            id: history.at(-1),
          });
          if (k === seq.current) save(r);
        } catch (e) {
          if (k === seq.current) fail(e.message);
        }
      }
      effect(() => {
        load();
      }, [mode, history, user?.id]);
      function show(m) {
        change(m);
        pages([0]);
        save(null);
      }
      function send(data, after) {
        if (busy) return;
        set(true);
        ctx
          .run(async () => {
            await feed(data);
            if (after) after();
            else await load();
          })
          .finally(() => set(false));
      }
      const blockKey="blocked:"+(user?.id||"guest");
      const [blocked,update]=state(()=>get(blockKey,[]));
      function block(id){const next=id?[...blocked,id]:[];update(next);put(blockKey,next)}
      const top = (result?.top||[]).filter(a=>!blocked.includes(a.author));
      function author(a) {
        return btn(
          a.label,
          () => show({ author: a.author, label: a.label }),
          "plain",
        );
      }
      return div(
        "container page r-page r-feed",
        div(
          "line wrap",
          h("h1", null, "Community feed"),
          btn("Refresh", load, "plain"),
        ),
        div(
          "r-banner r-top",
          h("small", null, "TOP CONTRIBUTORS  ·  LAST 30 DAYS"),
          div(
            "r-float",
            ...top.map((a, i) =>
              div(
                "r-leader",
                h(Rank, { rank: i + 1 }),
                author(a),
                h(
                  "small",
                  null,
                  a.days +
                    " active " +
                    (a.days === 1 ? "day" : "days") +
                    " · " +
                    a.total +
                    " posts",
                ),
              ),
            ),
          ),
          !top.length &&
            h("p", null, "Share knowledge regularly to earn a place here."),
        ),
        div(
          "r-stream",
          user
            ? h(
                "form",
                {
                  className: "panel",
                  onSubmit: (e) => {
                    e.preventDefault();if(!rules(user))return;
                    send({ op: "post", topic, text: body }, () => {
                      write("");
                      show({});
                    });
                  },
                },
                div(
                  "line wrap",
                  h(
                    "b",
                    null,
                    "Posting as " + (user.anon ? user.id : user.display),
                  ),
                  h(
                    "select",
                    {
                      "aria-label": "Post topic",
                      value: topic,
                      onChange: (e) => select(e.target.value),
                    },
                    ...[
                      "Reflection",
                      "Qur’an",
                      "Hadith",
                      "History",
                      "Culture",
                      "Knowledge",
                    ].map((t) => h("option", { key: t,value:t }, R24label(t))),
                  ),
                ),
                h("textarea", {
                  dir: "auto",
                  value: body,
                  maxLength: 3000,
                  required: true,
                  placeholder:
                    "Share a reflection, a verse or a piece of history…",
                  "aria-label": "Post",
                  onChange: (e) => write(e.target.value),
                }),
                div(
                  "line wrap",
                  h("small", null, "Public post · Please cite your sources."),
                  h("button", { disabled: busy || !body.trim() }, "Publish"),
                ),
              )
            : div(
                "panel",
                link("/login", "Sign in"),
                " to post, follow, react and comment.",
              ),
          div(
            "r-tools",
            btn(
              "Everyone",
              () => show({}),
              !mode.following && !mode.author ? "" : "outline",
            ),
            user &&
              btn(
                "Following",
                () => show({ following: true }),
                mode.following ? "" : "outline",
              ),
            blocked.length>0&&btn(window.R24bn?"সব ব্লক খুলুন":"Unblock all",()=>block(null)),mode.author && btn(mode.label + " ×", () => show({})),
          ),
          error && div("r-note", error, " ", btn("Try again", load)),
          !result && !error && h("p", null, "Loading posts…"),
          result &&
            !result.posts.length &&
            div(
              "panel",
              h(
                "h3",
                null,
                mode.following
                  ? "No posts from people you follow yet"
                  : "No posts yet",
              ),
              h(
                "p",
                null,
                mode.following
                  ? "Choose Everyone and tap Follow beside a name."
                  : "Start the conversation with something you learned today.",
              ),
            ),
          ...(result?.posts || [])
            .slice(0,10).filter(item=>!blocked.includes(item.author))
            .map((item) =>
              h(
                "article",
                { key: item.id, className: "panel r-post" },
                div(
                  "line wrap",
                  div(
                    "r-by",
                    author(item),
                    top.some((a) => a.author === item.author) &&
                      h("span", null, "★ Top contributor"),
                  ),
                  user &&
                    user.id !== item.author &&
                    btn(
                      item.following ? "Unfollow" : "+ Follow",
                      () =>
                        send({
                          op: "follow",
                          target: item.author,
                          on: !item.following,
                        }),
                      "plain",
                      { disabled: busy },
                    ),
                ),
                div(
                  "line wrap",
                  h(
                    "small",
                    null,
                    R24label(item.topic) +
                      " · " +
                      new Date(item.created).toLocaleString(window.R24bn?"bn-BD":"en-GB"),
                  ),
                  user &&
                    (user.admin || user.id === item.author) &&
                    btn(
                      "Remove",
                      () =>
                        confirm("Remove this post and its discussion?") &&
                        send({ op: "remove", id: item.id }),
                      "plain",
                    ),
                ),
                h("p", { dir: "auto", className: "r-text" }, item.body),
                h(Discussion, { ctx, item, refresh: load,blocked,block }), h(Safety,{ctx,entry:item,block}),
              ),
            ),
          div(
            "actions",
            history.length > 1 &&
              btn("Newer posts", () => pages(history.slice(0, -1))),
            result?.posts.length > 10 &&
              btn("Older posts", () => pages([...history, result.posts[9].id])),
          ),
          h(
            "small",
            null,
            "Contributors are ranked by posting days and frequency, with up to three posts per day scoring. Community posts are written by members. ",
            link("/contact", "Report a concern"),
          ),
        ),
      );
    }
    function Bar({ ctx }) {
      const [guest, set] = state(get("guest", false));
      if (ctx.s?.user) return null;
      if (!guest && !get("guest")) return null;
      return div(
        "r-guestbar",
        "Guest mode · Private counts on this device",
        btn(
          "Exit guest",
          () => {
            put("guest", false);
            set(false);
            go("/");
          },
          "plain",
        ),
      );
    }
    function scroll(hash) {
      document
        .getElementById(hash.slice(1))
        ?.scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        });
    }
    function Android() {
      const bn=window.R24bn;
      const repo="https://remembrance24.hatchable.site/fdroid/repo?fingerprint=0D5BB796BC3621D871BFE5FB06137266361B1A05D4E33192D3A40549822CE8A8";
      const [copied,updateCopy]=React.useState(false);
      return div(
        "container page",
        div(
          "panel narrow r-android",
          h("img", { src: "/mark.svg", width: 74, height: 78, alt: "" }),
          h("h1", null, "Remembrance24 for Android"),
          h(
            "p",
            null,
            "Join your communities, check prayer times or use a private tasbih counter offline.",
          ),
          h(
            "a",
            {
              className: "btn",
              download: "Remembrance24.apk",
              href: "/Remembrance24.apk",
            },
            "Download Android app",
          ),
          div("small", "Version 1.3 · Android 8 or later"),
          h(
            "p",
            null,
            "Direct download from Remembrance24. Open the signed APK to install. If Android asks, allow installation from your browser for this install, then turn the setting off again.",
          ),
          link("/privacy", "Privacy policy"),
          h("section",{className:"repo-setup"},
            h("h2",null,bn?"এফ-ড্রয়েড দিয়ে আপডেট নিন":"Get updates with F-Droid"),
            h("p",null,bn?"এটি Remembrance24-এর নিজস্ব রিপোজিটরি। এফ-ড্রয়েডের সেটিংসে Repositories খুলুন। + চাপুন, তারপর কিউআর কোড স্ক্যান করুন অথবা নিচের লিংকটি পেস্ট করুন।":"This repository is maintained by Remembrance24. In F-Droid, open Settings → Repositories, tap + and scan this code or paste the link below."),
            h("img",{src:"/fdroid/repo/qr.png",width:195,height:195,alt:bn?"রিপোজিটরির কিউআর কোড":"Remembrance24 repository QR code"}),
            h("input",{readOnly:true,value:repo,"aria-label":"F-Droid repository URL",onFocus:e=>e.target.select()}),
            btn(copied?(bn?"কপি হয়েছে":"Link copied"):(bn?"রিপোজিটরির লিংক কপি করুন":"Copy repository link"),async()=>{try{await navigator.clipboard.writeText(repo);updateCopy(true)}catch{document.querySelector(".repo-setup input").select()}},"btn"),
            h("p",null,bn?"রিপোজিটরি যোগ করে তালিকা রিফ্রেশ করুন। তারপর Remembrance24 খুঁজে ইনস্টল করুন।":"Add the repository, refresh the app list, then search for Remembrance24 and install it."),
            h("a",{href:"https://f-droid.org/",rel:"noopener noreferrer"},bn?"এফ-ড্রয়েড ডাউনলোড করুন":"Download F-Droid")
          ),
        ),
      );
    }
    return {
      scroll,
      Password,

      Access,
      Voice,
      Rank,
      Guest,
      Clock,
      Bar,
      milestone,
      guest: () => get("guest", false),
      routes: {
        "/android": Android,
        "/feed": Feed,
        "/prayers": Prayer,

        "/mosques": Mosques,
      },
    };
  },
};
