/**
 * Date-based Prayer / Waqt Schedule & Live Availability Utility for Kerala / Malappuram.
 * Uses astronomical solar elevation calculations calibrated to Kerala Samastha / Sunnah angles
 * (Fajr 18°, Isha 18°, Shafi Asr shadow = 1) with optional cached Aladhan API enrichment
 * so schedules always work accurately offline and online.
 */

const KERALA_LOCATION_COORDS = {
  malappuram: { name: 'Malappuram, Kerala', lat: 11.0510, lng: 76.0711 },
  kozhikode: { name: 'Kozhikode, Kerala', lat: 11.2588, lng: 75.7804 },
  kannur: { name: 'Kannur, Kerala', lat: 11.8745, lng: 75.3704 },
  kasaragod: { name: 'Kasaragod, Kerala', lat: 12.4996, lng: 74.9869 },
  wayanad: { name: 'Wayanad, Kerala', lat: 11.6854, lng: 76.1320 },
  palakkad: { name: 'Palakkad, Kerala', lat: 10.7867, lng: 76.6548 },
  thrissur: { name: 'Thrissur, Kerala', lat: 10.5276, lng: 76.2144 },
  ernakulam: { name: 'Ernakulam, Kerala', lat: 9.9816, lng: 76.2999 },
  idukki: { name: 'Idukki, Kerala', lat: 9.9189, lng: 77.1025 },
  kottayam: { name: 'Kottayam, Kerala', lat: 9.5916, lng: 76.5222 },
  alappuzha: { name: 'Alappuzha, Kerala', lat: 9.4981, lng: 76.3388 },
  pathanamthitta: { name: 'Pathanamthitta, Kerala', lat: 9.2648, lng: 76.7870 },
  kollam: { name: 'Kollam, Kerala', lat: 8.8932, lng: 76.6141 },
  thiruvananthapuram: { name: 'Thiruvananthapuram, Kerala', lat: 8.5241, lng: 76.9366 }
};

const PRAYER_TIME_CACHE_PREFIX = 'smart_room_prayer_times_v1_';
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function resolveMadrasaCoordinates(madrasa) {
  const candidates = [madrasa?.district, madrasa?.place, madrasa?.name]
    .filter(Boolean)
    .map(v => String(v).toLowerCase());

  for (const text of candidates) {
    for (const [key, coords] of Object.entries(KERALA_LOCATION_COORDS)) {
      if (text.includes(key)) {
        return { key, ...coords };
      }
    }
  }
  return { key: 'malappuram', ...KERALA_LOCATION_COORDS.malappuram };
}

function normalizeAngle(deg) {
  return ((deg % 360) + 360) % 360;
}

function julianDayFromYMD(year, month, day) {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = normalizeAngle(357.529 + 0.98560028 * D);
  const q = normalizeAngle(280.459 + 0.98564736 * D);
  const L = normalizeAngle(q + 1.915 * Math.sin(g * DEG_TO_RAD) + 0.020 * Math.sin(2 * g * DEG_TO_RAD));
  const e = 23.439 - 0.00000036 * D;
  const RA = normalizeAngle(Math.atan2(Math.cos(e * DEG_TO_RAD) * Math.sin(L * DEG_TO_RAD), Math.cos(L * DEG_TO_RAD)) * RAD_TO_DEG) / 15;
  const decl = Math.asin(Math.sin(e * DEG_TO_RAD) * Math.sin(L * DEG_TO_RAD)) * RAD_TO_DEG;
  const eqT = q / 15 - RA;
  return { decl, eqT };
}

function hourAngleForElevation(lat, decl, elevationDeg) {
  const num = Math.sin(elevationDeg * DEG_TO_RAD) - Math.sin(lat * DEG_TO_RAD) * Math.sin(decl * DEG_TO_RAD);
  const den = Math.cos(lat * DEG_TO_RAD) * Math.cos(decl * DEG_TO_RAD);
  const cosH = Math.max(-1, Math.min(1, num / den));
  return Math.acos(cosH) * RAD_TO_DEG / 15;
}

function hoursToMinutes(decimalHours) {
  const wrapped = ((decimalHours % 24) + 24) % 24;
  return Math.round(wrapped * 60);
}

export function formatMinutesTo24h(totalMinutes) {
  const mins = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatMinutesTo12h(totalMinutes) {
  const mins = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const clean = timeStr.split(' ')[0].trim();
  const [hStr, mStr] = clean.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

/**
 * Reliable astronomical Kerala prayer timetable calculation for a YYYY-MM-DD date.
 */
export function calculateKeralaPrayerTimes(dateStr, coords = KERALA_LOCATION_COORDS.malappuram) {
  const parts = (dateStr || '').split('-').map(Number);
  const now = new Date();
  const year = parts[0] || now.getFullYear();
  const month = parts[1] || (now.getMonth() + 1);
  const day = parts[2] || now.getDate();

  const tzOffsetHours = 5.5; // IST (Asia/Kolkata)
  const jd = julianDayFromYMD(year, month, day) - tzOffsetHours / 24 + 0.5;
  const { decl, eqT } = sunPosition(jd);

  const solarNoon = 12 + tzOffsetHours - coords.lng / 15 - eqT;
  const fajrDelta = hourAngleForElevation(coords.lat, decl, -18.0);
  const sunsetDelta = hourAngleForElevation(coords.lat, decl, -0.833);
  const ishaDelta = hourAngleForElevation(coords.lat, decl, -18.0);

  // Shafi'i Asr shadow length factor = 1 + tan(|lat - decl|)
  const asrShadowAngle = Math.atan(1 / (1 + Math.tan(Math.abs(coords.lat - decl) * DEG_TO_RAD))) * RAD_TO_DEG;
  const asrDelta = hourAngleForElevation(coords.lat, decl, asrShadowAngle);

  const fajrMins = hoursToMinutes(solarNoon - fajrDelta);
  const dhuhrMins = hoursToMinutes(solarNoon + 2 / 60); // +2 min ihtiyat safety
  const asrMins = hoursToMinutes(solarNoon + asrDelta);
  const maghribMins = hoursToMinutes(solarNoon + sunsetDelta + 2 / 60);
  const ishaMins = hoursToMinutes(solarNoon + ishaDelta);

  return {
    fajr: formatMinutesTo24h(fajrMins),
    dhuhr: formatMinutesTo24h(dhuhrMins),
    asr: formatMinutesTo24h(asrMins),
    maghrib: formatMinutesTo24h(maghribMins),
    isha: formatMinutesTo24h(ishaMins),
    source: 'kerala_solar',
    locationName: coords.name
  };
}

/**
 * Fetch Kerala / Malappuram daily prayer timings from Aladhan API with localStorage cache,
 * falling back seamlessly to `calculateKeralaPrayerTimes` on any network/timeout failure.
 */
export async function fetchCachedKeralaPrayerTimes(dateStr, madrasa) {
  const coords = resolveMadrasaCoordinates(madrasa);
  const fallback = calculateKeralaPrayerTimes(dateStr, coords);
  const cacheKey = `${PRAYER_TIME_CACHE_PREFIX}${dateStr}_${coords.key}`;

  try {
    const cachedRaw = localStorage.getItem(cacheKey);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (parsed?.fajr && parsed?.dhuhr && parsed?.asr && parsed?.maghrib && parsed?.isha) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage access errors
  }

  try {
    const [y, m, d] = (dateStr || '').split('-');
    if (!y || !m || !d) return fallback;
    const aladhanDate = `${d}-${m}-${y}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://api.aladhan.com/v1/timings/${aladhanDate}?latitude=${coords.lat}&longitude=${coords.lng}&method=1&school=0`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return fallback;
    const json = await res.json();
    const t = json?.data?.timings;
    if (!t?.Fajr || !t?.Dhuhr || !t?.Asr || !t?.Maghrib || !t?.Isha) return fallback;

    const schedule = {
      fajr: t.Fajr.split(' ')[0],
      dhuhr: t.Dhuhr.split(' ')[0],
      asr: t.Asr.split(' ')[0],
      maghrib: t.Maghrib.split(' ')[0],
      isha: t.Isha.split(' ')[0],
      source: 'aladhan_api',
      locationName: coords.name
    };
    try {
      localStorage.setItem(cacheKey, JSON.stringify(schedule));
    } catch {
      // Ignore quota errors
    }
    return schedule;
  } catch {
    return fallback;
  }
}

export function formatLocalYMD(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Evaluate which daily prayers/waqts are unlocked vs locked for `targetDateStr` at `nowDate`.
 * - Past dates (< today): all 5 waqts unlocked so missed past logs remain editable.
 * - Future dates (> today): all 5 waqts locked.
 * - Today: unlocked once `now >= waqtStartTime`, stays open for the remainder of the day.
 */
export function evaluateWaqtAvailability(targetDateStr, schedule, nowDate = new Date()) {
  const todayYMD = formatLocalYMD(nowDate);
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
  const effectiveSchedule = schedule || calculateKeralaPrayerTimes(targetDateStr || todayYMD);

  const keys = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const result = {};

  keys.forEach((key) => {
    const time24 = effectiveSchedule[key];
    const startMinutes = parseTimeToMinutes(time24) ?? 0;
    const time12 = formatMinutesTo12h(startMinutes);

    let isUnlocked = false;
    if (!targetDateStr || targetDateStr < todayYMD) {
      isUnlocked = true;
    } else if (targetDateStr > todayYMD) {
      isUnlocked = false;
    } else {
      isUnlocked = nowMinutes >= startMinutes;
    }

    result[key] = {
      key,
      time24,
      time12,
      startMinutes,
      isUnlocked
    };
  });

  return result;
}
