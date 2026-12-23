// Ponto de partida do planner. Só vale na primeira vez que o site abre em um
// navegador: depois disso, tudo o que você muda na tela fica salvo no navegador.

const TIPOS = {
  estudo:  { nome: 'Estudo',  cor: 'var(--estudo)' },
  treino:  { nome: 'Treino',  cor: 'var(--treino)' },
  leitura: { nome: 'Leitura', cor: 'var(--leitura)' },
  pessoal: { nome: 'Pessoal', cor: 'var(--pessoal)' },
  base:    { nome: 'Pausa',   cor: 'var(--neutro)' },
};

const MODALIDADES = {
  natacao: 'Natação',
  corrida: 'Corrida',
  bike: 'Bike',
  alterna: 'Corrida ou bike (alterna)',
  outro: 'Outro',
  descanso: 'Descanso',
};

// Nove semanas, de 28 de dezembro até a véspera da volta às aulas.
// "nado" são os trechos sem parar; cada semana soma 400 m.
const PLANO_TREINO = [
  { nado: [50, 50, 50, 50, 50, 50, 50, 50], corrida: '20 min, alternando corrida leve e caminhada', bike: '30 min leve' },
  { nado: [50, 50, 50, 50, 100, 100],       corrida: '20 min, com menos caminhada',                 bike: '30 min leve' },
  { nado: [100, 100, 100, 100],             corrida: '25 min, caminhando só se precisar',           bike: '40 min leve' },
  { nado: [100, 100, 200],                  corrida: '25 min, caminhando só se precisar',           bike: '40 min leve' },
  { nado: [200, 200],                       corrida: '30 min leve',                                 bike: '50 min' },
  { nado: [250, 150],                       corrida: '30 min leve',                                 bike: '50 min' },
  { nado: [300, 100],                       corrida: '30 min sem parar',                            bike: '60 min' },
  { nado: [400],                            corrida: '30 min sem parar',                            bike: '60 min' },
  { nado: [400],                            corrida: '2,5 km em ritmo de prova',                    bike: '10 km em ritmo de prova' },
];

const DADOS_INICIAIS = {
  versao: 2,
  config: {
    inicio: '2026-12-23',
    volta: '2027-03-01',
    inicioTreino: '2026-12-28',
  },
  rotina: {
    util: [
      { id: 'u1',  h: '08:00', t: 'Acordar e tomar café',     tipo: 'pessoal' },
      { id: 'u2',  h: '08:30', t: 'Leitura',                  tipo: 'leitura' },
      { id: 'u3',  h: '09:30', t: 'Estudo',                   tipo: 'estudo' },
      { id: 'u4',  h: '11:30', t: 'Metas pessoais',           tipo: 'pessoal' },
      { id: 'u5',  h: '12:30', t: 'Almoço e descanso',        tipo: 'base' },
      { id: 'u6',  h: '14:00', t: 'Tempo livre',              tipo: 'base' },
      { id: 'u7',  h: '15:00', t: 'Treino',                   tipo: 'treino' },
      { id: 'u8',  h: '17:30', t: 'Banho e lanche',           tipo: 'base' },
      { id: 'u9',  h: '18:30', t: 'Jantar e tempo livre',     tipo: 'base' },
      { id: 'util-jogo', h: '20:00', t: 'Jogar',              tipo: 'base' },
      { id: 'u10', h: '22:30', t: 'Planejar o dia seguinte',  tipo: 'pessoal' },
      { id: 'u11', h: '23:30', t: 'Dormir',                   tipo: 'base' },
    ],
    fds: [
      { id: 'f1', h: '08:30', t: 'Acordar e tomar café',      tipo: 'pessoal' },
      { id: 'f2', h: '09:00', t: 'Leitura',                   tipo: 'leitura' },
      { id: 'f3', h: '10:00', t: 'Rever a semana e as metas', tipo: 'pessoal' },
      { id: 'f4', h: '11:00', t: 'Tempo livre',               tipo: 'base' },
      { id: 'f5', h: '12:30', t: 'Almoço',                    tipo: 'base' },
      { id: 'f6', h: '14:00', t: 'Descanso do treino',        tipo: 'base' },
      { id: 'fds-jogo', h: '20:00', t: 'Jogar',               tipo: 'base' },
      { id: 'f7', h: '23:30', t: 'Dormir',                    tipo: 'base' },
    ],
  },
  // Caixinhas sem horário, que aparecem todos os dias.
  habitos: [
    { id: 'h1', t: 'Me alimentar bem' },
  ],
  dias: {},
  metas: [
    { id: 'm1', nome: 'Nadar 400 m sem parar', tipo: 'treino', prazo: 'ferias', fonte: 'nado', atual: 50, alvo: 400, unidade: 'm' },
    { id: 'm2', nome: 'Treinar 5 dias por semana', tipo: 'treino', prazo: 'ferias', fonte: 'treinos', atual: 0, alvo: 45, unidade: 'treinos' },
  ],
  materias: [],
  sessoes: [],
  livros: [],
  leituras: [],
  treinos: [],
  semanaTreino: ['natacao', 'corrida', 'bike', 'natacao', 'alterna', 'descanso', 'descanso'],
  cronometro: null,
};
