#!/usr/bin/env python3
"""Builds the static HTML pages (shared header/footer). Edit content here, then run: python3 tools/build_pages.py"""
import os, html, re, hashlib
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

NAV = [('index.html', 'Басты бет'), ('about.html', 'Лицей туралы'), ('life.html', 'Мектеп өмірі'),
       ('teachers.html', 'Ұстаздар'), ('gallery.html', 'Галерея'), ('contacts.html', 'Байланыс')]

PHONE = '+7 706 600 45 46'
PHONE_HREF = 'tel:+77066004546'
ADDRESS = 'Қостанай қ., Қобыланды батыр даңғылы, 31'
GIS = 'https://2gis.kz/kostanaj/firm/70000001035018317'
INSTA = 'https://www.instagram.com/bil.qostanay/'

def head(title, desc, extra=''):
    return f'''<!DOCTYPE html>
<html lang="kk">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{desc}">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{desc}">
  <meta property="og:image" content="images/gallery/school.jpg">
  <meta name="theme-color" content="#1b1e25">
  <link rel="icon" type="image/png" href="images/favicon.png">
  <link rel="stylesheet" href="css/style.css">{extra}
</head>
<body>
<a class="skip-link" href="#main">Мазмұнға өту</a>
<header class="site-header">
  <div class="container">
    <a class="brand" href="index.html">
      <span class="brand-badge"><img src="images/logo.png" alt=""></span>
      <span><span class="brand-name">Білім-Инновация</span><br><span class="brand-city">Лицей-интернаты · Қостанай</span></span>
    </a>
    <button class="nav-toggle" aria-label="Мәзір" aria-expanded="false" aria-controls="nav"><span></span><span></span><span></span></button>
    <ul class="nav" id="nav">
''' + ''.join(f'      <li><a href="{h}">{t}</a></li>\n' for h, t in NAV) + '''      <li><a class="nav-cta" href="admission.html">Түсу</a></li>
    </ul>
  </div>
</header>
'''

FOOT = f'''
<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div>
        <a class="brand" href="index.html">
          <span class="brand-badge"><img src="images/logo.png" alt=""></span>
          <span><span class="brand-name">Білім-Инновация</span><br><span class="brand-city">Лицей-интернаты · Қостанай</span></span>
        </a>
        <p>Ортақ жарқын болашақ үшін сапалы білім және саналы тәрбие.</p>
      </div>
      <div>
        <h4>Сайт</h4>
        <ul>
          <li><a href="about.html">Лицей туралы</a></li>
          <li><a href="life.html">Мектеп өмірі</a></li>
          <li><a href="teachers.html">Ұстаздар</a></li>
          <li><a href="admission.html">Түсу</a></li>
          <li><a href="gallery.html">Галерея</a></li>
        </ul>
      </div>
      <div>
        <h4>Байланыс</h4>
        <ul>
          <li><a href="{GIS}" target="_blank" rel="noopener">{ADDRESS}</a></li>
          <li><a href="{PHONE_HREF}">{PHONE}</a></li>
          <li>Дс–Жм: 09:00–18:00</li>
        </ul>
      </div>
      <div>
        <h4>Әлеуметтік желі</h4>
        <ul>
          <li><a href="{INSTA}" target="_blank" rel="noopener">Instagram · @bil.qostanay</a></li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom"><span>© <span data-year>2026</span> Білім-Инновация лицей-интернаты, Қостанай</span><span>«Білім-Инновация» ХҚҚ</span></div>
  </div>
</footer>
<script src="js/main.js"></script>
'''

def page_hero(title, text, crumb):
    return f'''<section class="page-hero">
  <div class="container">
    <div class="crumbs"><a href="index.html">Басты бет</a> › {crumb}</div>
    <h1>{title}</h1>
    <p>{text}</p>
  </div>
</section>
'''

CTA = '''<section class="section">
  <div class="container">
    <div class="cta">
      <div><h2>Біздің отбасымызға қосылғыңыз келе ме?</h2><p>Түсу емтиханы, құжаттар және мерзімдер туралы толық ақпарат.</p></div>
      <a class="btn" href="admission.html">Түсу туралы →</a>
    </div>
  </div>
</section>
'''

def bust(page):
    # ?v=<file hash> on our own js/css so browsers fetch new versions after each deploy
    def ver(m):
        with open(os.path.join(OUT, m.group(2)), 'rb') as f:
            return m.group(1) + m.group(2) + '?v=' + hashlib.md5(f.read()).hexdigest()[:8] + '"'
    return re.sub(r'((?:src|href)=")((?:js|css)/[\w.-]+\.(?:js|css))"', ver, page)

def write(name, body, title, desc, extra_head='', scripts=''):
    with open(os.path.join(OUT, name), 'w') as f:
        f.write(bust(head(title, desc, extra_head) + '<main id="main">\n' + body + '</main>\n' + FOOT + scripts + '</body>\n</html>\n'))

# ---------------------------------------------------------------- data
LEADERS = [
    ('Sadyrbayev_Darkhan', 'Садырбаев Дархан', 'Директор'),
    ('Beksultanova_Raushan', 'Бексұлтанова Раушан', 'Директордың оқу ісі жөніндегі орынбасары'),
    ('Ergashbayev_Zhasur', 'Ергашбаев Жасур', 'Директордың білім беру жөніндегі орынбасары'),
    ('Eserkepov_Erlan', 'Есеркепов Ерлан', 'Бейіндік оқыту жөніндегі орынбасар'),
    ('Gulsaya_Ermaganbetova', 'Ермағанбетова Гүлсая', 'Директордың білім беру жөніндегі орынбасары'),
    ('Kapashev_Medet', 'Капашев Медет', 'Ақпарат мәселелері жөніндегі орынбасар'),
    ('Musilim_Erasyl', 'Мүсілім Ерасыл', 'Қоғаммен байланыс жөніндегі орынбасар'),
    ('Jumat_Nursultan', 'Жұмат Нұрсұлтан', 'Жатақхана директоры'),
]
TEACHERS = [
    ('Математика', [('Azizuly_Amangeldi', 'Әзизұлы Амангелді'), ('Dildahan_Togzhan', 'Ділдахан Тоғжан'), ('Musabayeva_Jamilya', 'Мусабаева Жамиля'), ('Tursunov_Shukhrat', 'Турсунов Шухрат')]),
    ('Физика', [('Kadyr_Ibrahim', 'Қадыр Ибрахим')]),
    ('Химия', [('Satilkhanov_Shakrubek', 'Сатилханов Шахрухбек')]),
    ('Биология', [('Muratbek_Nursat', 'Мұратбек Нұрсат'), ('Sanzybayev_Zhandos', 'Сансызбаев Жандос')]),
    ('География', [('Daurenbekova_Jamilya', 'Дәуренбекова Жамиля')]),
    ('Тарих', [('Bekturganov_Kuanysh', 'Бектұрғанов Қуаныш'), ('Sartayev_Rauan', 'Сартаев Рауан')]),
    ('Қазақ тілі', [('Alim_Ryskul', 'Әлім Рыскүл'), ('Uspanova_Juldyz', 'Успанова Жұлдыз')]),
    ('Орыс тілі', [('Muratova_Zulfiya', 'Муратова Зульфия'), ('Sarmanova_Sairan', 'Сарманова Сайран')]),
    ('Ағылшын тілі', [('Adilbayeva_Dina', 'Әділбаева Дина'), ('Kurmasheva_Daria', 'Курмашева Дария'), ('Saken_Jasulan', 'Сәкен Жасұлан')]),
    ('Түрік тілі', [('Dilik_Mustafa', 'Дилик Мустафа'), ('Nurmuratova_Aruzhan', 'Нұрмұратова Аружан')]),
    ('Информатика', [('Akhmetov_Nuraly', 'Ахметов Нұралы'), ('Yahya_Nursultan', 'Яхья Нұрсұлтан')]),
    ('Дене шынықтыру', [('Ashabayev_Maral', 'Ашабаев Марал'), ('Maratuly_Kairat', 'Маратұлы Қайрат')]),
    ('Технология', [('Nurlan_Edresuly', 'Нұрлан Едресұлы')]),
    ('Психологиялық қолдау', [('Akishova_Aktoty', 'Акишова Ақтоты')]),
]

def person(img, name, role):
    return f'''      <article class="person"><img src="images/teachers/{img}.jpg" alt="{name}" loading="lazy" width="480" height="600"><div><b>{name}</b><span>{role}</span></div></article>
'''

GALLERY = [
    ('school.jpg', 'Лицейдің басты кіреберісі'),
    ('olympiad-winners.jpg', 'Олимпиада жүлдегерлері мен олардың ұстаздары'),
    ('medals.jpg', 'Оқушыларымыздың медальдары'),
    ('football.jpg', 'Лицей футбол командасы — жарыс жеңімпаздары'),
    ('i-love-bil.jpg', '«I ❤ BIL» белгісі — лицейдің сүйікті суретке түсетін жері'),
    ('teachers-day.jpg', 'Мұғалімдер күні'),
    ('staff.jpg', 'Лицей басшылығы'),
]

# ---------------------------------------------------------------- index
index_body = '''<section class="campus" aria-label="Лицейдің 3D моделі">
  <div id="campus-canvas"></div>
  <div class="campus-tip" id="campus-tip" hidden></div>

  <div class="campus-toolbar">
    <div class="view-switch glass" role="group" aria-label="Ракурс">
      <button type="button" data-view-step="-1" aria-label="Алдыңғы ракурс">‹</button>
      <span id="view-name" aria-live="polite">Жалпы көрініс</span>
      <button type="button" data-view-step="1" aria-label="Келесі ракурс">›</button>
    </div>
    <button type="button" class="chip glass" id="btn-daynight">🌙 Түн</button>
    <button type="button" class="chip glass" id="btn-rooms" aria-pressed="false">🏫 Кабинеттер</button>
    <a class="chip glass" href="walk.html">🚶 Ішінде жүру</a>
    <div class="floor-switch glass" id="floor-switch" role="group" aria-label="Қабат" hidden>
      <span>Қабат:</span>
      <button type="button" class="chip" data-floor="1">1</button>
      <button type="button" class="chip" data-floor="2">2</button>
      <button type="button" class="chip" data-floor="3">3</button>
      <button type="button" class="chip" data-floor="4">4</button>
    </div>
    <button type="button" class="chip glass panel-toggle" aria-expanded="false" aria-controls="campus-panel" aria-label="Уақыт пен мезгіл">⚙</button>
    <button type="button" class="chip glass" id="env-live" hidden>⟲ Нақты уақыт</button>
  </div>
  <div class="campus-panel glass" id="campus-panel">
    <h2><label for="time-slider">Тәулік уақыты</label></h2>
    <input type="range" id="time-slider" min="0" max="23.99" step="0.25" value="12">
    <h2>Жыл мезгілі</h2>
    <div class="chips">
      <button class="chip" data-season="">Нақты</button>
      <button class="chip" data-season="winter">❄️ Қыс</button>
      <button class="chip" data-season="spring">🌱 Көктем</button>
      <button class="chip" data-season="summer">☀️ Жаз</button>
      <button class="chip" data-season="autumn">🍂 Күз</button>
    </div>
  </div>

  <div class="campus-info glass" id="campus-info" hidden>
    <button class="close" data-info-close aria-label="Жабу">✕</button>
    <img data-info-img alt="" hidden>
    <div class="body">
      <h3 data-info-title></h3>
      <p data-info-text></p>
      <a data-info-link href="#">Толығырақ →</a>
    </div>
  </div>

  <div class="campus-intro glass">
    <span class="eyebrow">Қостанай · Лицей-интернат</span>
    <h1>Білім-Инновация лицейі</h1>
    <p>Дарынды балаларға арналған тегін лицей-интернат: сапалы білім, үш тілде оқыту, олимпиадалық дәстүр және жайлы жатақхана.</p>
    <p class="no-webgl-msg">Сіздің браузеріңіз 3D көріністі қолдамайды — суретте лицейдің басты кіреберісі.</p>
    <div class="actions">
      <a class="btn btn-primary" href="admission.html">Түсу туралы</a>
      <a class="btn btn-light" href="life.html">Мектеп өмірі</a>
    </div>
  </div>
  <div class="campus-hint">Тышқанмен айналдырыңыз · ғимаратты басып, ол туралы біліңіз</div>
</section>

<section class="section-dark" style="padding:40px 0">
  <div class="container stats">
    <div class="stat"><b>30+</b><span>жыл — «Білім-Инновация» желісі</span></div>
    <div class="stat"><b>1000+</b><span>түлек</span></div>
    <div class="stat"><b>99%</b><span>түлек ЖОО-ға түседі</span></div>
    <div class="stat"><b>30+</b><span>педагог</span></div>
  </div>
</section>

<section class="section">
  <div class="container split">
    <img src="images/gallery/i-love-bil.jpg" alt="«I love BIL» белгісі лицей аумағында" loading="lazy">
    <div>
      <span class="eyebrow">Лицей туралы</span>
      <h2>Біз кімбіз</h2>
      <p>Қостанайдағы «Білім-Инновация» лицейі — «Білім-Инновация» халықаралық қоғамдық қорының мамандандырылған мектептер желісінің бөлігі. Біз әр оқушы өз әлеуетін аша алатын орта құрамыз.</p>
      <p>Миссиямыз — сапалы білім, көптілділік, олимпиадалық қозғалыс және құндылыққа негізделген тәрбие арқылы жан-жақты дамыған тұлға қалыптастыру.</p>
      <a class="btn btn-ghost" href="about.html">Толығырақ</a>
    </div>
  </div>
</section>

<section class="section section-soft">
  <div class="container">
    <div class="section-head"><span class="eyebrow">Мектеп өмірі</span><h2>Сабақтан тыс та қызық</h2><p class="lead">Олимпиадалар, спорт, үйірмелер және бір үлкен отбасы сияқты жатақхана.</p></div>
    <div class="grid grid-3">
      <a class="card card-img" href="life.html#olympiad"><img src="images/gallery/medals.jpg" alt="Олимпиада медальдары" loading="lazy"><div class="card-body"><h3>Олимпиадалар</h3><p>Оқушыларымыз жыл сайын облыстық, республикалық және халықаралық олимпиадаларда жүлделі орындар алады.</p></div></a>
      <a class="card card-img" href="life.html#sport"><img src="images/gallery/football.jpg" alt="Лицей футбол командасы" loading="lazy"><div class="card-body"><h3>Спорт</h3><p>Футбол, баскетбол, волейбол алаңдары және лицей құрамасы.</p></div></a>
      <a class="card card-img" href="life.html#dorm"><img src="images/gallery/teachers-day.jpg" alt="Лицей оқушылары мен ұстаздары" loading="lazy"><div class="card-body"><h3>Жатақхана және қолдау</h3><p>Әр оқушыға жатақхана, тәулігіне алты рет тамақ, психолог пен тәлімгер.</p></div></a>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-head"><span class="eyebrow">Ұжым</span><h2>Лицей басшылығы</h2></div>
    <div class="people">
''' + ''.join(person(*p) for p in LEADERS[:4]) + '''    </div>
    <p style="margin-top:24px"><a class="btn btn-ghost" href="teachers.html">Барлық ұстаздар</a></p>
  </div>
</section>
''' + CTA

write('index.html', index_body,
      'Білім-Инновация лицейі — Қостанай',
      'Қостанайдағы Білім-Инновация лицей-интернаты: лицейдің 3D моделі, мектеп өмірі, ұстаздар және түсу туралы ақпарат.',
      scripts='<script src="vendor/three.min.js"></script>\n<script src="vendor/OrbitControls.js"></script>\n<script src="js/floors.js"></script>\n<script src="js/room-names.js"></script>\n<script src="js/campus.js"></script>\n<script>BILCampus.init(document.getElementById("campus-canvas"));</script>\n')

# ---------------------------------------------------------------- walk-through
walk_body = '''<section class="campus walk" aria-label="Мектеп ішінде жүру">
  <div id="campus-canvas"></div>
  <div class="campus-toolbar">
    <a class="chip glass" href="index.html">‹ Аумаққа оралу</a>
    <span class="chip glass" id="walk-where" aria-live="polite">1-қабат</span>
  </div>
  <p class="walk-help glass">Жүру: W A S D немесе көрсеткілер, жүгіру: Shift. Айналып қарау: суретті басып, тінтуірді жылжытыңыз (Esc шығады). Баспалдақпен жоғары-төмен көтеріле аласыз.</p>
  <div class="walk-pad" aria-label="Жүру батырмалары">
    <button type="button" data-walk="f" aria-label="Алға">▲</button>
    <button type="button" data-walk="l" aria-label="Солға">◀</button>
    <button type="button" data-walk="b" aria-label="Артқа">▼</button>
    <button type="button" data-walk="r" aria-label="Оңға">▶</button>
  </div>
</section>
'''
write('walk.html', walk_body,
      'Мектеп ішінде жүру — Білім-Инновация лицейі',
      'Лицей ғимаратының ішінде бірінші тұлғадан жүріп, кабинеттерді аралаңыз.',
      scripts='<script src="vendor/three.min.js"></script>\n<script src="vendor/OrbitControls.js"></script>\n<script src="js/floors.js"></script>\n<script src="js/room-names.js"></script>\n<script src="js/campus.js"></script>\n<script>BILCampus.init(document.getElementById("campus-canvas"), { walk: true });</script>\n')

# ---------------------------------------------------------------- about
VALUES = [
    ('👩‍🏫', 'Берілген ұстаздар', 'Педагогтарымыз әр оқушыға шын сенеді және оқудың бүкіл жолында қолдау көрсетеді.'),
    ('🌟', 'Құндылыққа негізделген оқыту', 'Жалпыадамзаттық құндылықтар лицейдің оқу ортасына енгізілген.'),
    ('👪', 'Отбасымен серіктестік', 'Ата-аналар — оқу үдерісінің сырттай бақылаушысы емес, белсенді қатысушысы.'),
    ('🏆', 'Олимпиадалық қозғалыс', 'Облыстықтан халықаралыққа дейінгі олимпиадаларға дайындаудың бай дәстүрі.'),
    ('🌍', 'Көптілділік', 'Оқу негізінен ағылшын тілінде, пәнге қарай қазақ және орыс тілдерінде жүреді.'),
    ('🕊️', 'Еркін орта', 'Сенімге негізделген қарым-қатынас: әркім ойын еркін айтып, мектеп өміріне қатысады.'),
]
about_body = page_hero('Лицей туралы', '«Білім-Инновация» лицейі — дарынды балаларға арналған орта, мұнда білім, құндылықтар мен мінез бірге қалыптасады.', 'Лицей туралы') + '''
<section class="section">
  <div class="container split">
    <div>
      <span class="eyebrow">Миссия</span>
      <h2>Ортақ жарқын болашақ үшін</h2>
      <p>Қостанайдағы «Білім-Инновация» лицейі — «Білім-Инновация» халықаралық қоғамдық қорының мамандандырылған мектептер желісінің бөлігі. Біз әр оқушы өз әлеуетін аша алатын орта құрамыз.</p>
      <p>Миссиямыз — сапалы білім, көптілділік, олимпиадалық қозғалыс және құндылыққа негізделген тәрбие арқылы жан-жақты дамыған тұлға қалыптастыру.</p>
      <p>Лицейде оқу <b>толығымен тегін</b>, ал жатақхана әр оқушыға беріледі.</p>
    </div>
    <img src="images/gallery/school.jpg" alt="Лицейдің басты кіреберісі" loading="lazy">
  </div>
</section>

<section class="section section-soft">
  <div class="container">
    <div class="section-head center"><span class="eyebrow">Ұстанымдарымыз</span><h2>Неге бізді таңдайды</h2><p class="lead">Лицейдегі білім беру негізделген алты құндылық</p></div>
    <div class="grid grid-3">
''' + ''.join(f'      <div class="card"><span class="icon" aria-hidden="true">{i}</span><h3>{t}</h3><p>{d}</p></div>\n' for i, t, d in VALUES) + '''    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-head"><span class="eyebrow">Тарих</span><h2>Біздің жол</h2><p class="lead">Елдегі ең үздік мектептердің біріне айналу жолы</p></div>
    <div class="grid grid-3">
      <div class="card"><span class="icon" aria-hidden="true">📅</span><h3>Негізі қаланды</h3><p>«Білім-Инновация» лицейлер желісі 1992 жылы құрылды.</p></div>
      <div class="card"><span class="icon" aria-hidden="true">🎓</span><h3>Өсу мен даму</h3><p>Ұзақ жылғы даму және үздік тәжірибелерді қолдану білім сапасын арттырып, желіні Қазақстандағы ең табысты мектептер желілерінің біріне айналдырды.</p></div>
      <div class="card"><span class="icon" aria-hidden="true">🌱</span><h3>Бүгін</h3><p>Бүгінде желіде Қазақстан бойынша 28 лицей бар, оларда 10 000-нан астам оқушы білім алады.</p></div>
    </div>
  </div>
</section>

<section class="section-dark" style="padding:48px 0">
  <div class="container stats">
    <div class="stat"><b>1992</b><span>желі құрылған жыл</span></div>
    <div class="stat"><b>28</b><span>лицей Қазақстан бойынша</span></div>
    <div class="stat"><b>10 000+</b><span>желідегі оқушы</span></div>
    <div class="stat"><b>99%</b><span>түлек ЖОО-ға түседі</span></div>
  </div>
</section>
''' + CTA
write('about.html', about_body, 'Лицей туралы — Білім-Инновация, Қостанай',
      '«Білім-Инновация» лицейінің миссиясы, құндылықтары және тарихы.')

# ---------------------------------------------------------------- teachers
teachers_body = page_hero('Педагогтар ұжымы', 'Ұстаздарымыз білімнің маңызы мен мұғалім миссиясына шын сенеді, оқушылардың өміріне қызығушылық танытып, тәжірибесімен бөліседі.', 'Ұстаздар') + '''
<section class="section">
  <div class="container split">
    <div>
      <span class="eyebrow">Ұжым туралы</span>
      <h2>Ісіне берілген педагогтар</h2>
      <p>Олардың шәкірттері жыл сайын облыстық, республикалық және халықаралық олимпиадаларда жүлделі орындарға ие болады.</p>
      <div class="grid grid-2" style="margin-top:20px">
        <div class="card"><h3 style="color:var(--orange)">30+</h3><p>педагог</p></div>
        <div class="card"><h3 style="color:var(--orange)">3+</h3><p>тіл — әр педагог біледі</p></div>
        <div class="card"><h3 style="color:var(--orange)">100+</h3><p>шәкірт олимпиада жүлдегері атанды</p></div>
        <div class="card"><h3 style="color:var(--orange)">8 жыл</h3><p>орташа еңбек өтілі</p></div>
      </div>
    </div>
    <img src="images/gallery/staff.jpg" alt="Лицей басшылығы" loading="lazy">
  </div>
</section>

<section class="section section-soft">
  <div class="container">
    <div class="section-head"><span class="eyebrow">Ұжым</span><h2>Басшылық</h2></div>
    <div class="people">
''' + ''.join(person(*p) for p in LEADERS) + '''    </div>
''' + ''.join(f'    <h3 class="subject-title">{subj}</h3>\n    <div class="people">\n' + ''.join(person(i, n, subj if subj != 'Психологиялық қолдау' else 'Психолог') for i, n in ppl) + '    </div>\n' for subj, ppl in TEACHERS) + '''  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-head"><span class="eyebrow">Тәсіліміз</span><h2>Біз қалай жұмыс істейміз</h2></div>
    <div class="steps">
      <div class="card step"><h3>Үздіксіз даму</h3><p>Ұстаздарымыз біліктілігін үнемі арттырып, Қазақстан бойынша кәсіби конференцияларға қатысады.</p></div>
      <div class="card step"><h3>Жеке көзқарас</h3><p>Әр оқушы ерекше. Педагогтар оқушының күшті жақтарын зерттеп, оқуды соған сай құрады.</p></div>
      <div class="card step"><h3>Инновациялық әдістер</h3><p>Заманауи білім беру технологиялары, жобалық оқыту және сыни ойлау әдістері.</p></div>
    </div>
  </div>
</section>
'''
write('teachers.html', teachers_body, 'Ұстаздар — Білім-Инновация лицейі, Қостанай',
      'Қостанайдағы Білім-Инновация лицейінің басшылығы мен педагогтары.')

# ---------------------------------------------------------------- admission
admission_body = page_hero('Лицейге түсу', 'Конкурстық іріктеу бірнеше кезеңнен тұрады. Лицейге 6-сыныпты бітірген соң, 7-сыныпқа қабылданады.', 'Түсу') + '''
<section class="section">
  <div class="container">
    <div class="section-head"><span class="eyebrow">Үдеріс</span><h2>Түсудің үш қадамы</h2></div>
    <div class="steps">
      <div class="card step"><h3>Тіркелу</h3><p>Өтінімді <a href="https://bilemtihan.kz" target="_blank" rel="noopener">bilemtihan.kz</a> сайтында онлайн тапсырыңыз.</p></div>
      <div class="card step"><h3>Қабылдау емтиханы</h3><p>Емтихан 60 тапсырмадан тұрады:</p><ul><li>Математика және логика — 50 тапсырма</li><li>Оқу сауаттылығы — 10 тапсырма</li><li>Ұзақтығы — 110 минут</li></ul></div>
      <div class="card step"><h3>Қабылдану</h3><p>Емтихан қорытындысы бойынша рейтингтік тізім жасалады. Нәтижелер емтиханнан кейін 3 жұмыс күні ішінде <a href="https://bilemtihan.kz" target="_blank" rel="noopener">bilemtihan.kz</a> сайтында жарияланады.</p></div>
    </div>
  </div>
</section>

<section class="section section-soft">
  <div class="container" style="max-width:820px">
    <div class="section-head"><span class="eyebrow">Сұрақтар</span><h2>Жиі қойылатын сұрақтар</h2></div>
    <div class="faq">
      <details><summary>Лицейде оқу ақылы ма?</summary><p>Жоқ, лицейде оқу толығымен тегін.</p></details>
      <details><summary>Басқа қалалық оқушыларға жатақхана бар ма?</summary><p>Жатақхана лицейдің әр оқушысына беріледі. Жатақханада тұру — лицейдегі өмір мен оқудың ажырамас бөлігі.</p></details>
      <details><summary>Оқу қай тілде жүреді?</summary><p>Оқу кейбір пәндерді қоспағанда, негізінен ағылшын тілінде жүреді.</p></details>
      <details><summary>Басқа мектептен ауысуға бола ма?</summary><p>Лицейге тек 6-сыныпты бітірген соң түсуге болады. Ерекше жағдайларда қабылдау комиссиясына хабарласыңыз.</p></details>
      <details><summary>Емтихан нәтижесін қалай білуге болады?</summary><p>Рейтингтік тізім емтиханнан кейін 3 жұмыс күні ішінде <a href="https://bilemtihan.kz" target="_blank" rel="noopener">bilemtihan.kz</a> сайтында жарияланады.</p></details>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="cta">
      <div><h2>Қабылдау комиссиясы</h2><p>Түсу туралы кез келген сұрақ бойынша хабарласыңыз · Дс–Жм: 09:00–18:00</p></div>
      <a class="btn" href="''' + PHONE_HREF + '''">📞 ''' + PHONE + '''</a>
    </div>
  </div>
</section>
'''
write('admission.html', admission_body, 'Түсу — Білім-Инновация лицейі, Қостанай',
      'Білім-Инновация лицейіне түсу: тіркелу, қабылдау емтиханы, нәтижелер және жиі қойылатын сұрақтар.')

# ---------------------------------------------------------------- life
CLUBS = [
    ('🎨', 'Шығармашылық клуб', 'Art Club үйірмесінде сурет салу дағдысын және шығармашылық ойлауды дамытасың.'),
    ('🏆', 'Олимпиадаға дайындық', 'Ұнайтын пәніңді таңдап, өзің сияқты қызығатын достарыңмен бірге олимпиадаларға дайындаласың.'),
    ('🎤', 'Дебат клубы', 'Шешендік өнер мен сыни ойлау дағдыларын дамытасың.'),
    ('⚽', 'Спорт секциялары', 'Дене дағдыларыңды дамытып, жарыстарда лицей құрамасы атынан ойнайсың.'),
    ('🤖', 'Робототехника', 'Бағдарламалауды және робот құрастыруды үйреніп, жарыстарға қатысасың.'),
    ('🎙️', 'TED Talks', 'Көпшілік алдында сөйлеу дағдысын жетілдіріп, идеяларыңмен бөлісіп, тілді дамытасың.'),
]
SUPPORT = [
    ('👨‍👩‍👧', 'Бір отбасы', 'Лицейде достық пен өзара көмек атмосферасы бар. Жоғары сынып оқушылары кішілерге көмектеседі, ұстаздар әрқашан қолдауға дайын.'),
    ('🧠', 'Психологиялық қолдау', 'Лицейде психолог бар: әр оқушы оған кез келген уақытта жүгіне алады.'),
    ('🧭', 'Тәлімгер', 'Бір емес, бірнеше буын олимпиадашыларды тәрбиелеген тәжірибелі ұстаздар оқушыға жеңіске бағыт береді.'),
    ('🍽️', 'Толыққанды тамақтану', 'Оқушылар нутрициолог құрастырған, барлық нормаға сай күніне алты рет тамақтанады.'),
    ('🏥', 'Медицина және денсаулық', 'Медпункт дүйсенбіден жұмаға дейін 09:00–17:00 аралығында жұмыс істейді.'),
    ('🏠', 'Жатақхана', 'Тұрақты тамақ, медицина қызметкерлері және тәртіпті қадағалайтын тәрбиешілер — басқа қалалық балаларға жайлы орта.'),
]
life_body = page_hero('Мектеп өмірі', 'Лицей оқушыға қажеттінің бәрін береді: үйірмелер, олимпиадалар, спорт және күндіз-түні қолдау.', 'Мектеп өмірі') + '''
<section class="section">
  <div class="container">
    <div class="section-head"><span class="eyebrow">Сабақтан тыс</span><h2>Үйірмелер мен секциялар</h2><p class="lead">Оқу бағдарламасынан тыс өзіңді дамыт — жаныңа жақынын таңда.</p></div>
    <div class="grid grid-3">
''' + ''.join(f'      <div class="card"><span class="icon" aria-hidden="true">{i}</span><h3>{t}</h3><p>{d}</p></div>\n' for i, t, d in CLUBS) + '''    </div>
  </div>
</section>

<section class="section section-soft" id="olympiad">
  <div class="container split">
    <img src="images/gallery/olympiad-winners.jpg" alt="Олимпиада жүлдегерлері ұстаздарымен" loading="lazy">
    <div>
      <span class="eyebrow">Жетістіктер</span>
      <h2>Олимпиадалық қозғалыс</h2>
      <p>«Білім-Инновация» лицейінің республикалық және халықаралық олимпиадаларға қатысудың бай дәстүрі бар. Оқушыларымыз жыл сайын облыстық, республикалық және халықаралық олимпиадаларда жүлделі орындар алады.</p>
      <p>Ұстаздарымыздың 100-ден астам шәкірті олимпиадалардың жүлдегері атанды.</p>
      <a class="btn btn-ghost" href="gallery.html">Галереяны қарау</a>
    </div>
  </div>
</section>

<section class="section" id="sport">
  <div class="container split">
    <div>
      <span class="eyebrow">Спорт</span>
      <h2>Лицей құрамасы</h2>
      <p>Лицей аумағында футбол, баскетбол және волейбол алаңдары, ашық аспан астындағы тренажер аймағы және спорт залы бар.</p>
      <p>Спорт секцияларында оқушылар дене дағдыларын дамытып, қалалық және облыстық жарыстарда лицей атынан ойнайды.</p>
      <a class="btn btn-ghost" href="index.html">Алаңдарды 3D-де көру</a>
    </div>
    <img src="images/gallery/football.jpg" alt="Лицей футбол командасы кубокпен" loading="lazy">
  </div>
</section>

<section class="section section-soft" id="dorm">
  <div class="container">
    <div class="section-head"><span class="eyebrow">Қолдау</span><h2>Біз әрқашан қасыңдамыз</h2><p class="lead">Мұндағы әр қызметкер оқушылардың дамуы үшін жұмыс істейді.</p></div>
    <div class="grid grid-3">
''' + ''.join(f'      <div class="card"><span class="icon" aria-hidden="true">{i}</span><h3>{t}</h3><p>{d}</p></div>\n' for i, t, d in SUPPORT) + '''    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-head"><span class="eyebrow">Ата-аналарға</span><h2>Ата-аналар — біздің команданың бөлігі</h2>
    <p class="lead">«Білім-Инновация» лицейінде ата-аналар білім беру үдерісінің толыққанды серіктесі және мектеп өмірінде маңызды рөл атқарады. Олар ата-аналар кеңесі мен қоғам өміріне белсенді қатысады.</p></div>
  </div>
</section>
''' + CTA
write('life.html', life_body, 'Мектеп өмірі — Білім-Инновация лицейі, Қостанай',
      'Білім-Инновация лицейіндегі үйірмелер, олимпиадалар, спорт, жатақхана және оқушыларды қолдау.')

# ---------------------------------------------------------------- gallery
gallery_body = page_hero('Галерея', 'Лицей өмірінен суреттер: жеңістер, мерекелер және күнделікті сәттер.', 'Галерея') + '''
<section class="section">
  <div class="container">
    <div class="gallery">
''' + ''.join(f'      <figure><button type="button" aria-label="Үлкейту: {html.escape(c)}"><img src="images/gallery/{f}" alt="{html.escape(c)}" loading="lazy"></button><figcaption>{html.escape(c)}</figcaption></figure>\n' for f, c in GALLERY) + '''    </div>
    <p style="margin-top:24px">Көбірек сурет пен жаңалық — <a href="''' + INSTA + '''" target="_blank" rel="noopener">Instagram парақшамызда</a>.</p>
  </div>
</section>
<dialog class="lightbox" id="lightbox"><button class="close" aria-label="Жабу">✕</button><figure style="margin:0"><img alt=""><p></p></figure></dialog>
'''
write('gallery.html', gallery_body, 'Галерея — Білім-Инновация лицейі, Қостанай',
      'Білім-Инновация лицейінің өмірінен суреттер.')

# ---------------------------------------------------------------- contacts
contacts_body = page_hero('Байланыс', 'Сұрағыңыз болса — хабарласыңыз, біз әрқашан жауап беруге дайынбыз.', 'Байланыс') + f'''
<section class="section">
  <div class="container split" style="align-items:stretch">
    <div>
      <ul class="contact-list">
        <li><span class="icon" aria-hidden="true">📍</span><div><b>Мекенжай</b><a href="{GIS}" target="_blank" rel="noopener">{ADDRESS}</a></div></li>
        <li><span class="icon" aria-hidden="true">📞</span><div><b>Телефон</b><a href="{PHONE_HREF}">{PHONE}</a></div></li>
        <li><span class="icon" aria-hidden="true">🕒</span><div><b>Жұмыс уақыты</b>Дүйсенбі–жұма: 09:00–18:00</div></li>
        <li><span class="icon" aria-hidden="true">📷</span><div><b>Instagram</b><a href="{INSTA}" target="_blank" rel="noopener">@bil.qostanay</a></div></li>
      </ul>
      <p style="margin-top:28px"><a class="btn btn-primary" href="{GIS}" target="_blank" rel="noopener">2ГИС картасында ашу</a></p>
    </div>
    <div class="map-card">
      <img src="images/gallery/school.jpg" alt="Лицейдің басты кіреберісі" style="width:100%;height:100%;object-fit:cover">
    </div>
  </div>
</section>
'''
write('contacts.html', contacts_body, 'Байланыс — Білім-Инновация лицейі, Қостанай',
      'Білім-Инновация лицейінің мекенжайы, телефоны және жұмыс уақыты.')
print('ok')
