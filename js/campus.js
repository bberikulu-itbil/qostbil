/*
 * BIL Qostanay — 3D campus.
 * Buildings come from the beta model (3d_bil_lyceum_model); this file adds the
 * real-time sky (sun position over Qostanay), seasons, weather and the visitor UI.
 * Axes: +X = east, -Z = north, 1 unit = 1 metre.
 */
(function () {
'use strict';

const QOSTANAY = { lat: 53.2198, lon: 63.6354, tz: 'Asia/Qostanay' };
// Compass bearing of the model's -Z axis ("back" of the campus). From the satellite photo: the avenue (+X) runs to ~31°.
const MODEL_UP_BEARING = 301;

let scene, camera, renderer, controls, container;
let barrierArm, isBarrierOpen = false;
let sunLight, ambientLight, hemiLight, moonLight;
const windowMaterials = [];
const streetLights = [];
const deciduousCrowns = [];
const snowOnly = [];
const objectGroups = {};
const mats = {};

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

// Camera fly-to: only active right after a preset is chosen, so it never fights the user's drag.
let flying = false;
const targetCamPos = new THREE.Vector3(0, 85, 120);
const targetCamLook = new THREE.Vector3(0, 4, 0);

const campusConfig = {
    block1: {
        name: "1. Бірінші корпус (50м × 20м, Спортзал)",
        posX: -62,
        posZ: -7,
        rotY: 0,
        width: 50,
        depth: 20,
        height: 10.8,
        default: { posX: -62, posZ: -7, rotY: 0 }
    },
    entrance: {
        name: "2. Басты кіреберіс",
        posX: -45,
        posZ: 3,
        rotY: 0,
        width: 11,
        depth: 4,
        height: 4.8,
        default: { posX: -45, posZ: 3, rotY: 0 }
    },
    addition: {
        name: "3. Қосымша корпус (12×20м)",
        posX: -31,
        posZ: -10,
        rotY: 0,
        width: 12,
        depth: 20,
        height: 8.2,
        default: { posX: -31, posZ: -10, rotY: 0 }
    },
    block2: {
        name: "4. Екінші корпус (14×55м, 4 қабат)",
        posX: -18,
        posZ: -7.5,
        rotY: 0,
        width: 14,
        depth: 55,
        height: 15.5,
        default: { posX: -18, posZ: -7.5, rotY: 0 }
    },
    dormitory: {
        name: "5. Жатақхана (78×16м, 5 қабат)",
        posX: 44,
        posZ: 12,
        rotY: 0,
        width: 78,
        depth: 16,
        height: 18.5,
        default: { posX: 44, posZ: 12, rotY: 0 }
    },
    football: {
        name: "6. Футбол алаңы (40×20м)",
        posX: 30,
        posZ: -16,
        rotY: 0,
        width: 40,
        depth: 20,
        height: 2.2,
        default: { posX: 30, posZ: -16, rotY: 0 }
    },
    workout: {
        name: "7. ТРЕНАЖЕР аймағы (10×20м)",
        posX: 4,
        posZ: -16,
        rotY: 0,
        width: 10,
        depth: 20,
        height: 2.6,
        default: { posX: 4, posZ: -16, rotY: 0 }
    },
    basketball: {
        name: "8. Баскетбол алаңы (28м × 15м)",
        posX: 24,
        posZ: -41,
        rotY: 0,
        width: 28,
        depth: 15,
        height: 3.5,
        default: { posX: 24, posZ: -41, rotY: 0 }
    },
    volleyball: {
        name: "9. Волейбол алаңы (18м × 9м)",
        posX: 52,
        posZ: -41,
        rotY: 0,
        width: 18,
        depth: 9,
        height: 3.5,
        default: { posX: 52, posZ: -41, rotY: 0 }
    },
    warehouse: {
        name: "10. Арқа қойма ғимараты (44м × 14м)",
        posX: -63,
        posZ: -39,
        rotY: 0,
        width: 44,
        depth: 14,
        height: 6.5,
        default: { posX: -63, posZ: -39, rotY: 0 }
    },
    oct_gazebo: {
        name: "11. Сегіз қырлы беседка (Саябақ)",
        posX: -73.5,
        posZ: 22,
        rotY: 0,
        width: 7.5,
        depth: 7.5,
        height: 4.2,
        default: { posX: -73.5, posZ: 22, rotY: 0 }
    },
    rect_gazebo: {
        name: "12. Төртбұрышты күрке (Алаң мен Жатақхана арасы)",
        posX: 58,
        posZ: -14,
        rotY: 0,
        width: 6.0,
        depth: 4.2,
        height: 3.6,
        default: { posX: 58, posZ: -14, rotY: 0 }
    },
    sign: {
        name: "13. «I ❤ BIL» 3D стеласы",
        posX: -53.5,
        posZ: 18,
        rotY: 90,
        width: 7.5,
        depth: 2.0,
        height: 2.6,
        default: { posX: -53.5, posZ: 18, rotY: 90 }
    },
    kpp: {
        name: "14. КПП күзет үйшігі және шлагбаум",
        posX: -54.5,
        posZ: 41,
        rotY: 0,
        width: 4.0,
        depth: 4.0,
        height: 4.8,
        default: { posX: -54.5, posZ: 41, rotY: 0 }
    }
};

function createMaterials() {
    // Grounds & Pavements
    mats.grass = new THREE.MeshStandardMaterial({ color: 0x2e6b3e, roughness: 0.9, metalness: 0.05 });
    mats.footballTurf = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
    mats.tartanWorkout = new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.7 });
    mats.asphalt = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.85 });
    mats.highwayAsphalt = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    mats.concrete = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.6 });
    mats.curb = new THREE.MeshStandardMaterial({ color: 0xa1a1aa, roughness: 0.5 });
    mats.plazaTile = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });

    // Sports courts materials
    mats.basketballCourt = new THREE.MeshStandardMaterial({ color: 0x75685c, roughness: 0.95 }); // old, faded asphalt
    mats.basketballKey = new THREE.MeshStandardMaterial({ color: 0x6f7f95, roughness: 0.95 });   // faded key
    mats.volleyballCourt = new THREE.MeshStandardMaterial({ color: 0x6d7570, roughness: 0.95 });  // old asphalt court

    // Cladding & Architecture
    mats.graphiteBlack = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35, metalness: 0.2 });
    mats.slateGrey = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.15 });
    mats.brightOrange = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, metalness: 0.15 });
    mats.yellowCanopy = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.1 });
    mats.beigeCanopy = new THREE.MeshStandardMaterial({ color: 0xd6c9a8, roughness: 0.5 });
    mats.signLetter = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, emissive: 0x000000 });
    mats.signHeart = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, emissive: 0x000000 });
    mats.signBase = new THREE.MeshStandardMaterial({ color: 0x1f3d2b, roughness: 0.6 });
    mats.whiteTrim = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
    mats.flatRoof = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
    mats.warehouseRoof = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6, metalness: 0.3 }); // Corrugated metal
    mats.warehouseDoor = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.4 });
    
    // Hipped Red Tile Roof
    mats.redHippedRoof = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.42, metalness: 0.12 });

    // Dormitory walls & plinth
    mats.dormWall = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
    mats.dormPlinth = new THREE.MeshStandardMaterial({ color: 0x6b1515, roughness: 0.55 });

    // Gazebos Wood & Roof
    mats.gazeboWood = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
    mats.gazeboFloor = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.7 });
    mats.gazeboRoof = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.5 });

    // Window Materials (Ultra-realistic: Depth, Reflection, Blinds)
    mats.windowSill = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25 });
    mats.blindsInterior = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.6 }); // Horizontal blinds
    mats.glass = new THREE.MeshStandardMaterial({
        color: 0x4f86b5,
        metalness: 0.35,
        roughness: 0.12,
        emissive: 0x000000
    });
    mats.glassLit = mats.glass.clone();
    mats.glassLitCool = mats.glass.clone();
    windowMaterials.push(mats.glass, mats.glassLit, mats.glassLitCool);

    mats.gymGlass = new THREE.MeshStandardMaterial({
        color: 0x5b93c4,
        metalness: 0.35,
        roughness: 0.1,
        emissive: 0x000000
    });
    mats.gymGlassLit = mats.gymGlass.clone();
    windowMaterials.push(mats.gymGlass, mats.gymGlassLit);

    // КПП & Details
    mats.kppWall = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    mats.kppBlueRoof = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3, metalness: 0.2 });
    mats.bushGreen = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
    mats.treeTrunk = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.9 });
    mats.birchTrunk = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
    mats.treeLeaves = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 });
    mats.pineLeaves = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 });
    mats.metalFence = new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.8, roughness: 0.2 });
    mats.chainlinkFence = new THREE.MeshBasicMaterial({ color: 0x94a3b8, wireframe: true, transparent: true, opacity: 0.4 });
    mats.sportsYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.3 });

    // Seasonal-only materials
    mats.outerGrass = new THREE.MeshStandardMaterial({ color: 0x1f4b2c, roughness: 0.95 });
    mats.hedge = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
    mats.snow = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });

    mats.headlight = new THREE.MeshStandardMaterial({ color: 0xfefce8, emissive: 0x000000 });
    mats.taillight = new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0x000000 });
    mats.nbRoof = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.85 });
    mats.nbRoofPitched = new THREE.MeshStandardMaterial({ color: 0x7c3a2d, roughness: 0.6 });
    mats.cloud = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92, depthWrite: false });

    // Vehicles
    mats.gatePillar = new THREE.MeshStandardMaterial({ color: 0x8f4b3a, roughness: 0.85 });
    mats.roomWall = new THREE.MeshStandardMaterial({ color: 0xe9e3d6, roughness: 0.8 });
    mats.roomFloor = new THREE.MeshStandardMaterial({ color: 0xd9c4a0, roughness: 0.7 });
    mats.roomBelow = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.8 });
    mats.carSilver = new THREE.MeshStandardMaterial({ color: 0xc0c4ca, metalness: 0.7, roughness: 0.3 });
    mats.carBlue = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.6, roughness: 0.3 });
    mats.carBeige = new THREE.MeshStandardMaterial({ color: 0xcdbb94, metalness: 0.4, roughness: 0.35 });
    mats.carRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.6, roughness: 0.25 });
    mats.carWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.3, roughness: 0.3 });
    mats.carDark = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.7, roughness: 0.25 });
}

// =========================================================================
// 1. TERRITORY BASE & CORRECT SATELLITE ROADWAYS
// =========================================================================
// Roads and footpaths are traced from the user's road plan (tools/road-plan.png, 4.5 px/m)
// by tools/plan_ground.py into two masks laid on the ground 1:1.
const PLAN_GROUND = { x0: -106.56, x1: 100.56, z0: -58.06, z1: 95.28 };

function buildTerritoryAndRoadways() {
    // Campus ground inside the fence: x -105.5..100, z -56.5..44.6
    const terr = new THREE.Mesh(new THREE.PlaneGeometry(205.5, 101.1), mats.grass);
    terr.rotation.x = -Math.PI / 2;
    terr.position.set(-2.75, 0, -5.95);
    terr.receiveShadow = true;
    scene.add(terr);

    const outer = new THREE.Mesh(new THREE.PlaneGeometry(760, 480), mats.outerGrass);
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.01;
    outer.receiveShadow = true;
    scene.add(outer);

    const flat = (mat, x1, x2, z1, z2, y = 0.02) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), mat);
        m.rotation.x = -Math.PI / 2;
        m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
        m.receiveShadow = true;
        scene.add(m);
        return m;
    };

    // The plan itself: asphalt where it draws roads, concrete where it draws footpaths and pavements
    const G = PLAN_GROUND, loader = new THREE.TextureLoader();
    [['images/ground-road.png', mats.asphalt, 0.02], ['images/ground-walk.png', mats.concrete, 0.03]].forEach(([src, base, y]) => {
        const m = base.clone();
        m.alphaMap = loader.load(src);
        m.alphaTest = 0.5;
        flat(m, G.x0, G.x1, G.z0, G.z1, y);
    });

    // The avenue continues past the plan's edges, with the same cross-section
    for (const [xa, xb] of [[-380, G.x0], [G.x1, 380]]) {
        flat(mats.asphalt, xa, xb, 57.7, 59.7);   // bus lane
        flat(mats.asphalt, xa, xb, 60.8, 71.7);   // westbound
        flat(mats.asphalt, xa, xb, 76.4, 84.6);   // eastbound
        flat(mats.concrete, xa, xb, 85, 87.5);    // far pavement
    }
    flat(mats.asphalt, G.x1, 380, 49.3, 53.1);    // service road east of the campus
    flat(mats.concrete, G.x1, 380, 47.3, 48.9);

    const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let x = -375; x < 375; x += 8) {
        if (x > 44 && x < 58) continue;            // zebra crossing (drawn on the plan)
        for (const lz of [64.4, 68.1, 80.5]) flat(whiteLineMat, x, x + 4.5, lz - 0.12, lz + 0.12, 0.05);
    }

    buildBusStop(-8.6, 49.6);
}

function buildBusStop(x, z) {
    const g = new THREE.Group();
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6, 0.15, 1.8), mats.kppBlueRoof);
    roof.position.y = 2.6;
    const back = new THREE.Mesh(new THREE.BoxGeometry(6, 2.1, 0.08), mats.glass);
    back.position.set(0, 1.3, -0.8);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 0.45), mats.whiteTrim);
    bench.position.set(0, 0.5, -0.5);
    g.add(roof, back, bench);
    for (const px of [-2.9, 2.9]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), mats.metalFence);
        post.position.set(px, 1.3, -0.8);
        g.add(post);
    }
    g.traverse(o => { o.castShadow = true; });
    g.position.set(x, 0, z);
    scene.add(g);
}

function createCurb(x, y, z, w, d) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), mats.curb);
    curb.position.set(x, y, z);
    scene.add(curb);
}

// =========================================================================
// BUILD ALL INTERACTIVE OBJECTS
// =========================================================================
function buildAllInteractiveObjects() {
    objectGroups['block1'] = createBlock1Group();
    applyConfigToGroup('block1');
    scene.add(objectGroups['block1']);

    objectGroups['entrance'] = createEntranceGroup();
    applyConfigToGroup('entrance');
    scene.add(objectGroups['entrance']);

    objectGroups['addition'] = createAdditionGroup();
    applyConfigToGroup('addition');
    scene.add(objectGroups['addition']);

    objectGroups['block2'] = createBlock2Group();
    applyConfigToGroup('block2');
    scene.add(objectGroups['block2']);

    objectGroups['dormitory'] = createDormitoryGroup();
    applyConfigToGroup('dormitory');
    scene.add(objectGroups['dormitory']);

    objectGroups['football'] = createFootballGroup();
    applyConfigToGroup('football');
    scene.add(objectGroups['football']);

    objectGroups['workout'] = createWorkoutGroup();
    applyConfigToGroup('workout');
    scene.add(objectGroups['workout']);

    // NEW: Basketball Court
    objectGroups['basketball'] = createBasketballGroup();
    applyConfigToGroup('basketball');
    scene.add(objectGroups['basketball']);

    // NEW: Volleyball Court
    objectGroups['volleyball'] = createVolleyballGroup();
    applyConfigToGroup('volleyball');
    scene.add(objectGroups['volleyball']);

    // NEW: Rear Warehouse
    objectGroups['warehouse'] = createWarehouseGroup();
    applyConfigToGroup('warehouse');
    scene.add(objectGroups['warehouse']);

    // UPGRADED: Octagonal Gazebo in Park
    objectGroups['oct_gazebo'] = createOctagonalGazeboGroup();
    applyConfigToGroup('oct_gazebo');
    scene.add(objectGroups['oct_gazebo']);

    // UPGRADED: Rectangular Gazebo
    objectGroups['rect_gazebo'] = createRectangularGazeboGroup();
    applyConfigToGroup('rect_gazebo');
    scene.add(objectGroups['rect_gazebo']);

    // "I Love BIL" Sign
    objectGroups['sign'] = createSignGroup();
    applyConfigToGroup('sign');
    scene.add(objectGroups['sign']);

    // КПП Guardhouse
    objectGroups['kpp'] = createKPPGroup();
    applyConfigToGroup('kpp');
    scene.add(objectGroups['kpp']);
}

function applyConfigToGroup(key) {
    const cfg = campusConfig[key];
    const grp = objectGroups[key];
    if (!grp || !cfg) return;
    grp.position.set(cfg.posX, 0, cfg.posZ);
    grp.rotation.y = THREE.MathUtils.degToRad(cfg.rotY || 0);
    grp.userData = { key: key, name: cfg.name };
}

// =========================================================================
// REALISTIC WINDOW CREATION (WITH RECESSED DEPTH, SILLS, SASHES, BLINDS)
// =========================================================================
function createClassWindow(group, x, y, z, width, height, orientation) {
    const win = new THREE.Group();

    // 1. Outer frame: four bars around the opening (a solid box here used to hide the glass)
    addFrame(win, width, height, 0.09, 0.2);

    // 2. Window Sill (Отлив подоконника)
    const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.08, 0.28), mats.windowSill);
    sill.position.set(0, -height / 2 - 0.04, 0.05);
    sill.rotation.x = 0.1; // Slanted drainage
    win.add(sill);

    // 3. Realistic Glass Plane (recessed into facade)
    const glass = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.08), pickGlass(group));
    glass.position.z = -0.04;
    win.add(glass);

    // 4. Horizontal Transom (Фрамуга - top horizontal division as in 2026-08-28 18.43.30.jpg)
    const transomY = height * 0.22;
    const transom = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, 0.12), mats.whiteTrim);
    transom.position.set(0, transomY, 0);
    win.add(transom);

    // 5. Vertical Mullion (dividing bottom part into fixed pane & casement)
    const mullionH = height * 0.65;
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, mullionH, 0.12), mats.whiteTrim);
    mullion.position.set(-width * 0.15, -height * 0.14, 0);
    win.add(mullion);

    // 6. Horizontal Blinds (Жалюзи behind the glass for realistic interior look!)
    for (let b = 0; b < 6; b++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(width * 0.95, 0.03, 0.04), mats.blindsInterior);
        slat.position.set(0, height * 0.4 - b * (height * 0.14), -0.08);
        win.add(slat);
    }

    win.position.set(x, y, z);
    if (orientation === 'side_west') win.rotation.y = -Math.PI / 2;
    else if (orientation === 'side_east') win.rotation.y = Math.PI / 2;
    else if (orientation === 'back') win.rotation.y = Math.PI;

    group.add(win);
}

function addFrame(win, width, height, t, depth) {
    for (const sy of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(width + 2 * t, t, depth), mats.whiteTrim);
        bar.position.y = sy * (height + t) / 2;
        win.add(bar);
    }
    for (const sx of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(t, height, depth), mats.whiteTrim);
        bar.position.x = sx * (width + t) / 2;
        win.add(bar);
    }
}

function createGymPanoramicWindow(group, x, y, z, width, height) {
    const win = new THREE.Group();

    // Heavy outer steel frame (bars only, so the glass stays visible)
    addFrame(win, width, height, 0.1, 0.28);

    // Lower Sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.24, 0.1, 0.32), mats.windowSill);
    sill.position.set(0, -height / 2 - 0.05, 0.06);
    sill.rotation.x = 0.12;
    win.add(sill);

    // Glass pane
    const glass = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.1), Math.random() < 0.5 ? mats.gymGlass : mats.gymGlassLit);
    win.add(glass);

    // Multi-pane Panoramic Grid Mullions (3 vertical x 3 horizontal dividers)
    for (let gx of [-1.2, 0, 1.2]) {
        const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.09, height, 0.16), mats.whiteTrim);
        mullV.position.x = gx;
        win.add(mullV);
    }
    for (let gy of [-1.2, 0, 1.2]) {
        const mullH = new THREE.Mesh(new THREE.BoxGeometry(width, 0.09, 0.16), mats.whiteTrim);
        mullH.position.y = gy;
        win.add(mullH);
    }

    win.position.set(x, y, z);
    group.add(win);
}

// =========================================================================
// 2. BLOCK 1 (50x20m, 2 floors Gym/Hall)
// =========================================================================
function createBlock1Group() {
    const grp = new THREE.Group();
    const w = 50, d = 20, h = 10.8;

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.graphiteBlack);
    base.position.y = h / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    const band1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 1.8, d + 0.1), mats.brightOrange);
    band1.position.y = 2.2;
    grp.add(band1);

    const band2 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.9, d + 0.1), mats.slateGrey);
    band2.position.y = 4.3;
    grp.add(band2);

    const band3 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 1.3, d + 0.1), mats.brightOrange);
    band3.position.y = 10.1;
    grp.add(band3);

    for (let x = -w/2 + 3; x <= w/2 - 3; x += 3.8) {
        createClassWindow(grp, x, 2.3, d/2 + 0.08, 2.0, 1.9, 'front');
    }

    for (let x = -w/2 + 3.5; x <= w/2 - 3.5; x += 4.6) {
        createGymPanoramicWindow(grp, x, 7.3, d/2 + 0.08, 4.2, 4.4);
    }

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.4, d + 0.4), mats.flatRoof);
    parapet.position.y = h + 0.2;
    grp.add(parapet);

    for (let i = 0; i < 4; i++) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 1.6), mats.slateGrey);
        vent.position.set(-16 + i * 11, h + 0.6, 0);
        grp.add(vent);
    }

    return grp;
}

// =========================================================================
// 3. ENTRANCE
// =========================================================================
function createEntranceGroup() {
    const grp = new THREE.Group();
    const w = 12, d = 4;

    // Three wide steps across the whole entrance
    for (let k = 0; k < 3; k++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(w + 1 - k * 0.4, 0.17, d + 0.6 - k * 0.9), mats.concrete);
        step.position.set(0, 0.085 + k * 0.17, (d + 0.6 - k * 0.9) / 2);
        step.receiveShadow = true;
        grp.add(step);
    }

    // Beige canopy with the school name: Kazakh on the left, English on the right
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), mats.beigeCanopy);
    canopy.position.set(0, 3.9, d / 2);
    canopy.castShadow = true;
    grp.add(canopy);
    createCanopyTextSign(grp, 0, 3.9, d + 0.02, w - 0.2, 0.86);

    for (const cx of [-w / 2 + 0.3, 0.4, w / 2 - 0.3]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.45, 0.45), mats.whiteTrim);
        col.position.set(cx, 1.72, d - 0.35);
        col.castShadow = true;
        grp.add(col);
    }

    // Glazed doors on the left, white roller shutter on the right
    const doors = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.9, 0.15), mats.glass);
    doors.position.set(-2.6, 1.95, 0.1);
    grp.add(doors);
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.9, 0.15), mats.whiteTrim);
    shutter.position.set(2.9, 1.95, 0.1);
    grp.add(shutter);

    // Orange frame with a graphite panel, rising just above the roof line
    const pOut = new THREE.Mesh(new THREE.BoxGeometry(5.8, 7.2, 0.5), mats.brightOrange);
    const pIn = new THREE.Mesh(new THREE.BoxGeometry(4.3, 6.0, 0.6), mats.graphiteBlack);
    pOut.position.set(3.0, 8.0, 0.25);
    pIn.position.set(3.0, 7.9, 0.25);
    grp.add(pOut, pIn);

    // Kazakhstan flag on a short wall bracket by the big hall window
    const bracket = new THREE.Group();
    bracket.position.set(-3.2, 5.4, 0.05);
    bracket.rotation.x = Math.PI / 5;              // leans out from the wall
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4), mats.whiteTrim);
    pole.position.y = 1.2;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mats.yellowCanopy);
    finial.position.y = 2.42;
    flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75, 12, 1), new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(0.77, 1.97, 0);              // hoist (the ornament) along the pole, top at the finial
    flag.userData.base = flag.geometry.attributes.position.array.slice();
    bracket.add(pole, finial, flag);
    grp.add(bracket);

    return grp;
}

let flag = null;
function flagTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#00afca'; x.fillRect(0, 0, 256, 128);
    x.fillStyle = '#fec50c';
    x.beginPath(); x.arc(128, 58, 22, 0, Math.PI * 2); x.fill();
    for (let i = 0; i < 32; i++) {
        const a = i / 32 * Math.PI * 2;
        x.beginPath(); x.moveTo(128 + Math.cos(a) * 26, 58 + Math.sin(a) * 26);
        x.lineTo(128 + Math.cos(a + 0.08) * 36, 58 + Math.sin(a + 0.08) * 36);
        x.lineTo(128 + Math.cos(a - 0.08) * 36, 58 + Math.sin(a - 0.08) * 36); x.fill();
    }
    x.fillRect(110, 96, 36, 6);
    x.fillRect(14, 8, 10, 112);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return t;
}

// =========================================================================
// 4. ADDITION (12x20m)
// =========================================================================
function createAdditionGroup() {
    const grp = new THREE.Group();
    const w = 12, d = 20, h = 8.2;

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.graphiteBlack);
    base.position.y = h / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 1.4, d + 0.1), mats.brightOrange);
    band.position.y = 2.2;
    grp.add(band);

    for (let floor = 0; floor < 2; floor++) {
        const wy = 2.2 + floor * 3.6;
        for (let x = -w/2 + 2.5; x <= w/2 - 2.5; x += 3.8) {
            createClassWindow(grp, x, wy, d/2 + 0.08, 2.0, 1.9, 'front');
        }
    }

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3), mats.flatRoof);
    parapet.position.y = h + 0.18;
    grp.add(parapet);

    return grp;
}

// =========================================================================
// 5. BLOCK 2 (14x55m, 4 floors, Hipped Roof & Exact IMG_4103 End Facade)
// =========================================================================
function createBlock2Group() {
    const grp = new THREE.Group();
    const w = 14, d = 55, h = 15.5;

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.graphiteBlack);
    base.position.y = h / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    for (let fl = 0; fl < 4; fl++) {
        const stripeY = 2.2 + fl * 3.6;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 2.5, d + 0.12), mats.brightOrange);
        stripe.position.y = stripeY;
        stripe.castShadow = true;
        grp.add(stripe);

    }

    // South end wall accent (IMG_4103 match)
    const southEndAccent = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h * 0.74, 0.25), mats.brightOrange);
    southEndAccent.position.set(w * 0.08, h * 0.52, d / 2 + 0.12);
    grp.add(southEndAccent);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, h), mats.whiteTrim);
    pipe.position.set(w / 2 - 0.2, h / 2, d / 2 + 0.18);
    grp.add(pipe);

    const roofGeo = createHippedRoofGeometry(w + 0.8, 4.2, d + 0.8, 4.5);
    const roof = new THREE.Mesh(roofGeo, mats.redHippedRoof);
    roof.position.y = h;
    roof.castShadow = true;
    grp.add(roof);

    // windows where the floor plans have them (js/floors.js), so the facade matches the rooms view
    for (let fl = 0; fl < 4; fl++) {
        const wy = 2.2 + fl * 3.6;
        const planned = (((window.BIL_FLOORS || {})[fl + 1] || {}).block2 || {}).windows || [];
        planned.forEach(([x, z, ww, wd, side]) => {
            const zc = z + wd / 2;
            if (side === 'W' && fl < 2 && zc > -13 && zc < 8) return;   // behind the connecting block
            if (side === 'W') createClassWindow(grp, -w/2 - 0.08, wy, zc, Math.min(wd, 2.4), 2.0, 'side_west');
            if (side === 'E') createClassWindow(grp, w/2 + 0.08, wy, zc, Math.min(wd, 2.4), 2.0, 'side_east');
        });
    }

    return grp;
}

// =========================================================================
// 6. DORMITORY (78x16m, 5 floors, Hipped Roof & Maroon/Beige Cladding)
// =========================================================================
function createDormitoryGroup() {
    const grp = new THREE.Group();
    const w = 78, d = 16, h = 18.5;

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.dormWall);
    base.position.y = h / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 2.4, d + 0.1), mats.dormPlinth);
    plinth.position.y = 1.2;
    grp.add(plinth);

    const roofGeo = createHippedRoofGeometryEW(w + 0.8, 4.6, d + 0.8, 4.5);
    const roof = new THREE.Mesh(roofGeo, mats.redHippedRoof);
    roof.position.y = h;
    roof.castShadow = true;
    grp.add(roof);

    for (let fl = 0; fl < 5; fl++) {
        const wy = 2.4 + fl * 3.3;
        for (let x = -w/2 + 3.5; x <= w/2 - 3.5; x += 3.8) {
            createClassWindow(grp, x, wy, d/2 + 0.08, 1.8, 1.9, 'front');
            createClassWindow(grp, x, wy, -d/2 - 0.08, 1.8, 1.9, 'back');
        }
    }

    const porchW = 8.0, porchH = 3.4, porchD = 3.0;
    const porch = new THREE.Mesh(new THREE.BoxGeometry(porchW, porchH, porchD), mats.whiteTrim);
    porch.position.set(10, porchH / 2, d / 2 + porchD / 2);
    porch.castShadow = true;
    grp.add(porch);

    const porchRoofGeo = createHippedRoofGeometryEW(porchW + 0.4, 1.4, porchD + 0.4, 1.0);
    const porchRoof = new THREE.Mesh(porchRoofGeo, mats.redHippedRoof);
    porchRoof.position.set(10, porchH, d / 2 + porchD / 2);
    grp.add(porchRoof);

    return grp;
}

// =========================================================================
// 7. FOOTBALL FIELD (40x20m)
// =========================================================================
function createFootballGroup() {
    const grp = new THREE.Group();
    const w = 40, d = 20;

    const turf = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, d + 2), mats.footballTurf);
    turf.rotation.x = -Math.PI / 2;
    turf.position.y = 0.03;
    turf.receiveShadow = true;
    grp.add(turf);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    function addFLine(x1, z1, x2, z2) {
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.sqrt(dx * dx + dz * dz);
        const ang = Math.atan2(dx, dz);
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.22, len), lineMat);
        line.rotation.x = -Math.PI / 2;
        line.rotation.z = -ang;
        line.position.set((x1 + x2) / 2, 0.04, (z1 + z2) / 2);
        grp.add(line);
    }

    const hw = w / 2, hd = d / 2;
    addFLine(-hw, -hd, hw, -hd);
    addFLine(-hw, hd, hw, hd);
    addFLine(-hw, -hd, -hw, hd);
    addFLine(hw, -hd, hw, hd);
    addFLine(0, -hd, 0, hd);

    const cRing = new THREE.Mesh(new THREE.RingGeometry(3.5, 3.75, 24), lineMat);
    cRing.rotation.x = -Math.PI / 2;
    cRing.position.y = 0.04;
    grp.add(cRing);

    createFootballGoal(grp, -hw, 0, 0, Math.PI / 2);
    createFootballGoal(grp, hw, 0, 0, -Math.PI / 2);
    createSportsFence(grp, w + 1, d + 3, 4);

    return grp;
}

// =========================================================================
// 8. WORKOUT ZONE (10x20m)
// =========================================================================
function createWorkoutGroup() {
    const grp = new THREE.Group();
    const w = 10, d = 20;

    const tartan = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.tartanWorkout);
    tartan.rotation.x = -Math.PI / 2;
    tartan.position.y = 0.03;
    tartan.receiveShadow = true;
    grp.add(tartan);

    buildWorkoutBars(grp, -2.5, 0, -4);
    buildWorkoutBars(grp, 2.5, 0, 4);
    buildOutdoorGymMachines(grp, 0, 0, 0);

    return grp;
}

// =========================================================================
// 9. NEW: BASKETBALL COURT (28m x 15m)
// =========================================================================
function createBasketballGroup() {
    const grp = new THREE.Group();
    const w = 28, d = 15;

    // Terracotta Sports Surface
    const court = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, d + 2), mats.basketballCourt);
    court.rotation.x = -Math.PI / 2;
    court.position.y = 0.03;
    court.receiveShadow = true;
    grp.add(court);

    // Blue Keys
    const keyL = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.9), mats.basketballKey);
    keyL.rotation.x = -Math.PI / 2;
    keyL.position.set(-w/2 + 2.9, 0.035, 0);
    grp.add(keyL);

    const keyR = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.9), mats.basketballKey);
    keyR.rotation.x = -Math.PI / 2;
    keyR.position.set(w/2 - 2.9, 0.035, 0);
    grp.add(keyR);

    // White Court Markings
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    function addBLine(x1, z1, x2, z2) {
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.sqrt(dx * dx + dz * dz);
        const ang = Math.atan2(dx, dz);
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.16, len), lineMat);
        line.rotation.x = -Math.PI / 2;
        line.rotation.z = -ang;
        line.position.set((x1 + x2) / 2, 0.04, (z1 + z2) / 2);
        grp.add(line);
    }

    const hw = w / 2, hd = d / 2;
    addBLine(-hw, -hd, hw, -hd);
    addBLine(-hw, hd, hw, hd);
    addBLine(-hw, -hd, -hw, hd);
    addBLine(hw, -hd, hw, hd);
    addBLine(0, -hd, 0, hd); // Half-court

    // Center circle
    const cRing = new THREE.Mesh(new THREE.RingGeometry(1.8, 1.95, 24), lineMat);
    cRing.rotation.x = -Math.PI / 2;
    cRing.position.y = 0.04;
    grp.add(cRing);

    // 2 Pro Basketball Hoops
    createBasketballHoop(grp, -hw + 1.2, 0, 0, Math.PI / 2);
    createBasketballHoop(grp, hw - 1.2, 0, 0, -Math.PI / 2);

    // High Chainlink Fence enclosure

    return grp;
}

function createBasketballHoop(group, x, y, z, rotY) {
    const hoop = new THREE.Group();
    
    // Heavy black steel post
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.8), mats.metalFence);
    post.position.set(0, 1.9, -0.6);
    hoop.add(post);

    // Arm extension
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.8), mats.metalFence);
    arm.position.set(0, 3.4, -0.2);
    hoop.add(arm);

    // Clear Acrylic Backboard
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.06), mats.whiteTrim);
    board.position.set(0, 3.3, 0.15);
    hoop.add(board);

    // Target Square
    const target = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.07), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
    target.position.set(0, 3.2, 0.15);
    hoop.add(target);

    // Orange Rim & Net
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 16), new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.6 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 3.05, 0.45);
    hoop.add(rim);

    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.15, 0.4, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }));
    net.position.set(0, 2.85, 0.45);
    hoop.add(net);

    hoop.position.set(x, y, z);
    hoop.rotation.y = rotY;
    group.add(hoop);
}

// =========================================================================
// 10. NEW: VOLLEYBALL COURT (18m x 9m)
// =========================================================================
function createVolleyballGroup() {
    const grp = new THREE.Group();
    const w = 18, d = 9;

    const court = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, d + 2), mats.volleyballCourt);
    court.rotation.x = -Math.PI / 2;
    court.position.y = 0.03;
    court.receiveShadow = true;
    grp.add(court);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    function addVLine(x1, z1, x2, z2) {
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.sqrt(dx * dx + dz * dz);
        const ang = Math.atan2(dx, dz);
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.15, len), lineMat);
        line.rotation.x = -Math.PI / 2;
        line.rotation.z = -ang;
        line.position.set((x1 + x2) / 2, 0.04, (z1 + z2) / 2);
        grp.add(line);
    }

    const hw = w / 2, hd = d / 2;
    addVLine(-hw, -hd, hw, -hd);
    addVLine(-hw, hd, hw, hd);
    addVLine(-hw, -hd, -hw, hd);
    addVLine(hw, -hd, hw, hd);
    addVLine(0, -hd, 0, hd); // Center line

    // 3-meter Attack Lines
    addVLine(-3, -hd, -3, hd);
    addVLine(3, -hd, 3, hd);

    // Volleyball Net & Posts
    for (let side of [-hd - 0.5, hd + 0.5]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8), mats.sportsYellow);
        post.position.set(0, 1.4, side);
        grp.add(post);
    }

    const vNet = new THREE.Mesh(new THREE.PlaneGeometry(d + 1, 1.0), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }));
    vNet.position.set(0, 2.0, 0);
    vNet.rotation.y = Math.PI / 2;
    grp.add(vNet);

    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, d + 1), mats.whiteTrim);
    topBand.position.set(0, 2.45, 0);
    grp.add(topBand);


    return grp;
}

function createSportsFence(group, width, depth, height) {
    const hw = width / 2, hd = depth / 2;
    const postGeo = new THREE.CylinderGeometry(0.06, 0.06, height);
    
    // Fence posts around perimeter
    for (let x = -hw; x <= hw; x += 4) {
        for (let z of [-hd, hd]) {
            const p = new THREE.Mesh(postGeo, mats.metalFence);
            p.position.set(x, height / 2, z);
            group.add(p);
        }
    }
    for (let z = -hd; z <= hd; z += 4) {
        for (let x of [-hw, hw]) {
            const p = new THREE.Mesh(postGeo, mats.metalFence);
            p.position.set(x, height / 2, z);
            group.add(p);
        }
    }

    // Wire mesh walls
    const mesh1 = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mats.chainlinkFence);
    mesh1.position.set(0, height / 2, -hd);
    group.add(mesh1);

    const mesh2 = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mats.chainlinkFence);
    mesh2.position.set(0, height / 2, hd);
    group.add(mesh2);

    const mesh3 = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), mats.chainlinkFence);
    mesh3.position.set(-hw, height / 2, 0);
    mesh3.rotation.y = Math.PI / 2;
    group.add(mesh3);

    const mesh4 = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), mats.chainlinkFence);
    mesh4.position.set(hw, height / 2, 0);
    mesh4.rotation.y = Math.PI / 2;
    group.add(mesh4);
}

// =========================================================================
// 11. NEW: REAR WAREHOUSE / STORAGE BUILDING (44m x 14m, Height 6.5m)
// =========================================================================
function createWarehouseGroup() {
    const grp = new THREE.Group();
    const w = 44, d = 14, h = 6.2;

    // Industrial Siding Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.slateGrey);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    // Gabled Metal Roof
    const roofGeo = createGabledRoofGeometryEW(w + 0.8, 2.5, d + 0.8);
    const roof = new THREE.Mesh(roofGeo, mats.warehouseRoof);
    roof.position.y = h;
    roof.castShadow = true;
    grp.add(roof);

    // Large Industrial Roll-up Cargo Doors on front (South side)
    for (let dx of [-12, 12]) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.0, 0.15), mats.warehouseDoor);
        door.position.set(dx, 2.0, d / 2 + 0.08);
        grp.add(door);

        // Door frame
        const frame = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.2, 0.2), mats.whiteTrim);
        frame.position.set(dx, 2.1, d / 2 + 0.05);
        grp.add(frame);
    }

    // Small upper warehouse windows
    for (let x = -w/2 + 4; x <= w/2 - 4; x += 5.5) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.1), mats.glass);
        win.position.set(x, 4.8, d / 2 + 0.08);
        grp.add(win);
    }

    // Concrete Loading Apron in front
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(36, 6), mats.concrete);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, 0.02, d / 2 + 3);
    apron.receiveShadow = true;
    grp.add(apron);

    return grp;
}

// =========================================================================
// 12. UPGRADED: OCTAGONAL GAZEBO (IN PARK WITH NATURAL TIMBER & BENCHES)
// =========================================================================
function createOctagonalGazeboGroup() {
    const grp = new THREE.Group();
    const radius = 3.6, height = 2.8;

    // Octagonal Concrete Foundation
    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.5, radius + 0.6, 0.35, 8), mats.concrete);
    base.position.y = 0.175;
    base.receiveShadow = true;
    grp.add(base);

    // Timber Decking
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.4, radius + 0.4, 0.05, 8), mats.gazeboFloor);
    deck.position.y = 0.375;
    grp.add(deck);

    // 8 Heavy Timber Posts with Top Brackets
    const postGeo = new THREE.CylinderGeometry(0.12, 0.12, height);
    for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const px = Math.cos(ang) * (radius - 0.2);
        const pz = Math.sin(ang) * (radius - 0.2);
        const pillar = new THREE.Mesh(postGeo, mats.gazeboWood);
        pillar.position.set(px, height / 2 + 0.35, pz);
        pillar.castShadow = true;
        grp.add(pillar);

        // Corner bracket
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.4), mats.gazeboWood);
        bracket.position.set(px * 0.9, height + 0.15, pz * 0.9);
        grp.add(bracket);
    }

    // Decorative X-braced Railings around 7 sides
    for (let i = 0; i < 7; i++) {
        const a1 = (i / 8) * Math.PI * 2, a2 = ((i + 1) / 8) * Math.PI * 2;
        const x1 = Math.cos(a1) * (radius - 0.2), z1 = Math.sin(a1) * (radius - 0.2);
        const x2 = Math.cos(a2) * (radius - 0.2), z2 = Math.sin(a2) * (radius - 0.2);
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.sqrt(dx * dx + dz * dz);
        const ang = Math.atan2(dx, dz);

        const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.1), mats.gazeboWood);
        topRail.position.set((x1 + x2) / 2, 0.9, (z1 + z2) / 2);
        topRail.rotation.y = -ang + Math.PI / 2;
        grp.add(topRail);

        // X-Bracing
        const brace1 = new THREE.Mesh(new THREE.BoxGeometry(len * 0.95, 0.05, 0.05), mats.gazeboWood);
        brace1.position.set((x1 + x2) / 2, 0.6, (z1 + z2) / 2);
        brace1.rotation.y = -ang + Math.PI / 2;
        brace1.rotation.z = 0.3;
        grp.add(brace1);

        const brace2 = new THREE.Mesh(new THREE.BoxGeometry(len * 0.95, 0.05, 0.05), mats.gazeboWood);
        brace2.position.set((x1 + x2) / 2, 0.6, (z1 + z2) / 2);
        brace2.rotation.y = -ang + Math.PI / 2;
        brace2.rotation.z = -0.3;
        grp.add(brace2);

        // Built-in perimeter bench
        const bench = new THREE.Mesh(new THREE.BoxGeometry(len - 0.1, 0.08, 0.42), mats.gazeboWood);
        bench.position.set((x1 + x2) / 2 * 0.88, 0.5, (z1 + z2) / 2 * 0.88);
        bench.rotation.y = -ang + Math.PI / 2;
        grp.add(bench);
    }

    // Central Octagonal Table
    const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.7, 8), mats.gazeboWood);
    tableBase.position.y = 0.7;
    grp.add(tableBase);

    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.08, 8), mats.gazeboWood);
    tableTop.position.y = 1.05;
    grp.add(tableTop);

    // Two-Tiered Pavilion Roof
    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(radius + 0.6, 1.8, 8), mats.gazeboRoof);
    roof1.position.y = height + 1.25;
    roof1.castShadow = true;
    grp.add(roof1);

    const roofCap = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.8, 8), mats.brightOrange);
    roofCap.position.y = height + 2.3;
    grp.add(roofCap);

    // Connecting walkway to main arrival courtyard

    return grp;
}

// =========================================================================
// 13. UPGRADED: RECTANGULAR GAZEBO (PICNIC PAVILION BETWEEN FIELD & DORM)
// =========================================================================
function createRectangularGazeboGroup() {
    const grp = new THREE.Group();
    const w = 6.0, d = 4.2, h = 2.6;

    // Wooden Deck Platform
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, d), mats.gazeboFloor);
    base.position.y = 0.125;
    base.receiveShadow = true;
    grp.add(base);

    // 6 Timber Posts with Knee Braces
    const postGeo = new THREE.BoxGeometry(0.18, h, 0.18);
    for (let px of [-w/2 + 0.3, 0, w/2 - 0.3]) {
        for (let pz of [-d/2 + 0.3, d/2 - 0.3]) {
            const post = new THREE.Mesh(postGeo, mats.gazeboWood);
            post.position.set(px, h / 2 + 0.25, pz);
            post.castShadow = true;
            grp.add(post);

            // Knee braces
            const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.08), mats.gazeboWood);
            brace.position.set(px * 0.9, h + 0.1, pz * 0.9);
            brace.rotation.z = px < 0 ? -0.5 : 0.5;
            grp.add(brace);
        }
    }

    // X-Braced Railings on 3 sides
    const railMat = mats.gazeboWood;
    // Back
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.08, 0.1), railMat);
    backRail.position.set(0, 0.85, -d/2 + 0.3);
    grp.add(backRail);

    // Central Picnic Table & Two Benches inside!
    const tTable = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 1.1), railMat);
    tTable.position.set(0, 0.9, 0);
    grp.add(tTable);

    for (let tx of [-1.2, 1.2]) {
        const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65), mats.metalFence);
        tLeg.position.set(tx, 0.55, 0);
        grp.add(tLeg);
    }

    // 2 Benches along table
    for (let bz of [-1.1, 1.1]) {
        const bSeat = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 0.4), railMat);
        bSeat.position.set(0, 0.5, bz);
        grp.add(bSeat);
    }

    // 4-Sided Hipped Roof
    const roofGeo = createHippedRoofGeometryEW(w + 0.8, 1.5, d + 0.8, 1.0);
    const roof = new THREE.Mesh(roofGeo, mats.gazeboRoof);
    roof.position.y = h + 0.25;
    roof.castShadow = true;
    grp.add(roof);

    return grp;
}

// =========================================================================
// 14. "I LOVE BIL" SIGN
// =========================================================================
function createSignGroup() {
    const grp = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.5, 1.4), mats.signBase);
    base.position.y = 0.25;
    base.receiveShadow = true;
    grp.add(base);

    const ext = { depth: 0.4, bevelEnabled: false };
    const poly = pts => { const sh = new THREE.Shape(); sh.moveTo(pts[0], pts[1]); for (let k = 2; k < pts.length; k += 2) sh.lineTo(pts[k], pts[k + 1]); return sh; };
    const letterI = () => poly([-0.42,0, 0.42,0, 0.42,0.24, 0.2,0.24, 0.2,1.76, 0.42,1.76, 0.42,2, -0.42,2, -0.42,1.76, -0.2,1.76, -0.2,0.24, -0.42,0.24]);
    const letterL = () => poly([-0.15,0, 1.25,0, 1.25,0.62, 1.05,0.42, 0.55,0.42, 0.55,1.76, 0.75,1.76, 0.75,2, -0.15,2, -0.15,1.76, 0.1,1.76, 0.1,0.24, -0.15,0.24]);
    const letterB = () => {
        const sh = new THREE.Shape();
        sh.moveTo(-0.15, 0); sh.lineTo(0.75, 0); sh.absarc(0.75, 0.52, 0.52, -Math.PI / 2, Math.PI / 2, false);
        sh.lineTo(0.7, 1.04); sh.absarc(0.7, 1.52, 0.48, -Math.PI / 2, Math.PI / 2, false); sh.lineTo(-0.15, 2);
        sh.lineTo(-0.15, 1.76); sh.lineTo(0.1, 1.76); sh.lineTo(0.1, 0.24); sh.lineTo(-0.15, 0.24); sh.lineTo(-0.15, 0);
        for (const [cy, r] of [[0.52, 0.24], [1.52, 0.22]]) {
            const h = new THREE.Path();
            h.moveTo(0.52, cy - r); h.lineTo(0.72, cy - r); h.absarc(0.72, cy, r, -Math.PI / 2, Math.PI / 2, false); h.lineTo(0.52, cy + r); h.lineTo(0.52, cy - r);
            sh.holes.push(h);
        }
        return sh;
    };
    [[letterI(), -3.4], [letterB(), -0.25], [letterI(), 1.55], [letterL(), 2.45]].forEach(([shape, x]) => {
        const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, ext), mats.signLetter);
        m.position.set(x, 0.5, -0.2);
        m.castShadow = true;
        grp.add(m);
    });

    const hs = new THREE.Shape();
    hs.moveTo(0, -0.95);
    hs.bezierCurveTo(-0.3, -0.6, -1.0, -0.2, -1.0, 0.35);
    hs.bezierCurveTo(-1.0, 0.85, -0.35, 1.05, 0, 0.6);
    hs.bezierCurveTo(0.35, 1.05, 1.0, 0.85, 1.0, 0.35);
    hs.bezierCurveTo(1.0, -0.2, 0.3, -0.6, 0, -0.95);
    const heart = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: 0.45, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }), mats.signHeart);
    heart.position.set(-1.75, 1.55, -0.22);
    heart.castShadow = true;
    grp.add(heart);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.0), new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load('images/logo.png'), transparent: true }));
    logo.position.set(-1.75, 1.6, 0.3);
    grp.add(logo);

    return grp;
}

// =========================================================================
// 15. КПП GUARDHOUSE & BARRIER
// =========================================================================
function createKPPGroup() {
    const grp = new THREE.Group();
    const kw = 4.0, kh = 3.2, kd = 4.0;

    const kBody = new THREE.Mesh(new THREE.BoxGeometry(kw, kh, kd), mats.kppWall);
    kBody.position.y = kh / 2;
    kBody.castShadow = true;
    grp.add(kBody);

    const kRoof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.6, 4), mats.kppBlueRoof);
    kRoof.rotation.y = Math.PI / 4;
    kRoof.position.y = kh + 0.8;
    kRoof.castShadow = true;
    grp.add(kRoof);

    for (let ang of [0, Math.PI / 2, -Math.PI / 2]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), mats.glass);
        win.rotation.y = ang;
        if (ang === 0) win.position.set(0, 1.9, kd / 2 + 0.02);
        else if (ang === Math.PI / 2) win.position.set(kw / 2 + 0.02, 1.9, 0);
        else win.position.set(-kw / 2 - 0.02, 1.9, 0);
        grp.add(win);
    }

    const barBase = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.4, 0.8), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
    barBase.position.set(4.0, 0.7, -2.0);
    barBase.castShadow = true;
    grp.add(barBase);

    barrierArm = new THREE.Group();
    barrierArm.position.set(4.0, 1.2, -2.0);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.16, 0.1), mats.whiteTrim);
    arm.position.set(2.7, 0, 0);
    arm.castShadow = true;

    for (let s = 0; s < 5; s++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.12), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
        stripe.position.set(0.8 + s * 0.95, 0, 0);
        arm.add(stripe);
    }

    barrierArm.add(arm);
    grp.add(barrierArm);

    return grp;
}

// =========================================================================
// HIPPED ROOF GEOMETRIES
// =========================================================================
function createHippedRoofGeometry(width, height, depth, hipSetback) {
    const geom = new THREE.BufferGeometry();
    const hw = width / 2, hd = depth / 2;
    const ridgeHalf = Math.max(1, hd - hipSetback);

    const vertices = new Float32Array([
        -hw, 0, hd,   hw, 0, hd,   0, height, ridgeHalf,
        hw, 0, -hd,  -hw, 0, -hd,  0, height, -ridgeHalf,
        -hw, 0, -hd, -hw, 0, hd,   0, height, ridgeHalf,
        -hw, 0, -hd,  0, height, ridgeHalf, 0, height, -ridgeHalf,
         hw, 0, hd,   hw, 0, -hd,  0, height, -ridgeHalf,
         hw, 0, hd,   0, height, -ridgeHalf, 0, height, ridgeHalf,
        -hw, 0, hd,  -hw, 0, -hd,  hw, 0, -hd,
        -hw, 0, hd,   hw, 0, -hd,  hw, 0, hd
    ]);

    geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geom.computeVertexNormals();
    return geom;
}

function createHippedRoofGeometryEW(length, height, width, hipSetback) {
    const geom = new THREE.BufferGeometry();
    const hl = length / 2, hw = width / 2;
    const ridgeHalf = Math.max(1, hl - hipSetback);

    const vertices = new Float32Array([
        -hl, 0, -hw,  -hl, 0, hw,  -ridgeHalf, height, 0,
         hl, 0,  hw,   hl, 0, -hw,  ridgeHalf, height, 0,
        -hl, 0,  hw,   hl, 0,  hw,  ridgeHalf, height, 0,
        -hl, 0,  hw,   ridgeHalf, height, 0, -ridgeHalf, height, 0,
         hl, 0, -hw,  -hl, 0, -hw,  -ridgeHalf, height, 0,
         hl, 0, -hw,  -ridgeHalf, height, 0, ridgeHalf, height, 0,
        -hl, 0,  hw,  -hl, 0, -hw,   hl, 0, -hw,
        -hl, 0,  hw,   hl, 0, -hw,   hl, 0,  hw
    ]);

    geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geom.computeVertexNormals();
    return geom;
}

function createGabledRoofGeometryEW(length, height, width) {
    const geom = new THREE.BufferGeometry();
    const hl = length / 2, hw = width / 2;

    const vertices = new Float32Array([
        -hl, 0, -hw,  -hl, 0, hw,  -hl, height, 0,
         hl, 0,  hw,   hl, 0, -hw,   hl, height, 0,
        -hl, 0,  hw,   hl, 0,  hw,  -hl, height, 0,
         hl, 0,  hw,   hl, height, 0, -hl, height, 0,
         hl, 0, -hw,  -hl, 0, -hw,   hl, height, 0,
        -hl, 0, -hw,  -hl, height, 0,  hl, height, 0,
        -hl, 0,  hw,  -hl, 0, -hw,   hl, 0, -hw,
        -hl, 0,  hw,   hl, 0, -hw,   hl, 0,  hw
    ]);

    geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geom.computeVertexNormals();
    return geom;
}

function createFootballGoal(group, x, y, z, rotY) {
    const goal = new THREE.Group();
    const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.2);

    const p1 = new THREE.Mesh(postGeo, mats.whiteTrim);
    p1.position.set(-2.2, 1.1, 0);
    goal.add(p1);

    const p2 = new THREE.Mesh(postGeo, mats.whiteTrim);
    p2.position.set(2.2, 1.1, 0);
    goal.add(p2);

    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.4), mats.whiteTrim);
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0, 2.2, 0);
    goal.add(cross);

    const netMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, wireframe: true, transparent: true, opacity: 0.35 });
    const net = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 1.5), netMat);
    net.position.set(0, 1.1, -0.75);
    goal.add(net);

    goal.position.set(x, y, z);
    goal.rotation.y = rotY;
    group.add(goal);
}

function buildWorkoutBars(group, x, y, z) {
    const workout = new THREE.Group();
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.6);

    for (let px of [-1.4, 0, 1.4]) {
        const pole = new THREE.Mesh(poleGeo, mats.sportsYellow);
        pole.position.set(px, 1.3, 0);
        workout.add(pole);
    }

    const barGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.4);
    const b1 = new THREE.Mesh(barGeo, mats.metalFence);
    b1.rotation.z = Math.PI / 2;
    b1.position.set(-0.7, 2.4, 0);
    workout.add(b1);

    const b2 = new THREE.Mesh(barGeo, mats.metalFence);
    b2.rotation.z = Math.PI / 2;
    b2.position.set(0.7, 2.1, 0);
    workout.add(b2);

    workout.position.set(x, y, z);
    group.add(workout);
}

function buildOutdoorGymMachines(group, x, y, z) {
    const gym = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 1.8), mats.slateGrey);
    base.position.y = 0.1;
    gym.add(base);

    const upright = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5), mats.sportsYellow);
    upright.position.set(0, 0.85, 0);
    gym.add(upright);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), mats.brightOrange);
    seat.position.set(0, 0.6, 0.5);
    gym.add(seat);

    gym.position.set(x, y, z);
    group.add(gym);
}

function createWalkwaySegment(x1, z1, x2, z2, width, mat = mats.concrete) {
    const dx = x2 - x1, dz = z2 - z1;
    const length = Math.sqrt(dx * dx + dz * dz);
    const angle = Math.atan2(dx, dz);

    const path = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
    path.rotation.x = -Math.PI / 2;
    path.rotation.z = -angle;
    path.position.set((x1 + x2) / 2, mat === mats.concrete ? 0.035 : 0.016, (z1 + z2) / 2);
    path.receiveShadow = true;
    scene.add(path);
}

function createCanopyTextSign(group, x, y, z, width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#d6c9a8';
    ctx.fillRect(0, 0, 1024, 128);
    ctx.font = 'bold 36px sans-serif';
    ctx.fillStyle = '#1d3fb8';
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 1.5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [['БІЛІМ-ИННОВАЦИЯ', 'ЛИЦЕЙІ', 240], ['BILIM-INNOVATION', 'HIGH SCHOOL', 790]].forEach(([l1, l2, cx]) => {
        ctx.fillText(l1, cx, 40); ctx.strokeText(l1, cx, 40);
        ctx.fillText(l2, cx, 90); ctx.strokeText(l2, cx, 90);
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 4;
    // Letters only, on black: the lit part of the sign at night
    const glow = document.createElement('canvas');
    glow.width = 1024; glow.height = 128;
    const g = glow.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 128);
    g.font = ctx.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#b9ccff';
    [['БІЛІМ-ИННОВАЦИЯ', 'ЛИЦЕЙІ', 240], ['BILIM-INNOVATION', 'HIGH SCHOOL', 790]].forEach(([l1, l2, cx]) => {
        g.fillText(l1, cx, 40); g.fillText(l2, cx, 90);
    });
    const glowTex = new THREE.CanvasTexture(glow);
    glowTex.encoding = THREE.sRGBEncoding;
    const textMat = new THREE.MeshStandardMaterial({ map: texture, emissiveMap: glowTex, emissive: 0x000000, roughness: 0.6 });
    mats.canopyText = textMat;
    const signPlate = new THREE.Mesh(new THREE.PlaneGeometry(width, height), textMat);
    signPlate.position.set(x, y, z);
    group.add(signPlate);
}

// =========================================================================
// PERIMETER FENCE & FLORA
// =========================================================================
function buildFenceAndPerimeter() {
    const minX = -105.5, maxX = 100, minZ = -56.5, maxZ = 44.6, H = 2.0, STEP = 2.5;
    // One panel = 2.5 m: vertical bars with a top and bottom rail, drawn once and repeated
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 8; i++) g.fillRect(i * 16 + 6, 4, 4, 124);
    g.fillRect(0, 10, 128, 6);
    g.fillRect(0, 108, 128, 6);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearFilter; // mipmaps would blur the thin bars away at a distance
    tex.generateMipmaps = false;
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x2f4a3c, map: tex, alphaMap: tex, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.4, roughness: 0.5 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x24392e, metalness: 0.4, roughness: 0.5 });
    const postGeo = new THREE.BoxGeometry(0.14, H + 0.2, 0.14);

    function addFenceRun(x1, z1, x2, z2) {
        const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
        const t = tex.clone();
        t.needsUpdate = true;
        t.minFilter = THREE.LinearFilter;
        t.generateMipmaps = false;
        t.repeat.set(len / STEP, 1);
        const m = panelMat.clone();
        m.map = m.alphaMap = t;
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, H), m);
        panel.position.set((x1 + x2) / 2, H / 2, (z1 + z2) / 2);
        panel.rotation.y = -Math.atan2(dz, dx);
        panel.castShadow = true;
        scene.add(panel);
        const n = Math.round(len / STEP);
        for (let i = 0; i <= n; i++) {
            const post = new THREE.Mesh(postGeo, postMat);
            post.position.set(x1 + dx * i / n, (H + 0.2) / 2, z1 + dz * i / n);
            scene.add(post);
        }
    }

    addFenceRun(minX, minZ, maxX, minZ);
    addFenceRun(minX, minZ, minX, maxZ);
    addFenceRun(maxX, minZ, maxX, maxZ);
    // Front: three gates. West - lorries only, open; main - wicket for people (open) and a sliding
    // vehicle gate that is usually shut; dormitory - people only, always shut.
    addFenceRun(-99.9, maxZ, -52.4, maxZ);
    addFenceRun(-44.4, maxZ, 46.3, maxZ);
    addFenceRun(47.7, maxZ, maxX, maxZ);
    const pillarGeo = new THREE.BoxGeometry(0.45, 2.5, 0.45);
    [-105.5, -99.9, -52.4, -50.9, -44.4, 46.3, 47.7].forEach(x => {
        const p = new THREE.Mesh(pillarGeo, mats.gatePillar);
        p.position.set(x, 1.25, maxZ);
        p.castShadow = true;
        scene.add(p);
    });
    const leaf = (hx, len, angle) => {          // gate leaf hinged at (hx, maxZ), turned by angle from closed
        const t = tex.clone(); t.needsUpdate = true; t.repeat.set(len / STEP, 1);
        t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
        const m = panelMat.clone(); m.map = m.alphaMap = t;
        const pivot = new THREE.Group();
        pivot.position.set(hx, 0, maxZ);
        pivot.rotation.y = angle;
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(len), H), m);
        panel.position.set(len / 2, H / 2 + 0.05, 0);
        pivot.add(panel);
        scene.add(pivot);
    };
    leaf(-105.3, 2.7, Math.PI / 2);   // west gate, both leaves swung open inwards
    leaf(-100.1, -2.7, -Math.PI / 2);
    leaf(-52.2, 1.2, Math.PI / 2.4);  // main wicket, open
    leaf(-50.9, 6.5, 0);              // main vehicle gate, shut
    leaf(46.3, 1.4, 0);               // dormitory wicket, shut
}

function buildCampusTreesAndFlora() {
    for (let x = 6; x <= 82; x += 1.2) createSquareBush(x, 0.45, 3.2);   // hedge behind the dormitory

    // Trees as drawn on the road plan (printed by tools/plan_ground.py); pines along the gate road and by the avenue
    const planTrees = [[10.0,-28.9],[25.2,-28.9],[40.5,-28.9],[-64.3,-22.7],[-80.4,-22.7],[-48.0,-22.7],[-7.3,-15.6],[-8.2,-11.6],[-7.3,-7.5],[14.1,-3.5],[29.3,-3.5],[44.6,-3.5],[-68.3,4.7],[-64.2,4.7],[-60.1,4.7],[-56.1,4.6],[-94.8,9.3],[-75.3,16.8],[-98.7,18.9],[-79.4,18.9],[-79.4,24.0],[-56.0,24.9],[-72.3,26.0],[-76.4,27.1],[-99.2,27.1],[-56.1,29.0],[-10.3,31.1],[-3.2,31.1],[65.9,31.1],[6.0,31.1],[75.1,31.1],[-30.6,32.1],[-19.5,32.1],[-56.0,33.1],[-3.2,39.2],[62.9,39.2],[-83.4,40.3],[-68.3,40.3],[-24.6,41.3],[16.1,41.3],[-34.7,41.3],[-14.4,41.3],[6.0,41.3]];
    planTrees.forEach(([x, z]) => {
        const type = z > 38 || (x > -57 && x < -55) ? 'pine' : z < -25 || (x > -9 && x < -7) || (z > -5 && z < -2) ? 'birch' : 'deciduous';
        createRealisticTree(x, 0, z, type);
    });
    // Grove behind block 2 (satellite photo; the plan leaves it out)
    [[-30, -40], [-24, -44], [-18, -40], [-13, -45], [-28, -47], [-20, -48], [-15, -38]].forEach(([x, z]) => createRealisticTree(x, 0, z, 'deciduous'));

    createStreetLight(-52, 0, 11);
    createStreetLight(-8, 0, 17);
    createStreetLight(35, 0, 25.5);
    createStreetLight(75, 0, 25.5);
    createStreetLight(28, 0, -4);
}

function createRealisticTree(x, y, z, type) {
    const tree = new THREE.Group();
    const trunkMat = type === 'birch' ? mats.birchTrunk : mats.treeTrunk;
    const trunkH = type === 'pine' ? 4.5 : 3.6;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, trunkH), trunkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    tree.add(trunk);

    if (type === 'pine') {
        for (let i = 0; i < 3; i++) {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(2.5 - i * 0.55, 2.4, 8), mats.pineLeaves);
            const cap = new THREE.Mesh(new THREE.ConeGeometry((2.5 - i * 0.55) * 0.47, 1.1, 8), mats.snow);
            cap.position.y = 0.69;
            cone.add(cap);
            snowOnly.push(cap);
            cone.position.y = 3.6 + i * 1.5;
            cone.castShadow = true;
            tree.add(cone);
        }
    } else {
        for (let k = 0; k < 4; k++) {
            const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 2.4, 5), trunkMat);
            const a = k * Math.PI / 2 + 0.4;
            br.position.set(Math.cos(a) * 0.45, trunkH + 0.6, Math.sin(a) * 0.45);
            br.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
            tree.add(br);
        }
        const foliageColor = type === 'birch' ? mats.treeLeaves : mats.bushGreen;
        const blobs = type === 'birch' ? 5 : 7;
        for (let b = 0; b < blobs; b++) {
            const a = b / blobs * Math.PI * 2 + Math.random(), r = b === 0 ? 0 : 0.7 + Math.random() * 0.6;
            const crown = new THREE.Mesh(new THREE.IcosahedronGeometry((type === 'birch' ? 0.95 : 1.15) + Math.random() * 0.5, 1), foliageColor);
            deciduousCrowns.push(crown);
            crown.position.set(Math.cos(a) * r, trunkH + 0.9 + (b === 0 ? 1.4 : Math.random() * 1.6), Math.sin(a) * r);
            crown.scale.y = type === 'birch' ? 1.25 : 0.95;
            crown.castShadow = true;
            tree.add(crown);
        }
    }

    tree.position.set(x, y, z);
    tree.rotation.y = Math.random() * Math.PI * 2;
    tree.scale.setScalar(0.85 + Math.random() * 0.4);
    scene.add(tree);
}

function createSquareBush(x, y, z) {
    const bush = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 0.95), mats.hedge);
    bush.position.set(x, y, z);
    bush.castShadow = true;
    bush.receiveShadow = true;
    scene.add(bush);
}

function createStreetLight(x, y, z) {
    const lightGroup = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.5), mats.metalFence);
    pole.position.y = 3.25;
    pole.castShadow = true;
    lightGroup.add(pole);

    const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 1.2), mats.whiteTrim);
    lampHead.position.set(0, 6.5, 0.4);
    lightGroup.add(lampHead);

    const pLight = new THREE.PointLight(0xfef08a, 0, 22);
    pLight.position.set(0, 6.3, 0.6);
    lightGroup.add(pLight);
    streetLights.push(pLight);

    lightGroup.position.set(x, y, z);
    scene.add(lightGroup);
}

function buildVehicles() {
    for (const [x, z, m, r] of [[-41.5, 14, mats.carSilver, 0], [-27.5, 14, mats.carBlue, 0], [-38, 8.2, mats.carBeige, Math.PI], [-31, 8.2, mats.carDark, Math.PI],
                                [-88, 6.8, mats.carWhite, Math.PI / 2], [-80, 6.8, mats.carSilver, Math.PI / 2], [62, 22.3, mats.carRed, -Math.PI / 2], [70, 22.3, mats.carWhite, -Math.PI / 2]]) createCar(x, z, m, r);
    createLorry(-74, -53, Math.PI / 2);
    createCar(-38, 14, mats.carWhite, 0);
    createCar(-34.5, 14, mats.carRed, 0);
    createCar(-31, 14, mats.carDark, 0);
}

function createLorry(x, z, rotY) {
    const g = new THREE.Group();
    const add = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = true; g.add(m); };
    add(new THREE.BoxGeometry(2.4, 2.5, 2.2), mats.carBlue, 0, 1.75, 3.1);              // cab
    add(new THREE.BoxGeometry(2.2, 0.9, 0.06), mats.glass, 0, 2.4, 4.22);              // windscreen
    add(new THREE.BoxGeometry(2.5, 2.9, 6.2), mats.whiteTrim, 0, 2.05, -1.2);          // box body
    add(new THREE.BoxGeometry(2.3, 0.3, 8.6), mats.graphiteBlack, 0, 0.55, 0);         // chassis
    const wGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.35, 14).rotateZ(Math.PI / 2);
    for (const wx of [-1.1, 1.1]) for (const wz of [3.1, -1.6, -3.0]) add(wGeo, mats.graphiteBlack, wx, 0.5, wz);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
}

const carParts = {};
function createCar(x, z, carMat, rotY) {
    if (!carParts.wheel) {
        carParts.wheel = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14).rotateZ(Math.PI / 2);
        carParts.hub = new THREE.CylinderGeometry(0.18, 0.18, 0.26, 8).rotateZ(Math.PI / 2);
        carParts.tyre = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
        carParts.window = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.6, roughness: 0.15 });
        carParts.trim = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.7 });
    }
    const suv = Math.random() < 0.35, len = suv ? 4.6 : 4.4, wid = suv ? 1.95 : 1.8;
    const car = new THREE.Group();
    const add = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = true; car.add(m); return m; };
    add(new THREE.BoxGeometry(wid, suv ? 0.8 : 0.62, len), carMat, 0, suv ? 0.78 : 0.68, 0);                 // body
    const cabinH = suv ? 0.72 : 0.6, cabinL = suv ? 2.7 : 2.2, cabinY = (suv ? 1.18 : 0.99) + cabinH / 2;
    add(new THREE.BoxGeometry(wid - 0.12, cabinH, cabinL), carParts.window, 0, cabinY, suv ? -0.35 : -0.25);  // glass
    add(new THREE.BoxGeometry(wid - 0.1, 0.07, cabinL - 0.2), carMat, 0, cabinY + cabinH / 2 + 0.02, suv ? -0.35 : -0.25); // roof
    for (const bz of [len / 2, -len / 2]) add(new THREE.BoxGeometry(wid + 0.04, 0.22, 0.12), carParts.trim, 0, 0.42, bz); // bumpers
    for (const wx of [-wid / 2, wid / 2]) for (const wz of [-len * 0.31, len * 0.31]) {
        add(carParts.wheel, carParts.tyre, wx, 0.36, wz);
        add(carParts.hub, mats.whiteTrim, wx, 0.36, wz);
    }
    for (const hx of [-wid * 0.33, wid * 0.33]) {
        add(new THREE.BoxGeometry(0.42, 0.16, 0.06), mats.headlight, hx, suv ? 0.95 : 0.82, len / 2 + 0.01);
        add(new THREE.BoxGeometry(0.42, 0.14, 0.06), mats.taillight, hx, suv ? 0.95 : 0.82, -len / 2 - 0.01);
    }
    car.position.set(x, 0, z);
    car.rotation.y = rotY;
    scene.add(car);
    return car;
}

// =========================================================================
// WINDOWS: about two of three classroom windows light up at night
// =========================================================================
function pickGlass() {
    const r = Math.random();
    return r < 0.34 ? mats.glass : r < 0.8 ? mats.glassLit : mats.glassLitCool;
}

// =========================================================================
// INFO SHOWN WHEN A VISITOR CLICKS A BUILDING
// =========================================================================
const INFO = {
    block1:      { title: '1-корпус және спорт залы', text: 'Лицейдің бас ғимараты. Екінші қабаттағы панорамалық терезелердің артында — спорт залы.', link: 'life.html#sport', img: 'images/gallery/school.jpg' },
    entrance:    { title: 'Басты кіреберіс', text: '«Білім-Инновация лицейі — Bilim-Innovation High School». Оқушылар мен қонақтар осы есіктен кіреді.', link: 'about.html', img: 'images/gallery/school.jpg' },
    addition:    { title: 'Байланыстырушы корпус', text: 'Бірінші және екінші корпустарды жалғайтын екі қабатты ғимарат.', link: 'about.html' },
    block2:      { title: '2-корпус (оқу корпусы)', text: '4 қабатты оқу корпусы: сыныптар, зертханалар және кабинеттер.', link: 'teachers.html' },
    dormitory:   { title: 'Жатақхана', text: 'Жатақхана лицейдің әр оқушысына беріледі. Тәрбиешілер, медбике және күніне алты рет тамақ.', link: 'life.html#dorm' },
    football:    { title: 'Футбол алаңы', text: 'Лицей құрамасы осы алаңда жаттығады және облыстық жарыстарға қатысады.', link: 'life.html#sport', img: 'images/gallery/football.jpg' },
    workout:     { title: 'Тренажер аймағы', text: 'Ашық аспан астындағы турниктер мен тренажерлер.', link: 'life.html#sport' },
    basketball:  { title: 'Баскетбол алаңы', text: 'Баскетбол секциясы мен үзіліс кезіндегі ойындарға арналған алаң.', link: 'life.html#sport' },
    volleyball:  { title: 'Волейбол алаңы', text: 'Волейбол секциясы және жазғы жарыстар.', link: 'life.html#sport' },
    warehouse:   { title: 'Шаруашылық ғимараты', text: 'Лицейдің қоймасы мен шаруашылық бөлімі.' },
    oct_gazebo:  { title: 'Саябақтағы беседка', text: 'Ағаштар арасындағы сегіз қырлы беседка — оқушылардың сүйікті демалыс орны.', link: 'life.html' },
    rect_gazebo: { title: 'Алаң күркесі', text: 'Спорт алаңы мен жатақхана арасындағы күрке.', link: 'life.html' },
    sign:        { title: '«I ❤ BIL»', text: 'Лицейдің ең көп суретке түсетін жері.', link: 'gallery.html', img: 'images/gallery/i-love-bil.jpg' },
    kpp:         { title: 'Күзет бекеті', text: 'Лицей аумағына кіру осы бекет арқылы. Шлагбаумды ашу үшін басыңыз.' }
};

// =========================================================================
// SUN POSITION (low-precision solar ephemeris, good to ~0.5°)
// =========================================================================
function sunPosition(date, lat, lon) {
    const rad = Math.PI / 180;
    const d = date.getTime() / 86400000 - 10957.5; // days since J2000.0
    const g = (357.529 + 0.98560028 * d) * rad;
    const q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad;
    const e = (23.439 - 0.00000036 * d) * rad;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
    const H = (gmst * 15 + lon) * rad - ra;
    const phi = lat * rad;
    const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
    const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
    return { alt: alt / rad, az: (az / rad + 360) % 360 }; // degrees; azimuth from north, clockwise
}

// Local Qostanay wall-clock parts, whatever the visitor's own time zone is.
function qostanayParts(date) {
    try {
        const p = {};
        new Intl.DateTimeFormat('en-GB', { timeZone: QOSTANAY.tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
            .formatToParts(date).forEach(x => { p[x.type] = +x.value; });
        return { y: p.year, m: p.month, d: p.day, h: p.hour, min: p.minute };
    } catch (e) {
        // shortcut: fixed UTC+5 when the browser lacks the Asia/Qostanay zone
        const t = new Date(date.getTime() + 5 * 3600000);
        return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), min: t.getUTCMinutes() };
    }
}

const SEASON_NAMES = { winter: 'Қыс', spring: 'Көктем', summer: 'Жаз', autumn: 'Күз' };
const MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];

function seasonOf(m) {
    return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
}

function weatherText(code) {
    if (code == null) return '';
    if (code === 0) return 'Ашық';
    if (code <= 2) return 'Аздап бұлтты';
    if (code === 3) return 'Бұлыңғыр';
    if (code === 45 || code === 48) return 'Тұман';
    if (code >= 51 && code <= 57) return 'Сіркіреме';
    if (code >= 61 && code <= 67) return 'Жаңбыр';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Қар жауып тұр';
    if (code >= 80 && code <= 82) return 'Нөсер';
    if (code >= 95) return 'Найзағай';
    return '';
}
const isSnowCode = c => c != null && ((c >= 71 && c <= 77) || c === 85 || c === 86);

// =========================================================================
// ENVIRONMENT STATE
// =========================================================================
const state = {
    hourOverride: null,     // number 0..24 or null = real time
    seasonOverride: null,   // 'winter'|'spring'|'summer'|'autumn'|null = real season
    weather: null,          // { temp, code, cloud, snowDepth } from Open-Meteo, or null
    snowing: false
};

const COLORS = {
    nightSky: new THREE.Color(0x070d1c),
    twilight: new THREE.Color(0xf0905a),
    clearDay: new THREE.Color(0x87c8ef),
    winterDay: new THREE.Color(0xb4d2ea),
    overcast: new THREE.Color(0xaab4bf),
    sunLow: new THREE.Color(0xffa35c),
    sunHigh: new THREE.Color(0xfff7e6),
    tmp: new THREE.Color()
};

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Seasonal recolouring. Each entry: material key -> colour per look.
const SEASON_LOOKS = {
    snow: {
        grass: 0xeef3f8, outerGrass: 0xe2e8ef, footballTurf: 0xe9eff5, tartanWorkout: 0xe9eef4,
        basketballCourt: 0xe6ecf2, volleyballCourt: 0xe6ecf2, flatRoof: 0xf1f5f9, redHippedRoof: 0xe8e4e6,
        warehouseRoof: 0xeef2f6, nbRoof: 0xeef2f6, nbRoofPitched: 0xe9e5e6, gazeboRoof: 0xeae6e8, kppBlueRoof: 0xe9eef5, hedge: 0xe5ebf1, pineLeaves: 0x1d4a33
    },
    spring: { grass: 0x4e9a48, outerGrass: 0x3f7f3b, treeLeaves: 0x86efac, bushGreen: 0x4ade80, hedge: 0x22c55e },
    summer: {},
    autumn: { grass: 0x7d8a40, outerGrass: 0x5d6631, treeLeaves: 0xfacc15, bushGreen: 0xea580c, hedge: 0x65a30d }
};

function applySeasonLook(look, leaves) {
    Object.keys(mats).forEach(k => {
        const m = mats[k];
        if (!m.color) return;
        if (m.userData.base == null) m.userData.base = m.color.getHex();
        const c = SEASON_LOOKS[look][k];
        m.color.setHex(c != null ? c : m.userData.base);
    });
    deciduousCrowns.forEach(c => { c.visible = leaves; });
    snowOnly.forEach(c => { c.visible = look === 'snow'; });
}

function computeEnvironment(now) {
    const p = qostanayParts(now);
    let date = now;
    if (state.hourOverride != null) {
        // Same Qostanay calendar day, chosen hour (Qostanay is UTC+5).
        const h = Math.floor(state.hourOverride), mi = Math.round((state.hourOverride - h) * 60);
        date = new Date(Date.UTC(p.y, p.m - 1, p.d, h - 5, mi));
    }
    const lp = state.hourOverride != null ? qostanayParts(date) : p;
    const season = state.seasonOverride || seasonOf(lp.m);

    let snowCover, leaves;
    if (state.seasonOverride) {
        snowCover = season === 'winter';
        leaves = season !== 'winter';
    } else {
        const w = state.weather;
        snowCover = w && w.snowDepth != null ? w.snowDepth > 0.02
            : season === 'winter' || (lp.m === 3 && lp.d < 25) || (lp.m === 11 && lp.d > 10);
        leaves = !(season === 'winter' || lp.m === 3 || lp.m === 11 || (lp.m === 4 && lp.d < 20));
    }
    const look = snowCover ? 'snow' : season === 'winter' ? 'autumn' : season;
    const sun = sunPosition(date, QOSTANAY.lat, QOSTANAY.lon);
    return { date, parts: lp, season, look, leaves, sun };
}

let lastLookKey = '';
function applyEnvironment() {
    const env = computeEnvironment(new Date());
    const lookKey = env.look + env.leaves;
    if (lookKey !== lastLookKey) { applySeasonLook(env.look, env.leaves); lastLookKey = lookKey; }

    const w = state.seasonOverride || state.hourOverride != null ? null : state.weather;
    const cloud = w && w.cloud != null ? w.cloud / 100 : 0.15;
    const elev = env.sun.alt;
    const day = smooth(-7, 6, elev);           // 0 night .. 1 day
    const dusk = Math.max(0, 1 - Math.abs(elev - 1) / 9) * (1 - cloud * 0.7); // orange glow near horizon

    // Sky & fog
    const dayColor = COLORS.tmp.copy(env.look === 'snow' ? COLORS.winterDay : COLORS.clearDay).lerp(COLORS.overcast, cloud * 0.8);
    const sky = COLORS.nightSky.clone().lerp(dayColor, day).lerp(COLORS.twilight, dusk * 0.55);
    scene.background.copy(sky);
    scene.fog.color.copy(sky);
    const foggy = w && (w.code === 45 || w.code === 48);
    scene.fog.density = foggy ? 0.009 : state.snowing ? 0.005 : 0.0026;

    // Sun direction from real azimuth/elevation
    const a = (env.sun.az - MODEL_UP_BEARING) * Math.PI / 180, e = Math.max(elev, 2) * Math.PI / 180;
    sunLight.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(160);
    sunLight.intensity = 1.55 * smooth(-1, 12, elev) * (1 - cloud * 0.55);
    sunLight.color.copy(COLORS.sunLow).lerp(COLORS.sunHigh, smooth(2, 25, elev));
    hemiLight.intensity = 0.1 + 0.5 * day;
    ambientLight.intensity = 0.06 + 0.2 * day;
    moonLight.intensity = 0.32 * (1 - day);

    // Lit windows, street lamps, stars
    const night = 1 - smooth(-3, 4, elev);
    const h = env.parts.h;
    const late = h >= 23 || h < 6 ? 0.3 : 1; // after lights-out only some windows stay lit
    mats.glassLit.emissive.setHex(0xffc46b).multiplyScalar(night * late);
    mats.glassLitCool.emissive.setHex(0xe0ecff).multiplyScalar(night * 0.75 * (late < 1 ? 0.15 : 1));
    mats.gymGlassLit.emissive.setHex(0xfff1c7).multiplyScalar(night * (h >= 8 && h < 22 ? 0.9 : 0));
    streetLights.forEach(l => { l.intensity = 2.6 * night; });
    mats.signLetter.emissive.setHex(0xffffff).multiplyScalar(0.85 * night);
    mats.signHeart.emissive.setHex(0xff1a1a).multiplyScalar(0.6 * night);
    mats.canopyText.emissive.setHex(0xffffff).multiplyScalar(2.2 * night);
    mats.headlight.emissive.setHex(0xfff6d5).multiplyScalar(night);
    mats.taillight.emissive.setHex(0xff2020).multiplyScalar(0.2 + 0.8 * night);
    neighborMaterials.forEach(m => { m.emissive.setHex(0xffd49a).multiplyScalar(night * (late < 1 ? 0.35 : 0.9)); });
    clouds.forEach(c => { c.userData.day = day > 0.25; });
    stars.material.opacity = (1 - smooth(-14, -4, elev)) * (1 - cloud);
    stars.visible = stars.material.opacity > 0.02;

    // Snowfall: real weather when known; otherwise only in the winter preview.
    state.snowing = state.seasonOverride ? state.seasonOverride === 'winter'
        : w ? isSnowCode(w.code) : false;
    snowfall.visible = state.snowing;

    lifeNight = night; lifeHour = h + env.parts.min / 60;
    updateHud(env, elev);
    return env;
}

// =========================================================================
// SKY EXTRAS: stars and falling snow
// =========================================================================
let stars, snowfall;
function buildSkyExtras() {
    const sp = [];
    for (let i = 0; i < 1400; i++) {
        const u = Math.random() * Math.PI * 2, v = Math.acos(Math.random() * 0.95);
        sp.push(Math.sin(v) * Math.cos(u) * 450, Math.cos(v) * 450, Math.sin(v) * Math.sin(u) * 450);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
    scene.add(stars);

    const n = window.innerWidth < 768 ? 1500 : 3500, fp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
        fp[i * 3] = (Math.random() - 0.5) * 260;
        fp[i * 3 + 1] = Math.random() * 70;
        fp[i * 3 + 2] = (Math.random() - 0.5) * 170;
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    snowfall = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.9, depthWrite: false }));
    snowfall.visible = false;
    scene.add(snowfall);
}

function updateSnowfall(dt, t) {
    if (!snowfall.visible) return;
    const p = snowfall.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
        p[i + 1] -= dt * (3 + (i % 7) * 0.35);
        p[i] += Math.sin(t * 0.6 + i) * dt * 0.6;
        if (p[i + 1] < 0) p[i + 1] += 70;
    }
    snowfall.geometry.attributes.position.needsUpdate = true;
}

// =========================================================================
// LIVE WEATHER (Open-Meteo, free, no key). The scene works without it.
// =========================================================================
function fetchWeather() {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + QOSTANAY.lat + '&longitude=' + QOSTANAY.lon +
        '&current=temperature_2m,weather_code,cloud_cover,snow_depth&timezone=Asia%2FQostanay';
    return fetch(url).then(r => r.ok ? r.json() : null).then(j => {
        if (!j || !j.current) return;
        const c = j.current;
        state.weather = { temp: c.temperature_2m, code: c.weather_code, cloud: c.cloud_cover, snowDepth: c.snow_depth };
        lastLookKey = '';
        applyEnvironment();
    }).catch(() => {});
}

// =========================================================================
// HUD (optional elements on the page)
// =========================================================================
function $(id) { return document.getElementById(id); }
function updateHud(env, elev) {
    const isNight = elev < -4;
    const dn = $('btn-daynight');
    if (dn) {
        dn.textContent = isNight ? '☀️ Күндіз' : '🌙 Түн';
        dn.setAttribute('aria-label', isNight ? 'Күндізгі көрініске ауысу' : 'Түнгі көрініске ауысу');
    }
    const live = state.hourOverride == null && !state.seasonOverride;
    if ($('env-live')) $('env-live').hidden = live;
    if ($('time-slider') && state.hourOverride == null) $('time-slider').value = env.parts.h + env.parts.min / 60;
    document.querySelectorAll('[data-season]').forEach(b => b.classList.toggle('is-active', b.dataset.season === (state.seasonOverride || '')));
}

// =========================================================================
// INTERACTION: hover names, click for info, fly-to views
// =========================================================================
const VIEWS = [
    { name: 'Жалпы көрініс',     pos: [0, 85, 120],    look: [0, 4, 0] },
    { name: 'Басты кіреберіс',   pos: [-45, 9, 30],    look: [-45, 4.2, 3] },
    { name: 'Даңғыл жақтан',     pos: [-22, 3.4, 74],  look: [-36, 6, 5] },
    { name: '2-корпус',          pos: [-2, 14, 40],    look: [-18, 8, 0] },
    { name: 'Корпустар арасы',   pos: [-4, 18, 40],    look: [-4, 2, -25] },
    { name: 'Жатақхана',         pos: [44, 28, 46],    look: [42, 10, 12] },
    { name: 'Спорт алаңдары',    pos: [40, 26, 10],    look: [28, 1, -20] },
    { name: 'Саябақ',            pos: [-50, 10, 40],   look: [-73, 3, 21] },
    { name: 'Жоғарыдан',         pos: [0, 190, 0.1],   look: [0, 0, 0] },
    { name: 'Аудан',             pos: [160, 140, 220], look: [0, 0, 0] }
];
let viewIndex = 0;

function setView(i) {
    viewIndex = (i + VIEWS.length) % VIEWS.length;
    const v = VIEWS[viewIndex];
    targetCamPos.set(...v.pos);
    targetCamLook.set(...v.look);
    flying = true;
    controls.autoRotate = false;
    if ($('view-name')) $('view-name').textContent = v.name;
}

function focusObject(key) {
    const g = objectGroups[key];
    if (!g) return;
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    targetCamLook.copy(c);
    targetCamPos.set(c.x + size * 0.45, c.y + size * 0.4, c.z + size * 0.7);
    flying = true;
    controls.autoRotate = false;
}

function hitKey(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(Object.values(objectGroups), true);
    for (const h of hits) {
        let o = h.object;
        while (o && !(o.userData && o.userData.key)) o = o.parent;
        if (o) return { key: o.userData.key, onBarrier: barrierArm && isDescendant(h.object, barrierArm) };
    }
    return null;
}
function isDescendant(o, root) { for (; o; o = o.parent) if (o === root) return true; return false; }

function showInfo(key) {
    const card = $('campus-info'), info = INFO[key];
    if (!card || !info) return;
    card.querySelector('[data-info-title]').textContent = info.title;
    card.querySelector('[data-info-text]').textContent = info.text;
    const img = card.querySelector('[data-info-img]');
    img.hidden = !info.img;
    if (info.img) { img.src = info.img; img.alt = info.title; }
    const link = card.querySelector('[data-info-link]');
    link.hidden = !info.link;
    if (info.link) link.href = info.link;
    card.hidden = false;
}

function setupInteraction() {
    const el = renderer.domElement, tip = $('campus-tip');
    let down = null, hoverQueued = null;
    el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', e => {
        if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
        const hit = hitKey(e);
        if (!hit) return;
        if (hit.key === 'kpp') isBarrierOpen = !isBarrierOpen;
        showInfo(hit.key);
        focusObject(hit.key);
    });
    el.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse' || hoverQueued) return;
        hoverQueued = requestAnimationFrame(() => {
            hoverQueued = null;
            const hit = hitKey(e);
            el.style.cursor = hit ? 'pointer' : 'grab';
            if (!tip) return;
            if (hit && INFO[hit.key]) {
                tip.textContent = INFO[hit.key].title;
                const r = container.getBoundingClientRect();
                tip.style.transform = 'translate(' + (e.clientX - r.left + 14) + 'px,' + (e.clientY - r.top + 14) + 'px)';
                tip.hidden = false;
            } else tip.hidden = true;
        });
    });
    el.addEventListener('pointerleave', () => { if (tip) tip.hidden = true; });
    controls.addEventListener('start', () => { flying = false; controls.autoRotate = false; });

    document.querySelectorAll('[data-view-step]').forEach(b => b.addEventListener('click', () => setView(viewIndex + +b.dataset.viewStep)));
    const dn = $('btn-daynight');
    if (dn) dn.addEventListener('click', () => {
        const env = computeEnvironment(new Date());
        state.hourOverride = env.sun.alt < -4 ? 13 : 22;
        applyEnvironment();
    });
    document.querySelectorAll('[data-season]').forEach(b => b.addEventListener('click', () => {
        state.seasonOverride = b.dataset.season || null;
        applyEnvironment();
    }));
    const slider = $('time-slider');
    if (slider) slider.addEventListener('input', () => { state.hourOverride = parseFloat(slider.value); applyEnvironment(); });
    const live = $('env-live');
    if (live) live.addEventListener('click', () => { state.hourOverride = null; state.seasonOverride = null; applyEnvironment(); });
    const rooms = $('btn-rooms');
    if (rooms) rooms.addEventListener('click', () => showFloor(roomsFloor ? 0 : 1));
    document.querySelectorAll('[data-floor]').forEach(b => b.addEventListener('click', () => showFloor(+b.dataset.floor)));
    const close = document.querySelector('[data-info-close]');
    if (close) close.addEventListener('click', () => { $('campus-info').hidden = true; });
}

// =========================================================================
// ROOMS VIEW: one floor at a time, walls traced from the cadastral floor plans (js/floors.js)
// =========================================================================
const FLOOR_H = { block1: 5.4, addition: 4.1, block2: 3.875 };

function makeRoomLabel(text) {
    // long names go on two lines, split at the space nearest the middle
    let lines = [text];
    if (text.length > 14 && text.includes(' ')) {
        const mid = text.length / 2, cut = [...text].reduce((best, ch, i) => ch === ' ' && Math.abs(i - mid) < Math.abs(best - mid) ? i : best, -1);
        lines = [text.slice(0, cut), text.slice(cut + 1)];
    }
    const c = document.createElement('canvas'), ctx = c.getContext('2d'), font = 'bold 40px system-ui, sans-serif';
    ctx.font = font;
    c.width = Math.ceil(Math.max(...lines.map(l => ctx.measureText(l).width))) + 28; c.height = 14 + 46 * lines.length;
    ctx.font = font;
    ctx.fillStyle = 'rgba(20, 32, 60, 0.82)';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, 14, 32 + i * 46));
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    const k = lines.length > 1 ? 0.95 : 1.1;               // two-line labels a little smaller
    sp.scale.set(c.width / 60 * k, c.height / 60 * k, 1);
    sp.renderOrder = 10;
    return sp;
}

// stairwells, the same on every floor, in metres from the building centre: [x0, z0, x1, z1, name, run axis, entry end]
// entry end 0 = the low end of the run axis, 1 = the high end; flights go up from there, turn on a landing at the far end
// and come back to the entry end one floor higher. Block 2: R (T135) and L, named as seen from the yard; block 1: T101.
const STAIRS = {
    block1: [[18.3, -9.6, 24.4, -6.9, '', 'x', 0]],
    block2: [[-6.6, 9.8, -4.15, 15.1, 'R', 'z', 0], [-6.6, -14.6, -4.15, -9.4, 'L', 'z', 1]]
};
const TOP_FLOOR = { block1: 2, addition: 2, block2: 4 };
const STRIP = 0.9, LANDING = 1.3;   // floor strip at the entry end, landing at the far end, metres
let roomsGroup = null, roomsFloor = 0;

// local frame of a stairwell: u = metres from the entry end along the run, t = across (0..T); half A (t < T/2) goes up
function stairFrame(st) {
    const [x0, z0, x1, z1, , axis, entry] = st;
    const L = axis === 'x' ? x1 - x0 : z1 - z0, T = axis === 'x' ? z1 - z0 : x1 - x0;
    const toLocal = (x, z) => {
        const a = axis === 'x' ? x - x0 : z - z0, b = axis === 'x' ? z - z0 : x - x0;
        return { u: entry ? L - a : a, t: b };
    };
    const toPlan = (u, t) => {
        const a = entry ? L - u : u;
        return axis === 'x' ? [x0 + a, z0 + t] : [x0 + t, z0 + a];
    };
    // box size in plan from sizes along u and t
    const size = (su, st2) => axis === 'x' ? [su, st2] : [st2, su];
    return { L, T, run: L - STRIP - LANDING, toLocal, toPlan, size, inside: (x, z) => x > x0 && x < x1 && z > z0 && z < z1 };
}

// heights (above the floor) of the walkable stair surfaces at u, t of one floor's stairwell, or [] if none
function stairSurfaces(fr, u, t, H, top) {
    if (u < STRIP) return [0];
    if (top) return [];
    if (u > fr.L - LANDING) return [H / 2];
    const k = (u - STRIP) / fr.run;
    return t < fr.T / 2 ? [k * H / 2] : [H / 2 + (1 - k) * H / 2];
}

// room floor grid from js/floors.js: g = [x0, z0, columns, hex bits]
function roomGrid(r) {
    const [x0, z0, cols, hex] = r.g, bits = [];
    for (const ch of hex) { const v = parseInt(ch, 16); bits.push(v >> 3 & 1, v >> 2 & 1, v >> 1 & 1, v & 1); }
    const rows = Math.floor(bits.length / cols);
    const has = (x, z) => {
        const i = Math.floor((x - x0) / 0.5), j = Math.floor((z - z0) / 0.5);
        return i >= 0 && j >= 0 && i < cols && j < rows && bits[j * cols + i] === 1;
    };
    let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (bits[j * cols + i]) {
        bx0 = Math.min(bx0, x0 + i * 0.5); bx1 = Math.max(bx1, x0 + i * 0.5 + 0.5);
        bz0 = Math.min(bz0, z0 + j * 0.5); bz1 = Math.max(bz1, z0 + j * 0.5 + 0.5);
    }
    return { has, bx0, bz0, bx1, bz1 };
}

// ---- furniture: chosen by the room's name (js/room-names.js) ----
const FURN_COLORS = {
    wood: 0xc49a6c, darkWood: 0x7a5434, seat: 0x2f5f9e, red: 0xa83a3a, board: 0x23443a, white: 0xf1f1ee,
    metal: 0xa9b0b8, dark: 0x2a2d33, mat: 0x2a64b8, matIn: 0xe1b12c, locker: 0x5d7f99, sofa: 0x4b6b5a, green: 0x4f8a4b
};
function furnitureMats() {
    if (mats.furn) return mats.furn;
    mats.furn = {};
    Object.entries(FURN_COLORS).forEach(([k, c]) => { mats.furn[k] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }); });
    mats.furn.tint = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });   // books, coats: colour per item
    return mats.furn;
}
const TINTS = [0xb23a48, 0x2b6cb0, 0x2f855a, 0xd69e2e, 0x6b46c1, 0x975a16, 0x2c7a7b, 0x4a5568];

function roomKind(name) {
    const n = (name || '').toLowerCase();
    if (!n || /баспалдақ|холл/.test(n)) return null;
    if (/дәретхана/.test(n)) return 'toilet';
    if (/қол жуатын/.test(n)) return 'wash';
    if (/кухня|ас дайындайтын/.test(n)) return 'kitchen';
    if (/асхана|кантин/.test(n)) return 'dining';
    if (/спортзал/.test(n)) return 'gym';
    if (/күрес/.test(n)) return 'wrestling';
    if (/актзал/.test(n)) return 'hall';
    if (/кітапхана/.test(n)) return 'library';
    if (/гардероб/.test(n)) return 'cloak';
    if (/склад/.test(n)) return 'store';
    if (/киім ауыстыру/.test(n)) return 'changing';
    if (/коворкинг/.test(n)) return 'cowork';
    if (/мұғалімдер бөлмесі/.test(n)) return 'staff';
    if (/лаборатор|лабаратор|stem/.test(n)) return 'lab';
    if (/информатика|медиа/.test(n)) return 'computers';
    if (/директор|орынбасар|есепші|кадр|психолог|қабылдау|бағдар|маман|жауапты|кезекші|бөлмесі/.test(n)) return 'office';
    return 'class';   // subjects, numbered rooms
}

// items for one room: {m: material key, x, y, z, w, h, d, solid, tint} in building coordinates
function furnishRoom(r, name, k) {
    const kind = roomKind(name);
    if (!kind || !r.g) return [];
    const G = roomGrid(r), cfg = campusConfig[k];
    // the window wall decides which way the room faces: windows on the pupils' left
    const sides = k === 'block2' ? ['E', 'W'] : ['N', 'S'];
    const dist = { E: cfg.width / 2 - G.bx1, W: G.bx0 + cfg.width / 2, N: G.bz0 + cfg.depth / 2, S: cfg.depth / 2 - G.bz1 };
    const side = sides.reduce((a, b) => dist[a] <= dist[b] ? a : b);
    const w = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] }[side];
    const f = [-w[1], w[0]], rt = [-f[1], f[0]];
    const cx = (G.bx0 + G.bx1) / 2, cz = (G.bz0 + G.bz1) / 2;
    const L = Math.abs(f[0]) ? G.bx1 - G.bx0 : G.bz1 - G.bz0, W = Math.abs(f[0]) ? G.bz1 - G.bz0 : G.bx1 - G.bx0;
    const out = [];
    // u forward (towards the board), v to the right; su, sv sizes along them
    const put = (m, u, v, y, su, sv, h, solid, tint) => {
        const x = cx + u * f[0] + v * rt[0], z = cz + u * f[1] + v * rt[1];
        const sx = Math.abs(f[0]) * su + Math.abs(rt[0]) * sv, sz = Math.abs(f[1]) * su + Math.abs(rt[1]) * sv;
        out.push({ m, x, y: y + h / 2, z, w: sx, h, d: sz, solid, tint });
    };
    // only keep a group if its footprint is inside the room
    const fits = (u, v, su, sv) => {
        for (let a = -0.5; a <= 0.5; a += 0.5) for (let b = -0.5; b <= 0.5; b += 0.5) {
            const x = cx + (u + a * su) * f[0] + (v + b * sv) * rt[0], z = cz + (u + a * su) * f[1] + (v + b * sv) * rt[1];
            if (!G.has(x, z)) return false;
        }
        return true;
    };
    const chair = (u, v, back) => {                         // back = +1: sits facing +u
        put('seat', u, v, 0.43, 0.42, 0.42, 0.05);
        put('seat', u - back * 0.19, v, 0.48, 0.05, 0.42, 0.45);
        put('metal', u, v, 0, 0.36, 0.36, 0.43);
    };
    const table = (u, v, su, sv, m = 'wood', h = 0.74) => {
        put(m, u, v, h - 0.04, su, sv, 0.04, true);
        put('metal', u, v, 0, su * 0.8, sv * 0.85, h - 0.04);
    };
    const grid = (u0, u1, du, v0, v1, dv, fn) => {
        for (let u = u0; u <= u1 + 1e-6; u += du) for (let v = v0; v <= v1 + 1e-6; v += dv) fn(u, v);
    };
    const board = () => {
        if (!fits(L / 2 - 0.3, 0, 0.3, Math.min(3.6, W - 1.2))) return;
        put('board', L / 2 - 0.08, 0, 0.9, 0.05, Math.min(3.6, W - 1.2), 1.2);
        put('white', L / 2 - 0.1, 0, 0.85, 0.08, Math.min(3.8, W - 1), 0.05);
    };
    const teacher = () => {
        const u = L / 2 - 1.2, v = W / 2 - 1.3;
        if (!fits(u, v, 1.6, 1.6)) return;
        table(u, v, 0.7, 1.4, 'darkWood');
        chair(u + 0.6, v, -1);
    };
    const desks = (screens) => grid(-L / 2 + 0.9, L / 2 - 2.5, 1.25, -W / 2 + 1.1, W / 2 - 1.1, 1.75, (u, v) => {
        if (!fits(u - 0.2, v, 1.0, 1.3)) return;
        table(u, v, 0.55, 1.2);
        chair(u - 0.5, v - 0.3, 1); chair(u - 0.5, v + 0.3, 1);
        if (screens) { put('dark', u + 0.1, v - 0.3, 0.76, 0.04, 0.5, 0.32); put('dark', u + 0.1, v + 0.3, 0.76, 0.04, 0.5, 0.32); }
    });
    const along = (m, side2, u0, u1, depth, h, y = 0) => {      // a run of units along the side wall v = ±W/2
        const su = u1 - u0, u = (u0 + u1) / 2, v = side2 * (W / 2 - depth / 2 - 0.05);
        if (su > 0.4 && fits(u, v, su, depth)) put(m, u, v, y, su, depth, h, true);
    };
    switch (kind) {
    case 'class': board(); teacher(); desks(false); break;
    case 'computers': board(); teacher(); desks(true); break;
    case 'lab':
        board(); teacher();
        grid(-L / 2 + 1.0, L / 2 - 2.6, 1.6, 0, 0, 1, u => {
            const sv = W - 2.4;
            if (sv < 1 || !fits(u, 0, 0.8, sv)) return;
            put('white', u, 0, 0, 0.75, sv, 0.9, true);
            for (let v = -sv / 2 + 0.4; v <= sv / 2 - 0.3; v += 0.7) put('dark', u - 0.6, v, 0, 0.32, 0.32, 0.62);
        });
        along('white', 1, -L / 2 + 0.5, L / 2 - 1, 0.6, 0.9);
        break;
    case 'library':
        grid(-L / 2 + 0.8, -0.4, 1.4, 0, 0, 1, u => {
            const sv = W - 2;
            if (sv < 1 || !fits(u, 0, 0.4, sv)) return;
            put('darkWood', u, 0, 0, 0.36, sv, 2.0, true);
            for (let s = 0; s < 4; s++) for (let v = -sv / 2 + 0.3; v < sv / 2 - 0.2; v += 0.45) {
                const tint = TINTS[(s * 7 + Math.round(v * 10) + Math.round(u * 3)) & 7];
                put('tint', u, v, 0.25 + s * 0.45, 0.42, 0.4, 0.3, false, tint);
            }
        });
        grid(0.8, L / 2 - 1, 1.8, -W / 2 + 1.4, W / 2 - 1.4, 2.4, (u, v) => {
            if (!fits(u, v, 1.6, 1.8)) return;
            table(u, v, 0.9, 1.6); chair(u - 0.65, v - 0.4, 1); chair(u - 0.65, v + 0.4, 1); chair(u + 0.65, v - 0.4, -1); chair(u + 0.65, v + 0.4, -1);
        });
        break;
    case 'office': case 'staff': {
        if (kind === 'office') {
            const u = L / 2 - 1.1;
            if (fits(u, 0, 1.8, 1.8)) { table(u, 0, 0.8, 1.6, 'darkWood'); chair(u + 0.6, 0, -1); chair(u - 0.75, -0.45, 1); chair(u - 0.75, 0.45, 1); }
            if (L > 4.5 && W > 3) {
                const su = L - 3.6;
                if (fits(-0.9, 0, su, 1.6)) {
                    table(-0.9, 0, su, 1.0);
                    for (let u2 = -0.9 - su / 2 + 0.35; u2 <= -0.9 + su / 2 - 0.3; u2 += 0.7) { chair(u2, -0.75, 1); chair(u2, 0.75, 1); }
                }
            }
        } else {
            const su = Math.min(L - 2, 5), sv = Math.min(W - 2.2, 1.4);
            if (su > 1 && sv > 0.6 && fits(0, 0, su, sv)) {
                table(0, 0, su, sv);
                for (let u2 = -su / 2 + 0.35; u2 <= su / 2 - 0.3; u2 += 0.7) { chair(u2, -sv / 2 - 0.35, 1); chair(u2, sv / 2 + 0.35, 1); }
            }
        }
        along('darkWood', -1, -L / 2 + 0.6, -L / 2 + 2.2, 0.45, 1.9);
        break;
    }
    case 'dining':
        grid(-L / 2 + 1.2, L / 2 - 1.2, 2.0, -W / 2 + 1.4, W / 2 - 1.4, 2.6, (u, v) => {
            if (!fits(u, v, 1.6, 2.0)) return;
            table(u, v, 0.8, 1.8, 'white');
            put('wood', u - 0.65, v, 0, 0.3, 1.7, 0.45, true); put('wood', u + 0.65, v, 0, 0.3, 1.7, 0.45, true);
        });
        break;
    case 'kitchen':
        along('metal', -1, -L / 2 + 0.4, L / 2 - 0.4, 0.65, 0.9);
        along('metal', 1, -L / 2 + 0.4, L / 2 - 1.4, 0.65, 0.9);
        if (fits(0, 0, 1.0, 1.4) && W > 3.2) put('dark', 0, 0, 0, 0.9, 1.3, 0.9, true);
        break;
    case 'toilet': {
        const n = Math.max(1, Math.floor((L - 0.6) / 0.95));
        for (let i = 0; i < n; i++) {
            const u = -L / 2 + 0.6 + i * 0.95, v = -W / 2 + 0.75;
            if (!fits(u, v, 0.9, 1.4)) continue;
            put('white', u, -W / 2 + 0.35, 0, 0.4, 0.55, 0.42, true);
            put('locker', u + 0.47, v, 0.1, 0.04, 1.4, 1.8, true);
        }
        along('white', 1, -L / 2 + 0.4, L / 2 - 0.4, 0.45, 0.15, 0.8);
        break;
    }
    case 'wash': along('white', -1, -L / 2 + 0.4, L / 2 - 0.4, 0.5, 0.15, 0.8); along('white', 1, -L / 2 + 0.4, L / 2 - 0.4, 0.5, 0.15, 0.8); break;
    case 'gym':
        [-1, 1].forEach(s => {
            const u = s * (L / 2 - 0.4);
            if (!fits(u, 0, 0.6, 1.8)) return;
            put('white', u, 0, 2.6, 0.05, 1.8, 1.05);
            put('red', u - s * 0.35, 0, 2.75, 0.45, 0.45, 0.03);
            put('metal', u, 0, 0, 0.12, 0.12, 2.6, true);
        });
        along('wood', -1, -L / 2 + 2, L / 2 - 2, 0.3, 0.45);
        along('wood', 1, -L / 2 + 2, L / 2 - 2, 0.3, 0.45);
        break;
    case 'wrestling':
        if (fits(0, 0, L - 1.4, W - 1.4)) { put('mat', 0, 0, 0, L - 1.4, W - 1.4, 0.08, false); put('matIn', 0, 0, 0.08, Math.min(L, W) - 3, Math.min(L, W) - 3, 0.01, false); }
        break;
    case 'hall':
        if (fits(L / 2 - 1.6, 0, 3, W - 0.8)) put('wood', L / 2 - 1.6, 0, 0, 3, W - 0.8, 0.8, true);
        grid(-L / 2 + 0.8, L / 2 - 4, 0.95, -W / 2 + 0.7, W / 2 - 0.7, 0.55, (u, v) => {
            if (Math.abs(v) < 0.7 || !fits(u, v, 0.5, 0.5)) return;
            put('red', u, v, 0.42, 0.45, 0.45, 0.06); put('red', u - 0.2, v, 0.45, 0.06, 0.45, 0.5); put('dark', u, v, 0, 0.3, 0.3, 0.42);
        });
        break;
    case 'cloak':
        grid(-L / 2 + 0.9, L / 2 - 0.9, 1.4, 0, 0, 1, u => {
            const sv = W - 1.6;
            if (sv < 0.8 || !fits(u, 0, 0.5, sv)) return;
            put('metal', u, 0, 1.7, 0.05, sv, 0.05);
            put('metal', u, -sv / 2, 0, 0.05, 0.05, 1.75, true); put('metal', u, sv / 2, 0, 0.05, 0.05, 1.75, true);
            for (let v = -sv / 2 + 0.2; v < sv / 2 - 0.1; v += 0.3) put('tint', u, v, 0.75, 0.45, 0.22, 0.9, false, TINTS[Math.round(v * 13 + u * 7) & 7]);
        });
        break;
    case 'store':
        along('metal', -1, -L / 2 + 0.4, L / 2 - 0.4, 0.5, 2.0);
        along('metal', 1, -L / 2 + 0.4, L / 2 - 0.4, 0.5, 2.0);
        break;
    case 'changing':
        along('locker', -1, -L / 2 + 0.4, L / 2 - 0.4, 0.45, 1.8);
        if (fits(0, 0, L - 1.6, 0.5)) put('wood', 0, 0, 0, L - 1.6, 0.4, 0.45, true);
        break;
    case 'cowork':
        grid(-L / 2 + 1.4, L / 2 - 1.4, 2.4, -W / 2 + 1.4, W / 2 - 1.4, 2.4, (u, v) => {
            if (!fits(u, v, 2.0, 2.0)) return;
            table(u, v, 0.9, 0.9); chair(u - 0.65, v, 1); chair(u + 0.65, v, -1); chair(u, v - 0.65, 1); chair(u, v + 0.65, 1);
        });
        along('sofa', -1, -1.2, 1.2, 0.8, 0.45);
        break;
    }
    return out;
}

// one floor of one building as a group in building coordinates; walk = full-height walls and ceilings
function buildFloor(f, k, walk) {
    const p = BIL_FLOORS[f][k], cfg = campusConfig[k], g = new THREE.Group();
    const H = FLOOR_H[k], base = (f - 1) * H + 0.2, top = f >= TOP_FLOOR[k];
    const WALL_H = walk ? H - 0.2 : 2.4, SILL = 0.9, WIN_TOP = walk ? Math.min(H - 0.6, 3.0) : WALL_H, DOOR_H = 2.1;
    const names = window.BIL_ROOM_NAMES || {};
    if (!mats.stair) mats.stair = new THREE.MeshStandardMaterial({ color: 0x8c939c, roughness: 0.9 });
    if (!mats.doorLeaf) mats.doorLeaf = new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.7 });
    if (!mats.ceiling) mats.ceiling = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.9 });
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const boxes = (list, mat, place, tints) => {
        const mesh = new THREE.InstancedMesh(unit, mat, Math.max(list.length, 1));
        mesh.count = list.length;
        list.forEach((it, i) => {
            place(it); mesh.setMatrixAt(i, m);
            if (tints) mesh.setColorAt(i, col.setHex(it.tint || 0xffffff));
        });
        mesh.castShadow = mesh.receiveShadow = true;
        return mesh;
    };
    const box = (x, y, z, w, h, d) => m.compose(new THREE.Vector3(x, y, z), q.identity(), new THREE.Vector3(w, h, d));
    const stairs = (STAIRS[k] || []).map(st => ({ st, fr: stairFrame(st) }));
    const inStair = (x, z) => stairs.some(s => s.fr.inside(x, z));
    // traced walls inside a stairwell or across its entry are left out: the stairs bring their own
    const openToStair = ([x, z, w, d]) => stairs.some(({ fr }) => {
        const a = fr.toLocal(x + w / 2, z + d / 2);
        return a.u > -0.35 && a.u < fr.L - 0.25 && a.t > 0.15 && a.t < fr.T - 0.15;
    });
    const walls = p.walls.filter(w => !openToStair(w));

    // floor slab, with holes where the stairs come up from below
    const slabParts = [[-cfg.width / 2, -cfg.depth / 2, cfg.width / 2, cfg.depth / 2]];
    if (f > 1) stairs.forEach(({ fr }) => {
        const [ax, az] = fr.toPlan(STRIP, 0), [bx, bz] = fr.toPlan(fr.L, fr.T);
        const hole = [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)];
        for (let i = slabParts.length - 1; i >= 0; i--) {
            const [x0, z0, x1, z1] = slabParts[i];
            if (hole[0] >= x1 || hole[2] <= x0 || hole[1] >= z1 || hole[3] <= z0) continue;
            slabParts.splice(i, 1,
                [x0, z0, hole[0], z1], [hole[2], z0, x1, z1],
                [Math.max(x0, hole[0]), z0, Math.min(x1, hole[2]), hole[1]], [Math.max(x0, hole[0]), hole[3], Math.min(x1, hole[2]), z1]);
        }
    });
    const parts = slabParts.filter(([x0, z0, x1, z1]) => x1 - x0 > 0.01 && z1 - z0 > 0.01);
    g.add(boxes(parts, mats.roomFloor, ([x0, z0, x1, z1]) => box((x0 + x1) / 2, base - 0.1, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0)));
    if (!walk && base > 0.2) {
        const below = new THREE.Mesh(new THREE.BoxGeometry(cfg.width, base - 0.2, cfg.depth), mats.roomBelow);
        below.position.y = (base - 0.2) / 2;
        g.add(below);
    }
    if (walk && top) {
        const ceil = new THREE.Mesh(new THREE.BoxGeometry(cfg.width, 0.2, cfg.depth), mats.ceiling);
        ceil.position.y = base + H - 0.1;
        g.add(ceil);
    }

    g.add(boxes(walls, mats.roomWall, ([x, z, w, d]) => box(x + w / 2, base + WALL_H / 2, z + d / 2, w, WALL_H, d)));
    // windows: wall below the sill, glass, wall above
    g.add(boxes(p.windows, mats.roomWall, ([x, z, w, d]) => box(x + w / 2, base + SILL / 2, z + d / 2, w, SILL, d)));
    g.add(boxes(p.windows, mats.glass, ([x, z, w, d]) => {
        const along = w > d;
        box(x + w / 2, base + (SILL + WIN_TOP) / 2, z + d / 2, along ? w : 0.08, WIN_TOP - SILL, along ? 0.08 : d);
    }));
    if (WALL_H > WIN_TOP) g.add(boxes(p.windows, mats.roomWall, ([x, z, w, d]) => box(x + w / 2, base + (WIN_TOP + WALL_H) / 2, z + d / 2, w, WALL_H - WIN_TOP, d)));
    // doors: lintel over the opening, leaf standing open about 70 degrees from its hinge
    g.add(boxes(p.doors, mats.roomWall, ([x, z, w, d]) => box(x + w / 2, base + (DOOR_H + WALL_H) / 2, z + d / 2, w, WALL_H - DOOR_H, d)));
    g.add(boxes(p.doors, mats.doorLeaf, ([x, z, w, d]) => {
        const along = w > d, L = Math.max(w, d) - 0.1, a = along ? 1.2 : Math.PI / 2 + 1.2;
        const hx = along ? x + 0.05 : x + w / 2, hz = along ? z + d / 2 : z + 0.05;
        q.setFromAxisAngle(up, -a);
        m.compose(new THREE.Vector3(hx + Math.cos(a) * L / 2, base + DOOR_H / 2, hz + Math.sin(a) * L / 2), q, new THREE.Vector3(L, DOOR_H, 0.05));
    }));

    // stairs: steps up half A to the landing, back up half B to the next floor; the rooms view cuts them at the wall top
    const solids = [];
    stairs.forEach(({ st, fr }) => {
        const N = 12, du = fr.run / N, rise = H / 2 / N, half = fr.T / 2;
        const cut = walk ? Infinity : WALL_H + 0.25;
        const items = [];
        if (!top) {
            for (let i = 0; i < N; i++) {
                const hA = (i + 1) * rise, hB = H / 2 + (N - i) * rise;
                const u = STRIP + (i + 0.5) * du;
                if (hA <= cut) items.push([u, half / 2, du, half - 0.05, hA]);
                if (hB <= cut) items.push([u, half + half / 2, du, half - 0.05, hB]);
            }
            if (H / 2 <= cut) items.push([fr.L - LANDING / 2, fr.T / 2, LANDING, fr.T, H / 2]);
        }
        g.add(boxes(items, mats.stair, ([u, t, su, st2, h]) => {
            const [x, z] = fr.toPlan(u, t), [sx, sz] = fr.size(su, st2);
            box(x, base + h / 2, z, sx, h, sz);
        }));
        // wall between the two flights, and a rail round the well on the top floor
        const div = [[STRIP + fr.run / 2, half, fr.run, 0.12]];
        if (top) div.push([STRIP + (fr.L - STRIP) / 2, half / 2, fr.L - STRIP, 0.06], [fr.L - 0.03, half, 0.06, fr.T]);
        const divH = top ? 1.0 : (walk ? WALL_H : Math.min(WALL_H, 1.1));
        g.add(boxes(div, mats.roomWall, ([u, t, su, st2]) => {
            const [x, z] = fr.toPlan(u, t), [sx, sz] = fr.size(su, st2);
            box(x, base + divH / 2, z, sx, divH, sz);
        }));
        div.forEach(([u, t, su, st2]) => {
            const [x, z] = fr.toPlan(u, t), [sx, sz] = fr.size(su, st2);
            solids.push([x - sx / 2, z - sz / 2, sx, sz]);
        });
        if (!walk) {
            const label = makeRoomLabel(st[4] ? 'Баспалдақ ' + st[4] : 'Баспалдақ');
            const [x, z] = fr.toPlan(fr.L / 2, fr.T / 2);
            label.position.set(x, base + WALL_H + 0.8, z);
            g.add(label);
        }
    });

    // furniture and labels
    const furn = [];
    p.rooms.forEach(r => {
        const name = r.id in names ? names[r.id] : r.id;
        if (inStair(r.x, r.z)) return;
        furn.push(...furnishRoom(r, name, k));
        if (!name) return;
        const label = makeRoomLabel(name);
        if (walk) {
            label.material.depthTest = true;
            label.scale.multiplyScalar(0.3);
            label.position.set(r.x, base + Math.min(WALL_H - 0.3, 2.7), r.z);
        } else label.position.set(r.x, base + WALL_H + 0.8, r.z);
        g.add(label);
    });
    const fm = furnitureMats();
    const byMat = {};
    furn.forEach(it => (byMat[it.m] = byMat[it.m] || []).push(it));
    Object.entries(byMat).forEach(([key, list]) => {
        g.add(boxes(list, fm[key], it => box(it.x, base + it.y, it.z, it.w, it.h, it.d), key === 'tint'));
    });
    furn.forEach(it => { if (it.solid) solids.push([it.x - it.w / 2, it.z - it.d / 2, it.w, it.d]); });

    g.position.set(cfg.posX, 0, cfg.posZ);
    // what the walk-through bumps into, in building coordinates
    g.userData.blocks = walls.concat(p.windows.map(w => w.slice(0, 4)), solids);
    g.userData.stairs = stairs;
    return g;
}

function disposeGroup(grp) {
    grp.traverse(o => {
        if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); }
        else if (o.geometry) o.geometry.dispose();
    });
}

function showFloor(f) {
    if (roomsGroup) { scene.remove(roomsGroup); disposeGroup(roomsGroup); roomsGroup = null; }
    roomsFloor = f;
    const plan = (window.BIL_FLOORS || {})[f] || {};
    ['block1', 'addition', 'block2'].forEach(k => { objectGroups[k].visible = !plan[k]; });
    objectGroups.entrance.visible = !plan.block1;
    document.querySelectorAll('[data-floor]').forEach(b => b.classList.toggle('is-active', +b.dataset.floor === f));
    const btn = $('btn-rooms'), sw = $('floor-switch');
    if (btn) btn.setAttribute('aria-pressed', f > 0);
    if (sw) sw.hidden = !f;
    if (!f) return;

    roomsGroup = new THREE.Group();
    Object.keys(plan).forEach(k => roomsGroup.add(buildFloor(f, k, false)));
    scene.add(roomsGroup);
    const y = (f - 1) * 4;
    targetCamPos.set(-36, 78 + y, 34);
    targetCamLook.set(-38, y, -6);
    flying = true;
    controls.autoRotate = false;
}

// =========================================================================
// WALK-THROUGH: first person inside the school, every floor built full height (walk.html)
// =========================================================================
const walk = { on: false, floors: [], yaw: Math.PI, pitch: 0, keys: {}, pos: new THREE.Vector3(), feet: 0.2, move: { f: 0, s: 0 } };
const EYE = 1.6, RADIUS = 0.25;

function buildingAt(x, z) {
    for (const k of ['block1', 'addition', 'block2']) {
        const c = campusConfig[k], lx = x - c.posX, lz = z - c.posZ;
        if (Math.abs(lx) < c.width / 2 && Math.abs(lz) < c.depth / 2) return { k, lx, lz };
    }
    return null;
}

// floor heights one can stand on at x, z, nearest to the current feet height
function groundAt(x, z, feet) {
    const b = buildingAt(x, z);
    if (!b) return null;
    const H = FLOOR_H[b.k], cands = [];
    for (let f = 1; f <= TOP_FLOOR[b.k]; f++) {
        if (!BIL_FLOORS[f] || !BIL_FLOORS[f][b.k]) continue;
        const base = (f - 1) * H + 0.2;
        const st = (STAIRS[b.k] || []).map(stairFrame).find(fr => fr.inside(b.lx, b.lz));
        if (!st) { cands.push(base); continue; }
        const a = st.toLocal(b.lx, b.lz);
        stairSurfaces(st, a.u, a.t, H, f >= TOP_FLOOR[b.k]).forEach(h => cands.push(base + h));
    }
    let best = null;
    cands.forEach(y => { if (Math.abs(y - feet) < 1.45 && (best === null || Math.abs(y - feet) < Math.abs(best - feet))) best = y; });
    return best === null ? null : { y: best, ...b };
}

function floorOf(k, feet) {
    return Math.max(1, Math.min(TOP_FLOOR[k], Math.floor((feet - 0.2 + 0.6) / FLOOR_H[k]) + 1));
}

function blocked(x, z, feet) {
    const b = buildingAt(x, z);
    if (!b) return true;
    const f = floorOf(b.k, feet);
    for (const fl of [f, f - 1]) {
        const grp = walk.floors.find(g => g.userData.k === b.k && g.userData.f === fl);
        if (!grp) continue;
        if (fl === f - 1 && feet - ((fl - 1) * FLOOR_H[b.k] + 0.2) > FLOOR_H[b.k] - 0.3) continue;
        for (const [rx, rz, rw, rd] of grp.userData.blocks) {
            const nx = Math.max(rx, Math.min(b.lx, rx + rw)), nz = Math.max(rz, Math.min(b.lz, rz + rd));
            if ((b.lx - nx) ** 2 + (b.lz - nz) ** 2 < RADIUS * RADIUS) return true;
        }
    }
    return false;
}

function roomAt(x, z, feet) {
    const b = buildingAt(x, z);
    if (!b) return '';
    const f = floorOf(b.k, feet), names = window.BIL_ROOM_NAMES || {};
    if ((STAIRS[b.k] || []).some(st => stairFrame(st).inside(b.lx, b.lz))) return 'Баспалдақ';
    const r = ((BIL_FLOORS[f] || {})[b.k] || { rooms: [] }).rooms.find(r => r.g && roomGrid(r).has(b.lx, b.lz));
    return { f, name: r ? (r.id in names ? names[r.id] : r.id) || '' : '' };
}

function startWalk() {
    walk.on = true;
    controls.enabled = false;
    controls.autoRotate = false;
    camera.near = 0.05; camera.fov = 70; camera.updateProjectionMatrix();
    ['block1', 'addition', 'block2', 'entrance'].forEach(k => { objectGroups[k].visible = false; });
    scene.add(new THREE.AmbientLight(0xfff4e2, 0.2));          // the lights are on inside
    Object.keys(BIL_FLOORS).forEach(f => Object.keys(BIL_FLOORS[f]).forEach(k => {
        const g = buildFloor(+f, k, true);
        g.userData.k = k; g.userData.f = +f;
        walk.floors.push(g);
        scene.add(g);
    }));
    // start in the entrance hall of block 1, facing into the building
    const c = campusConfig.block1;
    walk.pos.set(c.posX + 15, 0, c.posZ + 6);
    walk.feet = walk.target = 0.2; walk.yaw = 0; walk.pitch = 0;
    setupWalkControls();
}

function setupWalkControls() {
    const el = renderer.domElement;
    const look = (dx, dy, k) => {
        walk.yaw -= dx * k; walk.pitch = Math.max(-1.3, Math.min(1.3, walk.pitch - dy * k));
    };
    el.addEventListener('click', () => { if (matchMedia('(pointer: fine)').matches && el.requestPointerLock) el.requestPointerLock(); });
    document.addEventListener('mousemove', e => { if (document.pointerLockElement === el) look(e.movementX, e.movementY, 0.0025); });
    let drag = null;
    el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') drag = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointermove', e => {
        if (!drag) return;
        look(e.clientX - drag.x, e.clientY - drag.y, 0.005);
        drag = { x: e.clientX, y: e.clientY };
    });
    ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, () => { drag = null; }));
    const keyMap = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
    addEventListener('keydown', e => { if (keyMap[e.code]) { walk.keys[keyMap[e.code]] = true; e.preventDefault(); } });
    addEventListener('keyup', e => { if (keyMap[e.code]) walk.keys[keyMap[e.code]] = false; });
    // on-screen pad for touch screens: [data-walk="f|b|l|r"] held down
    document.querySelectorAll('[data-walk]').forEach(b => {
        const k = b.dataset.walk, on = v => e => { walk.keys[k] = v; e.preventDefault(); };
        b.addEventListener('pointerdown', on(true));
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, on(false)));
    });
}

function updateWalk(dt) {
    const K = walk.keys, speed = K.run ? 4 : 1.9;
    const fwd = (K.f ? 1 : 0) - (K.b ? 1 : 0), side = (K.r ? 1 : 0) - (K.l ? 1 : 0);
    if (fwd || side) {
        const sx = -Math.sin(walk.yaw), sz = -Math.cos(walk.yaw);       // forward on the ground
        const len = Math.hypot(fwd, side);
        const dx = (sx * fwd - sz * side) / len * speed * dt, dz = (sz * fwd + sx * side) / len * speed * dt;
        // move each axis on its own so walls can be slid along
        [[dx, 0], [0, dz]].forEach(([mx, mz]) => {
            if (!mx && !mz) return;
            const nx = walk.pos.x + mx, nz = walk.pos.z + mz;
            const gr = groundAt(nx, nz, walk.feet);
            if (!gr || blocked(nx, nz, gr.y)) return;
            walk.pos.x = nx; walk.pos.z = nz; walk.target = gr.y;
        });
    }
    if (walk.target !== undefined) walk.feet += (walk.target - walk.feet) * Math.min(1, dt * 12);
    camera.position.set(walk.pos.x, walk.feet + EYE, walk.pos.z);
    camera.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ');
    const hud = $('walk-where');
    if (hud) {
        const r = roomAt(walk.pos.x, walk.pos.z, walk.feet);
        const text = typeof r === 'string' ? r : r.f + '-қабат' + (r.name ? ' · ' + r.name : '');
        if (hud.textContent !== text) hud.textContent = text;
    }
}

// =========================================================================
// NEIGHBOURHOOD: simple houses around the campus, as on the city map
// =========================================================================
const neighborMaterials = [];
const clouds = [];
let lifeNight = 0, lifeHour = 12;

// One facade texture (window grid) and a matching glow map for lit windows at night.
function facadeTextures() {
    const N = 8, S = 64, c1 = document.createElement('canvas'), c2 = document.createElement('canvas');
    c1.width = c1.height = c2.width = c2.height = N * S;
    const a = c1.getContext('2d'), b = c2.getContext('2d');
    a.fillStyle = '#d6d3cc'; a.fillRect(0, 0, N * S, N * S);
    b.fillStyle = '#000'; b.fillRect(0, 0, N * S, N * S);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const x = i * S + 16, y = j * S + 14;
        a.fillStyle = '#4b5d73'; a.fillRect(x, y, 32, 34);
        if (Math.random() < 0.45) { b.fillStyle = Math.random() < 0.7 ? '#ffcf87' : '#dbe8ff'; b.fillRect(x, y, 32, 34); }
    }
    const t1 = new THREE.CanvasTexture(c1), t2 = new THREE.CanvasTexture(c2);
    [t1, t2].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
    t1.encoding = THREE.sRGBEncoding;
    return [t1, t2];
}

function wallMaterial(tex, glow, cellsX, floors, tint) {
    const map = tex.clone(), em = glow.clone();
    [map, em].forEach(t => { t.needsUpdate = true; t.repeat.set(cellsX / 8, floors / 8); });
    const m = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0x000000, color: tint, roughness: 0.8 });
    neighborMaterials.push(m);
    return m;
}

function buildNeighborhood() {
    const [tex, glow] = facadeTextures();
    // [x, z, width(X), depth(Z), floors, roof, wall tint]
    const houses = [
        // North, behind the campus
        [-160, -95, 90, 40, 3, 'flat', 0xd9d4ca], [-65, -92, 60, 24, 3, 'pitched', 0xe7ded0],
        [8, -86, 40, 14, 3, 'pitched', 0xd6dde6], [62, -95, 52, 18, 4, 'pitched', 0xe5d5c5],
        [150, -100, 80, 30, 5, 'flat', 0xcfd6df], [-10, -125, 30, 20, 2, 'flat', 0xd9d4ca],
        // West and east
        [-140, -10, 30, 60, 4, 'flat', 0xe3dccf], [-150, 38, 40, 20, 3, 'flat', 0xd6dde6],
        [138, 8, 20, 72, 5, 'flat', 0xe7ded0], [132, -38, 30, 18, 2, 'flat', 0xd9d4ca],
        // South, across the avenue
        [60, 102, 92, 18, 5, 'flat', 0xcfd6df], [-12, 122, 18, 56, 5, 'flat', 0xe5d5c5],
        [-92, 104, 50, 20, 3, 'pitched', 0xe7ded0], [-165, 100, 30, 30, 2, 'pitched', 0xd6dde6],
        [152, 110, 40, 20, 4, 'flat', 0xe3dccf], [-60, 150, 60, 18, 5, 'flat', 0xd9d4ca]
    ];
    houses.forEach(([x, z, w, d, floors, roof, tint]) => {
        const h = floors * 3.2;
        const mx = wallMaterial(tex, glow, d / 3.2, floors, tint);
        const mz = wallMaterial(tex, glow, w / 3.2, floors, tint);
        const top = roof === 'flat' ? mats.nbRoof : mats.nbRoofPitched;
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mx, mx, top, top, mz, mz]);
        body.position.set(x, h / 2, z);
        body.receiveShadow = true;
        scene.add(body);
        if (roof === 'pitched') {
            const r = new THREE.Mesh(createHippedRoofGeometryEW(w + 0.6, 3.2, d + 0.6, Math.min(4, d / 3)), mats.nbRoofPitched);
            r.position.set(x, h, z);
            scene.add(r);
        }
    });

    // Streets behind and in front of the houses
    [[0, -62, 760, 9], [112, 0, 9, 300], [-118, 0, 9, 300]].forEach(([x, z, w, d]) => {
        const road = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.asphalt);
        road.rotation.x = -Math.PI / 2;
        road.position.set(x, 0.01, z);
        road.receiveShadow = true;
        scene.add(road);
    });
}

// =========================================================================
// LIFE: traffic on the avenue, students walking, drifting clouds
// =========================================================================
const movers = [];
const people = [];
const players = [];
let ball = null, bus = null;

function buildLife() {
    // Traffic: westbound lanes next to the campus (z 62.6, 66.3), eastbound across the median (z 78.5, 82.5)
    const carMats = [mats.carWhite, mats.carSilver, mats.carDark, mats.carWhite, mats.carRed, mats.carBlue, mats.slateGrey, mats.carBeige];
    for (let i = 0; i < 18; i++) {
        const east = i % 2 === 0;
        const car = createCar(-370 + i * 41 + Math.random() * 12, east ? (i % 4 < 2 ? 78.5 : 82.5) : (i % 4 < 2 ? 62.6 : 66.3), carMats[i % carMats.length], east ? Math.PI / 2 : -Math.PI / 2);
        movers.push({ obj: car, dir: east ? 1 : -1, speed: 10 + Math.random() * 5 });
    }

    // Students (navy uniform) and passers-by on the pavement
    const routes = [
        [[30, 21], [-8, 22], [-40, 22], [-45, 12], [-45, 5.5]],       // dormitory <-> main entrance
        [[55, 21], [-3.5, 22], [-15, 21], [-18, 20.5]],               // dormitory <-> block 2
        [[-45, 5.5], [-47.6, 14], [-49, 40], [-51.6, 43], [-51.6, 47.5], [-20, 47.8], [-9, 48]], // school -> main wicket -> bus stop
        [[47, 21], [-44, 22.3], [-49, 40], [-51.6, 43], [-51.6, 47.5], [51.5, 47.5], [51.5, 86.2], [70, 86.2]], // dormitory -> main wicket -> zebra -> across the avenue
        [[60, 22], [-3.5, 22], [-3.5, 0], [27, 0], [27, -7]],         // dormitory <-> football pitch
        [[-64, 14], [-82, 14], [-82, 28], [-64, 28], [-64, 14]],      // park around the gazebo
        [[-200, 47.6], [200, 47.6]],                                  // pavement along the avenue
        [[200, 86.2], [-200, 86.2]]
    ];
    const body = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8 });
    const coat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.8 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe0b48f, roughness: 0.8 });
    const legs = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    const coats = [coat, ...[0x7f1d1d, 0x365314, 0x78350f, 0x1f2937, 0x0f766e, 0xa16207].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }))];
    const skins = [skin, new THREE.MeshStandardMaterial({ color: 0xc99872, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0xf1c9a5, roughness: 0.8 })];
    for (let i = 0; i < 48; i++) {
        const r = i % routes.length, street = r >= 6;
        const p = makePerson(street ? coats[i % coats.length] : body, skins[i % skins.length], legs);
        const pts = routes[r].map(([x, z]) => new THREE.Vector3(x + (Math.random() - 0.5) * 1.4, 0, z + (Math.random() - 0.5) * 1.4));
        people.push({ obj: p, pts, len: pathLength(pts), s: Math.random() * 400, speed: 1.1 + Math.random() * 0.5, dir: Math.random() < 0.5 ? 1 : -1, campus: !street });
        scene.add(p);
    }

    // Pupils playing football: two teams chase the ball around the pitch (x 10..50, z -25..-7)
    const kits = [0xdc2626, 0x2563eb].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
    ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), mats.whiteTrim);
    ball.position.set(30, 0.22, -16);
    ball.userData.to = new THREE.Vector3(30, 0.22, -16);
    scene.add(ball);
    for (let i = 0; i < 10; i++) {
        const p = makePerson(kits[i % 2], skin, legs);
        p.position.set(14 + Math.random() * 32, 0, -24 + Math.random() * 16);
        p.userData.home = p.position.clone();
        p.userData.speed = 3 + Math.random() * 1.5;
        players.push(p);
        scene.add(p);
    }

    // City bus: westbound, pulls into the bay, waits at the stop, rejoins the avenue
    bus = createBus();
    const bp = [[380, 58.7], [30, 58.7], [19, 51.4], [-6, 51.4], [-20, 51.4], [-42, 58.7], [-380, 58.7]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    bus.userData = { pts: bp, len: pathLength(bp), s: 0, stopAt: 350 + Math.hypot(11, 7.3) + 25, wait: 0 };
    scene.add(bus);

    // Clouds
    for (let i = 0; i < 9; i++) {
        const c = new THREE.Group();
        for (let k = 0; k < 5; k++) {
            const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(6 + Math.random() * 6, 1), mats.cloud);
            puff.position.set(k * 7 - 14, Math.random() * 3, (Math.random() - 0.5) * 8);
            c.add(puff);
        }
        c.position.set(-300 + i * 70, 115 + Math.random() * 20, -220 + Math.random() * 440);
        clouds.push(c);
        scene.add(c);
    }
}

function createBus() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.9, 11), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
    body.position.y = 1.85;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.5, 11.02), mats.kppBlueRoof);
    stripe.position.y = 1.0;
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.56, 1.0, 9.6), mats.glass);
    win.position.set(0, 2.45, -0.4);
    const front = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.3, 0.06), mats.glass);
    front.position.set(0, 2.3, 5.51);
    g.add(body, stripe, win, front);
    const wGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12);
    wGeo.rotateZ(Math.PI / 2);
    for (const wx of [-1.15, 1.15]) for (const wz of [-3.5, 3.5]) {
        const w = new THREE.Mesh(wGeo, mats.metalFence);
        w.position.set(wx, 0.5, wz);
        g.add(w);
    }
    for (const hx of [-0.8, 0.8]) {
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.06), mats.headlight);
        head.position.set(hx, 0.9, 5.52);
        g.add(head);
    }
    g.traverse(o => { o.castShadow = true; });
    return g;
}

const HAIR = [0x1c1917, 0x3f2a1d, 0x111827, 0x57351f].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
function makePerson(torsoMat, skinMat, legMat) {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.6, 0.26), torsoMat);
    torso.position.y = 1.17;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), skinMat);
    neck.position.y = 1.5;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skinMat);
    head.position.y = 1.66;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), HAIR[Math.floor(Math.random() * HAIR.length)]);
    hair.position.y = 1.68;
    g.add(torso, neck, head, hair);
    if (Math.random() < 0.6) {
        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.13), legMat);
        bag.position.set(0, 1.2, -0.2);
        g.add(bag);
    }
    const limb = (x, y, w, h, mat) => {
        const joint = new THREE.Group();
        joint.position.set(x, y, 0);
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat);
        m.position.y = -h / 2;
        joint.add(m);
        g.add(joint);
        return joint;
    };
    g.userData.legs = [-0.11, 0.11].map(x => limb(x, 0.87, 0.15, 0.85, legMat));
    g.userData.arms = [-0.28, 0.28].map(x => limb(x, 1.44, 0.11, 0.6, torsoMat));
    g.scale.setScalar(0.88 + Math.random() * 0.2);
    g.traverse(o => { o.castShadow = true; });
    return g;
}

function pathLength(pts) {
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]);
    return L;
}

function pointAt(pts, s, out) {
    for (let i = 1; i < pts.length; i++) {
        const seg = pts[i].distanceTo(pts[i - 1]);
        if (s <= seg) return { pos: out.copy(pts[i - 1]).lerp(pts[i], s / seg), from: pts[i - 1], to: pts[i] };
        s -= seg;
    }
    const n = pts.length;
    return { pos: out.copy(pts[n - 1]), from: pts[n - 2], to: pts[n - 1] };
}

const tmpV = new THREE.Vector3();
function updateLife(dt, t) {
    if (flag) {
        const p = flag.geometry.attributes.position, b = flag.userData.base;
        for (let k = 0; k < p.count; k++) {
            const x = b[k * 3] + 0.75; // 0 at the pole
            p.array[k * 3 + 2] = Math.sin(x * 4 - t * 5) * 0.08 * x;
        }
        p.needsUpdate = true;
    }
    movers.forEach(m => {
        m.obj.position.x += m.dir * m.speed * dt;
        if (m.obj.position.x > 380) m.obj.position.x = -380;
        if (m.obj.position.x < -380) m.obj.position.x = 380;
    });

    // Students are outside 07:30–21:30; passers-by until midnight.
    const h = lifeHour;
    people.forEach(p => {
        const out = p.campus ? h >= 7.5 && h < 21.5 : h >= 7 && h < 24;
        p.obj.visible = out;
        if (!out) return;
        p.s += p.dir * p.speed * dt;
        if (p.s > p.len) { p.s = p.len; p.dir = -1; }      // turn back at the end of the route
        if (p.s < 0) { p.s = 0; p.dir = 1; }
        const at = pointAt(p.pts, p.s, tmpV);
        p.obj.position.copy(at.pos);
        const dx = (at.to.x - at.from.x) * p.dir, dz = (at.to.z - at.from.z) * p.dir;
        p.obj.rotation.y = Math.atan2(dx, dz);
        const swing = Math.sin(t * 7 * p.speed + p.len) * 0.5;
        p.obj.userData.legs[0].rotation.x = p.obj.userData.arms[1].rotation.x = swing;
        p.obj.userData.legs[1].rotation.x = p.obj.userData.arms[0].rotation.x = -swing;
    });

    // Football: on the pitch in daylight after lessons start
    const play = h >= 9 && h < 20;
    ball.visible = play;
    players.forEach((p, i) => {
        p.visible = play;
        if (!play) return;
        // the two nearest-to-ball players chase it, the rest drift back towards their spot
        const target = i % 5 < 2 ? ball.position : tmpV.copy(p.userData.home).lerp(ball.position, 0.35);
        const dx = target.x - p.position.x, dz = target.z - p.position.z, d = Math.hypot(dx, dz);
        if (d > 0.6) {
            const v = Math.min(d, p.userData.speed * dt);
            p.position.x += dx / d * v;
            p.position.z += dz / d * v;
            p.rotation.y = Math.atan2(dx, dz);
            const swing = Math.sin(t * 12 + i) * 0.7;
            p.userData.legs[0].rotation.x = p.userData.arms[1].rotation.x = swing;
            p.userData.legs[1].rotation.x = p.userData.arms[0].rotation.x = -swing;
        } else if (i % 5 < 2 && ball.position.distanceTo(ball.userData.to) < 0.5) {
            ball.userData.to.set(12 + Math.random() * 36, 0.22, -24 + Math.random() * 16); // kick
        }
    });
    if (play) {
        const bt = ball.userData.to, bdx = bt.x - ball.position.x, bdz = bt.z - ball.position.z, bd = Math.hypot(bdx, bdz);
        if (bd > 0.05) {
            const v = Math.min(bd, (2 + bd) * dt);
            ball.position.x += bdx / bd * v;
            ball.position.z += bdz / bd * v;
            ball.rotation.x += v / 0.22;
        }
    }

    // Bus: waits 8 s at the stop, then drives on; the route loops
    const bu = bus.userData;
    if (bu.wait > 0) bu.wait -= dt;
    else {
        const before = bu.s;
        bu.s += 11 * dt;
        if (before < bu.stopAt && bu.s >= bu.stopAt) { bu.s = bu.stopAt; bu.wait = 8; }
        if (bu.s > bu.len) bu.s = 0;
    }
    const at = pointAt(bu.pts, bu.s, tmpV);
    bus.position.copy(at.pos);
    bus.rotation.y = Math.atan2(at.to.x - at.from.x, at.to.z - at.from.z);

    const below = camera.position.y < 100; // clouds would block the top-down views
    clouds.forEach(c => {
        c.visible = c.userData.day && below;
        c.position.x += dt * 2.5;
        if (c.position.x > 340) c.position.x = -340;
    });
}

// =========================================================================
// INIT & LOOP
// =========================================================================
function setupLighting() {
    hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.72);
    hemiLight.position.set(0, 70, 0);
    scene.add(hemiLight);

    ambientLight = new THREE.AmbientLight(0xffffff, 0.36);
    scene.add(ambientLight);

    moonLight = new THREE.DirectionalLight(0x9db8ff, 0);
    moonLight.position.set(-60, 90, 40);
    scene.add(moonLight);

    const small = window.innerWidth < 768;
    sunLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    sunLight.position.set(70, 95, 55);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = sunLight.shadow.mapSize.height = small ? 1024 : 2048;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 400;
    const d = 115;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0004;
    scene.add(sunLight);
}

function webglAvailable() {
    try {
        const c = document.createElement('canvas');
        return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
}

let visible = true, lastT = 0;
function init(el, opts = {}) {
    container = el;
    if (!webglAvailable()) { container.classList.add('no-webgl'); return; }

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87c8ef);
    scene.fog = new THREE.FogExp2(0x87c8ef, 0.0026);

    const w = container.clientWidth, h = container.clientHeight;
    camera = new THREE.PerspectiveCamera(45, w / h, 1, 1400);
    const startView = w < 700 ? [[0, 105, 150]] : [[0, 85, 120]];
    camera.position.set(...startView[0]);
    targetCamPos.copy(camera.position);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true }); // log depth stops thin road markings flickering
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, w < 768 ? 1.5 : 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    container.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', 'Лицей аумағының 3D моделі');
    renderer.domElement.style.cursor = 'grab';

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 8;
    controls.maxDistance = 320;
    controls.target.copy(targetCamLook);
    controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    controls.autoRotateSpeed = 0.35;

    setupLighting();
    createMaterials();
    buildTerritoryAndRoadways();
    buildAllInteractiveObjects();
    buildFenceAndPerimeter();
    buildCampusTreesAndFlora();
    buildVehicles();
    buildSkyExtras();
    buildNeighborhood();
    buildLife();

    if (opts.walk) startWalk(); else setupInteraction();
    applyEnvironment();
    fetchWeather();
    setInterval(applyEnvironment, 30000);
    setInterval(fetchWeather, 20 * 60000);

    new ResizeObserver(onResize).observe(container);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(container);
    container.classList.add('is-ready');
    requestAnimationFrame(animate);
}

function onResize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
}

function animate(t) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0);
    lastT = t;
    if (!visible) return;

    if (walk.on) updateWalk(dt);
    else if (flying) {
        const k = 1 - Math.exp(-dt * 3);
        camera.position.lerp(targetCamPos, k);
        controls.target.lerp(targetCamLook, k);
        if (camera.position.distanceTo(targetCamPos) < 0.3) flying = false;
    }
    if (!walk.on) controls.update();

    if (barrierArm) {
        const target = isBarrierOpen ? Math.PI / 2.3 : 0;
        barrierArm.rotation.z += (target - barrierArm.rotation.z) * 0.1;
    }
    updateSnowfall(dt, t / 1000);
    updateLife(dt, t / 1000);
    renderer.render(scene, camera);
}

window.BILCampus = {
    showFloor,
    _walk: () => ({ walk, groundAt, blocked, roomAt }),
    _fly(pos, look) { targetCamPos.set(...pos); targetCamLook.set(...look); flying = true; controls.autoRotate = false; },
    init, setView: n => setView(typeof n === 'number' ? n : VIEWS.findIndex(v => v.name === n)), sunPosition, qostanayParts, seasonOf,
    setHour(h) { state.hourOverride = h; applyEnvironment(); },
    setSeason(s) { state.seasonOverride = s; applyEnvironment(); }
};
})();
