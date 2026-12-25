import { clamp, mix, random } from './pixels.js';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

const SOUTH = /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Fiji|Tongatapu|Noumea|Port_Moresby)|^America\/(Sao_Paulo|Argentina|Buenos_Aires|Santiago|Montevideo|Asuncion|La_Paz|Lima|Bahia|Cuiaba|Campo_Grande|Punta_Arenas)|^Africa\/(Johannesburg|Harare|Maputo|Windhoek|Gaborone|Lusaka|Maseru|Mbabane)|^Indian\/(Mauritius|Reunion|Antananarivo)/;

export function seasonOf(date, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const northern = Math.floor(((date.getMonth() + 10) % 12) / 3); // Mar-May = spring
  return SEASONS[(northern + (SOUTH.test(zone || '') ? 2 : 0)) % 4];
}

// Hours of [sunrise, sunset]. No location is ever asked for, so these are typical values.
const SUN = { spring: [6.3, 18.9], summer: [5.6, 20.2], autumn: [6.6, 18.2], winter: [7.3, 17.2] };

const NIGHT = { top: '#0d1233', low: '#2b2f63', light: '#46508f', stars: 1 };
const DAWN = { top: '#5d6fb5', low: '#ffb58a', light: '#c9b3c4', stars: 0.25 };
const DAY = { top: '#4fa3e3', low: '#bfe6f5', light: '#ffffff', stars: 0 };
const SUNSET = { top: '#6a5aa8', low: '#ff8f5a', light: '#e8b59a', stars: 0 };
const DUSK = { top: '#27265e', low: '#a0527f', light: '#7c6aa6', stars: 0.5 };

function blend(a, b, t) {
  return { top: mix(a.top, b.top, t), low: mix(a.low, b.low, t), light: mix(a.light, b.light, t), stars: a.stars + (b.stars - a.stars) * t };
}

/** Everything the scene needs to know about the world outside, for one moment. */
export function climate(date, forcedSeason) {
  const season = SEASONS.includes(forcedSeason) ? forcedSeason : seasonOf(date);
  const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  const [rise, set] = SUN[season];
  const keys = [
    [-1, NIGHT], [rise - 1.2, NIGHT], [rise, DAWN], [rise + 1.4, DAY],
    [set - 1.8, DAY], [set - 0.2, SUNSET], [set + 0.8, DUSK], [set + 2, NIGHT], [25, NIGHT],
  ];
  const i = keys.findIndex(([h]) => h > hour);
  const [h0, a] = keys[i - 1];
  const [h1, b] = keys[i];
  const sky = blend(a, b, (hour - h0) / (h1 - h0));

  // Weather changes every three hours and is the same on every screen.
  const spell = Math.floor(date.getTime() / 10_800_000);
  const roll = random(spell * 7919)();
  const falling = { spring: 'petals', summer: 'rain', autumn: 'leaves', winter: 'snow' }[season];
  const odds = { spring: 0.6, summer: 0.25, autumn: 0.65, winter: 0.75 }[season];
  const weather = roll < odds ? falling : season === 'autumn' && roll > 0.85 ? 'rain' : 'clear';
  const darkness = (light) => clamp(1 - (parseInt(light.slice(1, 3), 16) - 70) / 150, 0, 1);
  if (weather === 'rain') { // greys the day, leaves the night alone
    const grey = { top: '#5d6a80', low: '#8d9bab', light: '#a9b2c9', stars: 0 };
    Object.assign(sky, blend(sky, grey, 0.5 * (1 - darkness(sky.light))));
  }

  const month = date.getMonth(), day = date.getDate();
  return {
    season, hour, sky, weather,
    daylight: clamp(Math.min(hour - rise, set - hour) + 0.6, 0, 1),
    dark: darkness(sky.light),
    sunPath: (hour - rise) / (set - rise),
    moonPath: hour > set ? (hour - set) / (24 - set + rise) : (hour + 24 - set) / (24 - set + rise),
    festive: month === 11 && day >= 1,
    spooky: month === 9 && day >= 18,
    heating: season === 'winter',
  };
}
