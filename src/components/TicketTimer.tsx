import React, { useEffect, useRef, useState } from 'react';

interface BusinessCountdownProps {
  workStartedAt: string; // sla_paused_at OR created_at
  takenTime?: number; // sla_taken_time_sec
  totalSlaHours: number;
  businessStartTime?: string;
  businessEndTime?: string;
  businessHoursOnly?: boolean;
  includeWeekends?: boolean;
  slaDeadline?: string | null;
  isPaused?: boolean;
  isStopped?: boolean;
}

const parseTime = (t: string) => {
  const [h = 0, m = 0, s = 0] = t.split(':').map(Number);
  return { h, m, s };
};

export const BusinessCountdown: React.FC<BusinessCountdownProps> = ({
  workStartedAt,
  takenTime,
  totalSlaHours = 0,
  businessStartTime = '09:00:00',
  businessEndTime = '18:00:00',
  businessHoursOnly = true,
  includeWeekends = false,
  slaDeadline,
  isPaused = false,
  isStopped = false
}) => {
  const totalSlaSec = Math.max(0, Math.floor((totalSlaHours || 0) * 3600));
  const { h: sh, m: sm, s: ss } = parseTime(businessStartTime || '09:00');
  const { h: eh, m: em, s: es } = parseTime(businessEndTime || '18:00');

  const intervalRef = useRef<number | null>(null);
  const safeTakenTime = Number.isFinite(takenTime) && takenTime! > 0 ? takenTime! : 0;

  const calculateBusinessSecondsBetween = (fromDate: Date, toDate: Date) => {
    if (fromDate >= toDate) return 0;

    if (!businessHoursOnly) {
      return Math.floor((toDate.getTime() - fromDate.getTime()) / 1000);
    }

    let elapsed = 0;
    const cursor = new Date(fromDate);
    let guard = 0;

    while (cursor < toDate && guard < 366) {
      guard++;
      const dayOfWeek = cursor.getDay();
      if (includeWeekends || (dayOfWeek !== 0 && dayOfWeek !== 6)) {
        const dayStart = new Date(cursor);
        dayStart.setHours(sh, sm, ss, 0);

        const dayEnd = new Date(cursor);
        dayEnd.setHours(eh, em, es, 0);

        const from = Math.max(cursor.getTime(), dayStart.getTime());
        const to = Math.min(toDate.getTime(), dayEnd.getTime());

        if (to > from) {
          elapsed += (to - from) / 1000;
        }
      }

      cursor.setDate(cursor.getDate() + 1);
      cursor.setHours(0, 0, 0, 0);
    }

    return Math.floor(elapsed);
  };

  const computeRemaining = () => {
    if (isStopped) {
      return Math.max(0, totalSlaSec - safeTakenTime);
    }

    // SLA paused -> freeze at taken time
    if (isPaused) {
      return Math.max(0, totalSlaSec - safeTakenTime);
    }

    // If backend provided an authoritative target deadline, compute remaining until deadline
    if (slaDeadline) {
      const deadlineDate = new Date(slaDeadline);
      if (!isNaN(deadlineDate.getTime())) {
        const now = new Date();
        if (now >= deadlineDate) return 0;
        return calculateBusinessSecondsBetween(now, deadlineDate);
      }
    }

    if (!workStartedAt) return totalSlaSec;
    const runningUsed = calculateBusinessSecondsBetween(new Date(workStartedAt), new Date());
    const totalUsed = safeTakenTime > 0 ? safeTakenTime + runningUsed : runningUsed;

    return Math.max(0, totalSlaSec - totalUsed);
  };

  const [remaining, setRemaining] = useState<number>(() => computeRemaining());

  useEffect(() => {
    setRemaining(computeRemaining());
  }, [
    isPaused,
    isStopped,
    workStartedAt,
    takenTime,
    totalSlaHours,
    businessStartTime,
    businessEndTime,
    businessHoursOnly,
    includeWeekends,
    slaDeadline
  ]);

  useEffect(() => {
    if (isPaused || isStopped) return;

    intervalRef.current = window.setInterval(() => {
      setRemaining(computeRemaining());
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [
    isPaused,
    isStopped,
    workStartedAt,
    takenTime,
    totalSlaHours,
    businessStartTime,
    businessEndTime,
    businessHoursOnly,
    includeWeekends,
    slaDeadline
  ]);

  const hh = String(Math.floor(remaining / 3600)).padStart(2, '0');
  const mm = String(Math.floor((remaining % 3600) / 60)).padStart(2, '0');
  const ss2 = String(remaining % 60).padStart(2, '0');

  const ratio = totalSlaSec > 0 ? remaining / totalSlaSec : remaining > 0 ? 1 : 0;

  const pillClass = isStopped
    ? 'bg-slate-100 text-slate-600 border-slate-200'
    : isPaused
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : remaining === 0 || ratio <= 0.25
    ? 'bg-red-50 text-red-700 border-red-200'
    : ratio <= 0.5
    ? 'bg-amber-50 text-amber-700 border-amber-200'
    : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <div
      title={
        isStopped
          ? 'SLA Completed'
          : isPaused
          ? 'SLA Timer Paused'
          : remaining === 0
          ? 'SLA Breached'
          : `SLA Remaining (${businessHoursOnly ? 'Business Hours' : '24/7'})`
      }
      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${pillClass}`}
    >
      {isStopped ? (
        <span className="h-2 w-2 rounded-full bg-slate-400" />
      ) : isPaused ? (
        <span className="text-amber-700 leading-none">⏸</span>
      ) : (
        <span
          className={`h-2 w-2 rounded-full ${
            remaining === 0 || ratio <= 0.25
              ? 'bg-red-600'
              : ratio <= 0.5
              ? 'bg-amber-500'
              : 'bg-emerald-600'
          } ${remaining > 0 ? 'animate-pulse' : ''}`}
        />
      )}
      <span className="tabular-nums font-mono tracking-tight">
        {hh}:{mm}:{ss2}
      </span>
    </div>
  );
};

/*******************       9876543567890     *****************/

// import React, { useEffect, useRef, useState } from 'react';

// interface BusinessCountdownProps {
//   workStartedAt: string; // sla_paused_at OR created_at
//   takenTime?: number; // sla_taken_time_sec
//   totalSlaHours: number;
//   businessStartTime: string;
//   businessEndTime: string;
//   isPaused?: boolean;
// }

// const parseTime = (t: string) => {
//   const [h = 0, m = 0, s = 0] = t.split(':').map(Number);
//   return { h, m, s };
// };

// export const BusinessCountdown: React.FC<BusinessCountdownProps> = ({
//   workStartedAt,
//   takenTime = 0,
//   totalSlaHours,
//   businessStartTime,
//   businessEndTime,
//   isPaused = false
// }) => {
//   const totalSlaSec = Math.max(0, Math.floor(totalSlaHours * 3600));
//   const { h: sh, m: sm, s: ss } = parseTime(businessStartTime || '09:00');
//   const { h: eh, m: em, s: es } = parseTime(businessEndTime || '18:00');

//   const intervalRef = useRef<number | null>(null);

//   const calculateBusinessElapsed = () => {
//     if (!workStartedAt) return 0;
//     const start = new Date(workStartedAt);
//     const now = new Date();
//     if (start >= now) return 0;

//     let elapsed = 0;
//     let cursor = new Date(start);

//     while (cursor < now) {
//       const dayStart = new Date(cursor);
//       dayStart.setHours(sh, sm, ss, 0);

//       const dayEnd = new Date(cursor);
//       dayEnd.setHours(eh, em, es, 0);

//       const from = new Date(Math.max(cursor.getTime(), dayStart.getTime()));
//       const to = new Date(Math.min(now.getTime(), dayEnd.getTime()));

//       if (to > from) {
//         elapsed += (to.getTime() - from.getTime()) / 1000;
//       }

//       cursor.setDate(cursor.getDate() + 1);
//       cursor.setHours(0, 0, 0, 0);
//     }

//     return Math.floor(elapsed);
//   };

//   const computeRemaining = () => {
//     if (isPaused) {
//       return Math.max(0, totalSlaSec - takenTime);
//     }

//     const runningUsed = calculateBusinessElapsed();
//     return Math.max(0, totalSlaSec - (takenTime + runningUsed));
//   };

//   const [remaining, setRemaining] = useState<number>(computeRemaining());

//   useEffect(() => {
//     setRemaining(computeRemaining());
//   }, [isPaused, workStartedAt, takenTime, totalSlaHours]);

//   useEffect(() => {
//     if (isPaused) return;

//     intervalRef.current = window.setInterval(() => {
//       setRemaining(computeRemaining());
//     }, 1000);

//     return () => {
//       if (intervalRef.current) clearInterval(intervalRef.current);
//     };
//   }, [isPaused, workStartedAt, takenTime]);

//   // UI
//   const hh = String(Math.floor(remaining / 3600)).padStart(2, '0');
//   const mm = String(Math.floor((remaining % 3600) / 60)).padStart(2, '0');
//   const ss2 = String(remaining % 60).padStart(2, '0');

//   const ratio = totalSlaSec > 0 ? remaining / totalSlaSec : 0;

//   const pillClass = isPaused
//     ? 'bg-red-50 text-red-700 border-red-200'
//     : ratio <= 0.25
//     ? 'bg-red-50 text-red-700 border-red-200'
//     : ratio <= 0.5
//     ? 'bg-yellow-50 text-yellow-700 border-yellow-200'
//     : 'bg-green-50 text-green-700 border-green-200';

//   return (
//     <div
//       title={isPaused ? 'SLA Paused' : 'SLA Running'}
//       className={`inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-semibold border ${pillClass}`}
//     >
//       {isPaused ? (
//         <span className="text-red-700">⏸</span>
//       ) : (
//         <span
//           className={`h-2 w-2 rounded-full ${
//             ratio <= 0.25 ? 'bg-red-700' : ratio <= 0.5 ? 'bg-yellow-600' : 'bg-green-600'
//           } animate-pulse`}
//         />
//       )}
//       <span className="tabular-nums">
//         {hh}:{mm}:{ss2}
//       </span>
//     </div>
//   );
// };

// import React, { useEffect, useRef, useState } from 'react';

// interface TimerProps {
//   workStartedAt?: string; // ISO timestamp when work last started (or undefined)
//   time_spent_minutes: number; // total seconds already spent
// }

// // interface TimerProps {
// //   workStartedAt?: string; // ISO timestamp when work began
// //   time_spent_minutes: number; // accumulated seconds before this session
// //   businessHoursStart: number; // e.g. 9 for 9:00
// //   businessHoursEnd: number; // e.g. 17 for 17:00
// // }
// interface BusinessCountdownProps {
//   workStartedAt: string; // ISO string
//   takenTime: string;
//   totalSlaHours: number; // e.g. 8
//   businessStartTime: string; // "09:00" or "09:00:00"
//   businessEndTime: string; // "18:00" or "18:00:00"
//   isPaused?: boolean;
// }

// const parseTimeString = (time: string) => {
//   const parts = time.split(':').map(Number);
//   return {
//     hours: parts[0] || 0,
//     minutes: parts[1] || 0,
//     seconds: parts[2] || 0
//   };
// };

// const clamp = (v: number, a = 0, b = Infinity) => Math.max(a, Math.min(b, v));

// export const BusinessCountdown: React.FC<BusinessCountdownProps> = ({
//   workStartedAt,
//   takenTime,
//   totalSlaHours,
//   businessStartTime,
//   businessEndTime,
//   isPaused
// }) => {
//   const slaSeconds = Math.max(0, Math.floor((totalSlaHours || 0) * 3600));
//   const { hours: startH, minutes: startM, seconds: startS } = parseTimeString(businessStartTime || '09:00');
//   const { hours: endH, minutes: endM, seconds: endS } = parseTimeString(businessEndTime || '18:00');

//   // compute how many business-seconds elapsed between workStartedAt and "now"
//   const computeElapsedBusiness = () => {
//     if (!workStartedAt) return 0;
//     const startDate = new Date(workStartedAt);
//     if (isNaN(startDate.getTime())) return 0;
//     const now = new Date();

//     // If startDate is in future -> 0
//     if (startDate.getTime() > now.getTime()) return 0;

//     let elapsed = 0;
//     const msPerDay = 24 * 3600 * 1000;

//     // iterate days between startDate and now (inclusive)
//     // create day cursor at local midnight of startDate
//     let day = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
//     const lastDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

//     while (day.getTime() <= lastDay.getTime()) {
//       const windowStart = new Date(day);
//       windowStart.setHours(startH, startM, startS, 0);
//       const windowEnd = new Date(day);
//       windowEnd.setHours(endH, endM, endS, 0);

//       // compute overlap between [windowStart, windowEnd] and [startDate, now]
//       const intervalStart = new Date(Math.max(startDate.getTime(), windowStart.getTime()));
//       const intervalEnd = new Date(Math.min(now.getTime(), windowEnd.getTime()));

//       if (intervalEnd.getTime() > intervalStart.getTime()) {
//         elapsed += (intervalEnd.getTime() - intervalStart.getTime()) / 1000;
//       }

//       day = new Date(day.getTime() + msPerDay);
//     }

//     return Math.floor(elapsed);
//   };

//   // remaining seconds (SLA - elapsed business seconds)
//   const initialRemaining = Math.max(0, slaSeconds - computeElapsedBusiness());
//   const [remaining, setRemaining] = useState<number>(initialRemaining);
//   const intervalRef = useRef<number | null>(null);

//   // recompute remaining whenever inputs change (workStartedAt, totalSlaHours, business hours)
//   useEffect(() => {
//     setRemaining(Math.max(0, slaSeconds - computeElapsedBusiness()));
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [workStartedAt, totalSlaHours, businessStartTime, businessEndTime]);

//   // tick every second but only reduce when inside today's business window
//   useEffect(() => {
//     const tick = () => {
//       // if already zero — stop ticking
//       if (remaining <= 0) {
//         return;
//       }

//       const now = new Date();
//       const todayWindowStart = new Date(now);
//       todayWindowStart.setHours(startH, startM, startS, 0);
//       const todayWindowEnd = new Date(now);
//       todayWindowEnd.setHours(endH, endM, endS, 0);

//       // only decrement while current time is within today's business window
//       if (now.getTime() >= todayWindowStart.getTime() && now.getTime() < todayWindowEnd.getTime()) {
//         setRemaining(prev => clamp(prev - 1, 0, slaSeconds));
//       } else {
//         // If outside window, try to recompute in case multi-day windows advanced
//         setRemaining(Math.max(0, slaSeconds - computeElapsedBusiness()));
//       }
//     };

//     intervalRef.current = window.setInterval(tick, 1000);
//     return () => {
//       if (intervalRef.current) clearInterval(intervalRef.current);
//       intervalRef.current = null;
//     };
//     // include 'remaining' as dependency to ensure tick sees latest remaining
//   }, [
//     remaining,
//     startH,
//     startM,
//     startS,
//     endH,
//     endM,
//     endS,
//     workStartedAt,
//     totalSlaHours,
//     businessStartTime,
//     businessEndTime
//   ]);
//   useEffect(() => {
//     if (isPaused) {
//       setRemaining(Math.max(0, slaSeconds - computeElapsedBusiness()));
//     }
//   }, [isPaused]);
//   const hh = String(Math.floor(remaining / 3600)).padStart(2, '0');
//   const mm = String(Math.floor((remaining % 3600) / 60)).padStart(2, '0');
//   const ss = String(remaining % 60).padStart(2, '0');

//   // choose color by remaining ratio
//   const ratio = slaSeconds > 0 ? remaining / slaSeconds : 0;
//   const pillClass =
//     ratio === 0
//       ? 'bg-red-50 text-red-700 border-red-200'
//       : ratio <= 0.25
//       ? 'bg-red-50 text-red-700 border-red-200'
//       : ratio <= 0.5
//       ? 'bg-yellow-50 text-yellow-700 border-yellow-200'
//       : 'bg-green-50 text-green-700 border-green-200';

//   return (
//     <div
//       title="Resolution timer"
//       className={`inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-semibold border ${pillClass}`}
//       aria-live="polite"
//     >
//       <span
//         className={`h-2 w-2 rounded-full ${
//           ratio === 0 ? 'bg-red-700' : ratio <= 0.5 ? 'bg-yellow-600' : 'bg-green-600'
//         } animate-pulse`}
//       />
//       <span className="tabular-nums">
//         {hh}:{mm}:{ss}
//       </span>
//     </div>
//   );
// };

// export const Timer: React.FC<TimerProps> = ({ workStartedAt, time_spent_minutes }) => {
//   if (!workStartedAt) return null;

//   const startMs = new Date(workStartedAt).getTime();
//   const initialOffsetMs = time_spent_minutes * 1000;

//   // elapsedMs = priorSpentMs + (now - startMs)
//   const [elapsedMs, setElapsedMs] = useState<number>(Date.now() - startMs + initialOffsetMs);

//   useEffect(() => {
//     const intervalId = setInterval(() => {
//       setElapsedMs(Date.now() - startMs + initialOffsetMs);
//     }, 1000);

//     return () => clearInterval(intervalId);
//   }, [startMs, initialOffsetMs]);

//   // Format ms → HH:MM:SS
//   const totalSeconds = Math.floor(elapsedMs / 1000);
//   const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
//   const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
//   const ss = String(totalSeconds % 60).padStart(2, '0');

//   return (
//     <div className="inline-flex items-center space-x-2 bg-orange-50 border border-orange-200 text-orange-700 px-3 py-1 rounded-full font-mono text-lg">
//       <span className="animate-pulse block h-3 w-3 bg-orange-600 rounded-full" />
//       <span>
//         {hh}:{mm}:{ss}
//       </span>
//     </div>
//   );
// };

// export const TimeSpentTimer: React.FC<TimerProps> = ({ workStartedAt, time_spent_minutes }) => {
//   // Convert accumulated seconds to milliseconds
//   const accumulatedMs = time_spent_minutes * 1000;

//   // Compute live elapsed milliseconds: if workStartedAt exists, add session time
//   const getElapsedMs = () => {
//     if (workStartedAt) {
//       const sessionMs = Date.now() - new Date(workStartedAt).getTime();
//       return accumulatedMs + sessionMs;
//     }
//     return accumulatedMs;
//   };

//   const [elapsedMs, setElapsedMs] = useState<number>(getElapsedMs());

//   useEffect(() => {
//     // Update every second if session active; otherwise no updates needed
//     if (!workStartedAt) return;

//     const id = setInterval(() => {
//       setElapsedMs(getElapsedMs());
//     }, 1000);

//     return () => clearInterval(id);
//   }, [workStartedAt, accumulatedMs]);

//   // Format elapsedMs → HH:MM:SS
//   const totalSeconds = Math.floor(elapsedMs / 1000);
//   const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
//   const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
//   const ss = String(totalSeconds % 60).padStart(2, '0');

//   return (
//     <div className="inline-flex items-center space-x-2 bg-gray-100 border border-gray-300 text-gray-800 px-3 py-1 rounded-full font-mono text-lg">
//       {<span className="animate-pulse block h-3 w-3 bg-gray-800 rounded-full" />}
//       <span>
//         {hh}:{mm}:{ss}
//       </span>
//     </div>
//   );
// };
