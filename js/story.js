/* ── The story ────────────────────────────────────────────────────────
   The shop coffee machine is dead and a new one takes eight signatures. That is
   the whole reason you are fighting your way up the building.

   Words and rooms only; index.html draws the people. A panel is
     { set, who, mood, say }      somebody talking (`who` is a ROSTER id or 'you')
     { set, note }                narration
     { form: n }                  the form, with n signatures on it
   `with` puts somebody in the room who isn't the one talking.

   These are real people. Keep every line something they'd laugh at.
   ───────────────────────────────────────────────────────────────────── */
export const OPENING = [
  { set: 'dock', prop: 'dead', note: '4:55 A.M. LOAD-IN. The shop coffee machine makes a noise. Then it stops making any noise at all.' },
  { set: 'dock', prop: 'dead', who: 'you', say: 'Nobody panic. I will fill out a form.' },
  { form: 0, note: 'One coffee machine. Eight signatures. And around here, you earn a signature in the ring.' },
];

export const FIGHTS = {
  robertson: {
    before: [{ set: 'grid', who: 'robertson', say: 'Coffee? At this hour? I only just got the lights down.' }, { set: 'grid', with: 'robertson', who: 'you', say: 'I just need a signature.' }, { set: 'grid', who: 'robertson', say: 'Fine. But go easy. I bruise.' }],
    after: [{ set: 'grid', who: 'robertson', mood: 'stun', say: 'Signed. Did somebody kill the lights, or is that just me?' }, { set: 'grid', who: 'robertson', say: 'Now you need a production manager. All of them, actually.' }],
    taunt: 'I honestly did not see that coming either.',
  },
  wooten: {
    before: [{ set: 'office', who: 'wooten', say: 'Call time was five. It is 5:01.' }, { set: 'office', who: 'wooten', say: 'So first we box, and then we talk about your form.' }],
    after: [{ set: 'office', who: 'wooten', mood: 'stun', say: 'Good. You watched before you moved. Signed.' }, { set: 'office', who: 'wooten', say: 'Pete has the next line, if you can find a gap in the calendar.' }],
    taunt: 'Same time tomorrow. Do not be late.',
  },
  mckiernan: {
    before: [{ set: 'office', who: 'mckiernan', say: 'I can give you ten minutes. I have also given somebody else the same ten minutes.' }, { set: 'office', with: 'mckiernan', who: 'you', say: 'Then we had better be quick.' }],
    after: [{ set: 'office', who: 'mckiernan', mood: 'stun', say: 'I signed it twice, to be safe.' }, { set: 'office', who: 'mckiernan', say: 'Try Casey. On the road until the road is done.' }],
    taunt: 'I have another one of these at two. And at two.',
  },
  faircloth: {
    before: [{ set: 'truck', who: 'faircloth', say: 'Fourteen hours on gas station coffee. You have my full attention.' }, { set: 'truck', who: 'faircloth', say: 'You still have to get past me.' }],
    after: [{ set: 'truck', who: 'faircloth', mood: 'stun', say: 'Signed. The first cup is mine.' }, { set: 'truck', who: 'faircloth', say: 'Weston will not buy anything we might already own, so good luck.' }],
    taunt: 'Long way back to the shop from here.',
  },
  smith: {
    before: [{ set: 'warehouse', who: 'smith', say: 'A coffee machine? We might have one. We have one of everything. The trick is finding it.' }, { set: 'warehouse', with: 'smith', who: 'you', say: 'What is in that case?' }, { set: 'warehouse', who: 'smith', say: 'Misc. Gloves up.' }],
    after: [{ set: 'warehouse', who: 'smith', mood: 'stun', say: 'All right, signed. I will keep looking, though.' }, { form: 5, note: 'That is everybody downstairs. The rest of the lines are upstairs.' }],
    taunt: 'Lift with your legs next time.',
  },
  nissen: {
    before: [{ set: 'servers', who: 'nissen', say: 'Did you put in a ticket?' }, { set: 'servers', with: 'nissen', who: 'you', say: 'I put in a form.' }, { set: 'servers', who: 'nissen', say: 'Then we do this the old way.' }],
    after: [{ set: 'servers', who: 'nissen', mood: 'stun', say: 'Approved. The new one will need two-factor authentication.' }, { set: 'servers', who: 'nissen', say: 'That was a joke. Mostly.' }],
    taunt: 'Have you tried getting up and lying down again?',
  },
  morton: {
    before: [{ set: 'floor', who: 'morton', say: 'I like it. I do. But I have eleven trucks moving and I do not stop for forms.' }, { set: 'floor', with: 'morton', who: 'you', say: 'Then I will have to stop you.' }],
    after: [{ set: 'floor', who: 'morton', mood: 'stun', say: 'Okay. Consider me stopped. Signed.' }, { set: 'floor', who: 'morton', say: 'One line left. It is the office at the end.' }],
    taunt: 'Trucks are still rolling. Walk it off.',
  },
  koan: {
    before: [{ set: 'corner', who: 'koan', say: 'Seven signatures. Nobody gets seven signatures.' }, { set: 'corner', who: 'koan', say: 'Let us see if you are worth the eighth.' }],
    after: [{ set: 'corner', who: 'koan', mood: 'stun', say: 'Signed. That is a lot of effort for a cup of coffee.' }, { form: 8, note: 'Eight out of eight.' }, { set: 'corner', who: 'koan', say: 'You know you could have just asked me, right?' }],
    taunt: 'Good energy. Come back when it is good boxing.',
  },
};

export const ENDING = [
  { set: 'warehouse', prop: 'found', who: 'smith', say: 'FOUND IT! It was in the case marked misc.' },
  { set: 'warehouse', prop: 'found', with: 'smith', note: 'It had been there since the last time somebody filled out the form.' },
  { set: 'dock', prop: 'brew', all: true, note: '4:55 A.M. LOAD-IN. The coffee is hot, and everybody is speaking to each other.' },
  { set: 'dock', prop: 'brew', all: true, who: 'robertson', say: 'We are out of filters.' },
  { form: 0, note: 'THE END. (Eight signatures, please.)' },
];

/* ── the rooms ── 210 by 107, in the same fat pixels as everything else. `r` is
   a rectangle: x, y, width, height, colour. */
const floor = (r, a, b) => { r(0, 78, 210, 29, a); for (let y = 80; y < 107; y += 5) r(0, y, 210, 1, b); };
const maker = (r, x, y, on) => { r(x, y, 18, 24, '#14171F'); r(x + 1, y + 1, 16, 6, '#3B404C'); r(x + 3, y + 3, 3, 2, on ? '#8BC542' : '#FF4D3D'); r(x + 3, y + 9, 12, 11, '#20242B'); r(x + 5, y + 11, 8, 8, on ? '#5A3420' : '#39414E'); r(x + 5, y + 11, 8, 1, '#9AA3B2'); r(x - 1, y + 22, 20, 2, '#59616F'); };
const crate = (r, x, y, w, h, c) => { r(x, y, w, h, c); r(x, y, w, 1, '#9AA3B2'); r(x, y + h - 1, w, 1, '#14171F'); r(x, y, 1, h, '#7C889C'); r(x + w - 1, y, 1, h, '#14171F'); r(x + (w >> 1) - 2, y + (h >> 1) - 1, 4, 3, '#9AA3B2'); };
export const SETS = {
  dock: { signs: [['DOOR 4', 292, 38, '#E8E337']], draw(r, prop) {
    r(0, 0, 210, 78, '#1B2030'); for (let y = 6; y < 78; y += 8) r(0, y, 210, 1, '#232A3D');
    r(112, 24, 70, 54, '#0A0C18'); r(112, 24, 70, 2, '#4B5568'); for (let i = 0; i < 9; i++) r(116 + (i * 37) % 62, 28 + (i * 13) % 20, 1, 1, '#C3D2EA'); r(166, 30, 6, 6, '#F4F1EA'); r(164, 29, 5, 5, '#0A0C18');
    r(112, 74, 70, 4, '#E8E337'); for (let x = 112; x < 182; x += 8) r(x, 74, 4, 4, '#14171F');
    floor(r, '#2A3140', '#343D50'); r(14, 56, 52, 4, '#8A6A42'); r(16, 60, 3, 24, '#5C4428'); r(61, 60, 3, 24, '#5C4428');
    maker(r, 30, 32, prop === 'brew'); if (prop === 'dead') { r(36, 24, 3, 3, '#59616F'); r(39, 19, 4, 3, '#4B5568'); r(35, 14, 3, 3, '#3B404C'); }
    if (prop === 'brew') { r(35, 26, 1, 4, '#C3D2EA'); r(39, 23, 1, 5, '#C3D2EA'); r(43, 26, 1, 4, '#C3D2EA'); }
    r(52, 51, 4, 5, '#F4F1EA'); r(57, 51, 4, 5, '#8BC542');
  } },
  grid: { signs: [], draw(r) {
    r(0, 0, 210, 78, '#0C0A1C'); r(0, 14, 210, 2, '#7C889C'); r(0, 22, 210, 2, '#4B5568'); for (let x = 0; x < 210; x += 8) { r(x, 16, 1, 6, '#4B5568'); r(x + 3, 18, 1, 3, '#4B5568'); }
    ['#4FD1E0', '#7B4BD1', '#4FD1E0', '#E8E337', '#4FD1E0'].forEach((c, i) => { const x = 22 + i * 40; r(x, 24, 9, 9, '#2A3140'); r(x + 2, 33, 5, 2, c); for (let y = 0; y < 42; y += 2) r(x - (y >> 2), 36 + y, 9 + (y >> 1), 1, i % 2 ? '#1C1838' : '#16283C'); });
    floor(r, '#151326', '#1D1A33'); crate(r, 12, 62, 44, 24, '#2A3140');
  } },
  office: { signs: [['MON  TUE  WED  THU  FRI', 118, 28, '#7C889C']], draw(r) {
    r(0, 0, 210, 78, '#3A4258'); r(0, 70, 210, 8, '#2B3246'); r(14, 8, 92, 46, '#F4F1EA'); r(14, 8, 92, 8, '#1C2029');
    const c = ['#C9A227', '#1F6FEB', '#3FBF8F', '#E0552F', '#7B4BD1']; for (let i = 0; i < 26; i++) { const x = 17 + (i % 5) * 18, y = 19 + ((i * 7) % 6) * 5; r(x, y, 15, 3, c[(i * 3) % 5]); }
    for (let i = 1; i < 5; i++) r(14 + i * 18, 16, 1, 38, '#C3C8D2');
    r(140, 8, 48, 36, '#8FC3EA'); r(140, 8, 48, 2, '#F4F1EA'); r(163, 8, 2, 36, '#F4F1EA'); r(140, 30, 48, 14, '#6B8F5A'); floor(r, '#4A3F3A', '#554944'); r(10, 74, 70, 5, '#8A6A42'); r(14, 79, 62, 18, '#6B4F30');
  } },
  truck: { signs: [['NEXT GAS 112 MILES', 112, 52, '#F4F1EA']], draw(r) {
    r(0, 0, 210, 60, '#24305C'); r(0, 34, 210, 12, '#6B4A78'); r(0, 46, 210, 14, '#D07A54'); r(150, 40, 16, 16, '#F7C948');
    r(0, 58, 210, 20, '#3A4A32'); r(20, 18, 72, 14, '#23806A'); r(20, 18, 72, 1, '#F4F1EA'); r(20, 31, 72, 1, '#F4F1EA'); r(34, 32, 2, 28, '#7C889C'); r(76, 32, 2, 28, '#7C889C');
    r(112, 28, 98, 46, '#EFE9DE'); r(112, 28, 98, 2, '#FFFFFF'); r(112, 60, 98, 4, '#8BC542'); r(112, 74, 98, 4, '#14171F'); r(126, 72, 16, 14, '#14171F'); r(131, 76, 6, 6, '#7C889C'); r(176, 72, 16, 14, '#14171F'); r(181, 76, 6, 6, '#7C889C');
    r(0, 84, 210, 23, '#2B2F38'); for (let x = 4; x < 210; x += 34) r(x, 94, 18, 2, '#E8E337');
  } },
  warehouse: { signs: [['MISC', 72, 154, '#E8E337']], draw(r, prop) {
    r(0, 0, 210, 78, '#20242F'); for (const y of [20, 44, 68]) { r(0, y, 210, 3, '#E0552F'); }
    for (let x = 0; x < 210; x += 52) r(x, 0, 3, 78, '#B24524'); const c = ['#3B404C', '#59616F', '#2A3140', '#6B4F30', '#1F4E8C'];
    for (let i = 0; i < 18; i++) { const row = i % 3, x = 6 + ((i / 3) | 0) * 35, h = 9 + (i * 5) % 7; crate(r, x, 20 + row * 24 - h, 14 + (i * 3) % 12, h, c[(i * 2) % 5]); }
    floor(r, '#39404E', '#434B5B');
    if (prop === 'found') { r(16, 62, 40, 6, '#14171F'); maker(r, 27, 42, true); for (const [x, y] of [[18, 48], [54, 44], [22, 36], [50, 56]]) { r(x, y - 1, 1, 3, '#FFE94A'); r(x - 1, y, 3, 1, '#FFE94A'); } }
    r(14, 64, 44, 20, '#3B404C'); r(14, 64, 44, 1, '#9AA3B2'); r(14, 64, 1, 20, '#7C889C'); r(57, 64, 1, 20, '#14171F'); r(14, 83, 44, 1, '#14171F');
  } },
  servers: { signs: [], draw(r) {
    r(0, 0, 210, 78, '#10131F'); for (let i = 0; i < 6; i++) { const x = 6 + i * 34; r(x, 8, 28, 70, '#1C2130'); r(x, 8, 28, 1, '#4B5568'); for (let y = 12; y < 74; y += 6) { r(x + 2, y, 24, 4, '#2A3140'); r(x + 4, y + 1, 2, 1, (y + i) % 4 ? '#8BC542' : '#FF4D3D'); r(x + 8, y + 1, 1, 1, '#4FD1E0'); if ((y * 3 + i) % 5 < 2) r(x + 12, y + 1, 10, 1, '#7B4BD1'); } }
    floor(r, '#1A1E2C', '#242A3C'); r(20, 80, 3, 27, '#1F6FEB'); r(26, 80, 2, 27, '#E8E337'); r(31, 80, 2, 27, '#3FBF8F');
  } },
  floor: { signs: [], draw(r) {
    r(0, 0, 210, 78, '#0E0C1A'); r(0, 8, 210, 2, '#7C889C'); r(0, 15, 210, 1, '#4B5568'); for (let x = 0; x < 210; x += 7) r(x, 10, 1, 5, '#4B5568');
    r(36, 22, 86, 40, '#14171F'); r(38, 24, 82, 36, '#23436E'); r(38, 46, 82, 14, '#2F5B46'); for (let i = 0; i < 8; i++) r(46 + i * 9, 32 + (i * 5) % 9, 6, 2, i % 3 ? '#8BC542' : '#E8E337');
    r(20, 66, 170, 12, '#1C2029'); r(20, 66, 170, 1, '#59616F'); for (const x of [14, 128]) { r(x, 20, 10, 6, '#2A3140'); r(x, 27, 10, 6, '#2A3140'); r(x + 1, 34, 10, 6, '#2A3140'); r(x + 2, 41, 10, 6, '#2A3140'); }
    floor(r, '#1E2230', '#282D3E'); crate(r, 150, 74, 26, 20, '#2A3140'); crate(r, 178, 70, 30, 24, '#3B404C'); crate(r, 6, 78, 30, 18, '#3B404C');
  } },
  corner: { signs: [], draw(r) {
    r(0, 0, 210, 78, '#4A3A34'); r(18, 6, 116, 54, '#1B2450'); r(18, 34, 116, 26, '#C96A4A'); r(18, 28, 116, 8, '#6B4A78');
    [[24, 30], [36, 20], [50, 34], [62, 14], [74, 28], [88, 24], [102, 36], [114, 26]].forEach(([x, h], i) => { r(x, 60 - h, 11, h, i % 2 ? '#141A34' : '#1C2444'); for (let y = 62 - h; y < 58; y += 4) r(x + 2 + (y * i) % 6, y, 2, 1, '#F7C948'); });
    r(18, 6, 116, 2, '#8A6A42'); r(18, 60, 116, 2, '#8A6A42'); r(75, 6, 2, 54, '#8A6A42'); r(150, 14, 44, 30, '#D4AF37'); r(152, 16, 40, 26, '#14171F'); r(158, 22, 28, 2, '#8BC542'); r(162, 28, 20, 2, '#8BC542'); r(166, 34, 12, 2, '#8BC542');
    floor(r, '#5C2B2B', '#6B3434'); r(6, 74, 84, 5, '#7A5230'); r(10, 79, 76, 22, '#5C3C22'); r(20, 70, 12, 4, '#F4F1EA');
  } },
};
