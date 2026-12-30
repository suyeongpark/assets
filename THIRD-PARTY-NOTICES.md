## three.js

The HTML pages built from this repository (3d/blue-dragon/ and each folder in 3d/landmarks/, 3d/nature/, 3d/space/ and 3d/objects/) include three.js
(https://github.com/mrdoob/three.js), used under the following license:

The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

## three-mesh-bvh

The built HTML pages in 3d/nature/ulsanbawi/, 3d/nature/hangang/, 3d/nature/dokdo/, 3d/nature/seongsan-ilchulbong/, 3d/nature/baengnokdam/, 3d/nature/jusangjeolli/, 3d/nature/suncheonman/, 3d/landmarks/bulguksa/, 3d/landmarks/gyeongbokgung/, 3d/landmarks/suwon-hwaseong/, 3d/landmarks/sungnyemun/, 3d/landmarks/guinsa/, 3d/landmarks/janggyeong-panjeon/, 3d/landmarks/cheongwadae/, 3d/landmarks/myeongdong-cathedral/, 3d/landmarks/cheonggyecheon/, 3d/landmarks/gwanghwamun-square/, 3d/landmarks/ddp/, 3d/landmarks/cheomseongdae/, 3d/landmarks/national-assembly/, 3d/landmarks/seoul-station/, 3d/landmarks/incheon-bridge/, 3d/landmarks/gwangan-bridge/, 3d/nature/boseong-tea/, 3d/landmarks/namsan-tower/, 3d/landmarks/lotte-tower/ and 3d/landmarks/incheon-airport/ also include three-mesh-bvh 0.10.1
(https://github.com/gkjohnson/three-mesh-bvh), used under the following license:

MIT License

Copyright (c) 2018 Garrett Johnson

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## OpenStreetMap

3d/landmarks/gwangan-bridge/ contains data derived from OpenStreetMap: coastline, road alignment, hill
positions and the positions and heights of tall buildings (in bridge.py, web/src/geo.json, gwangan_bridge.html
and the surroundings in gwangan_bridge.blend). The beach, buildings, roads and parks in web/src/shore.json are also derived from it.
web/src/geo.json and web/src/shore.json are offered under the ODbL 1.0.

3d/landmarks/bulguksa/ and 3d/landmarks/gyeongbokgung/ use building positions and outlines derived from
OpenStreetMap (in bulguksa.py and palace.py, and the models and pages built from them). The surrounding buildings, roads and
street trees in gyeongbokgung/web/src/data/city.bin.gz are also derived from it and offered under the ODbL 1.0.

3d/nature/hangang/ uses the river, islands, weirs, bridges, roads, parks, land use, buildings, piers and ferry route
from OpenStreetMap, downloaded 2026-12-25 through the Overpass API. The derived data files hangang_data.npz, web/src/nodeul.json and
web/src/isles.json (the islands, downloaded 2026-12-29), web/src/banks.json (the riverside parks),
web/src/geo.json, web/src/city.bin and web/src/cover.png are also offered under the ODbL 1.0.

3d/nature/seongsan-ilchulbong/ uses the coastline, paths, roads, land use, piers and building footprints from
OpenStreetMap. The OpenStreetMap-derived parts of data/seongsan.npz and web/src/scene.bin.gz are also offered under
the ODbL 1.0.

3d/landmarks/incheon-bridge/ uses the bridge alignment, coastline, tidal flats, buildings, runways and navigation aids
from OpenStreetMap. The OpenStreetMap-derived parts of data.json and web/src/geo.json are also offered under the ODbL
1.0.

3d/landmarks/incheon-airport/ uses the runways, taxiways, aprons, terminals, roads, parking, buildings, coastline and the
Incheon Bridge alignment from OpenStreetMap. The OpenStreetMap-derived parts of data.json and web/src/site.json are also
offered under the ODbL 1.0.

3d/landmarks/namsan-tower/ uses the summit buildings, paths, forest, city wall, cable car, roads, buildings, water and parks
from OpenStreetMap. The OpenStreetMap-derived parts of web/src/scene.bin.gz are also offered under the ODbL 1.0.

3d/landmarks/lotte-tower/, 3d/landmarks/ddp/, 3d/landmarks/sungnyemun/ and 3d/landmarks/national-assembly/ use the
surrounding roads, buildings, water and parks from OpenStreetMap. The derived files lotte-tower/web/src/{city,isle,street}.json,
ddp/data.json, ddp/web/src/site.json, national-assembly/web/src/city.json and the OpenStreetMap-derived parts of
sungnyemun/web/src/data.json are also offered under the ODbL 1.0.

3d/landmarks/gwanghwamun-square/ uses the roads, building outlines and heights, planting beds, subway entrances and
statue positions from OpenStreetMap. The OpenStreetMap-derived parts of site_plan.py, web/src/plan.json and
web/src/scene.bin.gz are also offered under the ODbL 1.0.

3d/landmarks/seoul-station/ uses the station and building footprints, tracks, platforms, roads, bus lanes, parks and the
Seoullo 7017 line from OpenStreetMap. The derived files web/src/plan.json, web/src/city.json and web/src/roads.json are
also offered under the ODbL 1.0.

3d/landmarks/cheonggyecheon/ uses the retaining walls, stream line, bridges, stairs and building footprints and heights
from OpenStreetMap. The derived files web/src/city.json and web/src/stream.json are also offered under the ODbL 1.0.

3d/landmarks/naro-space-center/ uses the coastline, roads, building outlines, launch pad outlines and mast positions
from OpenStreetMap, downloaded in December 2026 through the Overpass API. The OpenStreetMap-derived parts of
web/src/site.bin.gz are also offered under the ODbL 1.0.

3d/landmarks/suwon-hwaseong/ uses the wall alignment, facilities, buildings, roads, water and parks from OpenStreetMap.
The OpenStreetMap-derived parts of data/hwaseong.npz and web/src/data/ are also offered under the ODbL 1.0.

3d/landmarks/janggyeong-panjeon/ uses building outlines and paths from OpenStreetMap. The OpenStreetMap-derived parts
of data/haeinsa.npz, web/src/data/halls.json and web/src/data/yard.png are also offered under the ODbL 1.0.

3d/landmarks/guinsa/ uses the outlines of 12 buildings and the course of the road from OpenStreetMap. The
OpenStreetMap-derived parts of layout.py, web/src/meta.json and web/src/scene.bin.gz are also offered under the ODbL 1.0.

3d/landmarks/cheongwadae/ uses building outlines, paths, roads and the surrounding city from OpenStreetMap. The
OpenStreetMap-derived parts of layout.py, data/city.npz, web/src/meta.json and web/src/scene.bin.gz are also offered
under the ODbL 1.0.

3d/landmarks/myeongdong-cathedral/ uses the cathedral grounds and the surrounding buildings, roads and parks from
OpenStreetMap. web/src/city.json, web/src/site.json and web/src/site.png are also offered under the ODbL 1.0.

3d/nature/dokdo/ uses the coastline, paths, buildings and spot heights from OpenStreetMap. data/osm.json and
web/src/sea.bin.gz are also offered under the ODbL 1.0.

3d/nature/suncheonman/ uses the river, coastline, paths, bridges, buildings and land use from OpenStreetMap. The
OpenStreetMap-derived parts of data/suncheonman.npz are also offered under the ODbL 1.0.

3d/nature/baengnokdam/ uses the trails, crater rim, lake, cliffs, forest, coastline, main roads and residential areas
from OpenStreetMap. The OpenStreetMap-derived parts of data/baengnokdam.npz and web/src/scene.bin.gz are also offered
under the ODbL 1.0.

3d/nature/boseong-tea/ uses the tea fields, paths, buildings, roads and land use from OpenStreetMap. The
OpenStreetMap-derived parts of data/boseong.npz and scene.bin.gz, near.png, lawn.png and mid.png in web/src/data/ are
also offered under the ODbL 1.0.

3d/nature/jusangjeolli/ uses the coastline, cliffs, paths, viewing decks, roads, buildings and woods from
OpenStreetMap. The OpenStreetMap-derived parts of data/jusangjeolli.npz and web/src/scene.bin.gz are also offered
under the ODbL 1.0.

3d/nature/ulsanbawi/ uses the rock outline, trails, stairs, roads, streams and buildings from OpenStreetMap. The
OpenStreetMap-derived parts of data/ulsanbawi.npz and web/src/scene.bin.gz are also offered under the ODbL 1.0.

© OpenStreetMap contributors. The data is available under the Open Database License (ODbL) 1.0:
https://www.openstreetmap.org/copyright
https://opendatacommons.org/licenses/odbl/1-0/

## Noto Serif CJK KR

The signboard characters in 3d/landmarks/bulguksa/, 3d/landmarks/guinsa/, 3d/landmarks/cheongwadae/, 3d/landmarks/sungnyemun/ and 3d/landmarks/suwon-hwaseong/, and
the signboard and printing-block characters in 3d/landmarks/janggyeong-panjeon/, are drawn with Noto Serif CJK KR Bold, © Adobe, licensed under
the SIL Open Font License 1.1 (https://openfontlicense.org). The font file itself is not included.
https://github.com/notofonts/noto-cjk

## Inter and Noto Sans CJK

The lettering in 3d/landmarks/lotte-tower/, 3d/landmarks/naro-space-center/, 3d/landmarks/incheon-airport/, 3d/landmarks/seoul-station/ and 3d/landmarks/myeongdong-cathedral/, and the character on the flag in 3d/objects/geobukseon/, are converted to outlines from the Inter and Noto Sans CJK fonts bundled with Blender.
Inter © The Inter Project Authors (https://github.com/rsms/inter), Noto Sans CJK © Adobe (https://github.com/notofonts/noto-cjk),
both licensed under the SIL Open Font License 1.1 (https://openfontlicense.org). The font files are not included.

## TW-Kai

The Chinese characters in 3d/objects/hunminjeongeum/ are converted to distance fields from TW-Kai (全字庫正楷體),
© 2026 Ministry of Digital Affairs, Taiwan (https://data.cns11643.gov.tw). The font is offered under the Open Government
Data License 1.0 or the SIL Open Font License 1.1; it is used here under the SIL Open Font License 1.1
(https://openfontlicense.org). Only the shapes of the 751 characters needed are included; the font file is not.
The names of the solar terms in 3d/objects/angbuilgu/ are converted from the same font under the same licence.
The 546 characters of the inscriptions in 3d/objects/divine-bell/ are converted to a height image from the same font under the
same licence.
So are the outlines of 15 characters on the hour tablets and the name board in 3d/objects/jagyeongnu/.

## Seal script characters

The seal script characters in 3d/objects/angbuilgu/ are adapted from the Shuowen Jiezi seal script images on Wikimedia Commons
(https://commons.wikimedia.org), which are in the public domain.

## Copernicus DEM

The terrain in 3d/nature/hangang/ (tiles N37E126 and N37E127), 3d/nature/seongsan-ilchulbong/, 3d/nature/baengnokdam/ and 3d/nature/jusangjeolli/ (tile N33E126),
3d/nature/suncheonman/ (tiles N34E127 and N35E127), 3d/nature/boseong-tea/ (tiles N34E126 and N34E127), 3d/nature/ulsanbawi/ (tile N38E128), 3d/landmarks/incheon-bridge/, 3d/landmarks/incheon-airport/, 3d/landmarks/gwanghwamun-square/, 3d/landmarks/cheongwadae/ and 3d/landmarks/myeongdong-cathedral/ (tile N37E126), 3d/landmarks/janggyeong-panjeon/ (tile N35E128), 3d/landmarks/guinsa/ (tiles N36E128 and N37E128), 3d/landmarks/naro-space-center/ (tile N34E127), and
3d/landmarks/namsan-tower/, 3d/landmarks/seoul-station/, 3d/landmarks/sungnyemun/ and 3d/landmarks/suwon-hwaseong/ (tiles N37E126 and N37E127) is
derived from Copernicus DEM GLO-30 (30 m), cropped, resampled and modified: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH
2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use
of the Copernicus WorldDEM-30, and no endorsement by them is implied.
https://doi.org/10.5270/ESA-c5d3d65

## Natural Earth

The distant coastlines and city lights in 3d/landmarks/naro-space-center/, and the land, lakes, land colours, cities and
roads of the Earth in 3d/space/solar-system/ are made with Natural Earth.
Free vector and raster map data @ naturalearthdata.com (public domain).

## NOAA and NASA elevation data

The elevation maps in 3d/space/solar-system/ are reduced from public-domain data:
NOAA National Geophysical Data Center, ETOPO1 1 Arc-Minute Global Relief Model (Earth), https://doi.org/10.7289/V5C8276M;
NASA Planetary Data System, Lunar Reconnaissance Orbiter LOLA LDEM (Moon) and Mars Global Surveyor MOLA MEGDR (Mars).
The face of the Moon in 3d/objects/moon-jar/ is made from the same LOLA data.
No endorsement by NOAA or NASA is implied.

## Copernicus Sentinel-2

The reed beds and tidal flats in 3d/nature/suncheonman/ are derived from Sentinel-2 L2A images:
Contains modified Copernicus Sentinel data 2023-2026.

## KOMPSAT-2 (Arirang 2) image

The tidal creeks and reed positions in 3d/nature/suncheonman/ were traced from the KOMPSAT-2 image "순천만 습지" by the
Korea Aerospace Research Institute (한국항공우주연구원), Korea Open Government License Type 1 (공공누리 제1유형, attribution).
The image itself is not included. https://www.kogl.or.kr/info/licenseType1.do
