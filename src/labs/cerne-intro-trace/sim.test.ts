import { describe, expect, it } from 'vitest';
import { trace } from './sim';
describe('cerne-intro-trace', () => {
  it('acompanha o estado sem antecipar instruções', () => {
    expect(trace(100,25,0)).toEqual({health:null,output:null});
    expect(trace(100,25,1)).toEqual({health:100,output:null});
    expect(trace(100,25,2)).toEqual({health:75,output:null});
    expect(trace(100,25,3)).toEqual({health:75,output:'75'});
  });
  it('não inventa um limite de vida que não existe no código', () => {
    expect(trace(10,20,3)).toEqual({health:-10,output:'-10'});
  });
  it('produz o mesmo estado ao retornar ao passo anterior', () => {
    trace(50,20,3);
    expect(trace(50,20,1).health).toBe(50);
  });
});
