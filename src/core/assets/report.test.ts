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
  references:[{game:'poe1',patch:'p',category:'equipment',assetId:'same',operations:['display']}],
};
const allowedPolicy = new Map([['fixture', { source:'fixture', decisions:{ display:{ state:'allowed' as const, evidenceRef:'synthetic-test' } } }]]);
describe('synthetic asset validation report',()=>{
  it('keeps game identities independent and emits explicit zero buckets; missing art is noncritical',()=>{
    const report=validateAssetReport(registry(),manifest,allowedPolicy);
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
      'UNSUPPORTED_FORMAT','CHECKSUM_UNVERIFIABLE','OPERATION_NOT_ALLOWED','INVALID_PASSIVE_NODE_MAPPING',
    ]));
    expect(reportHasCriticalFindings(report)).toBe(true);
    const digest='a'.repeat(64);
    const good=validateAssetReport(registry(),{...manifest,references:[{...manifest.references[0],content:'fixture',suppliedSha256:digest}]},allowedPolicy,()=>digest);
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
    expect(result.operationDecisions).toContainEqual(expect.objectContaining({
      game:'poe2', id:'same', operation:'display', state:'denied', evidenceRef:'synthetic-test',
    }));
  });
  it('reports allowed, denied, and unresolved operation decisions with deterministic evidence',()=>{
    const r=registry();
    const policy=new Map([['fixture',{source:'fixture',decisions:{
      display:{state:'allowed' as const,evidenceRef:'allow-proof'},
      cache:{state:'denied' as const,evidenceRef:'deny-proof'},
    }}]]);
    const report=validateAssetReport(r,{...manifest,references:[{
      ...manifest.references[0], operations:['display','cache','convert'],
    }]},policy);
    expect(report.operationDecisions).toEqual([
      expect.objectContaining({operation:'cache',state:'denied',evidenceRef:'deny-proof'}),
      expect.objectContaining({operation:'convert',state:'unresolved',evidenceRef:null}),
      expect.objectContaining({operation:'display',state:'allowed',evidenceRef:'allow-proof'}),
    ]);
  });
  it('requires explicit valid intended use and validates registry checksums',()=>{
    const r=registry();
    const target=r.assets.get('poe1')!.get('same')!;
    const missingUse=validateAssetReport(r,{...manifest,references:[{...manifest.references[0],operations:[]}]});
    expect(missingUse.findings.map(f=>f.code)).toContain('INVALID_INTENDED_USE');
    target.provenance.checksum='malformed';
    const malformed=validateAssetReport(r,manifest);
    expect(malformed.findings.map(f=>f.code)).toContain('CHECKSUM_INVALID');
    target.provenance.checksum='b'.repeat(64);
    const mismatch=validateAssetReport(r,{...manifest,references:[{...manifest.references[0],content:'fixture'}]},new Map(),()=> 'a'.repeat(64));
    expect(mismatch.findings.map(f=>f.code)).toContain('CHECKSUM_INVALID');
  });
  it('detects conflicting checksums even without content and reports unverifiable bytes',()=>{
    const r=registry();
    r.assets.get('poe1')!.get('same')!.provenance.checksum='a'.repeat(64);
    const report=validateAssetReport(r,{...manifest,references:[{
      ...manifest.references[0], suppliedSha256:'b'.repeat(64),
    }]},allowedPolicy);
    expect(report.findings.map(f=>f.code)).toContain('CHECKSUM_INVALID');
    expect(report.findings.map(f=>f.code)).toContain('CHECKSUM_UNVERIFIABLE');
  });
  it('keeps coverage deterministic across patch/category buckets and primary/variant formats',()=>{
    const r=registry();
    const target=r.assets.get('poe1')!.get('same')!;
    target.representation.format='png';
    target.variants=[{id:'small',representation:{kind:'glyph',format:'webp'}}];
    const expanded:AssetValidationManifest={
      buckets:[
        {game:'poe1',patch:'z',category:'skills-gems'},
        {game:'poe1',patch:'a',category:'equipment'},
      ],
      references:[
        {game:'poe1',patch:'z',category:'skills-gems',assetId:'same',operations:['display'],supportedFormats:['png','webp'],variantIds:['small']},
        {game:'poe1',patch:'a',category:'equipment',assetId:'same',operations:['display'],supportedFormats:['png']},
      ],
    };
    expect(validateAssetReport(r,expanded,allowedPolicy).coverage.map(({patch,category})=>[patch,category]))
      .toEqual([['a','equipment'],['z','skills-gems']]);
    expect(reportHasCriticalFindings(validateAssetReport(r,expanded,allowedPolicy))).toBe(false);
  });
});
