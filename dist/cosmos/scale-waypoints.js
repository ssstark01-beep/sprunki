// Each measurement is one labeled linear dimension, not a mass or a volume.
const nasa='https://science.nasa.gov/';
const planets=nasa+'solar-system/planet-sizes-and-locations-in-our-solar-system/';
const units=nasa+'learn/basics-of-space-flight/units/';
const c=299792458, ly=9.4607e15;
const rows=[
 ['dna', 'DNA 双螺旋',2e-9,'宽约 2 纳米','这是一小段 DNA，像扭起来的梯子。这里量梯子的宽，不量整条链的长。',0,'🧬','DNA 宽度实测','https://pubmed.ncbi.nlm.nih.gov/7556610/'],
 ['blood','红细胞',7.8e-6,'直径约 8 微米','红细胞把氧气送到身体各处。它像一块两面都有浅窝的小圆饼。',0,'●','红细胞形状与尺寸','https://pmc.ncbi.nlm.nih.gov/articles/PMC2998922/'],
 ['football','足球',.22,'直径约 22 厘米','比赛用球的周长约 69 厘米，换算直径约 22 厘米。它比乒乓球宽五倍多。',1,'⚽','IFAB · 比赛用球周长','https://theifab.com/laws/latest/the-ball/'],
 ['whale','蓝鲸',30,'示例体长约 30 米','把一条大型蓝鲸放在百米跑道边，差不多三条排起来才接近跑道那么长。',1,'🐋','NOAA · 蓝鲸体长','https://www.fisheries.noaa.gov/species/blue-whale'],
 ['iss','国际空间站',109,'太阳翼展开宽约 109 米','量的是两边太阳翼张开后的跨度。它比一条百米直道还宽一点。',1,'🛰','NASA · 国际空间站尺寸','https://www.nasa.gov/reference/international-space-station/'],
 ['bennu','贝努小行星',500,'赤道宽约 500 米','贝努像一枚小陀螺。探测器曾从它表面带回岩石和尘土。',2,'◆','NASA · 贝努小行星',nasa+'solar-system/asteroids/101955-bennu/facts/'],
 ['skytree','东京晴空塔',634,'塔高 634 米','从地面量到塔尖。横着比一比，它比贝努的赤道宽度还长一些。',1,'🗼','东京晴空塔 · 高度','https://www.tokyo-skytree.jp/about/spec/'],
 ['meteor','巴林杰陨石坑',1200,'直径约 1.2 公里','在美国亚利桑那州。站在坑的一边，另一边离你有十二条百米直道那么远。',1,'◉','USGS · 陨石坑实测','https://pubs.usgs.gov/publication/ofr20241062/full'],
 ['everest','珠穆朗玛峰',8848.86,'海拔 8,848.86 米','这把尺从海平面量到峰顶，不是从山脚量，也不是山的宽度。',1,'🏔','珠峰联合测量成果','https://m.12371.gov.cn/app/template/displayTemplate/news/newsDetail/50601.html'],
 ['phobos','火卫一',27000,'最长约 27 公里','它是火星的卫星之一。它坑坑洼洼，像一颗不圆的土豆。',2,'◆','NASA · 火卫一',nasa+'mars/moons/phobos/'],
 ['chicxulub','希克苏鲁伯撞击坑',180000,'直径约 180 公里','墨西哥附近有个巨大的古撞击坑。它大多埋在地下，这里用剖面示意。',1,'◉','NASA · 撞击坑直径','https://www.nasa.gov/solar-system/asteroid-day-and-impact-craters/'],
 ['ceres','谷神星',950000,'直径约 950 公里','谷神星位于火星和木星之间的小行星带。它圆圆的，有些坑里还能看到浅色盐类。',2,'◉','NASA · 谷神星',nasa+'dwarf-planets/ceres/facts/'],
 ['pluto','冥王星',2377000,'赤道直径约 2,377 公里','这是柯伊伯带的一颗矮行星。它比月球小，表面有一块像心形的亮区。',2,'◉','NASA · 冥王星',nasa+'dwarf-planets/pluto/facts/'],
 ['mars','火星',6780000,'平均直径约 6,780 公里','火星直径约是月球的两倍。地面的含铁矿物让它看起来红红的。',2,'🔴','NASA · 火星',nasa+'mars/facts/'],
 ['neptune','海王星',49528000,'赤道直径约 49,528 公里','这里量的是海王星这颗行星本身，不是它绕太阳走的那一大圈。',2,'🔵','NASA · 海王星',nasa+'neptune/neptune-facts/'],
 ['earthorbit','地球轨道',2.992e11,'横跨约 2.99 亿公里','从太阳到地球平均约 1.5 亿公里。把这段距离量两次，就是轨道的大致宽度。',2,'◎','NASA · 行星日距与大小',planets],
 ['jupiterorbit','木星轨道',1.556e12,'横跨约 15.6 亿公里','把木星和太阳的平均距离翻倍，就得到这条轨道的大致宽度。',2,'◎','NASA · 木星平均日距',nasa+'jupiter/jupiter-facts/'],
 ['lightday','一光日',c*86400,'约 259 亿公里','这是光在真空中一天跑过的距离，不是一颗天体的直径。',3,'✧','NASA · 光速与距离单位',units],
 ['lightmonth','光走 30 天',c*86400*30,'约 7,770 亿公里','把一光日接起来三十次。我们用光跑过多远来当一把超长的尺子。',3,'✦','NASA · 光速与距离单位',units],
 ['goldcore','金原子核',1.088e-14,'特征尺度约 11 飞米','金原子的中心不是硬球。科学家用电荷分布估算它有多大。',0,'✹','IAEA · 核电荷半径表','https://www-nds.iaea.org/publications/indc/indc-hun-0033.pdf#page=72'],
 ['muonh','缪子氢原子',5.7e-13,'特征尺度约 0.57 皮米','用一种较重的粒子代替氢原子的电子，外面的概率云会缩近许多。',0,'⚛','PSI · 缪子原子与测量','https://www.psi.ch/en/muonic-atoms'],
 ['xwave','X 射线波长',3e-11,'示例波长 0.03 纳米','波峰到下一个波峰的间距叫波长。这里量的是间距，不是在量粒子的直径。',0,'∿','NASA · X 射线波长',nasa+'ems/11_xrays/'],
 ['goldnano','纳米金颗粒',3e-8,'示例直径 30 纳米','金也能做成很小的小球。这种标准颗粒可以帮科学家核对仪器。',0,'●','NIST · 纳米金标准颗粒','https://www.nist.gov/news-events/news/2008/01/nist-reference-materials-are-gold-standard-bio-nanotech-research'],
 ['microbead','塑料微球',3e-7,'示例直径 0.3 微米','这是一种用于校准的标准小球。它比示例细菌短得多，你能猜出差几倍吗？',0,'●','NIST · 微球参考材料','https://www.nist.gov/pml/nanoscale-device-characterization-division/standard-reference-materials-nanoscale-device'],
 ['sand','一粒中砂',4e-4,'示例直径约 0.4 毫米','一粒这样的沙子大约有六根示例头发那么粗。沙粒并不是每颗都一样大。',1,'◆','USGS · 中砂粒径分类','https://pubs.usgs.gov/publication/sim3515/full'],
 ['arcturus','大角星',3.54e10,'直径约 3,540 万公里','这是一颗橙色的巨星，直径约是太阳的 25 倍。',2,'✸','IAC · 大角星尺寸研究','https://iac.es/en/science-and-technology/publications/fundamental-parameters-and-chemical-composition-arcturus'],
 ['mercuryorbit','水星轨道',1.16e11,'横跨约 1.16 亿公里','这是两倍平均日距估算出的轨道宽度。水星的真实轨道并不是完美圆圈。',2,'◎','NASA · 水星平均日距',nasa+'mercury/facts/'],
 ['sednafar','塞德娜最远日距',1.5e14,'约 1,500 亿公里','塞德娜绕太阳走一条很扁的路线。这里量它最远时离太阳多远，不是量塞德娜有多大。',3,'⟷','NASA · 塞德娜轨道',nasa+'resource/kuiper-belt-in-depth/'],
 ['eagle','鹰状星云',70*ly,'最长约 70 光年','著名的创生之柱，只是这片巨大星云里的一小角。',3,'☁','NASA · 鹰状星云',nasa+'mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-16/'],
 ['tarantula','狼蛛星云',1000*ly,'横跨约 1,000 光年','它像几根发光的丝缠在一起，是大麦哲伦云里诞生新恒星的地方。',3,'☁','NASA · 狼蛛星云',nasa+'image-article/apod-2016-february-26-the-tarantula-nebula/'],
 ['lmc','大麦哲伦云',14000*ly,'宽约 1.4 万光年','名字像云，其实是一座比银河系小很多的星系。',3,'✦','NASA · 大麦哲伦云的尺寸',nasa+'missions/hubble/nasa-great-observatories-find-candidate-for-most-distant-galaxy-yet-known/'],
 ['andromedagap','与仙女座星系的距离',2.5e6*ly,'相距约 250 万光年','这是从我们这里到仙女座星系的距离。我们看到的光，大约在 250 万年前出发。',3,'⟷','NASA · 仙女座星系距离',nasa+'svs/the-andromeda-galaxy/'],
 ['taurusvoid','金牛座空洞',1e8*ly,'估算直径约 1 亿光年','这里的星系特别稀少。模型外圈只是帮你认出范围，不是真有一层壳。',3,'◌','NASA GSFC · 金牛座空洞','https://imagine.gsfc.nasa.gov/features/cosmic/nearest_superclusters_info.html'],
 ['cosmicruler','100 亿光年标尺',1e10*ly,'长度 100 亿光年','把光年当尺子的单位。这里是一段长度，不是一件天体，也不是宇宙的边界。',3,'⟷','NASA · 光年是什么',nasa+'exoplanets/what-is-a-light-year/']
];
export const addedWaypoints=rows.map(([art,name,len,size,fact,zone,icon,sourceLabel,source])=>({art,name,len,size,fact,zone,icon,sourceLabel,source,voiceText:name+'。'+fact}));
export const originalIcons=['•','◉','⚛','💧','🦠','〽','🐜','🏓','🧒','🏢','🏃','🌕','🌍','🟤','☀','🪐','🌌','🌀','✦','⁕'];
export const deepIcons=['❅','☁','✺','⁂','✣','≈'];
