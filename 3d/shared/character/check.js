// 묶음을 틀리거나 이름을 잘못 적은 옵션을 콘솔에 알린다. 시험 판(VITE_TEST)에서만 부르므로 페이지에는 들어가지 않는다
export function check(given, Hero) {
  const { group, names } = Hero.MOVE,
    common = ('Hero label box float scene camera renderer ctl sun std comp emit unit clip sunless mate before onStart onStop start home limit ' +
      'ban solid').split(' '),
    solid = 'meshes cell area chunks roofs wires round ground gap water bar'.split(' '),
    look = (o, ok, tell) => {
      for (const k in o) if (!ok.includes(k)) console.warn(`Character(${given.label}): ${tell(k)}`);
    };
  look(given, [...common, group], k => (names.includes(k) ? `옵션 ${k}의 자리는 ${group} 안이다` : `모르는 옵션 ${k}`));
  look(given[group], names, k => (common.includes(k) ? `옵션 ${k}의 자리는 ${group} 밖이다` : `모르는 옵션 ${group}.${k}`));
  look(given.solid, solid, k => `모르는 옵션 solid.${k}`);
}
