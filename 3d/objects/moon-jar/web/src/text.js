// 화면의 글을 고른다. 글은 locales에 있다
// 방의 빛: 시각, 창, 등잔에 따라
export function LIT(h, open, i) {
  if (i.lamp > .5) return '등잔';
  if (h > 5.7 && h < 9.4) return open > .5 ? '아침 햇살' : '아침 창호지';
  if (h >= 9.4 && h <= 16.5) return open > .5 ? '한낮' : '창호지';
  if (h > 16.5 && h <= 18.3) return '해 질 녘';
  if (h > 18.3 && h < 20.95) return open > .5 ? '달밤' : '달밤의 창호지';
  return '밤';
}
// 달의 이름. p: 0 그믐, .5 보름
export function PHASE(p) { const day = Math.min(30, Math.floor(p * 29.53) + 1), n = p < .035 || p > .965 ? '그믐' : p < .20 ? '초승달' : p < .30 ? '상현달' : p < .46 ? '차오르는 달' : p < .54 ? '보름달' : p < .70 ? '기우는 달' : p < .80 ? '하현달' : '그믐달'; return { day, name: n }; }
