import {describe,it,expect} from 'vitest';
import type {CodeExercise,CppTestCase} from '@/content/schema';
import type {RunResult} from './compilerExplorer';
import {allCasesPassed,casePassed,casesFor,runExerciseCases} from './exerciseCases';
const test:CppTestCase={label:'A',stdin:'2\n',expectedStdout:'4\n'};
const result:RunResult={compiler:{id:'mock',name:'mock'},flags:'',built:true,buildOutput:'',executed:true,stdout:'4\n',stderr:'',exitCode:0,timedOut:false};
const exercise:CodeExercise={id:'x',title:'Teste',kind:'implement',target:'cpp',concepts:[],prompt:'',requirements:[],starter:'',expectedStdout:'4\n',hints:[],solution:{code:'',explanation:''},testCases:[test,{label:'B',stdin:'3\n',expectedStdout:'6\n'}]};
describe('verificação de múltiplos casos',()=>{
 it('preserva contrato legado',()=>expect(casesFor({...exercise,testCases:undefined})).toEqual([{label:'Caso original',stdin:'',expectedStdout:'4\n'}]));
 it('rejeita saída errada, warning, crash e timeout mesmo quando a saída coincide',()=>{expect(casePassed(result,test)).toBe(true);for(const change of [{stdout:'5\n'},{buildOutput:'warning'},{exitCode:1},{timedOut:true},{executed:false},{built:false}])expect(casePassed({...result,...change},test)).toBe(false);});
 it('envia entradas distintas e reprova constante fixa',async()=>{const inputs:string[]=[];const runs=await runExerciseCases(exercise,'source',undefined,async(_s,input)=>{inputs.push(input??'');return result;});expect(inputs).toEqual(['2\n','3\n']);expect(runs.map(r=>r.passed)).toEqual([true,false]);expect(allCasesPassed(exercise,runs)).toBe(false);});
 it('aprova apenas todos os casos',async()=>{const runs=await runExerciseCases(exercise,'source',undefined,async(_s,input)=>({...result,stdout:input==='2\n'?'4\n':'6\n'}));expect(allCasesPassed(exercise,runs)).toBe(true);expect(allCasesPassed(exercise,runs.slice(0,1))).toBe(false);});
 it('interrompe erro de build sem marcar exercício como aprovado',async()=>{let calls=0;const runs=await runExerciseCases(exercise,'source',undefined,async()=>{calls++;return {...result,built:false};});expect(calls).toBe(1);expect(allCasesPassed(exercise,runs)).toBe(false);});
 it('não inicia execução quando abortado',async()=>{const controller=new AbortController();controller.abort();await expect(runExerciseCases(exercise,'source',controller.signal,async()=>result)).rejects.toThrow('cancelada');});
});
