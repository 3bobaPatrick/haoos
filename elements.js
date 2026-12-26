/* =========================================================
Типы элементов энергосети
========================================================= */
const ELEMENT_TYPES = {
  substation:  { label:'Подстанция', icon:'⚡', kind:'source', ports:['Ввод 1','Ввод 2','Фидер 1','Фидер 2','Фидер 3'] },
  transformer: { label:'ТП',         icon:'🔌', kind:'source', ports:['IN','OUT1','OUT2','OUT3'] },
  ktp:         { label:'КТП',        icon:'🏢', kind:'source', ports:['IN','OUT1','OUT2'] },
  stp:         { label:'СТП',        icon:'🪵', kind:'source', ports:['IN','OUT1'] },
  bus:         { label:'Шина',       icon:'▬',  kind:'node',   ports:[] },
  pole:        { label:'Опора',      icon:'📍', kind:'node',   ports:['Точка'] },
  city:        { label:'Потребитель',icon:'🏭', kind:'sink',   ports:['Ввод 1','Ввод 2'] },
  switch:      { label:'Рубильник',  icon:'🔲', kind:'switch', ports:['IN','OUT'] },
  ground:      { label:'Заземление', icon:'⏚',  kind:'ground', ports:['IN','OUT'] },
  fault:       { label:'КЗ',         icon:'💥', kind:'fault',  ports:['IN','OUT'] },
};

const VOLTAGE_CLASSES = {
  '0.4': { label:'0.4 кВ', color:'#22c55e' },
  '6':   { label:'6 кВ',   color:'#38bdf8' },
  '10':  { label:'10 кВ',  color:'#0ea5e9' },
  '35':  { label:'35 кВ',  color:'#a855f7' },
  '110': { label:'110 кВ', color:'#f59e0b' },
  '220': { label:'220 кВ', color:'#ef4444' },
  '500': { label:'500 кВ', color:'#dc2626' },
};