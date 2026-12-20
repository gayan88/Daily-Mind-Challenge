// Penny, the Daily Mind Challenge cartoon presenter, drawn in SVG (no image files). This is browser
// code, injected as text into the pages the video makers render frame by frame:
//
//   penny(expr, mouthOpen 0..1, blink 0..1, pose, t, { desk })  ->  SVG markup in a 1080x1920 space
//
// expr: happy | puzzled | shock | aha | smug. pose: hold (tablet) | cheeks | wave | point.
// DEFS (gradients and filters) must be in the same <svg>. Also defines K, clamp, ease and lerp.
export const PENNY_JS = String.raw`
const K = '#1b1b1f', SKIN = '#FFE6D5', HAIR = '#4A2C1D', HAIR2 = '#6B4128';
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
const lerp = (a, b, x) => a + (b - a) * x;

const DEFS = '<defs>'
  + '<radialGradient id="skinG" cx="0.45" cy="0.38" r="0.7"><stop offset="0" stop-color="#FFEDE2"/><stop offset="0.7" stop-color="#FAD9C6"/><stop offset="1" stop-color="#F0C2A8"/></radialGradient>'
  + '<linearGradient id="hairG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6A4330"/><stop offset="0.55" stop-color="#4A2C1D"/><stop offset="1" stop-color="#341E13"/></linearGradient>'
  + '<radialGradient id="irisG" cx="0.5" cy="0.6" r="0.6"><stop offset="0" stop-color="#B07A45"/><stop offset="0.6" stop-color="#7A4A26"/><stop offset="1" stop-color="#4A2A14"/></radialGradient>'
  + '<linearGradient id="hoodG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6C63CC"/><stop offset="1" stop-color="#463DA3"/></linearGradient>'
  + '<radialGradient id="lightG" cx="0.2" cy="0.25" r="0.8"><stop offset="0" stop-color="#FFF6DC" stop-opacity=".55"/><stop offset="1" stop-color="#FFF6DC" stop-opacity="0"/></radialGradient>'
  + '<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>'
  + '<filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>'
  + '</defs>';

const LINE = '#B97A62', HAIRLINE = '#2A160C', HOODLINE = '#2F2A6B';
const EXPR = {
  happy:   { gx: 0, gy: 2, ir: 16, eyeS: 1, lid: 0, browL: 'M500 722 Q540 700 582 714', browR: 'M618 714 Q660 700 700 722', w: 36, smile: 1, open: 0, mx: 0 },
  puzzled: { gx: -9, gy: 10, ir: 16, eyeS: 0.96, lid: 6, browL: 'M500 706 Q540 678 582 698', browR: 'M618 724 Q660 714 702 718', w: 22, smile: -0.6, open: 0, mx: 12, extra: 'q' },
  shock:   { gx: 0, gy: 0, ir: 12, eyeS: 1.16, lid: 0, browL: 'M500 698 Q540 672 582 690', browR: 'M618 690 Q660 672 700 698', w: 26, smile: -0.4, open: 1.1, mx: 0, extra: 'sweat' },
  aha:     { gx: 0, gy: -1, ir: 16, eyeS: 1.06, lid: 0, browL: 'M500 706 Q540 682 582 698', browR: 'M618 698 Q660 682 700 706', w: 44, smile: 1.3, open: 0.5, mx: 0, extra: 'star' },
  smug:    { gx: 6, gy: 2, ir: 15, eyeS: 1, lid: 14, browL: 'M500 724 Q540 712 582 720', browR: 'M618 720 Q660 712 700 724', w: 34, smile: 0.9, open: 0, mx: 6 },
};

function penny(e, o, blink, pose, t, opts) {
  const desk = !opts || opts.desk !== false;
  const E = EXPR[e];
  const eye = (cx, id) => {
    const side = cx < 600 ? -1 : 1, cy = 768;
    const shape = 'M' + (cx - 36) + ' ' + cy + ' C' + (cx - 20) + ' ' + (cy - 26) + ' ' + (cx + 20) + ' ' + (cy - 26) + ' ' + (cx + 36) + ' ' + cy + ' C' + (cx + 20) + ' ' + (cy + 18) + ' ' + (cx - 20) + ' ' + (cy + 18) + ' ' + (cx - 36) + ' ' + cy + ' Z';
    const lidLine = (dy) => 'M' + (cx - 38) + ' ' + (cy + 1) + ' C' + (cx - 20) + ' ' + (cy - 28 + dy) + ' ' + (cx + 20) + ' ' + (cy - 28 + dy) + ' ' + (cx + 38) + ' ' + (cy - 1);
    const wing = 'M' + (cx + side * 37) + ' ' + cy + ' l' + side * 9 + ' -7';
    const crease = '<path d="M' + (cx - 30) + ' ' + (cy - 20) + ' C' + (cx - 12) + ' ' + (cy - 40) + ' ' + (cx + 14) + ' ' + (cy - 40) + ' ' + (cx + 32) + ' ' + (cy - 22) + '" fill="none" stroke="#D9A08A" stroke-width="2.5" stroke-linecap="round"/>';
    if (blink > 0.55) {
      return crease + '<path d="M' + (cx - 38) + ' ' + (cy + 1) + ' C' + (cx - 20) + ' ' + (cy + 10) + ' ' + (cx + 20) + ' ' + (cy + 10) + ' ' + (cx + 38) + ' ' + (cy - 1) + ' ' + wing + '" fill="none" stroke="' + HAIRLINE + '" stroke-width="5" stroke-linecap="round"/>';
    }
    const sy = (1 - blink * 0.8);
    return crease + '<g transform="translate(' + cx + ' ' + cy + ') scale(' + (E.eyeS * 1.14) + ' ' + (E.eyeS * 1.14 * sy) + ') translate(' + -cx + ' ' + -cy + ')">'
      + '<clipPath id="' + id + '"><path d="' + shape + '"/></clipPath>'
      + '<path d="' + shape + '" fill="#FFFDFB"/>'
      + '<g clip-path="url(#' + id + ')">'
      + '<circle cx="' + (cx + E.gx) + '" cy="' + (cy + 1 + E.gy) + '" r="' + E.ir + '" fill="url(#irisG)" stroke="#3A2010" stroke-width="1.5"/>'
      + '<circle cx="' + (cx + E.gx) + '" cy="' + (cy + 1 + E.gy) + '" r="' + E.ir * 0.45 + '" fill="#1A0E08"/>'
      + '<circle cx="' + (cx + E.gx + 5) + '" cy="' + (cy - 5 + E.gy) + '" r="4.5" fill="#fff"/><circle cx="' + (cx + E.gx - 5) + '" cy="' + (cy + 6 + E.gy) + '" r="2" fill="#fff" opacity=".8"/>'
      + '<path d="' + shape + '" fill="none" stroke="#000" stroke-opacity=".08" stroke-width="10"/>'
      + (E.lid ? '<rect x="' + (cx - 40) + '" y="' + (cy - 30) + '" width="80" height="' + (E.lid + 12) + '" fill="#F6CDB8"/>' : '')
      + '</g>'
      + '<path d="' + lidLine(E.lid * 1.4) + ' ' + wing + '" fill="none" stroke="' + HAIRLINE + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M' + (cx - 30) + ' ' + (cy + 10) + ' C' + (cx - 12) + ' ' + (cy + 19) + ' ' + (cx + 12) + ' ' + (cy + 19) + ' ' + (cx + 30) + ' ' + (cy + 9) + '" fill="none" stroke="#C98B74" stroke-width="2" stroke-linecap="round"/>'
      + '</g>';
  };
  // Lips: shaped upper and lower lip; the mouth opens with the voice and shows teeth.
  const op = Math.max(o, E.open);
  const y = 880, w = E.w + 6 * op, cxm = 600 + E.mx, sm = E.smile;
  const Lx = cxm - w, Rx = cxm + w, cy0 = y - sm * 7, mid = y + 2 + sm * 5;
  const gap = op > 0.06 ? 8 + 44 * op : 0, bot = mid + gap;
  let mouth = '';
  if (gap) {
    const cav = 'M' + Lx + ' ' + cy0 + ' Q' + cxm + ' ' + (mid - 2) + ' ' + Rx + ' ' + cy0 + ' Q' + cxm + ' ' + (bot + 6) + ' ' + Lx + ' ' + cy0 + ' Z';
    mouth += '<clipPath id="cav"><path d="' + cav + '"/></clipPath><path d="' + cav + '" fill="#5E1F2B"/>'
      + '<g clip-path="url(#cav)"><rect x="' + (cxm - w * 0.75) + '" y="' + (mid - 6) + '" width="' + (w * 1.5) + '" height="' + (6 + 10 * op) + '" rx="4" fill="#FFFFFF"/>'
      + '<ellipse cx="' + cxm + '" cy="' + (bot + 4) + '" rx="' + w * 0.6 + '" ry="' + (6 + 8 * op) + '" fill="#E27A8A"/></g>';
  }
  mouth += '<path d="M' + Lx + ' ' + cy0 + ' Q' + (cxm - w / 2) + ' ' + (y - 11) + ' ' + cxm + ' ' + (y - 6) + ' Q' + (cxm + w / 2) + ' ' + (y - 11) + ' ' + Rx + ' ' + cy0 + ' Q' + cxm + ' ' + mid + ' ' + Lx + ' ' + cy0 + ' Z" fill="#CF6676" stroke="#A84A5A" stroke-width="1.5" stroke-linejoin="round"/>'
    + '<path d="M' + (Lx + 2) + ' ' + (cy0 + 1) + ' Q' + cxm + ' ' + (bot + 16) + ' ' + (Rx - 2) + ' ' + (cy0 + 1) + ' Q' + cxm + ' ' + (bot + 2) + ' ' + (Lx + 2) + ' ' + (cy0 + 1) + ' Z" fill="#DF8090" stroke="#A84A5A" stroke-width="1.5" stroke-linejoin="round"/>'
    + '<ellipse cx="' + (cxm + 4) + '" cy="' + (bot + 9) + '" rx="' + w * 0.25 + '" ry="2.5" fill="#fff" opacity=".35"/>';
  // Arms and hands per pose.
  const hands = {
    hold: [[468, 1200], [732, 1182]],
    cheeks: [[476, 880], [724, 880]],
    wave: [[468, 1200], [800 + 28 * Math.sin(t * 9), 830]],
    point: [[468, 1200], [812 + 4 * Math.sin(t * 3), 860 + 4 * Math.sin(t * 2.3)]],
  }[pose || 'hold'];
  const arm = (sx, [hx, hy], dir) => 'M' + sx + ' 1085 Q' + (hx + dir * 40) + ' ' + ((1085 + hy) / 2 + 20) + ' ' + hx + ' ' + (hy + 18);
  const armsD = arm(455, hands[0], -1) + ' ' + arm(745, hands[1], 1);
  const sleeves = '<path d="' + armsD + '" fill="none" stroke="' + HOODLINE + '" stroke-width="62" stroke-linecap="round"/><path d="' + armsD + '" fill="none" stroke="#5A51BE" stroke-width="53" stroke-linecap="round"/>';
  const hand = ([x, y]) => '<ellipse cx="' + x + '" cy="' + y + '" rx="30" ry="27" fill="url(#skinG)" stroke="' + LINE + '" stroke-width="3"/><path d="M' + (x - 12) + ' ' + (y - 18) + ' q-6 14 0 26 M' + (x) + ' ' + (y - 22) + ' q-5 16 0 30 M' + (x + 12) + ' ' + (y - 18) + ' q-4 14 0 26" stroke="' + LINE + '" stroke-width="2" fill="none" opacity=".6"/>';
  let mini = '';
  for (let i = 0; i < 16; i++) mini += '<rect x="' + (500 + (i % 4) * 50) + '" y="' + (1118 + Math.floor(i / 4) * 32) + '" width="46" height="28" rx="3" fill="#fff"/>';
  const down = pose === 'cheeks';
  const tablet = '<g transform="rotate(' + (down ? 0 : -6) + ' 600 1150) translate(0 ' + (down ? 60 : 0) + ')"><rect x="470" y="1085" width="260" height="190" rx="22" fill="#2A2A33" stroke="#15151b" stroke-width="4"/><rect x="490" y="1105" width="220" height="150" rx="8" fill="#1D9E75"/>' + mini + '<path d="M495 1110 L560 1110 L500 1180 Z" fill="#fff" opacity=".12"/></g>';
  let extra = '';
  if (E.extra === 'q') extra = '<text x="330" y="620" font-size="120" font-weight="900" fill="#534AB7" font-family="Avenir Next, Arial">?</text>';
  if (E.extra === 'star') extra = '<g fill="#FFC22E" stroke="#C98A00" stroke-width="5" transform="translate(830 560) scale(' + (1 + 0.08 * Math.sin(t * 10)) + ')"><path d="M0 -60 l18 44 l46 6 l-34 30 l10 46 l-40 -24 l-40 24 l10 -46 l-34 -30 l46 -6 z"/></g><path d="M360 560 l40 30 M330 650 l50 5 M880 680 l50 -5" stroke="#FFC22E" stroke-width="12" stroke-linecap="round"/>';
  if (E.extra === 'sweat') extra = '<path d="M760 640 q16 30 0 46 q-16 -16 0 -46 z" fill="#A9D8F5" stroke="#5B9BC9" stroke-width="3"/>';
  const headBob = Math.sin(t * 2.2) * 3 + o * 4;
  const tilt = Math.sin(t * 1.6) * 1.8 + (e === 'puzzled' ? -4 : 0);
  const deskSvg = '<rect x="0" y="1180" width="1080" height="60" fill="#C79A62" stroke="#7A5A3A" stroke-width="4"/><rect x="0" y="1240" width="1080" height="260" fill="#A97B47" stroke="#7A5A3A" stroke-width="4"/>';
  const body = '<ellipse cx="600" cy="1270" rx="300" ry="40" fill="#000" opacity=".12" filter="url(#shadow)"/>'
    + '<g transform="translate(0 ' + headBob * 0.3 + ')"><path d="M430 740 C410 560 500 520 600 520 C700 520 790 560 770 740 C785 860 800 960 762 1050 C724 1062 694 1042 684 1012 L516 1012 C506 1042 476 1062 438 1050 C400 960 415 860 430 740 Z" fill="url(#hairG)" stroke="' + HAIRLINE + '" stroke-width="4"/></g>'
    + '<path d="M350 1270 C352 1092 440 1030 535 1012 L665 1012 C760 1030 848 1092 850 1270 Z" fill="url(#hoodG)" stroke="' + HOODLINE + '" stroke-width="5"/>'
    + '<path d="M498 1016 C520 1078 680 1078 702 1016 C680 992 520 992 498 1016 Z" fill="#3C3489" stroke="' + HOODLINE + '" stroke-width="4"/>'
    + '<path d="M560 900 L556 1012 Q600 1034 644 1012 L640 900 Z" fill="#F3C7AE" stroke="' + LINE + '" stroke-width="3"/>'
    + '<path d="M576 1040 L572 1124 M624 1040 L628 1124" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="572" cy="1128" r="6" fill="#ddd"/><circle cx="628" cy="1128" r="6" fill="#ddd"/>'
    + '<g transform="translate(0 ' + headBob + ') rotate(' + tilt + ' 600 990)">'
    + '<g transform="rotate(-28 600 500)"><rect x="480" y="490" width="240" height="20" rx="4" fill="#FFC22E" stroke="#B98600" stroke-width="3"/><rect x="480" y="490" width="28" height="20" fill="#F08A9A" stroke="#B98600" stroke-width="3"/><path d="M720 490 L752 500 L720 510 Z" fill="#F4D7B0" stroke="#B98600" stroke-width="3"/><path d="M744 497 L752 500 L744 503 Z" fill="#333"/></g>'
    + '<circle cx="600" cy="505" r="64" fill="url(#hairG)" stroke="' + HAIRLINE + '" stroke-width="4"/>'
    + '<path d="M556 486 Q600 460 640 492 M552 520 Q598 496 646 522 M566 548 Q604 532 636 550" stroke="#7A4E33" stroke-width="4" fill="none" stroke-linecap="round"/>'
    + '<ellipse cx="452" cy="772" rx="20" ry="34" fill="url(#skinG)" stroke="' + LINE + '" stroke-width="3"/><ellipse cx="748" cy="772" rx="20" ry="34" fill="url(#skinG)" stroke="' + LINE + '" stroke-width="3"/>'
    + '<circle cx="454" cy="814" r="13" fill="none" stroke="#E0A63A" stroke-width="5"/><circle cx="746" cy="814" r="13" fill="none" stroke="#E0A63A" stroke-width="5"/>'
    + '<path d="M448 735 C446 600 520 560 600 560 C680 560 754 600 752 735 C750 840 700 925 600 948 C500 925 450 840 448 735 Z" fill="url(#skinG)" stroke="' + LINE + '" stroke-width="4"/>'
    + '<ellipse cx="515" cy="845" rx="34" ry="17" fill="#F590A0" opacity=".42" filter="url(#soft)"/><ellipse cx="685" cy="845" rx="34" ry="17" fill="#F590A0" opacity=".42" filter="url(#soft)"/>'
    + eye(545, 'eL') + eye(655, 'eR')
    + '<path d="' + E.browL + ' M' + E.browR.slice(1) + '" fill="none" stroke="#3B2314" stroke-width="9" stroke-linecap="round"/>'
    + '<path d="M604 792 C603 808 598 820 593 828" fill="none" stroke="#D49C84" stroke-width="4" stroke-linecap="round"/><path d="M586 834 Q600 842 616 832" fill="none" stroke="#C4866E" stroke-width="4" stroke-linecap="round"/>'
    + mouth
    // Fringe last, over the forehead, with lighter strands.
    + '<path d="M446 742 C430 606 520 566 600 568 C690 568 770 612 754 742 C738 680 704 648 658 636 C612 690 528 694 474 700 C460 712 452 726 446 742 Z" fill="url(#hairG)" stroke="' + HAIRLINE + '" stroke-width="4" stroke-linejoin="round"/>'
    + '<path d="M480 690 C520 650 580 630 640 626 M660 640 C700 650 730 680 744 712 M500 640 C560 600 640 596 700 612" stroke="#7A4E33" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
    + '<path d="M452 742 C444 820 452 900 476 960" stroke="url(#hairG)" stroke-width="16" fill="none" stroke-linecap="round"/>'
    + extra + '</g>'
  ;
  const finger = pose === 'point' ? '<path d="M' + (hands[1][0] + 8) + ' ' + (hands[1][1] - 18) + ' L' + (hands[1][0] + 30) + ' ' + (hands[1][1] - 70) + '" stroke="' + LINE + '" stroke-width="27" stroke-linecap="round"/><path d="M' + (hands[1][0] + 8) + ' ' + (hands[1][1] - 18) + ' L' + (hands[1][0] + 30) + ' ' + (hands[1][1] - 70) + '" stroke="#FBDCCB" stroke-width="20" stroke-linecap="round"/>' : '';
  return body + (desk ? deskSvg : '') + tablet + sleeves + finger + hand(hands[0]) + hand(hands[1]);
}
`;
