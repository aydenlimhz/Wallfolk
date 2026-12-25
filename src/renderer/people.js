import { hash, pick, sprite, darker, lighter } from './pixels.js';

const INK = '#2a2036';
const SKIN = ['#ffdcb8', '#f3c39a', '#d99e6e', '#b0764a', '#80523a', '#fbd0b0'];
const HAIR = ['#2e2430', '#553326', '#8c5230', '#d99a3e', '#c4502f', '#6b6f86', '#e8d3a0', '#3d4f8f', '#a8486f'];
const SHIRT = ['#e0603f', '#3f8fd0', '#46a86b', '#e8b23c', '#8d63c7', '#e07aa2', '#3cb0ac', '#f0ead8', '#5b647f', '#cf8246'];
const TROUSERS = ['#3b4468', '#4b3a48', '#5a5f72', '#37505c', '#6d5140'];
const STYLES = ['short', 'long', 'bun', 'spiky', 'bob', 'beanie', 'curly'];
const EXTRAS = ['none', 'none', 'glasses', 'headphones', 'none', 'beard'];

export function lookOf(id, festive) {
  const h = hash(id);
  const shirt = pick(SHIRT, h >>> 9);
  return {
    key: `${h}${festive ? 'f' : ''}`,
    skin: pick(SKIN, h),
    hair: pick(HAIR, h >>> 3),
    shirt,
    trousers: pick(TROUSERS, h >>> 6),
    style: pick(STYLES, h >>> 13),
    extra: pick(EXTRAS, h >>> 17),
    santa: festive && h % 3 !== 0,
  };
}

function head(r, look, dir, y) {
  const { skin, hair, style, extra } = look;
  const shade = darker(skin, 0.16);
  const shine = lighter(hair, 0.18);
  if (dir === 'up') {
    r(4, y + 2, 10, 9, hair);
    r(5, y + 1, 8, 1, hair);
    r(6, y + 3, 4, 1, shine);
    r(6, y + 10, 6, 1, style === 'long' ? hair : shade);
    if (style === 'long') r(4, y + 10, 10, 4, hair);
  } else if (dir === 'side') {
    r(5, y + 3, 9, 8, skin);
    r(5, y + 10, 8, 1, shade);
    r(4, y + 1, 9, 3, hair);
    r(4, y + 2, 4, style === 'long' ? 11 : 7, hair);
    r(12, y + 3, 1, 1, hair);
    r(6, y + 2, 4, 1, shine);
    r(8, y + 7, 1, 2, shade);
    r(12, y + 6, 1, 2, INK);
    if (extra === 'beard') r(9, y + 9, 5, 2, hair);
  } else {
    r(4, y + 3, 10, 7, skin);
    r(5, y + 10, 8, 1, shade);
    r(4, y + 1, 10, 3, hair);
    r(5, y, 8, 1, hair);
    r(4, y + 4, 1, 3, hair);
    r(13, y + 4, 1, 3, hair);
    r(6, y + 1, 4, 1, shine);
    if (style === 'short') r(9, y + 4, 4, 1, hair);
    if (style === 'spiky') for (const x of [4, 7, 10, 12]) r(x, y - 1, 1, 2, hair);
    if (style === 'long') { r(3, y + 3, 2, 10, hair); r(13, y + 3, 2, 10, hair); }
    if (style === 'bob') { r(3, y + 3, 2, 6, hair); r(13, y + 3, 2, 6, hair); r(5, y + 4, 8, 1, hair); }
    if (style === 'curly') { r(3, y + 1, 2, 5, hair); r(13, y + 1, 2, 5, hair); r(5, y - 1, 3, 1, hair); r(10, y - 1, 2, 1, hair); }
    r(6, y + 6, 1, 2, INK);
    r(11, y + 6, 1, 2, INK);
    r(5, y + 8, 1, 1, '#f0907a');
    r(12, y + 8, 1, 1, '#f0907a');
    r(8, y + 9, 2, 1, darker(skin, 0.4));
    if (extra === 'beard') { r(5, y + 9, 8, 2, hair); r(8, y + 9, 2, 1, '#c9705f'); }
    if (extra === 'glasses') { r(5, y + 5, 3, 1, INK); r(10, y + 5, 3, 1, INK); r(8, y + 6, 2, 1, INK); r(5, y + 8, 3, 1, INK); r(10, y + 8, 3, 1, INK); }
  }
  if (style === 'bun') { r(7, y - 2, 4, 2, hair); r(8, y - 3, 2, 1, hair); }
  if (look.santa) {
    r(4, y + 1, 10, 2, '#fff5ea');
    r(5, y - 1, 8, 2, '#d23b3b');
    r(7, y - 3, 6, 2, '#d23b3b');
    r(12, y - 2, 2, 3, '#b52d35');
    r(13, y, 2, 2, '#fff5ea');
  } else if (style === 'beanie') {
    r(4, y - 1, 10, 4, look.shirt);
    r(4, y + 2, 10, 1, darker(look.shirt));
    r(8, y - 2, 2, 1, lighter(look.shirt));
  }
  if (extra === 'headphones') {
    r(5, y - 1, 8, 1, INK);
    if (dir !== 'side') { r(3, y + 4, 2, 4, '#e2594f'); r(13, y + 4, 2, 4, '#e2594f'); } else r(7, y + 4, 3, 4, '#e2594f');
  }
}

/**
 * One 18x30 frame. Feet stand on the bottom edge.
 * pose: 'down' | 'up' | 'side' (walking, step 0-3) | 'sit' | 'raise' | 'stretch'
 */
export function person(look, pose, step = 0) {
  return sprite(`person:${look.key}:${pose}:${step}`, 18, 30, (r) => {
    const { shirt, trousers, skin } = look;
    const cuff = darker(shirt, 0.22);
    const walking = pose === 'down' || pose === 'up' || pose === 'side';
    const lift = walking && step % 2 === 1 ? -1 : 0;
    const top = 5 + lift;
    const waist = top + 11;

    if (pose === 'side') {
      const swing = [0, 2, 0, -2][step];
      r(7 - swing, 24, 3, 4, darker(trousers));
      r(7 - swing, 27, 4, 2, INK);
      r(8 + swing, 24, 3, 4, trousers);
      r(8 + swing, 27, 4, 2, INK);
      r(6, waist, 7, 8, shirt);
      r(6, waist + 6, 7, 2, cuff);
      r(8 - swing, waist + 1, 3, 5, cuff);
      r(8 - swing, waist + 6, 2, 2, skin);
      head(r, look, 'side', top);
      return;
    }

    const left = step === 1 ? 1 : 0;
    const right = step === 3 ? 1 : 0;
    r(6, 23, 3, 5 - left, trousers);
    r(10, 23, 3, 5 - right, trousers);
    r(5, 27 - left, 4, 2, INK);
    r(10, 27 - right, 4, 2, INK);
    r(5, waist, 8, 8, shirt);
    r(5, waist + 6, 8, 2, cuff);
    if (pose !== 'up') r(8, waist, 2, 1, skin);

    const up = pose === 'raise' || pose === 'stretch';
    if (pose === 'stretch') {
      r(2, top + 2 + (step % 2), 2, 10, shirt);
      r(2, top + (step % 2), 2, 2, skin);
    } else {
      r(3, waist + 1, 2, 5 + right, cuff);
      r(3, waist + 6 + right, 2, 2, skin);
    }
    if (up) {
      r(14, top + 1 + (step % 2), 2, 11, shirt);
      r(14, top - 2 + (step % 2), 2, 3, skin);
    } else {
      r(13, waist + 1, 2, 5 + left, cuff);
      r(13, waist + 6 + left, 2, 2, skin);
    }
    head(r, look, pose === 'up' ? 'up' : 'down', top);
  }, INK);
}

/** The office cat. pose: 'walk' (step 0-3) | 'sit' | 'sleep' */
export function cat(pose, step = 0) {
  return sprite(`cat:${pose}:${step}`, 20, 15, (r) => {
    const fur = '#e39a4e', dark = '#b96f34', cream = '#fbe6c6';
    if (pose === 'sleep') {
      r(4, 8, 12, 5, fur); r(5, 7, 9, 1, fur); r(8, 7, 2, 2, dark); r(12, 7, 1, 2, dark);
      r(2, 8, 5, 5, fur); r(2, 7, 1, 1, fur); r(5, 7, 1, 1, fur); r(3, 11, 2, 1, INK);
      r(6, 12, 9, 1, cream); if (step % 2) r(6, 6, 7, 1, fur);
      return;
    }
    if (pose === 'sit') {
      r(6, 6, 6, 8, fur); r(7, 10, 3, 4, cream); r(5, 1, 7, 6, fur); r(5, 0, 2, 1, fur); r(10, 0, 2, 1, fur);
      r(6, 3, 1, 2, INK); r(10, 3, 1, 2, INK); r(8, 5, 1, 1, '#e8776f'); r(8, 1, 1, 1, dark);
      r(12, 12, 4, 2, fur); r(15, step % 2 ? 9 : 10, 2, 3, dark);
      return;
    }
    r(5, 6, 9, 5, fur); r(7, 6, 1, 3, dark); r(10, 6, 1, 3, dark); r(6, 10, 7, 1, cream);
    r(13, 3, 5, 5, fur); r(13, 2, 1, 1, fur); r(17, 2, 1, 1, fur); r(16, 5, 1, 1, INK);
    r(3, step % 2 ? 2 : 3, 2, 5, fur); r(3, step % 2 ? 1 : 2, 1, 1, dark);
    const s = [0, 1, 0, -1][step];
    r(6 + s, 11, 1, 3, dark); r(8 - s, 11, 1, 3, fur); r(11 + s, 11, 1, 3, dark); r(13 - s, 11, 1, 3, fur);
  }, INK);
}
