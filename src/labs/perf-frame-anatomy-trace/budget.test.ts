import {describe,it,expect} from 'vitest';
import {frameBudget} from './budget';
describe('frame budget: modelo idealizado',()=>{
 it('distingue intervalo sustentável de soma serial',()=>{
  const r=frameBudget({targetFps:60,game:6,render:4,rhi:2,gpuPasses:[5,9]});
  expect(r.interval).toBe(14);expect(r.serial).toBe(26);expect(r.limiting).toEqual(['GPU']);expect(r.margin).toBeCloseTo(2.6667,3);
 });
 it('otimizar GPU não remove um gargalo de CPU',()=>{
  const a={targetFps:60,game:20,render:4,rhi:2,gpuPasses:[5,9]};
  expect(frameBudget(a).interval).toBe(frameBudget({...a,gpuPasses:[1,2]}).interval);
 });
 it('identifica empate de estágios',()=>expect(frameBudget({targetFps:30,game:10,render:4,rhi:2,gpuPasses:[10]}).limiting).toEqual(['Game','GPU']));
});
