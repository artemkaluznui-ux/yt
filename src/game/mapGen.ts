import type { GameMode, Tile } from './types';

export const TILE_SIZE = 64;
export const GRID_COLS = 26;
export const GRID_ROWS = 26;
export const WORLD_WIDTH = GRID_COLS * TILE_SIZE;
export const WORLD_HEIGHT = GRID_ROWS * TILE_SIZE;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateArena(mode: GameMode, seed: number = 4242): {
  tiles: Tile[][];
  spawnPoints: { x: number; y: number; team: number }[];
} {
  const rng = mulberry32(seed);
  const tiles: Tile[][] = [];

  for (let r = 0; r < GRID_ROWS; r++) {
    const row: Tile[] = [];
    for (let c = 0; c < GRID_COLS; c++) {
      const isBorder = r === 0 || c === 0 || r === GRID_ROWS - 1 || c === GRID_COLS - 1;
      row.push({
        x: c * TILE_SIZE,
        y: r * TILE_SIZE,
        type: isBorder ? 'steel' : 'empty',
        hp: isBorder ? 99999 : 0,
        maxHp: isBorder ? 99999 : 0,
      });
    }
    tiles.push(row);
  }

  const placeSymmetric = (r: number, c: number, type: Tile['type'], hp = 0) => {
    const points = [
      [r, c],
      [GRID_ROWS - 1 - r, GRID_COLS - 1 - c],
      [r, GRID_COLS - 1 - c],
      [GRID_ROWS - 1 - r, c],
    ];
    for (const [pr, pc] of points) {
      if (pr > 0 && pr < GRID_ROWS - 1 && pc > 0 && pc < GRID_COLS - 1) {
        tiles[pr][pc].type = type;
        tiles[pr][pc].hp = hp;
        tiles[pr][pc].maxHp = hp;
      }
    }
  };

  // Symmetrical tactical bush patches around the middle ring
  for (let r = 10; r <= 12; r++) {
    for (let c = 4; c <= 6; c++) {
      placeSymmetric(r, c, 'bush');
    }
  }
  for (let r = 4; r <= 6; r++) {
    for (let c = 10; c <= 12; c++) {
      placeSymmetric(r, c, 'bush');
    }
  }

  // Symmetrical destructible walls for cover
  placeSymmetric(5, 5, 'wall', 2200);
  placeSymmetric(5, 6, 'wall', 2200);
  placeSymmetric(6, 5, 'wall', 2200);

  placeSymmetric(8, 9, 'wall', 2200);
  placeSymmetric(9, 8, 'wall', 2200);
  placeSymmetric(8, 10, 'wall', 2200);

  placeSymmetric(11, 11, 'wall', 2200);
  placeSymmetric(10, 12, 'bush');
  placeSymmetric(11, 12, 'bush');

  // Center power cube crates for Showdown
  if (mode === 'showdown') {
    const crateCoords = [
      [12, 12],
      [12, 13],
      [13, 12],
      [13, 13],
      [7, 12],
      [18, 13],
      [12, 7],
      [13, 18],
      [4, 8],
      [8, 4],
    ];
    for (const [r, c] of crateCoords) {
      if (rng() > 0.12 || (r >= 12 && r <= 13 && c >= 12 && c <= 13)) {
        tiles[r][c].type = 'crate';
        tiles[r][c].hp = 3000;
        tiles[r][c].maxHp = 3000;
      }
    }
  } else if (mode === 'team3v3') {
    placeSymmetric(7, 7, 'bush');
    placeSymmetric(6, 8, 'crate', 2600);
    tiles[12][12].type = 'crate';
    tiles[12][12].hp = 2600;
    tiles[12][12].maxHp = 2600;
    tiles[13][13].type = 'crate';
    tiles[13][13].hp = 2600;
    tiles[13][13].maxHp = 2600;
  }

  // Clear spawn zones so players never spawn inside walls
  const spawnTiles =
    mode === 'duel'
      ? [
          { r: 21, c: 13, team: 0 },
          { r: 4, c: 13, team: 1 },
        ]
      : mode === 'team3v3'
        ? [
            { r: 21, c: 13, team: 0 },
            { r: 21, c: 9, team: 0 },
            { r: 21, c: 17, team: 0 },
            { r: 4, c: 13, team: 1 },
            { r: 4, c: 9, team: 1 },
            { r: 4, c: 17, team: 1 },
          ]
        : [
            { r: 21, c: 13, team: 0 },
            { r: 4, c: 13, team: 1 },
            { r: 9, c: 3, team: 2 },
            { r: 9, c: 22, team: 3 },
            { r: 17, c: 3, team: 4 },
            { r: 17, c: 22, team: 5 },
          ];

  for (const s of spawnTiles) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = s.r + dr;
        const nc = s.c + dc;
        if (nr > 0 && nr < GRID_ROWS - 1 && nc > 0 && nc < GRID_COLS - 1) {
          if (tiles[nr][nc].type === 'wall' || tiles[nr][nc].type === 'steel' || tiles[nr][nc].type === 'crate' || (dr === 0 && dc === 0 && tiles[nr][nc].type === 'bush')) {
            tiles[nr][nc].type = 'empty';
            tiles[nr][nc].hp = 0;
            tiles[nr][nc].maxHp = 0;
          }
        }
      }
    }
  }

  return {
    tiles,
    spawnPoints: spawnTiles.map((s) => ({
      x: (s.c + 0.5) * TILE_SIZE,
      y: (s.r + 0.5) * TILE_SIZE,
      team: s.team,
    })),
  };
}

export function isWallTile(t: Tile | undefined): boolean {
  if (!t) return true;
  return t.type === 'wall' || t.type === 'steel' || t.type === 'crate';
}

export function getTileAt(tiles: Tile[][], x: number, y: number): Tile | undefined {
  const c = Math.floor(x / TILE_SIZE);
  const r = Math.floor(y / TILE_SIZE);
  if (r < 0 || r >= GRID_ROWS || c < 0 || c >= GRID_COLS) return undefined;
  return tiles[r][c];
}
