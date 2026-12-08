const {Chess}=require('chess.js');
// Crafted cases: from start position via SAN moves, or from FEN; `played` is the move under test
module.exports=[
 {id:'T1',expect:'Théorie',moves:['e4','e5'],played:'Nf3'},
 {id:'T2',expect:'Gaffe (dame en prise)',moves:['d4','e5','dxe5'],played:'Qg5'},
 {id:'T3',prev:'T2',expect:'Occasion manquée',moves:['d4','e5','dxe5','Qg5'],played:'a3'},
 {id:'T4',expect:'Coup forcé',fen:'7k/8/8/8/8/8/3P1P2/3QK1r1 w - - 0 1',played:'Ke2'},
 {id:'T5',expect:'Gaffe + mat en 2 manqué',fen:'6k1/5ppp/8/8/8/8/1r3PPP/R5K1 w - - 0 1',played:'h3'},
 {id:'T6',expect:'Brillant (Légal)',moves:['e4','e5','Nf3','d6','Bc4','Bg4','Nc3','g6'],played:'Nxe5'},
 {id:'T7',expect:'Meilleur (punition d\'une gaffe : prise simple, pas Très bon)',moves:['d4','e5','dxe5','Qg5'],played:'Bxg5'},
 {id:'T8',expect:'Très bon (étude de Réti, seul coup qui annule)',fen:'7K/8/k1P5/7p/8/8/8/8 w - - 0 1',played:'Kg7'},
 {id:'R1',expect:'Gaffe (joueur, rapide exemple-02, ½-coup 14)',fen:'r1bq1rk1/ppp2ppp/2nbpn2/3p4/3PP3/2NB1N2/PPPB1PPP/R2QK2R b KQ - 0 7',played:'Re8'},
 {id:'R2',expect:'Erreur (joueur, blitz exemple-11, ½-coup 9)',fen:'rn1qkbnr/p3pppp/bpp5/3P4/8/3B1Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 5',played:'c4'},
 {id:'R3',expect:'Bon (joueur, rapide, ½-coup 18)',fen:'r1bqr1k1/ppp2ppp/2nb1n2/3p4/3P4/2NBBN2/PPP2PPP/R2QK2R b KQ - 1 9',played:'Bg4'},
 {id:'R4',expect:'Imprécision (joueur, rapide, ½-coup 24)',fen:'r2qr1k1/ppp2ppp/3b1n2/3p4/3n4/2NBBP1P/PPP2P2/R2Q1RK1 b - - 1 12',played:'Nc6'},
 {id:'R5a',expect:'Gaffe (adversaire, rapide, ½-coup 45)',fen:'1r2r3/p1p3kp/3b4/2p2pP1/8/4B3/PPP2P2/1R3RK1 w - f6 0 23',played:'f4'},
 {id:'R5',prev:'R5a',expect:'Occasion manquée (joueur, rapide, ½-coup 46)',fen:'1r2r3/p1p3kp/3b4/2p2pP1/5P2/4B3/PPP5/1R3RK1 b - - 0 23',played:'h5'},
 {id:'R6a',expect:'Gaffe qui permet un mat en 1 (joueur, blitz, ½-coup 31)',fen:'5bn1/Q2rk1pr/4pp2/1P6/7B/3q4/PP3PPP/RN2K1NR w KQ - 1 16',played:'Qa8'},
 {id:'R6',prev:'R6a',expect:'Occasion manquée + mat en 1 manqué (adversaire, blitz, ½-coup 32)',fen:'Q4bn1/3rk1pr/4pp2/1P6/7B/3q4/PP3PPP/RN2K1NR b KQ - 2 16',played:'Qxb5'},
];
if(require.main===module){ for(const c of module.exports){ const g=c.fen?new Chess(c.fen):new Chess(); if(c.moves) c.moves.forEach(m=>g.move(m)); console.log(c.id, g.fen(), 'legal:',g.moves().length, 'played ok:', !!g.move(c.played)); } }
