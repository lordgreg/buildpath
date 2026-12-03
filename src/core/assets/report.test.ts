import { describe, expect, it } from 'vitest';
import { createEmptyRegistry } from './validate';
import type { Asset } from './types';
import { validateAssetReport, reportHasCriticalFindings, type AssetValidationManifest } from './report';

const asset = (game: 'poe1'|'poe2', id: string): Asset => ({
  game, id, name:id, representation:{kind:'glyph',format:'synthetic'}, provenance:{source:'fixture'},
});
const registry = () => {
  const r=createEmptyRegistry({version:'test',generatedAt:'synthetic'});
  r.assets.get('poe1')!.set('same',asset('poe1','same'));
  r.assets.get('poe2')!.set('same',asset('poe2','same'));
  return r;
};
const manifest: AssetValidationManifest = {
  buckets:[
    {game:'poe1',patch:'p',category:'equipment'},
    {game:'poe2',patch:'p',category:'equipment'},
  ],
  references:[{game:'poe1',patch:'p',category:'equipment',assetId:'same'}],
};
describe('synthetic asset validation report',()=>{
  it('keeps game identities independent and emits explicit zero buckets; missing art is noncritical',()=>{
    const report=validateAssetReport(registry(),manifest);
    expect(report.coverage).toHaveLength(2);
    expect(report.coverage[1]).toMatchObject({game:'poe2',references:0,resolved:0});
    expect(report.findings).toContainEqual(expect.objectContaining({code:'MISSING_ARTWORK',severity:'noncritical'}));
    expect(reportHasCriticalFindings(report)).toBe(false);
  });
  it('reports unknown references and duplicate refs critically, deterministically',()=>{
    const bad={...manifest,references:[...manifest.references,{...manifest.references[0]},{...manifest.references[0],assetId:'unknown'}]};
    const a=validateAssetReport(registry(),bad);
    const b=validateAssetReport(registry(),{...bad,references:[...bad.references].reverse()});
    expect(reportHasCriticalFindings(a)).toBe(true);
    expect(a).toEqual(b);
  });
  it('checks supplied format, checksum, permission and passive mapping without filesystem access',()=>{
    const bad:AssetValidationManifest={...manifest,references:[{
      ...manifest.references[0], supportedFormats:['png'], content:'fixture', suppliedSha256:'0'.repeat(64), operations:['display'],
    }],passiveNodes:[{game:'poe1',patch:'p',nodeId:'node'}],passiveMappings:[{game:'poe1',patch:'p',nodeId:'missing',assetId:'same'}]};
    const report=validateAssetReport(registry(),bad);
    expect(report.findings.map(f=>f.code)).toEqual(expect.arrayContaining([
      'UNSUPPORTED_FORMAT','CHECKSUM_INVALID','OPERATION_NOT_ALLOWED','INVALID_PASSIVE_NODE_MAPPING',
    ]));
    expect(reportHasCriticalFindings(report)).toBe(true);
    const digest='a'.repeat(64);
    const good=validateAssetReport(registry(),{...manifest,references:[{...manifest.references[0],content:'fixture',suppliedSha256:digest}]},new Map(),()=>digest);
    expect(good.findings).toHaveLength(0);
  });
  it('distinguishes a cross-game reference and honors explicit denied permission decisions',()=>{
    const r=registry();
    r.assets.get('poe2')!.set('poe2-only',asset('poe2','poe2-only'));
    const policy=new Map([['fixture',{source:'fixture',decisions:{display:{state:'denied' as const,evidenceRef:'synthetic-test'}}}]]);
    const result=validateAssetReport(r,{
      ...manifest,
      references:[
        {game:'poe1',patch:'p',category:'equipment',assetId:'poe2-only'},
        {game:'poe2',patch:'p',category:'equipment',assetId:'same',operations:['display']},
      ],
    },policy);
    expect(result.findings.map(({code})=>code)).toContain('CROSS_GAME_REFERENCE');
    expect(result.findings.map(({code})=>code)).toContain('OPERATION_NOT_ALLOWED');
  });
});
