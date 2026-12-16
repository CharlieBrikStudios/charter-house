import json, re, math
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union, nearest_points
d=json.loads(re.search(r'GRV_FIT = (\{.*\});',open('/tmp/gf/grv_rooms.js').read()).group(1))
R=json.load(open('/tmp/gf/rooms.json'))['rooms']
src=open('/home/user/charter-house/3d/js/grv_roof.js').read(); LEV=json.loads(re.search(r'GRV_LEVELS = (\[.*?\]);\n',src).group(1))
DIMS={'bed':lambda x:(x['w']+(1.04 if x.get('sides') else 0),2.12),'wardrobe':lambda x:(x['len'],0.6),'bath':lambda x:(1.7,0.75),'shower':lambda x:(x['w'],x['d']),'basin':lambda x:(0.6,0.45),'wc':lambda x:(0.42,0.6),'kitchen':lambda x:(x['len'],0.62),'sofa':lambda x:(x['len'],0.95),'coffee':lambda x:(0.8,0.8),'rug':lambda x:(0.01,0.01),'dining':lambda x:(1.3 if x['seats']==4 else 1.0,2.0 if x['seats']==4 else 1.7),'plant':lambda x:(0.45,0.45)}
def fp(it):
    w,dd=DIMS[it['t']](it); fx,fz=it['fx'],it['fz']; px,pz=-fz,fx; c=(it['u'],it['v'])
    return Polygon([(c[0]+px*a*w/2+fx*b*dd/2,c[1]+pz*a*w/2+fz*b*dd/2) for a,b in((1,1),(-1,1),(-1,-1),(1,-1))])
spots=[]
for plot in range(1,18):
    rs=[r for r in R if r['plot']==plot]
    for kind,types in (('living',('lounge','lkd','kd')),('bedroom',('bed',))):
        cand=[r for r in rs if r['type'] in types]
        if not cand: continue
        r=max(cand,key=lambda q:q['area']); pg=Polygon(r['poly']).intersection(Polygon(LEV[r['floor']+1]).buffer(-0.58,join_style=2))
        if pg.geom_type=='MultiPolygon': pg=max(pg.geoms,key=lambda q:q.area)
        obs=unary_union([fp(it).buffer(0.35) for it in d['items'] if it['room']==r['id'] and it['t']!='rug'] or [Point(0,0).buffer(0.001)])
        free=pg.buffer(-0.6).difference(obs)
        c=pg.centroid
        if free.is_empty: free=pg.buffer(-0.3).difference(obs)
        if free.is_empty: free=pg.buffer(-0.2).difference(unary_union([fp(it) for it in d['items'] if it['room']==r['id'] and it['t']!='rug']))
        if free.is_empty: p=c
        else: p=nearest_points(free,c)[0]
        # look at the kitchen (living) or the bed (bedroom)
        tgt=[it for it in d['items'] if it['room']==r['id'] and it['t']==('kitchen' if kind=='living' else 'bed')]
        if not tgt: tgt=[it for it in d['items'] if it['room']==r['id'] and it['t'] in ('sofa',)]
        lu,lv=(tgt[0]['u'],tgt[0]['v']) if tgt else (c.x,c.y)
        spots.append({'id':f'p{plot:02d}_{kind}','plot':plot,'f':r['floor'],'u':round(p.x,2),'v':round(p.y,2),'lu':lu,'lv':lv,'room':r['id']})
json.dump(spots,open('/tmp/gf/spots360.json','w'),indent=0); print(len(spots))
