"""표고 원본을 모델이 쓰는 작은 파일(data/terrain.npz)로 줄인다. 원본을 다시 받을 때만 필요하다.
  python prepare_data.py <원본 폴더>
원본 폴더: n37.tif, n36.tif (Copernicus_DSM_COG_10_N37_00_E128_00_DEM.tif 와 N36, https://copernicus-dem-30m.s3.amazonaws.com)
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
좌표: x 동쪽, y 북쪽 [m], 원점 북위 37.0320도 동경 128.4800도. 필요한 것: numpy, Pillow"""
import math, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
LAT, LON = 37.0320, 128.4800; KX, KY = 111320*math.cos(math.radians(LAT)), 110990; dem = np.vstack([np.array(Image.open(f'{sys.argv[1]}/{n}.tif')) for n in ('n37', 'n36')])
def grid(x0, x1, y0, y1, s):
    X, Y = np.meshgrid(np.arange(x0, x1+1, s), np.arange(y0, y1+1, s)); fx, fy = (LON+X/KX-128)*3600, (38-LAT-Y/KY)*3600; i, j = np.floor(fx).astype(int), np.floor(fy).astype(int); u, v = fx-i, fy-j
    return (dem[j, i]*(1-u)+dem[j, i+1]*u)*(1-v)+(dem[j+1, i]*(1-u)+dem[j+1, i+1]*u)*v
f = os.path.dirname(os.path.abspath(__file__))+'/data/terrain.npz'
np.savez_compressed(f, near=np.round(grid(-1800, 1800, -1800, 1800, 25)*10).astype(np.int16), far=np.round(grid(-18000, 18000, -18000, 18000, 200)*2).astype(np.int16)); print(os.path.getsize(f))
