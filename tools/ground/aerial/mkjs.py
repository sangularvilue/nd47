import json,os,sys
S=os.environ['S'];d=json.load(open(S+'/out_east/patch.json'));q=lambda o:','.join(str(round(v*10)) for p in o for v in p)
r=lambda a:"['%s'%s]"%(q(a['o']),''.join(",'%s'"%q(h) for h in a['hl']))
L=["// Paving the survey leaves out, read off the state's public aerial (Indiana Current Imagery, IndianaMap; trees bare) by tools/ground: outline, then its holes, in decimetres east and north.",
"// Checked one by one by eye; building sites, roofs, beds of pale stone and yards behind fences are left out."]
for n,t in (('PLAZA','plaza'),('PAVED','paved'),('ASPHALT','asphalt')): L.append('export const %s = ['%n+',\n  '.join(r(a) for a in d['areas'] if a['t']==t)+'];')
L.append("export const ISLANDS = ["+', '.join("'%s'"%q(o) for o in d['holes'][:1])+'];')
open(S+'/wt/street3/src/signature/paving.data.js','w').write('\n'.join(L)+'\n')
