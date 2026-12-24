from pathlib import Path
import argparse
from PIL import Image,ImageOps
import json,csv,io,subprocess
parser=argparse.ArgumentParser(description='Build Wger photo pairs from reviewed video IDs and frame positions.')
parser.add_argument('--index',type=Path,required=True)
parser.add_argument('--licenses',type=Path,required=True)
parser.add_argument('--clips',type=Path,required=True)
parser.add_argument('--choices',type=Path,required=True)
parser.add_argument('--ffmpeg',default='ffmpeg')
args=parser.parse_args()
base=Path('client/public')
credits=base/'movement/photo-pairs/credits.json'
m={row['name'].lower():row for row in json.loads(credits.read_text())}
inventory={r['exercise']:r for r in json.load(open('server/staging/workout-media-report.json'))}
index=json.load(args.index.open())['results']
license_map={r['id']:r for r in json.load(args.licenses.open())['results']}
ff=args.ffmpeg
choices=json.loads(args.choices.read_text())
for name,code,start,finish in choices:
 v=next(v for x in index for v in x['videos'] if (str(v['id'])==code or v['video'].split('/')[-1].startswith(code)))
 if v['license_author']!='Goulart' or not license_map[v['license']]['url'].startswith('https://creativecommons.org/licenses/by-sa/4.0/'):
  raise ValueError('Confirm the licence again for '+name)
 clip=args.clips/(code+'.mp4')
 if clip.stat().st_size!=v['size']:
  raise ValueError('Clip size differs from Wger metadata for '+name)
 category=inventory[name]['category'].lower()
 folder=base/'movement/photo-pairs'/category/name.lower().replace(' ','-')
 folder.mkdir(parents=True,exist_ok=True)
 frames=[]
 for t in [start,finish]:
  data=subprocess.check_output([str(ff),'-loglevel','error','-i',str(clip),'-vf',f'fps=1,select=eq(n\\,{t})','-frames:v','1','-f','image2pipe','-vcodec','png','-'])
  frames.append(ImageOps.pad(Image.open(io.BytesIO(data)).convert('RGB'),(480,360),color='#141717'))
 assert frames[0].tobytes()!=frames[1].tobytes()
 frames[0].save(folder/'start.webp',quality=86)
 frames[0].save(folder/'positions.webp',save_all=True,append_images=frames[1:],duration=1200,loop=0,quality=87)
 m[name.lower()]={'name':name,'creator':v['license_author'],'license':'CC BY-SA 4.0','licenseUrl':license_map[v['license']]['url'],'sourceUrl':v['video'],'changes':'Two stills selected from the source video','thumbnailUrl':'/'+str((folder/'start.webp').relative_to(base)),'pairUrl':'/'+str((folder/'positions.webp').relative_to(base))}
credits.write_text(json.dumps(list(m.values()),indent=2)+'\n')
p=Path('server/staging/exercise-media-review.csv')
with p.open() as f:rows=list(csv.reader(f))
for row in rows:
 if r:=m.get(row[1].lower()):row[2:4]=['Licensed photo pair',r['sourceUrl']]
with p.open('w') as f:csv.writer(f).writerows(rows)
print(len(m))
