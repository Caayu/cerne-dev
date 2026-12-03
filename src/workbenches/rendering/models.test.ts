import { describe, expect, it } from 'vitest';
import { rng } from '../shared/rng';
import { amdahl, DEFAULT_PASSES, evaluate, megapixels } from './budget/model';
import { experiment as budgetX } from './budget/experiment';
import { distanceAt, ndcDepth, PRESETS as DEPTH, quantize, render as renderDepth, resolution, type Config as Depth } from './depth/model';
import { experiment as depthX } from './depth/experiment';
import { decode as decodeLight, encode as encodeLight, lightDirection, render as renderLight, shade, surface, type Config as Light } from './lighting/model';
import { experiment as lightX } from './lighting/experiment';
import { apply, chain, dot, identity, length, multiply, normalize, perspective, rotationX, rotationY, scaling, translation, viewMatrix, type Vec4 } from './math';
import * as R from './raster/model';
import { experiment as rasterX } from './raster/experiment';
import * as T from './textures/model';
import { experiment as textureX } from './textures/experiment';
import * as F from './transforms/model';
import { experiment as transformX } from './transforms/experiment';

const close = (actual: readonly number[], expected: readonly number[], digits = 9) => actual.forEach((v, i) => expect(v).toBeCloseTo(expected[i], digits));

describe('matrizes', () => {
  it('translação move pontos (w = 1) e não move direções (w = 0)', () => {
    close(apply(translation([1, 2, 3]), [10, 10, 10, 1]), [11, 12, 13, 1]);
    close(apply(translation([1, 2, 3]), [10, 10, 10, 0]), [10, 10, 10, 0]);
  });
  it('rotações de 90° em um sistema destro', () => {
    close(apply(rotationY(90), [1, 0, 0, 1]), [0, 0, -1, 1]);
    close(apply(rotationX(90), [0, 1, 0, 1]), [0, 0, 1, 1]);
  });
  it('a identidade é neutra e o produto é associativo, mas não comutativo', () => {
    const a = chain(translation([1, 2, 3]), rotationY(35));
    const b = scaling([2, 3, 4]);
    const c = rotationX(20);
    close(multiply(a, identity()), a);
    close(multiply(identity(), a), a);
    close(multiply(multiply(a, b), c), multiply(a, multiply(b, c)));
    expect(multiply(a, b)).not.toEqual(multiply(b, a));
  });
  it('a view desfaz a pose da câmera', () => {
    const pose = chain(translation([3, -2, 7]), rotationY(40), rotationX(-15));
    close(multiply(viewMatrix([3, -2, 7], 40, -15), pose), identity());
  });
  it('rotações preservam comprimento', () => {
    const v = apply(chain(rotationY(73), rotationX(-31)), [1, 2, 3, 1]);
    expect(length([v[0], v[1], v[2]])).toBeCloseTo(Math.sqrt(14));
  });
});

describe('transformações', () => {
  const base = transformX.initial;
  it('near vira z = 0 e far vira z = 1; w é a distância', () => {
    const p = perspective(90, 1, 2, 10);
    const n = apply(p, [0, 0, -2, 1]);
    const f = apply(p, [0, 0, -10, 1]);
    expect([n[2] / n[3], n[3]]).toEqual([0, 2]);
    expect(f[2] / f[3]).toBeCloseTo(1);
    expect(f[3]).toBe(10);
  });
  it('com fov de 90° e aspecto 1, x = distância está na borda', () => {
    const c = apply(perspective(90, 1, 1, 100), [5, 0, -5, 1]);
    expect(c[0] / c[3]).toBeCloseTo(1);
  });
  it('um ponto no eixo cai no centro da tela', () => {
    const s = F.transform({ ...base, turn: 0, vertex: [0, 0, 0] });
    expect(s.pixel).toEqual({ x: 160, y: 90 });
    expect(s.inside).toBe(true);
  });
  it('calcula à mão: fov 90°, ponto (1, 1, −2)', () => {
    const s = F.transform({ ...base, fov: 90, turn: 0, position: [0, 0, -2], vertex: [1, 1, 0] });
    // NDC x = 1 / (aspecto · 2) = 9/32; y = 1/2. Pixel: (41/64 · 320, 1/4 · 180).
    close([s.ndc![0], s.ndc![1]], [9 / 32, 0.5]);
    close([s.pixel!.x, s.pixel!.y], [205, 45]);
  });
  it('TRS e RTS: girar em torno de si ou da origem', () => {
    const c = { ...base, position: [4, 0, 0] as [number, number, number], turn: 90, vertex: [1, 0, 0] as [number, number, number] };
    close(F.transform({ ...c, order: 'TRS' }).world, [4, 0, -1, 1]);
    close(F.transform({ ...c, order: 'RTS' }).world, [0, 0, -5, 1]);
  });
  it('atrás da câmera: w negativo, sem NDC e fora do recorte', () => {
    const s = F.transform({ ...base, position: [0, 0, 8] });
    expect(s.clip[3]).toBeLessThan(0);
    expect(s.ndc).toBeNull();
    expect(s.inside).toBe(false);
  });
  it('as faces do volume de recorte pertencem a ele', () => {
    expect(F.insideClip([1, -1, 0, 1])).toBe(true);
    expect(F.insideClip([0, 0, 1, 1])).toBe(true);
    expect(F.insideClip([1.001, 0, 0.5, 1])).toBe(false);
    expect(F.insideClip([0, 0, -0.001, 1])).toBe(false);
    expect(F.insideClip([0, 0, 0, 0])).toBe(false);
  });
  it('recorte no near: o ponto cortado tem z = 0, e o resto não muda', () => {
    const a: Vec4 = [0, 0, -1, 1];
    const b: Vec4 = [2, 0, 1, 3];
    const [p, q] = F.clipNear(a, b)!;
    close(p, [1, 0, 0, 2]);
    expect(q).toEqual(b);
    expect(F.clipNear(a, [0, 0, -2, 1])).toBeNull();
    expect(F.clipNear(b, b)).toEqual([b, b]);
  });
  it('codifica o estado do programa e recusa o que não é um estado', () => {
    expect(F.decode(F.encode(base))).toEqual(base);
    for (const bad of ['', '1,2', F.encode({ ...base, near: 0 }), F.encode({ ...base, far: 0.1 }), F.encode(base).replace('TRS', 'XYZ'), F.encode(base).replace('30', '3;0')]) expect(F.decode(bad)).toBeNull();
  });
});

describe('rasterização', () => {
  const v = (x: number, y: number, w = 1, attr = 0): R.Vertex => ({ x, y, w, attr });
  const opt: R.Options = { rule: 'top-left', cull: 'none' };
  it('um triângulo retângulo de lado 2: só o centro estritamente dentro e a aresta esquerda contam', () => {
    // Vértices nos cantos dos pixels: centros em (0,5; 0,5), (1,5; 0,5), (0,5; 1,5). A hipotenusa x + y = 2 passa por dois deles e não é top-left.
    const t = R.rasterize([v(0, 0), v(2, 0), v(0, 2)], opt);
    expect(t.fragments.map((f) => [f.x, f.y])).toEqual([[0, 0]]);
    const inclusive = R.rasterize([v(0, 0), v(2, 0), v(0, 2)], { ...opt, rule: 'inclusive' });
    expect(inclusive.fragments.map((f) => [f.x, f.y])).toEqual([[0, 0], [1, 0], [0, 1]]);
  });
  it('quadrado de 16 × 16: 256 com top-left; 17 repetidos contando as bordas', () => {
    expect(R.cover(R.preset('quad'), opt)).toMatchObject({ covered: 256, twice: 0 });
    expect(R.cover(R.preset('quad'), { ...opt, rule: 'inclusive' })).toMatchObject({ covered: 289, twice: 17 });
  });
  it('área zero não cobre nada; o sentido decide o culling', () => {
    expect(R.rasterize([v(0, 0), v(8, 8), v(16, 16)], opt)).toMatchObject({ degenerate: true, fragments: [] });
    const front = R.rasterize([v(2, 2), v(12, 2), v(2, 12)], { ...opt, cull: 'back' });
    const back = R.rasterize([v(2, 2), v(2, 12), v(12, 2)], { ...opt, cull: 'back' });
    expect([front.culled, back.culled]).toEqual([false, true]);
    expect(front.fragments.length).toBeGreaterThan(0);
    expect(back.fragments).toEqual([]);
  });
  it('sem culling, o sentido não muda a cobertura', () => {
    const a = R.rasterize([v(3.2, 1.7), v(25.1, 6.6), v(9.4, 17.9)], opt).fragments.map((f) => [f.x, f.y]);
    const b = R.rasterize([v(3.2, 1.7), v(9.4, 17.9), v(25.1, 6.6)], opt).fragments.map((f) => [f.x, f.y]);
    expect(b).toEqual(a);
  });
  it('baricêntricas somam 1, ficam em [0, 1] e reconstroem o centro do pixel', () => {
    const random = rng(7);
    for (let k = 0; k < 40; k++) {
      const t: R.Triangle = [0, 1, 2].map(() => v(Math.floor(random() * 512) / 16, Math.floor(random() * 320) / 16)) as R.Triangle;
      for (const f of R.rasterize(t, opt).fragments) {
        expect(f.bary[0] + f.bary[1] + f.bary[2]).toBeCloseTo(1);
        f.bary.forEach((b) => expect(b).toBeGreaterThanOrEqual(0));
        expect(t.reduce((s, p, i) => s + p.x * f.bary[i], 0)).toBeCloseTo(f.x + 0.5);
        expect(t.reduce((s, p, i) => s + p.y * f.bary[i], 0)).toBeCloseTo(f.y + 0.5);
      }
    }
  });
  it('nos vértices os pesos são 1, 0, 0', () => {
    const t: R.Triangle = [v(2.5, 2.5), v(10.5, 2.5), v(2.5, 10.5)];
    expect(R.barycentric(t, 2, 2)).toEqual([1, 0, 0]);
    expect(R.barycentric(t, 10, 2)!.map(Math.abs)).toEqual([0, 1, 0]);
    expect(R.barycentric(t, 6, 2)!.map(Math.abs)).toEqual([0.5, 0.5, 0]);
  });
  it('sem buraco nem repetição em arestas comuns aleatórias', () => {
    const random = rng(11);
    const point = () => v(Math.floor(random() * 512) / 16, Math.floor(random() * 320) / 16);
    let checked = 0;
    for (let k = 0; k < 400; k++) {
      const [a, b, c, d] = [point(), point(), point(), point()];
      const side = (p: R.Vertex) => Math.sign(R.edge(a, c, p));
      // Lados opostos da aresta A–C: as áreas não se sobrepõem.
      if (side(b) * side(d) >= 0) continue;
      checked++;
      expect(R.cover({ vertices: [a, b, c, d], second: true }, opt).twice).toBe(0);
      // Nenhum centro sobre a aresta comum fica sem dono: a união contém todos os da versão inclusiva que são interiores à união.
      const union = new Set([[a, b, c], [a, c, d]].flatMap((t) => R.rasterize(t as R.Triangle, opt).fragments.map((f) => f.y * R.WIDTH + f.x)));
      const onShared = R.rasterize([a, b, c], { ...opt, rule: 'inclusive' }).fragments.filter((f) => Math.abs(f.bary[1]) < 1e-12 && f.bary[0] > 0 && f.bary[2] > 0);
      onShared.forEach((f) => expect(union.has(f.y * R.WIDTH + f.x)).toBe(true));
    }
    expect(checked).toBeGreaterThan(100);
  });
  it('perspectiva: na metade da tela entre w = 1 e w = 6, um sétimo', () => {
    const r = R.interpolate([v(0, 0, 1, 0), v(0, 0, 6, 1), v(0, 0, 1, 0)], [0.5, 0.5, 0]);
    expect(r.affine).toBe(0.5);
    expect(r.perspective).toBeCloseTo(1 / 7);
  });
  it('um triângulo de mais de 1 px² pode não cobrir pixel nenhum', () => {
    const t = R.rasterize([v(3, 6.6), v(29, 6.7), v(29, 6.9)], opt);
    expect(Math.abs(t.area2) / 2 / 256).toBeGreaterThan(1);
    expect(t.fragments).toEqual([]);
  });
  it('fora da tela não gera fragmentos, e o programa recusa parâmetros fora do alcance', () => {
    expect(R.rasterize([v(-9, -9), v(-2, -9), v(-9, -2)], opt).fragments).toEqual([]);
    expect(R.decode('0,0,16,0,0,16')).toEqual([0, 0, 16, 0, 0, 16]);
    for (const bad of ['', '1,2,3', '0,0,16,0,0,9999', 'a,0,16,0,0,16', '0,0,16,0,0,1.5']) expect(R.decode(bad)).toBeNull();
  });
});

describe('depth buffer', () => {
  const base: Depth = { near: 0.5, far: 1000, bits: 24, func: 'less', write: true, order: [0, 1, 2], bodies: DEPTH[0].bodies };
  it('near → 0, far → 1 e a inversa confere', () => {
    expect(ndcDepth(0.5, 100, 0.5)).toBe(0);
    expect(ndcDepth(0.5, 100, 100)).toBe(1);
    for (const z of [0.6, 1, 10, 73]) expect(distanceAt(0.5, 100, ndcDepth(0.5, 100, z))).toBeCloseTo(z);
    // d = 0,5 em 2·near·far / (near + far).
    expect(distanceAt(1, 3, 0.5)).toBeCloseTo(1.5);
  });
  it('é monotônica e muito não linear', () => {
    let last = -1;
    for (let z = 1; z < 100; z++) {
      const d = ndcDepth(0.5, 100, z);
      expect(d).toBeGreaterThan(last);
      last = d;
    }
    expect(ndcDepth(0.1, 1000, 0.2)).toBeCloseTo(0.5, 3);
  });
  it('quantização: extremos exatos e erro de até meio passo', () => {
    expect([quantize(0, 8), quantize(1, 8), quantize(0.5, 8)]).toEqual([0, 255, 128]);
    for (const d of [0.123, 0.77, 0.999]) expect(Math.abs(quantize(d, 16) / 65535 - d)).toBeLessThanOrEqual(0.5 / 65535);
    expect(quantize(0.1, 32)).toBe(Math.fround(0.1));
  });
  it('a resolução estimada bate com a diferença real de um passo', () => {
    const d = quantize(ndcDepth(0.5, 1000, 20), 24);
    const step = distanceAt(0.5, 1000, (d + 1) / (2 ** 24 - 1)) - distanceAt(0.5, 1000, d / (2 ** 24 - 1));
    expect(resolution(0.5, 1000, 24, 20)! / step).toBeCloseTo(1, 2);
    expect(resolution(0.5, 1000, 16, 40)! / resolution(0.5, 1000, 16, 20)!).toBeCloseTo(4);
    expect(resolution(0.5, 1000, 32, 20)).toBeNull();
  });
  it('a imagem de opacos não depende da ordem; o trabalho depende', () => {
    const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
    const results = orders.map((order) => renderDepth({ ...base, order }));
    results.forEach((r) => {
      expect(r.visible).toEqual(results[0].visible);
      expect([r.wrong, r.fragments, r.shown]).toEqual([0, 896, 576]);
    });
    // Parede 576, baú 14 × 10, personagem 12 × 15: de trás para a frente, tudo passa.
    expect(results[0].passed).toBe(576 + 140 + 180);
    expect(results[5].passed).toBe(576);
  });
  it('less × less-equal decidem o empate', () => {
    const twin: Depth = { ...base, bodies: [{ ...base.bodies[1] }, { ...base.bodies[1] }, base.bodies[2]], order: [0, 1] };
    expect(renderDepth(twin).visible[10 * 32 + 5]).toBe(0);
    expect(renderDepth({ ...twin, func: 'lessEqual' }).visible[10 * 32 + 5]).toBe(1);
  });
  it('sem escrita ou com always vale a ordem de desenho; greater contra 1 rejeita tudo', () => {
    expect(renderDepth({ ...base, order: [2, 1, 0], write: false }).visible[10 * 32 + 20]).toBe(0);
    expect(renderDepth({ ...base, order: [2, 1, 0], func: 'always' }).visible[10 * 32 + 20]).toBe(0);
    expect(renderDepth({ ...base, func: 'greater' }).passed).toBe(0);
  });
  it('fora de near–far não há fragmentos', () => {
    expect(renderDepth({ ...base, near: 5, far: 15 }).fragments).toBe(180);
  });
  it('z-fighting: 16 bits com near 0,01 erra; near 0,5 acerta; aproximar o far não resolve', () => {
    const poster: Depth = { ...base, bodies: DEPTH[1].bodies, bits: 16, near: 0.01 };
    expect(renderDepth(poster).wrong).toBeGreaterThan(0);
    expect(renderDepth({ ...poster, far: 50 }).wrong).toBeGreaterThan(0);
    expect(renderDepth({ ...poster, near: 0.5 }).wrong).toBe(0);
    expect(renderDepth({ ...poster, bits: 24 }).wrong).toBe(0);
  });
});

describe('texturas', () => {
  const base: T.Config = textureX.initial;
  it('bilinear: no centro é o texel; entre dois centros, a média', () => {
    const level = Float32Array.from([0, 1, 1, 0]);
    expect(T.sampleLevel(level, 2, 0.25, 0.25, 'bilinear')).toBe(0);
    expect(T.sampleLevel(level, 2, 0.5, 0.25, 'bilinear')).toBe(0.5);
    expect(T.sampleLevel(level, 2, 0.5, 0.5, 'bilinear')).toBe(0.5);
    // Um quarto do caminho: 0 · 0,75 + 1 · 0,25.
    expect(T.sampleLevel(level, 2, 0.375, 0.25, 'bilinear')).toBeCloseTo(0.25);
  });
  it('nearest escolhe o texel que contém a coordenada, e fora de [0, 1) repete', () => {
    const level = Float32Array.from([0.1, 0.2, 0.3, 0.4]);
    expect(T.sampleLevel(level, 2, 0.49, 0.1, 'nearest')).toBeCloseTo(0.1);
    expect(T.sampleLevel(level, 2, 0.5, 0.1, 'nearest')).toBeCloseTo(0.2);
    expect(T.sampleLevel(level, 2, 1.25, -0.25, 'nearest')).toBeCloseTo(0.3);
    expect(T.sampleLevel(level, 2, -0.75, 0.25, 'bilinear')).toBeCloseTo(T.sampleLevel(level, 2, 0.25, 0.25, 'bilinear'));
  });
  it('cada mip é a média 2 × 2 do anterior, e a média global se conserva', () => {
    const chain = T.mipChain(16);
    expect(chain.map((l) => l.length)).toEqual([256, 64, 16, 4, 1]);
    const mean = (l: Float32Array) => l.reduce((s, x) => s + x, 0) / l.length;
    chain.forEach((l) => expect(mean(l)).toBeCloseTo(mean(chain[0]), 5));
    expect(chain[1][0]).toBeCloseTo((chain[0][0] + chain[0][1] + chain[0][16] + chain[0][17]) / 4);
  });
  it('LOD analítico bate com diferenças finitas e cresce para o horizonte', () => {
    const c = { height: 1, repeat: 1, size: 256 };
    const at = (x: number, y: number) => T.floorUv(c, x, y);
    for (const [x, y] of [[48, 20], [10, 40], [90, 5]]) {
      const h = 1e-4;
      const dx = Math.hypot(at(x + h, y).u - at(x - h, y).u, at(x + h, y).v - at(x - h, y).v) / (2 * h);
      const dy = Math.hypot(at(x, y + h).u - at(x, y - h).u, at(x, y + h).v - at(x, y - h).v) / (2 * h);
      expect(T.lodAt(c, x, y)).toBeCloseTo(Math.log2(Math.max(dx, dy) * 256), 4);
    }
    for (let y = 1; y < T.HEIGHT; y++) expect(T.lodAt(c, 48, y)).toBeLessThan(T.lodAt(c, 48, y - 1));
  });
  it('dobrar o lado da textura soma 1 ao LOD', () => {
    expect(T.lodAt({ height: 1, repeat: 1, size: 512 }, 30, 30) - T.lodAt({ height: 1, repeat: 1, size: 256 }, 30, 30)).toBeCloseTo(1);
  });
  it('interpolar entre mips: LOD inteiro usa um só nível, e LOD fora da faixa é limitado', () => {
    const c = { size: 64, filter: 'bilinear', mips: 'linear' } as const;
    const one = T.sampleLevel(T.mipChain(64)[2], 16, 0.3, 0.7, 'bilinear');
    expect(T.sample(c, 0.3, 0.7, 2)).toBeCloseTo(one);
    const three = T.sampleLevel(T.mipChain(64)[3], 8, 0.3, 0.7, 'bilinear');
    expect(T.sample(c, 0.3, 0.7, 2.25)).toBeCloseTo(one * 0.75 + three * 0.25);
    expect(T.sample(c, 0.3, 0.7, 99)).toBeCloseTo(T.mipChain(64).at(-1)![0]);
    expect(T.sample(c, 0.3, 0.7, -5)).toBeCloseTo(T.sample(c, 0.3, 0.7, 0));
  });
  it('mips reduzem o erro na redução; bilinear sozinho não o corta à metade', () => {
    const nearest = T.render(base).rms;
    const bilinear = T.render({ ...base, filter: 'bilinear' }).rms;
    const trilinear = T.render({ ...base, filter: 'bilinear', mips: 'linear' }).rms;
    expect(bilinear).toBeGreaterThan(nearest / 2);
    expect(trilinear).toBeLessThan(bilinear);
  });
  it('na ampliação os mips não mudam nada', () => {
    const c: T.Config = { ...base, size: 16, repeat: 0.05, height: 0.25, filter: 'bilinear', mips: 'linear' };
    const r = T.render(c);
    expect(r.lodMax).toBeLessThanOrEqual(0);
    expect(r.changed).toBe(0);
  });
  it('memória por formato, com blocos mínimos', () => {
    expect(T.bytes(1024, 'rgba8', false)).toBe(4_194_304);
    expect(T.bytes(1024, 'rgba8', true)).toBe(5_592_404);
    expect(T.bytes(1024, 'bc7', false)).toBe(1_048_576);
    expect(T.bytes(1024, 'bc1', false)).toBe(524_288);
    expect([4, 2, 1].map((n) => T.levelBytes(n, 'bc1'))).toEqual([8, 8, 8]);
    // 16 → 8 → 4 → 2 → 1 em BC7: 16 + 4 + 1 + 1 + 1 blocos.
    expect(T.bytes(16, 'bc7', true)).toBe(23 * 16);
  });
  it('texels por amostra', () => {
    expect([T.fetches({ filter: 'nearest', mips: 'none' }), T.fetches({ filter: 'bilinear', mips: 'nearest' }), T.fetches({ filter: 'bilinear', mips: 'linear' })]).toEqual([1, 4, 8]);
  });
});

describe('iluminação', () => {
  const base: Light = { ...lightX.initial, ambient: 0 };
  it('n · l: 0°, 60°, 90° e por trás', () => {
    const at = (azimuth: number) => shade({ ...base, azimuth }, [0, 0, 1]);
    expect(at(0).diffuse).toBeCloseTo(0.8);
    expect(at(60).diffuse).toBeCloseTo(0.4);
    expect(at(90).diffuse).toBeCloseTo(0);
    expect(at(180)).toMatchObject({ ndotl: -1, specular: 0 });
    expect(at(180).diffuse).toBeCloseTo(0);
  });
  it('a direção da luz tem comprimento 1', () => {
    for (const [a, e] of [[0, 0], [45, 30], [-170, -80]]) expect(length(lightDirection(a, e))).toBeCloseTo(1);
    close(lightDirection(0, 90), [0, 1, 0]);
  });
  it('Phong à mão: luz a 30° da normal, observador na normal → cos 30° ^ s', () => {
    const c = Math.cos(Math.PI / 6);
    expect(shade({ ...base, model: 'phong', specular: 1, azimuth: 30, shininess: 4 }, [0, 0, 1]).specular).toBeCloseTo(c ** 4);
    // O vetor do meio fica a 15°.
    expect(shade({ ...base, model: 'blinn', specular: 1, azimuth: 30, shininess: 4 }, [0, 0, 1]).specular).toBeCloseTo(Math.cos(Math.PI / 12) ** 4);
  });
  it('no alinhamento perfeito o expoente não importa; a normalização importa', () => {
    for (const shininess of [1, 16, 256]) expect(shade({ ...base, model: 'blinn', specular: 1, shininess }, [0, 0, 1]).specular).toBeCloseTo(1);
    expect(shade({ ...base, model: 'blinn', specular: 1, shininess: 16, normalized: true }, [0, 0, 1]).specular).toBeCloseTo(24 / (8 * Math.PI));
  });
  it('a difusa não depende do observador, e a soma é linear na intensidade', () => {
    const one = shade({ ...base, model: 'phong', azimuth: 40 }, [0.2, 0.3, 1]);
    const two = shade({ ...base, model: 'phong', azimuth: 40, intensity: 2 }, [0.2, 0.3, 1]);
    expect(two.total).toBeCloseTo(one.total * 2);
  });
  it('Blinn-Phong tem brilho maior que Phong com o mesmo expoente; expoente maior encolhe', () => {
    const c: Light = { ...base, azimuth: 30, elevation: 20 };
    const blinn = renderLight({ ...c, model: 'blinn' }).highlight;
    expect(blinn).toBeGreaterThan(renderLight({ ...c, model: 'phong' }).highlight);
    expect(renderLight({ ...c, model: 'blinn', shininess: 128 }).highlight).toBeLessThan(blinn);
  });
  it('a inversa transposta mantém a normal perpendicular; a matriz da posição, não', () => {
    for (const [px, py] of [[1, 0], [0.6, 0.4], [-1.5, 0.3]]) {
      const right = surface({ stretch: 2, normalMatrix: true }, px, py)!;
      const wrong = surface({ stretch: 2, normalMatrix: false }, px, py)!;
      expect(dot(right.normal, right.tangent)).toBeCloseTo(0);
      expect(Math.abs(dot(wrong.normal, wrong.tangent))).toBeGreaterThan(0.1);
    }
    expect(surface({ stretch: 1, normalMatrix: false }, 0.5, 0.2)!.normal).toEqual(surface({ stretch: 1, normalMatrix: true }, 0.5, 0.2)!.normal);
    expect(surface({ stretch: 1, normalMatrix: true }, 1.01, 0)).toBeNull();
  });
  it('a normal sempre tem comprimento 1', () => {
    for (let x = -1.9; x < 2; x += 0.19) expect(length(surface({ stretch: 2, normalMatrix: true }, x, 0.1)!.normal)).toBeCloseTo(1);
  });
  it('luz de frente ilumina tudo o que se vê; de lado, metade', () => {
    const front = renderLight({ ...base });
    expect(front.lit).toBe(front.inside);
    const side = renderLight({ ...base, azimuth: 90 });
    expect(side.lit / side.inside).toBeCloseTo(0.5, 2);
  });
  it('codifica o ponto do programa e recusa o resto', () => {
    const p = decodeLight(encodeLight(normalize([1, 2, 3]), lightDirection(30, 20), 16))!;
    expect(p.shininess).toBe(16);
    expect(p.n[2]).toBeCloseTo(0.802);
    for (const bad of ['', '0,0,0,0,0,1,16', '0,0,1,0,0,1,0', '0,0,1,0,0,1,999', '0,0,1,0,0,x,16']) expect(decodeLight(bad)).toBeNull();
  });
});

describe('frame budget', () => {
  const base = budgetX.initial;
  it('orçamentos dos quatro alvos', () => {
    expect(([30, 40, 60, 120] as const).map((target) => evaluate({ ...base, target }).budget)).toEqual([1000 / 30, 25, 1000 / 60, 1000 / 120]);
  });
  it('megapixels e escala ao quadrado', () => {
    expect(megapixels({ resolution: '1440p', scale: 1 })).toBeCloseTo(3.6864);
    expect(megapixels({ resolution: '2160p', scale: 0.5 })).toBeCloseTo(megapixels({ resolution: '1080p', scale: 1 }));
  });
  it('GPU à mão: 4 ms fixos + 4 ms por megapixel', () => {
    expect(evaluate(base).gpu).toBeCloseTo(4 + 4 * 3.6864);
    expect(evaluate({ ...base, scale: 0.7 }).gpu).toBeCloseTo(4 + 4 * 3.6864 * 0.49);
  });
  it('sobreposto: o maior estágio; em série: a soma', () => {
    const r = evaluate(base);
    expect(r.interval).toBeCloseTo(18.7456);
    expect(r.limiting).toEqual(['GPU']);
    expect(evaluate({ ...base, pipelined: false }).interval).toBeCloseTo(18.7456 + 15);
    expect(r.latency).toBeCloseTo(18.7456 + 15);
  });
  it('cortar fora do gargalo não muda o intervalo; em série muda', () => {
    expect(evaluate({ ...base, game: 4 }).interval).toBe(evaluate(base).interval);
    expect(evaluate({ ...base, pipelined: false }).interval - evaluate({ ...base, pipelined: false, game: 4 }).interval).toBeCloseTo(4);
  });
  it('lei de Amdahl: limites e caso intermediário', () => {
    expect(amdahl(8, 0, 16)).toBe(8);
    expect(amdahl(8, 1, 4)).toBe(2);
    expect(amdahl(8, 0.5, 4)).toBe(5);
    expect(amdahl(8, 0.5, 1)).toBe(8);
  });
  it('vsync: 16 ms → 60; 17 ms → 30; em 120 Hz, 25 ms → 40; o múltiplo exato não pula um período', () => {
    const of = (game: number, refresh: number) => evaluate({ ...base, passes: [], game, vsync: true, refresh });
    expect(of(16, 60).fps).toBeCloseTo(60);
    expect(of(17, 60).fps).toBeCloseTo(30);
    expect(of(17, 120).shown).toBeCloseTo(25);
    expect(of(1000 / 60, 60).fps).toBeCloseTo(60);
    expect(of(0, 60).fps).toBeCloseTo(60);
  });
  it('cumprir o alvo é caber no orçamento, inclusive no limite', () => {
    const of = (game: number) => evaluate({ ...base, passes: [], game, target: 40 }).meets;
    expect([of(25), of(25.01)]).toEqual([true, false]);
  });
  it('a soma dos passes é a GPU', () => {
    const r = evaluate(base);
    expect(r.gpuPasses.reduce((s, x) => s + x, 0)).toBeCloseTo(r.gpu);
    expect(r.gpuPasses).toHaveLength(DEFAULT_PASSES.length);
  });
});

describe('investigações do Rendering', () => {
  const answer = (x: { initial: object; observe: (s: never) => object; investigations: { id: string; setup?: object; reached: (o: never, s: never) => boolean; measure: (o: never, s: never) => unknown }[] }, id: string, patch: object) => {
    const i = x.investigations.find((k) => k.id === id)!;
    const start = { ...x.initial, ...i.setup };
    expect(i.reached(x.observe(start as never) as never, start as never), `${id} já resolvida`).toBe(false);
    const s = { ...start, ...patch };
    expect(i.reached(x.observe(s as never) as never, s as never), id).toBe(true);
    return i.measure(x.observe(s as never) as never, s as never);
  };
  it('transformações', () => {
    expect(answer(transformX, 'ordem', { order: 'RTS' })).toBe(-5);
    expect(answer(transformX, 'divisao', { position: [0, 0, -9] })).toBe(8);
    expect(answer(transformX, 'atras', { position: [0, 0, 8] })).toBe('sim');
  });
  it('rasterização', () => {
    expect(answer(rasterX, 'aresta', { rule: 'inclusive' })).toBe(17);
    expect(answer(rasterX, 'fino', { vertices: [{ x: 3, y: 6.6, w: 1, attr: 0 }, { x: 29, y: 6.7, w: 1, attr: 1 }, { x: 29, y: 6.9, w: 1, attr: 1 }, { x: 16, y: 19, w: 1, attr: 0 }] })).toBe('nao');
    expect(answer(rasterX, 'perspectiva', { py: 11 })).toBe('menor');
  });
  it('profundidade', () => {
    expect(answer(depthX, 'ordem', { order: [2, 1, 0] })).toBe('trabalho');
    expect(answer(depthX, 'metade', { near: 0.1 })).toBeCloseTo(0.2);
    expect(answer(depthX, 'z-fighting', { near: 0.5 })).toBe('near');
    expect(depthX.investigations[0].verify.answer()).toBe('parede');
  });
  it('texturas', () => {
    expect(answer(textureX, 'memoria', { size: 1024, mips: 'linear' })).toBeCloseTo(33.3);
    expect(answer(textureX, 'distancia', { filter: 'bilinear' })).toBe('nao');
    expect(answer(textureX, 'sem-efeito', { size: 16, repeat: 0.05, height: 0.25 })).toBe('nao');
  });
  it('iluminação', () => {
    expect(answer(lightX, 'cosseno', { azimuth: 60 })).toBeCloseTo(0.4);
    expect(answer(lightX, 'brilho', { model: 'blinn' })).toBe('blinn');
    expect(answer(lightX, 'normais', { stretch: 2 })).toBe('nao');
  });
  it('frame budget', () => {
    expect(answer(budgetX, 'gargalo', { game: 4 })).toBe(0);
    expect(answer(budgetX, 'escala', { scale: 0.7 })).toBeCloseTo(11.23);
    expect(answer(budgetX, 'vsync', { scale: 0.95 })).toBe(30);
  });
});
