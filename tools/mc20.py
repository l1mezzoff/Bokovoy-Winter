"""Blender 5.3, from the repository root with the MC20 Serie 03 open.
Only the authored car meshes are exported. No blueprint, textures or studio."""
import base64, json, re
from collections import defaultdict
from pathlib import Path
import bpy
import numpy as np

MATERIALS = dict(zip(
    'Blu_Infinito Nero Carbonio Guarnizioni Cavity Titano Cromo Grigio Griglia CCM P_Zero Sidewall Blu Alcantara Cuoio Rubino Luce_Rosso Luce_Bianco Cristallo Lamp Fumé_projector Céramique DRL Plasma Fumé_posteriore TFT Индикатор Iris'.split(),
    'paint trim carbon dark dark silver chrome rim carbon steel rubber rubber blue leather saddle red tail lens glass cover optic silver lens optic smoke optic white lens'.split(), strict=True))
def mat_name(s):
    return re.sub(r'\s+', '_', re.sub(r'\s*[•|/]\s*', ' ', s).strip()).split('_metallic')[0]

def panel(c, n, pos):
    x,y,z = pos
    side = ' Л' if x < 0 else ' П'
    end = ' передний' if z < 0 else ' задний'
    def has(pattern):
        return re.search(pattern,n,re.I)
    if c.endswith(' L'):
        tag = ' F' if z < 0 else ' B'
        if has('Brembo|Суппорт'): return 'Суппорт'+tag
        if has('керамика|ротор|Фланец|Hub|проточки|Перфорация'): return 'Тормозной диск'+tag
        if has('P Zero|Бортовая|Боковина|корд|Протектор'): return 'Шина'+tag
        return 'Диск колеса'+tag
    if c.startswith('01'):
        if has('Cofano'): return 'Капот'
        if has('Coda'): return 'Крышка двигателя'
        if has('днище'): return 'Монокок'
        if has('пол'): return 'Пол кокпита'
        if has('завальцовка|арка|Подкрылок'): return 'Подкрылок'+end+side
        if has('стекла|дверного'): return 'Рамка кокпита'
        if has('порог|Sottoporta|канала|воздуховода'): return 'Порог'+side
        if has('крылья'): return 'Крыло'+end.replace('ий','ее')+side
        return 'Боковина'+side
    if c.startswith('02'):
        if has('Овальный|Эмаль|Капот'): return 'Капот'
        if has('сплиттер|поддон|фартук'): return 'Сплиттер'
        if has('Радиатор|Решётка|трезубца|Tridente|эмблемы'): return 'Решётка радиатора'
        if has('впуск|боков'): return 'Впуск тормозов'+side
        return 'Передний бампер'
    if c.startswith('03'): return 'Фара LED'+side
    if c.startswith('04'):
        if has('Зеркало'): return 'Зеркало'+side
        if has('впуск|Сетка|проёма|выход'): return 'Воздухозаборник'+side
        if has('крышке|заднего капота'): return 'Крышка двигателя'
        if has('Лючок'): return 'Лючок бака'
        if has('крыла|индекс|шильдик'): return 'Накладка крыла'+side
        return 'Дверь'+side
    if c.startswith('05'):
        if has('моторного|Стекло .*кант'): return 'Стекло двигателя'
        if has('ветрового|лобового|лобовое|дождя|шелкография|Верхнее'): return 'Лобовое стекло'
        if has('дверное|Форточка|DLO|Молдинг'): return 'Стекло двери'+side
        if has('Стойк|стоек|Плечо'): return 'Стойки крыши'+side
        return 'Крыша'
    if c.startswith('06'):
        if has('фонар|оптики|габарит|светодиод|указателя'): return 'Фонарь'+side
        if has('Выпуск|трубы|Внутренняя кромка'): return 'Патрубок выпуска'+side
        if has('диффузор|вертикальный'): return 'Диффузор'
        if has('сетк|воздуховод'): return 'Решётка кормы'+side
        if has('спойлер|Третий стоп'): return 'Спойлер'
        return 'Задний бампер'
    if c.startswith('08'):
        if has('двери|ручк|порог'): return 'Карта двери'+side
        if has('Sedile|Ковш|валик|подголовник|ремень|обивки'): return 'Кресло'+side
        if has('Перегородка|полка|моторный отсек'): return 'Перегородка'
        if has('Стеклоочиститель'): return 'Стеклоочиститель'
        if has('зеркала|зеркало|отражатель'): return 'Зеркало салона'
        if has('колонка|Руль|спица|алюминий|переключател|Лепесток|клавиши|Пуск|хвата|стежки|Подушка|Педаль|ребро|TFT|Tachimetro|Деление'): return 'Рулевой модуль'
        if has('Консоль|tunnel|Режимы|Подлокотник|тоннел|диск|рычаг|трансмиссии'): return 'Центральная консоль'
        return 'Приборная панель'
    if c.startswith('09'):
        if has('лоток|кант'): return 'Опора двигателя'
        if has('ГБЦ|Впуск|Магистраль'): return 'Впуск V6'+side
        if has('Раскос'): return 'Распорка'
        if has('вентиляция|жабры|проём|рельеф|прорезь|выштамповка'): return 'Крышка двигателя'
        return 'Двигатель Nettuno V6'
    raise ValueError(c)

# Split each old assembly into actual Blender components. The integer controls
# fitting order; keep these names stable for the workshop and saved projects.
SPLITS = {
    'Рамка кокпита': [('Маска стекла','маска'),('Кант заднего стекла','заднего стекла')],
    'Перегородка': [('Задняя полка','полка'),('Окно двигателя','Окно')],
    'Опора двигателя': [('Кант отсека','Кант')],
    'Двигатель Nettuno V6': [('Накладка V6','накладка'),('Крепёж V6','Крепёж')],
    'Впуск V6': [('Коллектор','коллектор'),('Магистраль наддува','магистраль')],
    'Патрубок выпуска': [('Насадка из титана','титан'),('Окантовка трубы','кромка')],
    'Тормозной диск': [('Фланец','Фланец'),('Ступица','Hub'),('Крепление ротора','Крепление')],
    'Суппорт': [('Скоба суппорта','скоба')],
    'Диск колеса': [('Спицы Trident','Спица|Мост спицы|Вилка|Стрела|Алмазная|Кант фаски'),
                      ('Кант обода','Точёный кант|Теневая фаска'),('Колёсные болты','Болт|Секретка'),
                      ('Колпачок диска','колпач|Tridente'),('Вентиль','Вентиль')],
    'Шина': [('Борт шины','Бортовая')],
    'Кресло': [('Спинка','спинка|алькантара'),('Валики','Валик|поддержка'),
               ('Подголовник','подголовник'),('Ремень','ремень')],
    'Приборная панель': [('Полка торпедо','полка'),('Воздуховоды','Дефлектор|лопасть|сопла'),
                         ('Дисплей','экран|климата'),('Декор торпедо','Вставка|Накладка|плечо')],
    'Центральная консоль': [('Тоннель','tunnel'),('Селектор режимов','Режимы|диск|рычаг'),
                           ('Кнопки КПП','трансмиссии'),('Подлокотник','Подлокотник')],
    'Рулевой модуль': [('Колонка','колонка'),('Педальный блок','педаль|ребро'),('Приборы','TFT|Tachimetro|Деление'),
                       ('Спицы руля','спица|алюминий'),('Лепестки КПП','Лепесток'),
                       ('Блок кнопок','переключател|клавиши|Пуск'),('Ступица руля','ступица|Подушка|накладка')],
    'Зеркало салона': [('Ножка зеркала','Опора'),('Зеркальный элемент','Отражатель|Обод')],
    'Подкрылок задний': [('Кромка задней арки','Завальцовка'),('Внутренняя задняя арка','Внутренняя арка')],
    'Подкрылок передний': [('Кромка передней арки','Завальцовка'),('Внутренняя передняя арка','Внутренняя арка')],
    'Боковина': [('Плечо кузова','Плечо'),('Кант проёма','зазор|шов')],
    'Порог': [('Кант порога','Кант|Стык'),('Канал порога','скос|торец')],
    'Дверь': [('Ручка двери','Ручка'),('Разделитель','Разделитель')],
    'Карта двери': [('Внутренняя ручка','ручк'),('Накладка порога','порог')],
    'Воздухозаборник': [('Раструб','раструб'),('Сетка впуска','Сетка'),('Кант впуска','Кант'),('Выход воздуха','выход')],
    'Накладка крыла': [('Хром крыла','Хром'),('Эмаль крыла','Индекс')],
    'Решётка радиатора': [('Радиатор','^Радиатор'),('Соты','Соты'),('Крепление эмблемы','Крепление|Подложка'),
                         ('Трезубец','Tridente')],
    'Впуск тормозов': [('Решётка тормозов','решётка'),('Канал тормозов','тень')],
    'Передний бампер': [('Поперечина спереди','поперечина'),('Углы передка','Поворот'),('Передние датчики','Датчик')],
    'Сплиттер': [('Лопатки','Лопатка'),('Поддон','поддон')],
    'Фара LED': [('Уплотнение фары','EPDM|перехода'),('Верхний ДХО','Верхняя секция'),
                 ('Нижний ДХО','Нижняя скоба'),('Козырёк линзы','Проектор'),('Модуль линзы','Линза'),
                 ('Оптическое стекло','Биконвекс|Призма'),('Маска фары','Маска|Декор|кант'),
                 ('Рассеиватель','Рассеиватель')],
    'Капот': [('Эмблема капота','Овальный|эмаль|знак')],
    'Решётка кормы': [('Соты кормы','Соты'),('Нижняя сетка','Нижняя сетка'),('Рамка канала','рамка')],
    'Задний бампер': [('Задняя поперечина','Поперечина'),('Углы кормы','поворот|подворот'),('Отражатели','Катафот'),
                      ('Номерная рамка','номер'),('Задние датчики','Парктроник'),('Эмблема Maserati','Эмблема|Tridente')],
    'Диффузор': [('Щит диффузора','щит'),('Кили','Вертикальный'),('Ванна диффузора','ванна')],
    'Фонарь': [('Окантовка фонаря','окантовка|Шов'),('Габарит','Лента'),('Указатель поворота','Секция|светодиоды'),
               ('Стекло фонаря','стекло')],
    'Спойлер': [('Центральный стоп','Третий стоп')],
    'Стойки крыши': [('Передняя стойка','стойк[аи] A'),('Задняя стойка','стойк[аи] B|Парус')],
    'Крышка двигателя': [('Плавник','Плавник'),('Жабры','Жабры|прорезь'),('Решётка крышки','вентиляция'),
                         ('Рамка проёма','Проём|контур|шов')],
    'Стекло двигателя': [('Рамка стекла','Рамка'),('Козырёк','козырёк')],
    'Лобовое стекло': [('Рамка ветрового','Рамка|Праймер'),('Датчик дождя','Датчика'),('Уплотнение','уплотнение')],
    'Стекло двери': [('Форточка','Форточка'),('Молдинг','Молдинг|DLO')],
    'Зеркало': [('Опора зеркала','опора'),('Оправа зеркала','оправа'),('Полотно зеркала','отражатель')]
}

def component(name,n):
    group=re.sub(r' [ЛПFB]$','',name)
    for i,(label,pattern) in enumerate(SPLITS.get(group,[]),1):
        if re.search(pattern,n,re.I):
            return i,label
    return 0,''

def read(rows, key, dtype=np.float32):
    v=np.empty(len(rows)*3,dtype=dtype)
    rows.foreach_get(key,v)
    return v.reshape(-1,3)

def export():
    bins=defaultdict(list)
    objects=[]
    for col in bpy.data.collections:
        if not re.match('^0[1-9]|^(Заднее|Переднее) .* L$',col.name): continue
        for o in col.objects:
            if o.type not in ('MESH','CURVE'):continue
            n=re.sub(r'\.\d+$','',o.name)
            if re.search('Подпись фары|Надпись на суппорте|Индикация$|Боковина$|Рулевое колесо|Манеттино|^Режим$|подпись|Шильдик MC20|^Индекс$|Протектор|корд|След проточки|Перфорация',n):continue
            if o.type=='CURVE':
                o.data.bevel_resolution=0
                o.data.resolution_u=3
            if o.type=='MESH':
                count=len(o.data.loop_triangles)
                if count>120:
                    ratio=.18 if count>2000 else .34
                    if count>9000:ratio=.10
                    if count>30000:ratio=.055
                    if n.startswith('Задняя эмблема'):ratio=.032
                    if n.startswith(('Фонарь','Стекло фонаря')):ratio=.035
                    if n.startswith(('P Zero','Cofano')):ratio=.16
                    o.modifiers.new('Game LOD','DECIMATE').ratio=ratio
            objects.append((o,n,col.name))
    graph=bpy.context.evaluated_depsgraph_get()
    for o,n,c in objects:
        ev=o.evaluated_get(graph)
        mesh=ev.to_mesh()
        if len(mesh.polygons) and len(mesh.materials):
            M=np.asarray(ev.matrix_world)
            pos=(read(mesh.vertices,'co')@M[:3,:3].T+M[:3,3])[:,[1,2,0]]
            nor=(read(mesh.vertices,'normal')@np.linalg.pinv(M[:3,:3]))[:,[1,2,0]]
            nor/=np.maximum(np.linalg.norm(nor,axis=1,keepdims=True),1e-8)
            ix=read(mesh.loop_triangles,'vertices',np.int32)
            if np.linalg.det(M[:3,:3])<0:ix=ix[:,::-1]
            name=panel(c,n,pos.mean(axis=0))
            tag=mat_name(mesh.materials[0].name)
            material=next((MATERIALS[k] for k in sorted(MATERIALS,key=len,reverse=True) if tag==k or tag.startswith(k+'_')),None)
            if not material:
                raise ValueError(tag)
            if material=='rim' and not name.startswith('Диск колеса'):material='carbon'
            bins[name,component(name,n),material].append((pos,nor,ix))
        ev.to_mesh_clear()
    pack=[]
    total=0
    for (name,(_,detail),mt),rows in sorted(bins.items()):
        offset=0
        indices=[]
        for p,_,ix in rows:
            indices.append(ix+offset)
            offset+=len(p)
        pos=np.concatenate([r[0] for r in rows])
        nor=np.concatenate([r[1] for r in rows])
        tri=np.concatenate(indices)
        use,index=np.unique(tri.flatten(),return_inverse=True)
        if not len(use):continue
        assert len(use)<65536 and np.max(np.abs(pos))<3.2767
        a=np.rint(pos[use]*10000).astype('<i2').tobytes()
        b=np.rint(nor[use]*127).astype('i1').tobytes()
        c=index.astype('<u2').tobytes()
        payload=base64.b64encode(a+b+bytes(len(b)%2)+c).decode()
        pack.append([name,mt,len(use),payload,detail])
        total+=len(tri)
    path=Path(__file__).resolve().parents[1]/'Bokovoy'/'mc20-data.js'
    path.write_text('const mc20Pack='+json.dumps(pack,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
    print(total,'triangles',len(pack),'submeshes',path.stat().st_size,'bytes')

export()
