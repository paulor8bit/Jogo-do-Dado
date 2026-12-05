// --- Game data: cards, relics, phase conditions and progression ---

export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Legendary';

export type Card = {
    id: string;
    name: string;
    emoji: string;
    description: string;
    rarity: Rarity;
    cost: number;
    /** Original artwork file in assets/ (an optimized sprite lives in assets/cards/<id>.webp). */
    image?: string;
};

export type Relic = {
    id: string;
    name: string;
    emoji: string;
    description: string;
    rarity: Rarity;
    cost: number;
};

export const HIGH_SCORE_KEY = 'diceGameHighScore';
export const STARTING_ROLLS = 6;
export const FINAL_PHASE = 35;

export const RELIC_DEFINITIONS: Record<string, Relic> = {
    'lucky_paw': { id: 'lucky_paw', name: 'Pata da Sorte', emoji: '🐾', description: 'Uma vez por turno, você pode rolar novamente os dois primeiros dados.', rarity: 'Common', cost: 150 },
    'destiny_yarn': { id: 'destiny_yarn', name: 'Fio de Lã do Destino', emoji: '🧶', description: 'Se o 3º dado for 1, ele se transforma em 3.', rarity: 'Common', cost: 120 },
    'comfy_box': { id: 'comfy_box', name: 'Caixa de Papelão', emoji: '📦', description: 'A primeira perda de pontos em cada fase é anulada.', rarity: 'Uncommon', cost: 220 },
    'bargain_amulet': { id: 'bargain_amulet', name: 'Amuleto de Pechincha', emoji: '💰', description: 'Todas as cartas e relíquias na loja custam 15% menos.', rarity: 'Uncommon', cost: 200 },
    'full_bowl': { id: 'full_bowl', name: 'Pote de Ração Cheio', emoji: '🥣', description: 'Você começa cada fase com 50 pontos de bônus.', rarity: 'Uncommon', cost: 180 },
    'synergy_scratcher': { id: 'synergy_scratcher', name: 'Arranhador de Sinergia', emoji: '🌴', description: 'Após jogar 3 ou mais cartas em um turno, ganhe 50 pontos.', rarity: 'Rare', cost: 300 },
    'infinite_mochi_bowl': { id: 'infinite_mochi_bowl', name: 'Tigela de Mochi Infinita', emoji: '🍙', description: 'A primeira carta "Mochi" jogada a cada turno não é consumida.', rarity: 'Rare', cost: 350 },
    'extra_hand': { id: 'extra_hand', name: 'Mãozinha Extra', emoji: '✋', description: 'Sua mão inicial a cada turno contém 6 cartas em vez de 5.', rarity: 'Rare', cost: 400 },
    'cosmic_whisker': { id: 'cosmic_whisker', name: 'Bigode Cósmico', emoji: '✨', description: 'No início de cada turno, um dos seus dois primeiros dados sempre será ⚅.', rarity: 'Legendary', cost: 600 },
    'seven_lives_collar': { id: 'seven_lives_collar', name: 'Coleira de Sete Vidas', emoji: '❤️', description: 'Se falhar em uma fase, você revive uma vez por jogo com metade dos pontos.', rarity: 'Legendary', cost: 500 },
};

export const CARD_DEFINITIONS: Record<string, Card> = {
    // Starter Deck & Common Cards
    'kiko': { id: 'kiko', name: 'Kiko, o Ágil', emoji: '👟', description: 'Ativa com: Soma 6 ou 12\nEfeito: Ganhos x2', rarity: 'Common', cost: 20, image: 'Kiko o Agil.png' },
    'jujuba': { id: 'jujuba', name: 'Jujuba, o Sortudo', emoji: '😼', description: 'Efeito: Inverte o 3º dado\n(1↔6, 2↔5, ...)', rarity: 'Common', cost: 25, image: 'Jujuba o Sortudo.png' },
    'shin': { id: 'shin', name: 'Shin, o Silencioso', emoji: '🤫', description: 'Ativa com: Soma inicial 7\nEfeito: Anula o 3º dado', rarity: 'Uncommon', cost: 30, image: 'Shin o Silencioso.png' },
    'gatinho_mais_1': { id: 'gatinho_mais_1', name: 'Gatinho +1', emoji: '➕', description: 'Efeito: Soma final +1', rarity: 'Common', cost: 13, image: 'Gatinho +1.png' },
    'gatinho_escudo': { id: 'gatinho_escudo', name: 'Gatinho Escudo', emoji: '🛡️', description: 'Efeito: Anula qualquer\nperda de pontos e\n+1 Lançamento', rarity: 'Common', cost: 38, image: 'Gatinho Escudo.png' },

    // Deck fillers
    'sakura': { id: 'sakura', name: 'Sakura, a Charmosa', emoji: '🌸', description: 'Efeito: +10% na sua\npontuação total', rarity: 'Uncommon', cost: 38, image: 'Sakura a Charmosa.png' },
    'shakira': { id: 'shakira', name: 'Shakira, a Pequena', emoji: '🍂', description: 'Ativa com: Soma final 9\nEfeito: +120 pontos', rarity: 'Uncommon', cost: 28, image: 'Shakira a Pequena.png' },
    'zuko': { id: 'zuko', name: 'Zuko, o Explosivo', emoji: '🔥', description: 'Ativa com: Soma final 6 ou 12\nEfeito: +1 Lançamento', rarity: 'Rare', cost: 50, image: 'Zuko o Explosivo.png' },
    'mochi': { id: 'mochi', name: 'Mochi, o Fofinho', emoji: '🍡', description: 'Efeito: +20 pontos fixos', rarity: 'Common', cost: 10, image: 'Mochi o fofinho.png' },
    'mochi2': { id: 'mochi2', name: 'Mochi-2, o Irmão', emoji: '🍡', description: 'Ativa com: Soma final 9\nEfeito: +40 pontos', rarity: 'Common', cost: 15, image: 'Mochi-2 o irmão.png' },
    'akira': { id: 'akira', name: 'Akira, o Aventureiro', emoji: '🧭', description: 'Efeito: Anula Maldições\nnesta rodada', rarity: 'Rare', cost: 45, image: 'Akira o Aventureiro.png' },
    'gatinho_bonus': { id: 'gatinho_bonus', name: 'Gatinho Bônus', emoji: '🎁', description: 'Efeito: +80 pontos extras', rarity: 'Common', cost: 25, image: 'Gatinho Bonus.png' },
    'gatinho_contador': { id: 'gatinho_contador', name: 'Gatinho Contador', emoji: '🔢', description: 'Efeito: Pontos = (3º dado) x 30', rarity: 'Uncommon', cost: 33, image: 'Gatinho Contador.png' },
    'gatinho_espelhado': { id: 'gatinho_espelhado', name: 'Gatinho Espelhado', emoji: '🪞', description: 'Efeito: Copia os pontos\nganhos nesta jogada', rarity: 'Rare', cost: 55, image: 'Gatinho Espelhado.png' },
    'gatinho_menos_1': { id: 'gatinho_menos_1', name: 'Gatinho -1', emoji: '➖', description: 'Efeito: Soma final -1', rarity: 'Common', cost: 13, image: 'Gatinho -1.png' },
    'gatinho_ajustador': { id: 'gatinho_ajustador', name: 'Gatinho Ajustador', emoji: '⚖️', description: 'Se resultado inválido (<6, >12)\nEfeito: Soma final vira 9', rarity: 'Uncommon', cost: 35, image: 'Gatinho Ajustador.png' },
    'gatinho_amortecedor': { id: 'gatinho_amortecedor', name: 'Gatinho Amortecedor', emoji: '🧸', description: 'Se for perder pontos\nEfeito: Perde só metade', rarity: 'Common', cost: 18, image: 'Gatinho Amortecedor.png' },
    'gatinho_barreira': { id: 'gatinho_barreira', name: 'Gatinho Barreira', emoji: '🚧', description: 'Se resultado > 12\nEfeito: Soma final vira 12', rarity: 'Common', cost: 15, image: 'Gatinho Barreira.png' },
    'gatinho_piso': { id: 'gatinho_piso', name: 'Gatinho Piso', emoji: '🪨', description: 'Se resultado < 6\nEfeito: Soma final vira 6', rarity: 'Common', cost: 15, image: 'Gatinho Piso.png' },
    'gatinho_conversor': { id: 'gatinho_conversor', name: 'Gatinho Conversor', emoji: '🔮', description: 'Se resultado for positivo\nEfeito: Vira 120 pontos', rarity: 'Rare', cost: 63, image: 'GatinhoConversor.png' },
    'gatinho_trapaceiro': { id: 'gatinho_trapaceiro', name: 'Gatinho Trapaceiro', emoji: '😼', description: 'Efeito: Ignora o 3º dado', rarity: 'Uncommon', cost: 40, image: 'Gatinho Trapaceiro.png' },
    'gatinho_eletrizante': { id: 'gatinho_eletrizante', name: 'Gatinho Eletrizante', emoji: '⚡', description: 'Ativa com: Soma 8 ou 10\nEfeito: Ganhos +50%', rarity: 'Uncommon', cost: 35, image: 'Gatinho Eletrizante.png' },
    'gatinho_protetor': { id: 'gatinho_protetor', name: 'Gatinho Protetor', emoji: '🐾', description: 'Se a pontuação for negativa\nEfeito: Vira +20 pontos', rarity: 'Uncommon', cost: 38, image: 'Gatinho Protetor.png' },
    'gatinho_sortudo': { id: 'gatinho_sortudo', name: 'Gatinho Sortudo', emoji: '🍀', description: 'Ativa com: Soma inicial 7\nEfeito: 3º dado vira 6', rarity: 'Rare', cost: 48, image: 'Gatinho Sortudo.png' },

    // --- NEW SYNERGY CARDS ---

    // Mochi Family
    'mestre_mochi': { id: 'mestre_mochi', name: 'Mestre Mochi', emoji: '🥋', description: 'Efeito: Dobra os pontos de\noutras cartas "Mochi" nesta rodada.', rarity: 'Rare', cost: 60, image: 'Mestre Mochi.png' },
    'mochi_gigante': { id: 'mochi_gigante', name: 'Mochi Gigante', emoji: '🍙', description: 'Efeito: +15 pontos para cada\ncarta "Mochi" nesta rodada.', rarity: 'Uncommon', cost: 35, image: 'Mochi Gigante.png' },
    'mochi_bebe': { id: 'mochi_bebe', name: 'Mochi Bebê', emoji: '🙏', description: 'Efeito: +5 pontos por cada\n"Mochi" no seu baralho.', rarity: 'Common', cost: 15, image: 'Mochi Bebe.png' },

    // Seven Strategy
    'gatinho_equilibrio': { id: 'gatinho_equilibrio', name: 'Gatinho do Equilíbrio', emoji: '☯️', description: 'Ativa com: Soma inicial 7\nEfeito: Pontos não podem ser negativos.', rarity: 'Uncommon', cost: 40, image: 'Gatinho do Equilíbrio.png' },
    'gatinho_apostador': { id: 'gatinho_apostador', name: 'Gatinho Apostador', emoji: '🎰', description: 'Ativa com: Soma inicial 7\n50% x3 ganhos, 50% zera.', rarity: 'Rare', cost: 45, image: 'Gatinho Apostador.png' },

    // Elemental Chain
    'gatinho_foguinho': { id: 'gatinho_foguinho', name: 'Gatinho Foguinho', emoji: '🔥', description: 'Ativa com: Soma 6 ou 12\n+40 pts por cada dado ⚅.', rarity: 'Uncommon', cost: 38, image: 'Gatinho Foguinho.png' },

    // Toolbox
    'gatinho_professor': { id: 'gatinho_professor', name: 'Gatinho Professor', emoji: '🧑‍🏫', description: 'Efeito: Dobra o efeito da\npróxima carta Comum.', rarity: 'Uncommon', cost: 30, image: 'Gatinho Professor.png' },

    // Rares
    'jubileu': { id: 'jubileu', name: 'Jubileu, o Sábio', emoji: '👑', description: 'Efeito: Rola o 3º dado\nnovamente', rarity: 'Rare', cost: 45, image: 'Jubileu o Sabio.png' },
    'gatinho_explosivo': { id: 'gatinho_explosivo', name: 'Gatinho Explosivo', emoji: '💥', description: 'Ativa com: Soma 7 ou 11\nEfeito: +250 pontos', rarity: 'Rare', cost: 55, image: 'Gatinho Explosivo.png' },
    'gatinho_milagroso': { id: 'gatinho_milagroso', name: 'Gatinho Milagroso', emoji: '🕊️', description: 'Se resultado inválido (<6, >12)\nEfeito: +100 pontos', rarity: 'Rare', cost: 50, image: 'Gatinho Milagroso.png' },

    // Legendaries
    'gatinho_supremo': { id: 'gatinho_supremo', name: 'Gatinho Supremo', emoji: '🌌', description: 'Efeito: Dobra sua\npontuação total', rarity: 'Legendary', cost: 125, image: 'Gatinho Supremo.png' },
    'rei_gatinho': { id: 'rei_gatinho', name: 'Rei Gatinho dos Dados', emoji: '👑🎲', description: 'Efeito: Vitória instantânea\nda fase', rarity: 'Legendary', cost: 200, image: 'Rei Gatinho dos Dados.png' },
};

export const STARTING_DECK_IDS = ['kiko', 'jujuba', 'shin', 'gatinho_mais_1', 'gatinho_escudo'];


// --- Types and Constants for Phase Conditions ---
export type BonusCondition = 'DOUBLE_POINTS' | 'SAFE_ROLL' | 'LUCKY_SEVEN';
export type CurseCondition = 'HALF_POINTS' | 'DOUBLE_PENALTY' | 'PRECISE_OR_NOTHING';
export type PhaseCondition = BonusCondition | CurseCondition | 'NONE';

export const BONUS_CONDITIONS: BonusCondition[] = ['DOUBLE_POINTS', 'SAFE_ROLL', 'LUCKY_SEVEN'];
export const CURSE_CONDITIONS: CurseCondition[] = ['HALF_POINTS', 'DOUBLE_PENALTY', 'PRECISE_OR_NOTHING'];

export const CONDITION_DESCRIPTIONS: Record<PhaseCondition, string> = {
    // Bonus
    'DOUBLE_POINTS': 'Bônus: Pontos em dobro nesta fase!',
    'SAFE_ROLL': 'Bônus: Sem penalidade por erro nesta fase.',
    'LUCKY_SEVEN': 'Bônus: Se a soma for 7, ganha 200 pontos!',
    // Curse
    'HALF_POINTS': 'Maldição: Ganhos de pontos valem a metade.',
    'DOUBLE_PENALTY': 'Maldição: Penalidade por erro é dobrada.',
    'PRECISE_OR_NOTHING': 'Maldição: Só ganha pontos se a soma for 6 ou 12.',
    // Neutral
    'NONE': '',
};

export const getHighScore = (): number => {
    const score = localStorage.getItem(HIGH_SCORE_KEY);
    return score ? parseInt(score, 10) : 0;
};

export const setHighScore = (score: number) => {
    localStorage.setItem(HIGH_SCORE_KEY, score.toString());
};

export const getGoalForPhase = (phase: number): number => {
    if (phase === FINAL_PHASE) return 10000;
    if (phase <= 0) return 0;

    let goal = 0;
    for (let p = 1; p <= phase; p++) {
        if (p === 1) {
            goal = 100;
            continue;
        }

        // Increment increases by 50 every 4 phases
        const cycle = Math.floor((p - 1) / 4); // 0 for phases 1-4, 1 for 5-8, etc.
        const increment = 100 + cycle * 50;
        goal += increment;
    }
    return goal;
};

export const getConditionForPhase = (phase: number): PhaseCondition => {
    if ([5, 17, 29].includes(phase)) return 'SAFE_ROLL';
    if ([9, 21, 33].includes(phase)) return 'LUCKY_SEVEN';
    if ([13, 25].includes(phase)) return 'DOUBLE_POINTS';
    if ([4, 16, 28].includes(phase)) return 'HALF_POINTS';
    if ([8, 20, 32].includes(phase)) return 'DOUBLE_PENALTY';
    if ([12, 24, 35].includes(phase)) return 'PRECISE_OR_NOTHING';
    return 'NONE';
};

export const isCurse = (c: PhaseCondition) => CURSE_CONDITIONS.includes(c as CurseCondition);
export const isBonus = (c: PhaseCondition) => BONUS_CONDITIONS.includes(c as BonusCondition);
