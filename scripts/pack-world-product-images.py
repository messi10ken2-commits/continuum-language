"""Pack the offline shared-model renders into one WebP sheet per World language."""
from PIL import Image
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parent.parent
ids=['house-coffee','cafe-cake','green-tea','rice-ball','city-notebook','short-stories','takoyaki','osaka-postcard','local-snack','market-fruit','market-pantry','market-bakery','market-craft']
out=root/'public/world-products';files=[]
for lang in ['ja','en','es','pt']:
 sheet=Image.new('RGB',(2048,1536),'#f1eee6')
 for i,item in enumerate(ids):
  if lang=='ja' and i>=9:continue
  im=Image.open(root/'.media-build/products'/f'{lang}-{item}.png').convert('RGB')
  if im.size!=(512,384):raise ValueError('Unexpected render size')
  sheet.paste(im,(i%4*512,i//4*384))
 path=out/f'retail-v2-{lang}.webp';sheet.save(path,quality=88,method=6)
 files.append({'path':'/world-products/'+path.name,'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
recipe=['continuum-world-shop-products.mjs','continuum-world-product-catalog.mjs','continuum-world-market-stock.mjs','continuum-world-retail-textures.mjs','scripts/world-product-studio.mjs','public/world-products/organic-surfaces-v1.webp']
digest=hashlib.sha256()
for source in recipe:digest.update((root/source).read_bytes())
(out/'manifest.json').write_text(json.dumps({'revision':'retail-v2','grid':[4,4],'tile':[512,384],'items':ids,'recipe':recipe,'recipeSha256':digest.hexdigest(),'files':files,'surfaceSource':'AI-generated photographic material atlas created for this project; original fictional product packaging.','regenerate':'PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 node scripts/build-world-product-images.mjs && python3 scripts/pack-world-product-images.py'},ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'sheets':len(files),'bytes':sum(f['bytes'] for f in files)}))
