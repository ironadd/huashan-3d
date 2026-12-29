"""Rebuild the signed, quarter-metre local elevation grid from Copernicus GLO-30.
Python 3, numpy, scipy, Pillow. Raw data is cached outside the distributable site.
See public/DATA.txt for the licence and attribution for adapted data.
"""
from pathlib import Path
from urllib.request import urlretrieve
import hashlib,json,sys
import numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
CACHE=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'.dem-cache'
CACHE.mkdir(exist_ok=True,parents=True)
lat,lon,metres,datum=34.4801,110.0774,91800,2087
def load(n,e):
    local=CACHE/f'N{n}E{e}.tif'
    if not local.exists():
        item=f'Copernicus_DSM_COG_10_N{n}_00_E{e}_00_DEM'
        urlretrieve(f'https://copernicus-dem-30m.s3.amazonaws.com/{item}/{item}.tif',local)
    with Image.open(local) as im:
        assert im.size==(3600,3600)
        return np.array(im)
# Samples are grid points including the north and west edges.
d=np.concatenate([load(34,109),load(34,110)],axis=1)
north,west=35,109
axis=np.arange(-18432,18433,24)
z=(north-lat+axis/111100)*3600
x=(lon-west+axis/metres)*3600
h=map_coordinates(d,np.meshgrid(z,x,indexing='ij'),order=1)
assert np.isfinite(h).all() and (h>0).all()
file=ROOT/'public'/'terrain.bin'
np.rint((h-datum)*4).astype('<i2').tofile(file)
print(h.shape, h.min(),h.max(),hashlib.sha256(file.read_bytes()).hexdigest())
