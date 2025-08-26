// src/App.tsx — UI ilman shadcn/ui:tä tai alias-polkuja
import React, { useEffect, useMemo, useState } from "react";

// ---- pikkutyökalut ----
const roundTo = (x: number, step = 2.5) => Math.round(x / step) * step;

function useLocalStore<T>(key: string, initial: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(value)); }, [key, value]);
  return [value, setValue];
}

type Scheme = { percent?: number; sets: number; reps: number | string; note?: string };
type MainBlock = { lift: string; scheme: Scheme[] };
type Accessory = { name: string; sets: number; reps: number | string };

// ---- pääprogressiot (Torokhtiy-henkinen) ----
const pct = (p: number, sets: number, reps: number | string, note = ""): Scheme => ({ percent: p, sets, reps, note });

const MAIN = {
  snatch: {
    1: [pct(55,2,3), pct(60,2,3), pct(65,2,3)],
    2: [pct(60,2,3), pct(65,2,3), pct(70,2,3)],
    3: [pct(70,3,2), pct(72,3,2)],
    4: [pct(72,2,2), pct(75,2,2), pct(78,2,2)],
    5: [pct(75,3,2), pct(80,3,2)],
    6: [pct(78,2,2), pct(82,2,2)],
    7: [pct(80,2,2), pct(85,2,1)],
    8: [pct(82,3,1), pct(85,2,1)],
    9: [pct(85,3,1,"build heavy singles"), pct(88,1,1), pct(90,1,1)],
    10:[pct(60,2,2), pct(65,1,2), pct(70,1,2)],
  },
  cj: {
    1: [pct(55,4,"1+1"), pct(60,2,"1+1"), pct(65,2,"1+1")],
    2: [pct(60,4,"1+1"), pct(65,2,"1+1"), pct(70,2,"1+1")],
    3: [pct(70,3,"1+1"), pct(75,3,"1+1")],
    4: [pct(72,2,"1+1"), pct(78,2,"1+1")],
    5: [pct(75,3,"1+1"), pct(80,3,"1+1")],
    6: [pct(78,2,"1+1"), pct(82,2,"1+1")],
    7: [pct(80,3,"1+1"), pct(85,2,"1+1")],
    8: [pct(82,3,"1+1"), pct(85,2,"1+1")],
    9: [pct(85,2,"1+1"), pct(88,1,"1+1"), pct(90,1,"1+1")],
    10:[pct(60,2,"1+1"), pct(65,1,"1+1"), pct(70,1,"1+1")],
  },
  deadlift: {
    1: [pct(60,1,5), pct(65,1,5), pct(70,3,5)],
    3: [pct(70,1,4), pct(75,3,4)],
    5: [pct(75,1,4), pct(80,3,4)],
    7: [pct(80,4,3)],
    9: [pct(85,3,3)],
  },
  bench: {
    2: [pct(60,1,6), pct(65,1,6), pct(70,3,5)],
    4: [pct(72,4,4)],
    6: [pct(75,4,4)],
    8: [pct(80,4,3)],
    10:[pct(60,3,5)],
  },
  backSquat: {
    base:[pct(60,2,5), pct(70,2,4), pct(75,2,4)],
    3:[pct(70,2,4), pct(75,2,4), pct(80,1,3)],
    5:[pct(75,2,4), pct(80,2,3)],
    7:[pct(80,3,3)],
    9:[pct(85,3,2)],
  },
  frontSquat: {
    base:[pct(60,2,5), pct(65,2,4), pct(70,2,4)],
    4:[pct(70,2,4), pct(75,2,3)],
    6:[pct(75,3,3)],
    8:[pct(80,3,2)],
    10:[pct(60,3,3)],
  }
};

// apuliikepoolit
const POOL = {
  warm: ["SAS / band warm-up","Bird Dog","Glute Bridge","Superman / Hyper","Overhead Duck Walk","T-plank","90/90 Hip Flow","Rack Lats Stretch","Shoulder Spins","Hip Mobilization"],
  snatch: ["Snatch Pull (to knee)","Snatch Pull (power pos)","Overhead Squat","Snatch Push Press","Hip Power Snatch","Snatch Balance","Deficit Snatch Pull","Hang Snatch High Pull","Muscle Snatch (narrow)","Snatch Thruster"],
  cj: ["Clean Pull (to knee)","Clean Pull (from blocks)","Power Clean + Front Squat","Split Jerk (tech)","Jerk Behind Neck","Push Press","Split Push Press","Cluster (clean thruster)","Deficit Clean Pull","Muscle Clean"],
  deadlift: ["Romanian Deadlift","Deficit Deadlift","Snatch Grip RDL","Good Morning","Back Extensions","Barbell Row","Shrugs","Hamstring Curls","Reverse Hyper","Calf Raise"],
  bench: ["Incline DB Press","Dips (assist)","French Press","Cable Fly","Lat Pulldown / Pull-up","DB Row","Lateral Raise","Face Pull","Biceps Curls (rev)","Triceps Pushdown"],
  squat: ["Paused Squat (3s)","Tempo Squat (3-0-3)","Front Rack Hold","Split Squat","Hack/Goblet/Gakk","Leg Press","Walking Lunges","Spanish Squat","Seated Calf Raise","Wall Sit 3x30s"]
};

const pickVaried = (list: string[], amount: number, seed: number) => {
  const rot = seed % list.length;
  const rotated = list.slice(rot).concat(list.slice(0, rot));
  return rotated.slice(0, amount);
};

type Session = { day: number; title: string; warmup: string[]; main: MainBlock; accessories: Accessory[] };
type WeekData = { week: number; squatType: "Back Squat" | "Front Squat"; days: Session[] };

const weeks: WeekData[] = Array.from({ length: 10 }, (_, i) => {
  const week = i + 1;
  const squatType = (week % 2 === 1) ? "Back Squat" : "Front Squat";
  const odd = week % 2 === 1;

  const days: Session[] = [
    {
      day: 1,
      title: "Snatch Day",
      warmup: pickVaried(POOL.warm, 3, week*11+1),
      main: { lift: "Snatch", scheme: (MAIN.snatch as any)[week] },
      accessories: [
        ...pickVaried(POOL.snatch, 2, week*7+1).map(n => ({ name: n, sets: 3, reps: 8 })),
        ...pickVaried(POOL.squat, 1, week*5+1).map(n => ({ name: n, sets: 3, reps: 10 })),
        { name: "Core: Russian Twist", sets: 3, reps: 15 },
      ]
    },
    {
      day: 2,
      title: `${squatType} Day`,
      warmup: pickVaried(POOL.warm, 3, week*11+2),
      main: {
        lift: squatType,
        scheme: squatType === "Back Squat"
          ? ((MAIN.backSquat as any)[week] || (MAIN.backSquat as any).base)
          : ((MAIN.frontSquat as any)[week] || (MAIN.frontSquat as any).base)
      },
      accessories: [
        ...pickVaried(POOL.squat, 3, week*7+2).map(n => ({ name: n, sets: 3, reps: 10 })),
        { name: "Calves: Standing Raise", sets: 3, reps: 15 }
      ]
    },
    {
      day: 3,
      title: "Clean & Jerk Day",
      warmup: pickVaried(POOL.warm, 3, week*11+3),
      main: { lift: "Clean & Jerk", scheme: (MAIN.cj as any)[week] },
      accessories: [
        ...pickVaried(POOL.cj, 3, week*7+3).map(n => ({ name: n, sets: 3, reps: 8 })),
        { name: "Core: Plank / Side Plank", sets: 3, reps: "45-60s" }
      ]
    },
    odd ? {
      day: 4,
      title: "Deadlift Day",
      warmup: pickVaried(POOL.warm, 3, week*11+4),
      main: { lift: "Deadlift", scheme: (MAIN.deadlift as any)[week] },
      accessories: [
        ...pickVaried(POOL.deadlift, 3, week*7+4).map(n => ({ name: n, sets: 3, reps: 10 })),
        { name: "Lats: Lat Pulldown / Pull-up", sets: 3, reps: 8 }
      ]
    } : {
      day: 4,
      title: "Bench Press Day",
      warmup: pickVaried(POOL.warm, 3, week*11+4),
      main: { lift: "Bench Press", scheme: (MAIN.bench as any)[week] },
      accessories: [
        ...pickVaried(POOL.bench, 4, week*7+4).map(n => ({ name: n, sets: 3, reps: 10 }))
      ]
    }
  ];

  return { week, squatType, days };
});

type OneRM = {
  ["Snatch"]: number;
  ["Clean & Jerk"]: number;
  ["Deadlift"]: number;
  ["Bench Press"]: number;
  ["Back Squat"]: number;
  ["Front Squat"]: number;
};

export default function App() {
  const [week, setWeek] = useLocalStore<number>("wl_week", 1);
  const [day, setDay]   = useLocalStore<number>("wl_day", 1);
  const [oneRM, setOneRM] = useLocalStore<Partial<OneRM>>("wl_1rm", {
    "Snatch": 70, "Clean & Jerk": 90, "Deadlift": 195, "Bench Press": 110, "Back Squat": 130, "Front Squat": 110
  });

  const current = useMemo(() => weeks.find(w => w.week === week)!, [week]);
  const session = useMemo(() => current.days.find(d => d.day === day)!, [current, day]);

  useEffect(() => { if (day < 1 || day > 4) setDay(1); }, [week]);

  return (
    <div className="min-h-screen p-16 max-md:p-4 bg-neutral-50">
      <div className="max-w-3xl mx-auto space-y-4">
        <header className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight">WL Program — Torokhtiy Style</h1>
          <div className="text-sm text-gray-600">10 viikkoa · 4 treeniä / vko</div>
        </header>

        {/* 1RM-asetukset */}
        <div className="bg-white rounded-2xl p-4 shadow">
          <div className="font-semibold mb-2">1RM-asetukset</div>
          <div className="grid md:grid-cols-3 grid-cols-1 gap-3">
            {["Snatch","Clean & Jerk","Deadlift","Bench Press","Back Squat","Front Squat"].map((k) => (
              <label key={k} className="text-sm flex items-center gap-2">
                <span className="w-32">{k}</span>
                <input
                  type="number" inputMode="decimal"
                  className="border rounded px-2 py-1 w-full"
                  value={(oneRM as any)[k] ?? ""}
                  onChange={(e) => setOneRM(v => ({ ...v, [k]: Number(e.target.value || 0) }))}
                />
                <span className="text-gray-500">kg</span>
              </label>
            ))}
          </div>
        </div>

        {/* Viikon & päivän valinta */}
        <div className="bg-white rounded-2xl p-4 shadow">
          <div className="flex items-center justify-between">
            <button className="border rounded px-3 py-1" onClick={() => setWeek(w => Math.max(1, w-1))}>◀</button>
            <div className="font-semibold">Viikko {week}</div>
            <button className="border rounded px-3 py-1" onClick={() => setWeek(w => Math.min(10, w+1))}>▶</button>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {[1,2,3,4].map(d => (
              <button key={d}
                className={`rounded px-3 py-2 ${d===day ? "bg-black text-white" : "bg-gray-100"}`}
                onClick={() => setDay(d)}
              >
                Päivä {d}
              </button>
            ))}
          </div>
          <div className="mt-2 text-sm text-gray-600">
            Kyykky tällä viikolla: <span className="font-medium">{current.squatType}</span>
          </div>
        </div>

        {/* SESSIO */}
        <div className="bg-white rounded-2xl p-4 shadow space-y-6">
          <div className="text-xl font-semibold">{session.title}</div>

          <section>
            <div className="font-semibold mb-1">Lämmittely (2–3):</div>
            <ul className="list-disc pl-5 text-sm space-y-1">
              {session.warmup.map((w,i) => <li key={i}>{w}</li>)}
            </ul>
          </section>

          <section>
            <div className="font-semibold mb-2">Pääliike: {session.main.lift}</div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b">
                    <th className="py-1">Sarjat</th>
                    <th className="py-1">% 1RM</th>
                    <th className="py-1">Toistot</th>
                    <th className="py-1">Arvioitu paino</th>
                    <th className="py-1">Huom.</th>
                  </tr>
                </thead>
                <tbody>
                  {session.main.scheme.map((s, idx) => {
                    const rm = (oneRM as any)[session.main.lift] ?? 0;
                    const weight = (rm && s.percent) ? roundTo((s.percent/100)*rm) : 0;
                    return (
                      <tr className="border-b" key={idx}>
                        <td className="py-1">{s.sets}</td>
                        <td className="py-1">{s.percent ? `${s.percent}%` : "-"}</td>
                        <td className="py-1">{s.reps}</td>
                        <td className="py-1 font-medium">{weight ? `${weight} kg` : "–"}</td>
                        <td className="py-1 text-gray-500">{s.note || ""}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="text-xs text-gray-500 mt-1">*Painot pyöristetään 2,5 kg välein.</div>
          </section>

          <section>
            <div className="font-semibold mb-1">Apuliikkeet (hypertrofia 8–15):</div>
            <ul className="list-disc pl-5 space-y-1 text-sm">
              {session.accessories.map((a,i) => (
                <li key={i}><span className="font-medium">{a.name}</span> — {a.sets} x {a.reps}</li>
              ))}
            </ul>
          </section>
        </div>

        <footer className="text-xs text-gray-500 text-center">
          Progressiivinen kuormitus · 1 pääliike/päivä · vaihtuvat apuliikkeet · kyykyt vuoroviikoin
        </footer>
      </div>
    </div>
  );
}
